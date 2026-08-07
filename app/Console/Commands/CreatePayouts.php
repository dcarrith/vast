<?php

namespace App\Console\Commands;

use App\Jobs\ProcessPayoutBatch;
use App\Services\PayoutService;
use App\Services\WalletService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CreatePayouts extends Command
{
    protected $signature = 'pool:create-payouts
                            {--dry-run : Calculate payouts without submitting}
                            {--sync : Run synchronously instead of dispatching to queue}
                            {--force : Run even if not at scheduled time}';

    protected $description = 'Calculate proportional farmer payouts and dispatch batch transaction job';

    protected PayoutService $payoutService;
    protected WalletService $walletService;

    public function __construct(PayoutService $payoutService, WalletService $walletService)
    {
        parent::__construct();
        $this->payoutService = $payoutService;
        $this->walletService = $walletService;
    }

    public function handle(): int
    {
        $this->info('[POOL] Starting payout creation...');
        Log::info('CreatePayouts: Starting payout run');

        // Dry-run mode: create batch synchronously for inspection, but don't submit
        if ($this->option('dry-run')) {
            return $this->handleDryRun();
        }

        // Sync mode: run the full create + submit flow inline (useful for debugging)
        if ($this->option('sync')) {
            return $this->handleSync();
        }

        // Default: dispatch to queue for reliable, retryable processing
        return $this->handleQueued();
    }

    /**
     * Dispatch the payout job to the queue for asynchronous processing.
     */
    protected function handleQueued(): int
    {
        $this->info('Dispatching payout job to queue...');
        ProcessPayoutBatch::dispatch();
        $this->info('✓ Payout job dispatched. It will run asynchronously with retry logic.');
        Log::info('CreatePayouts: Dispatched ProcessPayoutBatch job to queue');
        return self::SUCCESS;
    }

    /**
     * Run the full create + submit flow synchronously.
     */
    protected function handleSync(): int
    {
        // 1. Check wallet balance
        $this->info('Checking wallet balance...');
        $balance = $this->walletService->getWalletBalance();

        if ($balance === null) {
            $this->error('Could not connect to wallet RPC. Check wallet configuration.');
            Log::error('CreatePayouts: Failed to get wallet balance');
            return self::FAILURE;
        }

        $spendableBalance = $balance['spendable_balance'] ?? 0;
        $spendableXch = $spendableBalance / 1e12;
        $this->info("Spendable balance: {$spendableXch} XCH ({$spendableBalance} mojos)");

        if ($spendableBalance <= 0) {
            $this->info('No funds available. Skipping payout.');
            return self::SUCCESS;
        }

        // 2. Create batch
        $this->info('Calculating farmer payouts...');
        $batch = $this->payoutService->createPayoutBatch($spendableBalance);

        if ($batch === null) {
            $this->info('No payout batch created (insufficient funds or no eligible farmers).');
            return self::SUCCESS;
        }

        $this->displayBatchSummary($batch);

        // 3. Submit
        $this->info('Submitting batch to blockchain...');
        $success = $this->payoutService->submitBatch($batch);

        if ($success) {
            $batch->refresh();
            $this->info("✓ Batch #{$batch->id} submitted! TX: {$batch->transaction_id}");
            Log::info("CreatePayouts: Batch #{$batch->id} submitted successfully");
            return self::SUCCESS;
        }

        $batch->refresh();
        $this->error("✗ Failed to submit batch #{$batch->id}: {$batch->error_message}");
        Log::error("CreatePayouts: Failed - {$batch->error_message}");
        return self::FAILURE;
    }

    /**
     * Dry-run: create a batch for inspection without submitting.
     */
    protected function handleDryRun(): int
    {
        $this->info('Checking wallet balance...');
        $balance = $this->walletService->getWalletBalance();

        if ($balance === null) {
            $this->error('Could not connect to wallet RPC. Check wallet configuration.');
            return self::FAILURE;
        }

        $spendableBalance = $balance['spendable_balance'] ?? 0;
        if ($spendableBalance <= 0) {
            $this->info('No funds available. Skipping payout.');
            return self::SUCCESS;
        }

        $batch = $this->payoutService->createPayoutBatch($spendableBalance);

        if ($batch === null) {
            $this->info('No payout batch created (insufficient funds or no eligible farmers).');
            return self::SUCCESS;
        }

        $this->displayBatchSummary($batch);

        $this->warn('Dry run — batch created but NOT submitted. Batch status: pending.');
        $this->info('Individual payouts:');

        $payouts = $batch->payouts()->with('farmer')->get();
        $rows = $payouts->map(function ($p) {
            return [
                substr($p->launcher_id, 0, 16) . '...',
                number_format($p->amount / 1e12, 8) . ' XCH',
                $p->status,
            ];
        })->toArray();

        $this->table(['Farmer', 'Amount', 'Status'], $rows);
        return self::SUCCESS;
    }

    /**
     * Display a summary table for a created batch.
     */
    protected function displayBatchSummary(\App\Models\PayoutBatch $batch): void
    {
        $this->info("Created batch #{$batch->id}:");
        $this->table(
            ['Metric', 'Value'],
            [
                ['Farmers', $batch->farmer_count],
                ['Total to distribute', number_format($batch->total_amount / 1e12, 6) . ' XCH'],
                ['Pool fee', number_format($batch->pool_fee_amount / 1e12, 6) . ' XCH'],
                ['Status', $batch->status],
            ]
        );
    }
}
