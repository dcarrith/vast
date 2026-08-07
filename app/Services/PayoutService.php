<?php

namespace App\Services;

use App\Models\Farmer;
use App\Models\Payout;
use App\Models\PayoutBatch;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PayoutService
{
    protected WalletService $walletService;

    public function __construct(WalletService $walletService)
    {
        $this->walletService = $walletService;
    }

    /**
     * Calculate and create a payout batch for all farmers with points.
     *
     * Mirrors the Chia reference pool's create_payment_loop:
     * 1. Sum available pool balance
     * 2. Deduct pool fee
     * 3. Calculate mojo_per_point = remaining / total_points
     * 4. Each farmer gets farmer.points × mojo_per_point
     * 5. Create PayoutBatch + individual Payout records
     *
     * Points are NOT cleared here — only after successful submission.
     *
     * @param int $availableBalance Total mojos available for distribution
     * @return PayoutBatch|null The created batch, or null if no distribution possible
     */
    public function createPayoutBatch(int $availableBalance): ?PayoutBatch
    {
        $poolFeeRate = (float) config('pool.fee', 0.01);
        $minPayoutAmount = (int) config('pool.min_payout_amount', 100_000_000); // 0.0001 XCH

        // Minimum threshold: at least 1.75 XCH (one block reward)
        $minThreshold = 1_750_000_000_000;
        if ($availableBalance < $minThreshold) {
            Log::info("PayoutService: Insufficient balance for payout: {$availableBalance} mojos (need {$minThreshold})");
            return null;
        }

        // Calculate pool fee and distributable amount
        $poolFeeAmount = (int) floor($availableBalance * $poolFeeRate);
        $amountToDistribute = $availableBalance - $poolFeeAmount;

        Log::info("PayoutService: Total claimed: " . ($availableBalance / 1e12) . " XCH");
        Log::info("PayoutService: Pool fee ({$poolFeeRate}): " . ($poolFeeAmount / 1e12) . " XCH");
        Log::info("PayoutService: To distribute: " . ($amountToDistribute / 1e12) . " XCH");

        return DB::transaction(function () use ($amountToDistribute, $poolFeeAmount, $minPayoutAmount) {
            // Get all farmers with points and their payout instructions
            $farmers = Farmer::where('is_pool_member', true)
                ->where('points', '>', 0)
                ->get(['launcher_id', 'points', 'payout_instructions']);

            if ($farmers->isEmpty()) {
                Log::info("PayoutService: No farmers with points. Skipping payout.");
                return null;
            }

            $totalPoints = $farmers->sum('points');

            $mojoPerPoint = (int) floor($amountToDistribute / $totalPoints);
            Log::info("PayoutService: Paying {$mojoPerPoint} mojo/point to {$farmers->count()} farmers (total points: {$totalPoints})");

            if ($mojoPerPoint <= 0) {
                Log::warning("PayoutService: Mojo per point is zero. Not enough to distribute.");
                return null;
            }

            // Create the batch record
            $batch = PayoutBatch::create([
                'total_amount' => 0, // Will be summed below
                'pool_fee_amount' => $poolFeeAmount,
                'farmer_count' => 0,
                'status' => 'pending',
                'attempts' => 0,
            ]);

            $totalDistributed = 0;
            $farmerCount = 0;
            $payoutRecords = [];

            foreach ($farmers as $farmer) {
                $farmerAmount = $farmer->points * $mojoPerPoint;

                // Skip farmers below minimum payout threshold
                if ($farmerAmount < $minPayoutAmount) {
                    Log::debug("PayoutService: Farmer {$farmer->launcher_id} amount ({$farmerAmount}) below minimum ({$minPayoutAmount}), skipping");
                    continue;
                }

                $payoutRecords[] = [
                    'batch_id' => $batch->id,
                    'launcher_id' => $farmer->launcher_id,
                    'payout_instructions' => $farmer->payout_instructions ?? '',
                    'amount' => $farmerAmount,
                    'status' => 'pending',
                    'created_at' => now(),
                    'updated_at' => now(),
                ];

                $totalDistributed += $farmerAmount;
                $farmerCount++;
            }

            if ($farmerCount === 0) {
                Log::info("PayoutService: No farmers met minimum payout threshold.");
                $batch->delete();
                return null;
            }

            // Bulk insert payouts
            Payout::insert($payoutRecords);

            // Update batch totals
            $batch->update([
                'total_amount' => $totalDistributed,
                'farmer_count' => $farmerCount,
            ]);

            // NOTE: Points are NOT cleared here — they are cleared only after
            // successful submission in submitBatch() to prevent point loss on failure.

            Log::info("PayoutService: Created batch #{$batch->id} with {$farmerCount} payouts totaling " . ($totalDistributed / 1e12) . " XCH");

            return $batch;
        });
    }

    /**
     * Submit a pending payout batch to the blockchain.
     *
     * Uses WalletService::sendTransactionMulti() to send all payouts
     * in a single "Secure the Bag" transaction.
     *
     * If the number of additions exceeds max_additions_per_tx, the batch
     * is chunked into multiple transactions.
     *
     * @param PayoutBatch $batch The batch to submit
     * @return bool Whether submission was successful
     */
    public function submitBatch(PayoutBatch $batch): bool
    {
        if (!$batch->isPending()) {
            Log::warning("PayoutService: Batch #{$batch->id} is not pending (status: {$batch->status})");
            return false;
        }

        $payouts = $batch->payouts()->get();
        if ($payouts->isEmpty()) {
            Log::warning("PayoutService: Batch #{$batch->id} has no payouts");
            $batch->markFailed('No payouts in batch');
            return false;
        }

        // Build additions list for send_transaction_multi
        // Each addition is a { puzzle_hash, amount } pair
        $additions = $payouts->map(function (Payout $payout) {
            return [
                'puzzle_hash' => $payout->payout_instructions,
                'amount' => $payout->amount,
            ];
        })->toArray();

        // Add pool fee as first addition (pool operator's puzzle hash)
        $poolFeeTarget = config('pool.target_puzzle_hash');
        if ($batch->pool_fee_amount > 0 && $poolFeeTarget) {
            array_unshift($additions, [
                'puzzle_hash' => $poolFeeTarget,
                'amount' => $batch->pool_fee_amount,
            ]);
        }

        // Enforce max_additions_per_tx — chunk if necessary
        $maxAdditions = (int) config('pool.max_additions_per_tx', 400);
        if (count($additions) > $maxAdditions) {
            return $this->submitBatchChunked($batch, $additions, $maxAdditions);
        }

        return $this->submitAdditions($batch, $additions);
    }

    /**
     * Submit a single set of additions as one transaction.
     *
     * @param PayoutBatch $batch The batch being submitted
     * @param array<int, array{puzzle_hash: string, amount: int}> $additions
     * @return bool Whether submission was successful
     */
    protected function submitAdditions(PayoutBatch $batch, array $additions): bool
    {
        try {
            $result = $this->walletService->sendTransactionMulti($additions);

            if ($result && isset($result['transaction_id'])) {
                $batch->markSubmitted($result['transaction_id']);

                // Update individual payouts with the transaction ID
                $batch->payouts()->update([
                    'transaction_id' => $result['transaction_id'],
                    'status' => 'submitted',
                ]);

                // NOW clear points — submission succeeded, safe to reset
                $paidLauncherIds = $batch->payouts()->pluck('launcher_id')->toArray();
                Farmer::whereIn('launcher_id', $paidLauncherIds)->update(['points' => 0]);

                Log::info("PayoutService: Batch #{$batch->id} submitted with tx: {$result['transaction_id']}");
                return true;
            }

            $error = $result['error'] ?? 'Unknown error from wallet RPC';
            $batch->markFailed($error);
            Log::error("PayoutService: Failed to submit batch #{$batch->id}: {$error}");

            // Points were never cleared, so no restoration needed
            return false;

        } catch (\Exception $e) {
            $batch->markFailed($e->getMessage());
            Log::error("PayoutService: Exception submitting batch #{$batch->id}: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Submit a large batch in multiple chunked transactions.
     *
     * Each chunk becomes its own sendTransactionMulti call.
     * If any chunk fails, the batch is marked failed (partial payouts will
     * have been submitted on-chain and should be tracked).
     *
     * @param PayoutBatch $batch The batch being submitted
     * @param array<int, array{puzzle_hash: string, amount: int}> $additions All additions
     * @param int $maxPerTx Maximum additions per transaction
     * @return bool Whether all chunks were submitted successfully
     */
    protected function submitBatchChunked(PayoutBatch $batch, array $additions, int $maxPerTx): bool
    {
        $chunks = array_chunk($additions, max(1, $maxPerTx));
        $transactionIds = [];

        Log::info("PayoutService: Batch #{$batch->id} has " . count($additions) . " additions, splitting into " . count($chunks) . " chunks of max {$maxPerTx}");

        try {
            foreach ($chunks as $index => $chunk) {
                $result = $this->walletService->sendTransactionMulti($chunk);

                if (!$result || !isset($result['transaction_id'])) {
                    $error = $result['error'] ?? 'Unknown error from wallet RPC';
                    $batch->markFailed("Chunk " . ($index + 1) . " of " . count($chunks) . " failed: {$error}");
                    Log::error("PayoutService: Chunked submission failed at chunk " . ($index + 1) . " for batch #{$batch->id}: {$error}");
                    return false;
                }

                $transactionIds[] = $result['transaction_id'];
                Log::info("PayoutService: Chunk " . ($index + 1) . " of " . count($chunks) . " submitted: {$result['transaction_id']}");
            }

            // All chunks succeeded — mark submitted with comma-separated TX IDs
            $combinedTxId = implode(',', $transactionIds);
            $batch->markSubmitted($combinedTxId);

            $batch->payouts()->update([
                'transaction_id' => $combinedTxId,
                'status' => 'submitted',
            ]);

            // Clear farmer points
            $paidLauncherIds = $batch->payouts()->pluck('launcher_id')->toArray();
            Farmer::whereIn('launcher_id', $paidLauncherIds)->update(['points' => 0]);

            Log::info("PayoutService: All " . count($chunks) . " chunks submitted for batch #{$batch->id}");
            return true;

        } catch (\Exception $e) {
            $batch->markFailed($e->getMessage());
            Log::error("PayoutService: Exception during chunked submission of batch #{$batch->id}: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Retry a failed payout batch by resetting it and resubmitting.
     *
     * @param PayoutBatch $batch The failed batch to retry
     * @param int $maxAttempts Maximum allowed attempts before giving up
     * @return bool Whether the retry submission was successful
     */
    public function retryFailedBatch(PayoutBatch $batch, int $maxAttempts = 3): bool
    {
        if ($batch->status !== 'failed') {
            Log::warning("PayoutService: Cannot retry batch #{$batch->id} — not in failed state (status: {$batch->status})");
            return false;
        }

        if ($batch->attempts >= $maxAttempts) {
            Log::error("PayoutService: Batch #{$batch->id} has exceeded max retry attempts ({$maxAttempts})");
            return false;
        }

        Log::info("PayoutService: Retrying failed batch #{$batch->id} (attempt " . ($batch->attempts + 1) . " of {$maxAttempts})");

        // Reset batch to pending state
        $batch->markRetrying();

        // Resubmit
        return $this->submitBatch($batch);
    }

    /**
     * Check the confirmation status of a submitted batch.
     *
     * @param PayoutBatch $batch The batch to check
     * @return bool Whether the batch is now confirmed
     */
    public function checkBatchConfirmation(PayoutBatch $batch): bool
    {
        if (!$batch->isSubmitted() || !$batch->transaction_id) {
            return false;
        }

        try {
            $txInfo = $this->walletService->getTransaction($batch->transaction_id);

            if ($txInfo && isset($txInfo['confirmed']) && $txInfo['confirmed']) {
                $height = $txInfo['confirmed_at_height'] ?? 0;
                $batch->markConfirmed($height);
                Log::info("PayoutService: Batch #{$batch->id} confirmed at height {$height}");
                return true;
            }

            return false;

        } catch (\Exception $e) {
            Log::error("PayoutService: Error checking batch #{$batch->id}: " . $e->getMessage());
            return false;
        }
    }
}
