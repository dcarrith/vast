<?php

namespace Tests\Feature;

use App\Jobs\ProcessPayoutBatch;
use App\Models\PayoutBatch;
use App\Services\PayoutService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Mockery;
use Tests\TestCase;

class CheckPayoutStatusCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_no_pending_batches(): void
    {
        $payoutMock = Mockery::mock(PayoutService::class);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:check-payouts')
            ->expectsOutputToContain('No pending batches')
            ->assertExitCode(0);
    }

    public function test_checks_submitted_batches_confirmed(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('checkBatchConfirmation')
            ->once()
            ->andReturnUsing(function ($b) {
                $b->status = 'confirmed';
                $b->confirmed_at_height = 100000;
                $b->save();
                return true;
            });
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:check-payouts')
            ->expectsOutputToContain('Confirmed at height')
            ->assertExitCode(0);
    }

    public function test_checks_submitted_batches_still_pending(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('checkBatchConfirmation')
            ->once()
            ->andReturn(false);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:check-payouts')
            ->expectsOutputToContain('Still pending')
            ->assertExitCode(0);
    }

    public function test_auto_fails_stale_batches(): void
    {
        Queue::fake();
        config(['pool.max_payout_attempts' => 3]);

        // Create a stale batch (submitted > 24h ago)
        $staleBatch = PayoutBatch::factory()->submitted()->create([
            'created_at' => now()->subHours(25),
            'attempts' => 0,
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        // No checkBatchConfirmation call since the batch is stale and gets auto-failed
        // The stale batch check happens after the normal check loop
        $payoutMock->shouldReceive('checkBatchConfirmation')
            ->once()
            ->andReturn(false);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:check-payouts')
            ->expectsOutputToContain('auto-failing')
            ->assertExitCode(0);

        // Verify batch was marked failed
        $staleBatch->refresh();
        $this->assertEquals('failed', $staleBatch->status);
        $this->assertStringContainsString('Stale', $staleBatch->error_message);

        // Verify retry job was dispatched
        Queue::assertPushed(ProcessPayoutBatch::class);
    }

    public function test_stale_batch_no_retry_when_max_attempts_exceeded(): void
    {
        Queue::fake();
        config(['pool.max_payout_attempts' => 3]);

        // Stale batch that has already been retried 3 times
        $staleBatch = PayoutBatch::factory()->submitted()->create([
            'created_at' => now()->subHours(25),
            'attempts' => 3,
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('checkBatchConfirmation')
            ->once()
            ->andReturn(false);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:check-payouts')
            ->expectsOutputToContain('exceeded max attempts')
            ->assertExitCode(0);

        // Verify NO retry job dispatched
        Queue::assertNotPushed(ProcessPayoutBatch::class);
    }
}
