<?php

namespace App\Providers;

use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Queue;
use Illuminate\Queue\Events\JobProcessed;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Queue\Events\JobFailed;
use App\Models\JobMetric;
use Illuminate\Support\Facades\Cache;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(\App\Services\ChiaService::class, function ($app) {
            return new \App\Services\ChiaService();
        });
    }

    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);

        Queue::before(function (JobProcessing $event) {
            $key = 'job_start_' . $event->job->getJobId();
            Cache::put($key, microtime(true), 60); // 60 seconds TTL
        });

        Queue::after(function (JobProcessed $event) {
            $this->logJobMetric($event->job, 'processed', null);
        });

        Queue::failing(function (JobFailed $event) {
            $this->logJobMetric($event->job, 'failed', $event->exception);
        });
    }

    protected function logJobMetric(\Illuminate\Contracts\Queue\Job $job, string $status, ?\Throwable $exception = null): void
    {
        $key = 'job_start_' . $job->getJobId();
        $startTime = Cache::pull($key);
        $durationMs = $startTime ? (microtime(true) - $startTime) * 1000 : null;

        $payload = null;
        try {
            $payload = json_decode($job->getRawBody(), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Exception $e) {
            // keep null
        }

        JobMetric::create([
            'uuid' => $job->uuid(),
            'queue' => $job->getQueue(),
            'job_name' => $job->resolveName(),
            'payload' => $payload,
            'processing_time_ms' => $durationMs,
            'status' => $status,
            'exception' => $exception ? $exception->getMessage() . "\n" . $exception->getTraceAsString() : null,
            'handled_at' => now(),
        ]);
    }
}
