<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Block extends Model
{
    use HasFactory;

    protected $fillable = [
        'height',
        'hash',
        'farmer_puzzle_hash',
        'pool_puzzle_hash',
        'amount',
        'timestamp',
        'confirmed',
    ];

    protected $casts = [
        'confirmed' => 'boolean',
    ];
}
