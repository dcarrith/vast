<?php

namespace App\Console\Commands;

use App\Jobs\ProcessPayoutBatch;
use App\Models\PayoutBatch;
use App\Services\PayoutService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CheckPayoutStatus extends Command
{
    protected $signature = 'pool:check-payouts';

    protected $description = 'Check pending/submitted payout batches for blockchain confirmation';

    protected PayoutService $payoutService;

    public function __construct(PayoutService $payoutService)
    {
        parent::__construct();
        $this->payoutService = $payoutService;
    }

    public function handle(): int
    {
        // Find all submitted (but not confirmed) batches
        $pendingBatches = PayoutBatch::where('status', 'submitted')
            ->whereNotNull('transaction_id')
            ->orderBy('created_at')
            ->get();

        if ($pendingBatches->isEmpty()) {
            $this->info('No pending batches to check.');
        } else {
            $this->info("Checking {$pendingBatches->count()} submitted batch(es)...");

            foreach ($pendingBatches as $batch) {
                $this->info("  Batch #{$batch->id} (TX: {$batch->transaction_id})...");

                $confirmed = $this->payoutService->checkBatchConfirmation($batch);

                if ($confirmed) {
                    $batch->refresh();
                    $this->info("    ✓ Confirmed at height {$batch->confirmed_at_height}");
                    Log::info("CheckPayoutStatus: Batch #{$batch->id} confirmed at height {$batch->confirmed_at_height}");
                } else {
                    $this->info("    ⏳ Still pending...");
                }
            }
        }

        // Auto-fail stale batches (submitted > 24h ago without confirmation)
        $staleBatches = PayoutBatch::where('status', 'submitted')
            ->where('created_at', '<', now()->subHours(24))
            ->get();

        if ($staleBatches->isNotEmpty()) {
            $this->warn("⚠ {$staleBatches->count()} batch(es) submitted > 24h ago without confirmation — auto-failing");
            Log::warning("CheckPayoutStatus: {$staleBatches->count()} stale batches detected, auto-failing");

            foreach ($staleBatches as $staleBatch) {
                $staleBatch->markFailed('Stale: unconfirmed after 24 hours');
                $this->warn("  ✗ Batch #{$staleBatch->id} marked as failed (stale)");
                Log::error("CheckPayoutStatus: Auto-failed stale batch #{$staleBatch->id}");

                // Auto-retry if under max attempts
                $maxAttempts = (int) config('pool.max_payout_attempts', 3);
                if ($staleBatch->attempts < $maxAttempts) {
                    ProcessPayoutBatch::dispatch($staleBatch->id);
                    $this->info("    ↻ Dispatched retry job for batch #{$staleBatch->id} (attempt " . ($staleBatch->attempts + 1) . " of {$maxAttempts})");
                    Log::info("CheckPayoutStatus: Dispatched retry for stale batch #{$staleBatch->id}");
                } else {
                    $this->error("    ✗ Batch #{$staleBatch->id} exceeded max attempts ({$maxAttempts}), no retry");
                    Log::error("CheckPayoutStatus: Batch #{$staleBatch->id} exceeded max retry attempts");
                }
            }
        }

        return self::SUCCESS;
    }
}
