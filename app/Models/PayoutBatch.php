<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PayoutBatch extends Model
{
    /** @use HasFactory<\Database\Factories\PayoutBatchFactory> */
    use HasFactory;

    protected $fillable = [
        'total_amount',
        'pool_fee_amount',
        'farmer_count',
        'transaction_id',
        'confirmed_at_height',
        'status',
        'error_message',
        'attempts',
    ];

    protected $casts = [
        'total_amount' => 'integer',
        'pool_fee_amount' => 'integer',
        'farmer_count' => 'integer',
        'confirmed_at_height' => 'integer',
        'attempts' => 'integer',
    ];

    /**
     * Get the individual payouts belonging to this batch.
     *
     * @return HasMany<Payout, $this>
     */
    public function payouts(): HasMany
    {
        return $this->hasMany(Payout::class, 'batch_id');
    }

    /**
     * Check if the batch is still pending submission.
     */
    public function isPending(): bool
    {
        return $this->status === 'pending';
    }

    /**
     * Check if the batch has been submitted but not yet confirmed.
     */
    public function isSubmitted(): bool
    {
        return $this->status === 'submitted';
    }

    /**
     * Check if the batch has been confirmed on-chain.
     */
    public function isConfirmed(): bool
    {
        return $this->status === 'confirmed';
    }

    /**
     * Mark the batch as submitted with a transaction ID.
     */
    public function markSubmitted(string $transactionId): void
    {
        $this->update([
            'status' => 'submitted',
            'transaction_id' => $transactionId,
        ]);
    }

    /**
     * Mark the batch as confirmed at a given block height.
     */
    public function markConfirmed(int $height): void
    {
        $this->update([
            'status' => 'confirmed',
            'confirmed_at_height' => $height,
        ]);

        // Also update all individual payouts in this batch
        $this->payouts()->update([
            'status' => 'confirmed',
            'confirmed_at_height' => $height,
        ]);
    }

    /**
     * Mark the batch as failed with an error message.
     */
    public function markFailed(string $error): void
    {
        $this->update([
            'status' => 'failed',
            'error_message' => $error,
        ]);

        $this->payouts()->update(['status' => 'failed']);
    }

    /**
     * Reset a failed batch for retry submission.
     */
    public function markRetrying(): void
    {
        $this->update([
            'status' => 'pending',
            'error_message' => null,
            'transaction_id' => null,
            'attempts' => $this->attempts + 1,
        ]);

        $this->payouts()->update(['status' => 'pending']);
    }

    /**
     * Get total amount in XCH (from mojos).
     */
    public function getTotalXchAttribute(): float
    {
        return $this->total_amount / 1_000_000_000_000;
    }

    /**
     * Get pool fee in XCH (from mojos).
     */
    public function getPoolFeeXchAttribute(): float
    {
        return $this->pool_fee_amount / 1_000_000_000_000;
    }
}
