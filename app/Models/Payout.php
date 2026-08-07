<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payout extends Model
{
    /** @use HasFactory<\Database\Factories\PayoutFactory> */
    use HasFactory;

    protected $fillable = [
        'batch_id',
        'launcher_id',
        'payout_instructions',
        'amount',
        'transaction_id',
        'confirmed_at_height',
        'status',
    ];

    protected $casts = [
        'amount' => 'integer',
        'confirmed_at_height' => 'integer',
    ];

    /**
     * Get the farmer this payout belongs to.
     *
     * @return BelongsTo<Farmer, $this>
     */
    public function farmer(): BelongsTo
    {
        return $this->belongsTo(Farmer::class, 'launcher_id', 'launcher_id');
    }

    /**
     * Get the batch this payout belongs to.
     *
     * @return BelongsTo<PayoutBatch, $this>
     */
    public function batch(): BelongsTo
    {
        return $this->belongsTo(PayoutBatch::class, 'batch_id');
    }

    /**
     * Get amount in XCH (from mojos).
     */
    public function getAmountXchAttribute(): float
    {
        return $this->amount / 1_000_000_000_000;
    }
}
