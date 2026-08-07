<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JobMetric extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'uuid',
        'queue',
        'job_name',
        'payload',
        'processing_time_ms',
        'status',
        'exception',
        'handled_at',
    ];

    protected $casts = [
        'handled_at' => 'datetime',
        'processing_time_ms' => 'float',
        'payload' => 'array',
    ];
}
