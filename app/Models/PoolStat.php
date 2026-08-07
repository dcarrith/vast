<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PoolStat extends Model
{
    protected $fillable = [
        'netspace',
        'pool_space',
        'difficulty',
        'etw',
        'created_at',
        'updated_at',
    ];

    protected $casts = [
        'netspace' => 'float',
        'pool_space' => 'float',
        'difficulty' => 'integer',
        'etw' => 'float',
    ];
}
