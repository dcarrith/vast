<?php

namespace App\Jobs;

use App\Models\PayoutBatch;
use App\Services\PayoutService;
use App\Services\WalletService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

/**
 * ProcessPayoutBatch — queued job for payout creation + submission.
 *
 * Wraps the PayoutService create → submit flow with:
 *  - 3 retry attempts with exponential backoff (1m, 5m, 15m)
 *  - ShouldBeUnique to prevent overlapping payout runs
 *  - 120s timeout to prevent hung jobs
 *
 * Dispatched by the pool:create-payouts scheduler or command.
 */
class ProcessPayoutBatch implements ShouldQueue, ShouldBeUnique
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * The number of times the job may be attempted.
     */
    public int $tries = 3;

    /**
     * The backoff intervals between retries (seconds).
     * 1 minute, 5 minutes, 15 minutes.
     *
     * @var array<int, int>
     */
    public array $backoff = [60, 300, 900];

    /**
     * The maximum number of seconds the job can run.
     */
    public int $timeout = 120;

    /**
     * The number of seconds after which the job's unique lock will be released.
     * Prevents stale uniqueness locks from blocking future runs.
     */
    public int $uniqueFor = 1800; // 30 minutes

    /**
     * Whether this is a retry of a specific failed batch.
     */
    protected ?int $retryBatchId;

    /**
     * Create a new job instance.
     *
     * @param int|null $retryBatchId If set, retry this specific failed batch instead of creating a new one
     */
    public function __construct(?int $retryBatchId = null)
    {
        $this->retryBatchId = $retryBatchId;
        $this->onQueue('payouts');
    }

    /**
     * Get the unique ID for the job.
     */
    public function uniqueId(): string
    {
        return $this->retryBatchId
            ? 'payout-batch-retry-' . $this->retryBatchId
            : 'payout-batch-create';
    }

    /**
     * Execute the job.
     */
    public function handle(PayoutService $payoutService, WalletService $walletService): void
    {
        Log::info('ProcessPayoutBatch: Job started' . ($this->retryBatchId ? " (retry batch #{$this->retryBatchId})" : ''));

        // If retrying a specific failed batch, just resubmit it
        if ($this->retryBatchId) {
            $this->handleRetry($payoutService);
            return;
        }

        // Normal flow: check balance → create batch → submit
        $this->handleCreate($payoutService, $walletService);
    }

    /**
     * Handle creating a new payout batch.
     */
    protected function handleCreate(PayoutService $payoutService, WalletService $walletService): void
    {
        // 1. Check wallet balance
        $balance = $walletService->getWalletBalance();

        if ($balance === null) {
            Log::error('ProcessPayoutBatch: Could not connect to wallet RPC');
            $this->fail(new \RuntimeException('Could not connect to wallet RPC'));
            return;
        }

        $spendableBalance = $balance['spendable_balance'] ?? 0;

        if ($spendableBalance <= 0) {
            Log::info('ProcessPayoutBatch: No funds available, skipping');
            return;
        }

        // 2. Create payout batch
        $batch = $payoutService->createPayoutBatch($spendableBalance);

        if ($batch === null) {
            Log::info('ProcessPayoutBatch: No batch created (insufficient funds or no eligible farmers)');
            return;
        }

        Log::info("ProcessPayoutBatch: Created batch #{$batch->id} with {$batch->farmer_count} farmers");

        // 3. Submit the batch
        $success = $payoutService->submitBatch($batch);

        if (!$success) {
            $batch->refresh();
            $errorMsg = $batch->error_message ?? 'Unknown submission error';
            Log::error("ProcessPayoutBatch: Failed to submit batch #{$batch->id}: {$errorMsg}");
            $this->fail(new \RuntimeException("Batch #{$batch->id} submission failed: {$errorMsg}"));
        }
    }

    /**
     * Handle retrying a failed batch.
     */
    protected function handleRetry(PayoutService $payoutService): void
    {
        $batch = PayoutBatch::find($this->retryBatchId);

        if (!$batch) {
            Log::error("ProcessPayoutBatch: Retry batch #{$this->retryBatchId} not found");
            return;
        }

        if ($batch->status !== 'failed') {
            Log::warning("ProcessPayoutBatch: Batch #{$batch->id} is not failed (status: {$batch->status}), skipping retry");
            return;
        }

        Log::info("ProcessPayoutBatch: Retrying failed batch #{$batch->id} (attempt {$batch->attempts})");

        $success = $payoutService->retryFailedBatch($batch);

        if (!$success) {
            $batch->refresh();
            $errorMsg = $batch->error_message ?? 'Unknown retry error';
            Log::error("ProcessPayoutBatch: Retry failed for batch #{$batch->id}: {$errorMsg}");
            $this->fail(new \RuntimeException("Retry of batch #{$batch->id} failed: {$errorMsg}"));
        }
    }

    /**
     * Handle a job failure.
     */
    public function failed(?\Throwable $exception): void
    {
        Log::error('ProcessPayoutBatch: Job failed permanently: ' . ($exception?->getMessage() ?? 'Unknown error'));
    }
}
