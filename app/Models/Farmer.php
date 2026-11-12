<?php

namespace App\Models;

use Illuminate\Support\Facades\Storage;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class Farmer extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\FarmerFactory> */
    use HasFactory, Notifiable;

    /**
     * Computed attributes to include in serialization (Inertia, JSON, toArray).
     */
    protected $appends = ['name', 'profile_picture_url'];

    /**
     * Get the farmer's display name.
     */
    public function getNameAttribute(): string
    {
        return 'Farmer ' . substr($this->launcher_id, 0, 8);
    }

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
        'protocol_version',
        'is_admin',
        'email',
        'password',
        'payout_frequency',
        'min_payout',
        'profile_picture',
        'nft_pfp_id',
        'nft_pfp_url',
        'theme',
        'session_lifetime',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'is_pool_member' => 'boolean',
        'is_admin' => 'boolean',
        'password' => 'hashed',
    ];

    /**
     * Get the resolved profile picture URL.
     * Priority: uploaded picture > NFT PFP > default Identicon.
     */
    public function getProfilePictureUrlAttribute(): string
    {
        if ($this->profile_picture && Storage::disk('public')->exists($this->profile_picture)) {
            return Storage::url($this->profile_picture);
        }

        if ($this->nft_pfp_url) {
            return $this->nft_pfp_url;
        }

        // Default: Identicon based on launcher_id hash
        $hash = md5($this->launcher_id);
        return "https://www.gravatar.com/avatar/{$hash}?d=identicon&s=200";
    }

    /** @return HasMany<Partial, $this> */
    public function partials(): HasMany
    {
        return $this->hasMany(Partial::class, 'launcher_id', 'launcher_id');
    }

    /** @return HasMany<Payout, $this> */
    public function payouts(): HasMany
    {
        return $this->hasMany(Payout::class, 'launcher_id', 'launcher_id');
    }

    /** @return HasMany<Block, $this> */
    public function blocks(): HasMany
    {
        return $this->hasMany(Block::class, 'farmer_puzzle_hash', 'p2_singleton_puzzle_hash');
    }
}
