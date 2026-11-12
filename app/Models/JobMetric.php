<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

class JobMetric extends Model
{
    use MassPrunable;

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

    /**
     * Get the prunable model query (retain 7 days of job metrics).
     *
     * @return Builder<self>
     */
    public function prunable(): Builder
    {
        return static::where('handled_at', '<=', now()->subDays(7));
    }
}
