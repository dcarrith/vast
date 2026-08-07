<?php

namespace Tests\Unit;

use App\Services\ChiaService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Queue\Events\JobProcessed;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class AppServiceProviderTest extends TestCase
{
    use RefreshDatabase;

    public function test_chia_service_is_registered_as_singleton(): void
    {
        $instance1 = $this->app->make(ChiaService::class);
        $instance2 = $this->app->make(ChiaService::class);

        $this->assertInstanceOf(ChiaService::class, $instance1);
        $this->assertSame($instance1, $instance2);
    }

    public function test_queue_processing_event_sets_cache(): void
    {
        Cache::spy();

        $jobMock = Mockery::mock(\Illuminate\Contracts\Queue\Job::class);
        $jobMock->shouldReceive('getJobId')->andReturn('test_job_123');
        $jobMock->shouldReceive('payload')->andReturn(['uuid' => 'some-uuid', 'job' => 'some-job']);

        $event = new JobProcessing('connection', $jobMock);

        event($event);

        Cache::shouldHaveReceived('put')
            ->with('job_start_test_job_123', Mockery::type('float'), 60)
            ->once();
    }

    public function test_queue_processed_event_logs_metric(): void
    {
        Cache::put('job_start_test_job_456', microtime(true) - 1, 60);

        $jobMock = Mockery::mock(\Illuminate\Contracts\Queue\Job::class);
        $jobMock->shouldReceive('getJobId')->andReturn('test_job_456');
        $jobMock->shouldReceive('uuid')->andReturn('uuid-456');
        $jobMock->shouldReceive('getQueue')->andReturn('default');
        $jobMock->shouldReceive('resolveName')->andReturn('TestJobName');
        $jobMock->shouldReceive('getRawBody')->andReturn(json_encode(['data' => 'test']));

        $event = new JobProcessed('connection', $jobMock);

        event($event);

        $this->assertDatabaseHas('job_metrics', [
            'uuid' => 'uuid-456',
            'queue' => 'default',
            'job_name' => 'TestJobName',
            'status' => 'processed',
        ]);

        // Assert payload is stored (SQLite JSON fields may need specific handling, but we can check it exists)
        $metric = \App\Models\JobMetric::where('uuid', 'uuid-456')->first();
        $this->assertEquals(['data' => 'test'], $metric->payload);
        $this->assertTrue($metric->processing_time_ms > 0);
    }

    public function test_queue_failed_event_logs_metric_with_exception(): void
    {
        $jobMock = Mockery::mock(\Illuminate\Contracts\Queue\Job::class);
        $jobMock->shouldReceive('getJobId')->andReturn('test_job_failed');
        $jobMock->shouldReceive('uuid')->andReturn('uuid-failed');
        $jobMock->shouldReceive('getQueue')->andReturn('default');
        $jobMock->shouldReceive('resolveName')->andReturn('TestJobName');
        $jobMock->shouldReceive('getRawBody')->andReturn('{invalid json');

        $exception = new \RuntimeException('Job crashed');
        $event = new JobFailed('connection', $jobMock, $exception);

        event($event);

        $this->assertDatabaseHas('job_metrics', [
            'uuid' => 'uuid-failed',
            'status' => 'failed',
        ]);

        $metric = \App\Models\JobMetric::where('uuid', 'uuid-failed')->first();
        $this->assertNull($metric->payload);
        $this->assertNull($metric->processing_time_ms);
        $this->assertStringContainsString('Job crashed', $metric->exception);
    }
}
