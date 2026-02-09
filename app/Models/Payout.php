<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Payout extends Model
{
    use HasFactory;

    protected $fillable = [
        'launcher_id',
        'payout_instructions',
        'amount',
        'transaction_id',
        'confirmed_at_height',
    ];

    public function farmer()
    {
        return $this->belongsTo(Farmer::class, 'launcher_id', 'launcher_id');
    }
}
