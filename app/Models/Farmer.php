<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class Farmer extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $primaryKey = 'launcher_id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'launcher_id',
        'p2_singleton_puzzle_hash',
        'delay_time',
        'delay_puzzle_hash',
        'authentication_public_key',
        'singleton_tip',
        'singleton_tip_state',
        'points',
        'difficulty',
        'payout_instructions',
        'is_pool_member',
    ];

    protected $casts = [
        'is_pool_member' => 'boolean',
    ];

    public function partials()
    {
        return $this->hasMany(Partial::class, 'launcher_id', 'launcher_id');
    }

    public function payouts()
    {
        return $this->hasMany(Payout::class, 'launcher_id', 'launcher_id');
    }
}
