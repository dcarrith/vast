<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** @use HasFactory<\Database\Factories\BlockFactory> */
class Block extends Model
{
    /** @use HasFactory<\Database\Factories\BlockFactory> */
    use HasFactory;

    protected $fillable = [
        'height',
        'hash',
        'farmer_puzzle_hash',
        'pool_puzzle_hash',
        'amount',
        'timestamp',
        'luck',
        'confirmed',
    ];

    protected $casts = [
        'confirmed' => 'boolean',
    ];

    /**
     * @return \Illuminate\Database\Eloquent\Relations\BelongsTo<Farmer, $this>
     */
    public function farmer(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Farmer::class, 'farmer_puzzle_hash', 'p2_singleton_puzzle_hash');
    }
}