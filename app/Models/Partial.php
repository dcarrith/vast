<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Partial extends Model
{
    /** @use HasFactory<\Database\Factories\PartialFactory> */
    use HasFactory;

    protected $fillable = [
        'launcher_id',
        'timestamp',
        'difficulty',
        'harvester_id',
        'status',
        'points',
        'plot_public_key',
        'signage_point',
        'time_taken',
    ];

    /** @return BelongsTo<Farmer, $this> */
    public function farmer(): BelongsTo
    {
        return $this->belongsTo(Farmer::class, 'launcher_id', 'launcher_id');
    }
}
