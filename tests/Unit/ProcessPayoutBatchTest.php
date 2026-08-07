<?php

namespace Tests\Unit;

use App\Jobs\ProcessPayoutBatch;
use App\Models\Farmer;
use App\Models\PayoutBatch;
use App\Models\Payout;
use App\Services\PayoutService;
use App\Services\WalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Mockery;
use Tests\TestCase;

class ProcessPayoutBatchTest extends TestCase
{
    use RefreshDatabase;

    // ── Job properties ──────────────────────────────────

    public function test_job_is_queued_on_payouts_queue(): void
    {
        $job = new ProcessPayoutBatch();

        $this->assertEquals('payouts', $job->queue);
    }

    public function test_job_has_correct_retry_configuration(): void
    {
        $job = new ProcessPayoutBatch();

        $this->assertEquals(3, $job->tries);
        $this->assertEquals([60, 300, 900], $job->backoff);
        $this->assertEquals(120, $job->timeout);
    }

    public function test_job_unique_id_for_fresh_run(): void
    {
        $job = new ProcessPayoutBatch();

        $this->assertEquals('payout-batch-create', $job->uniqueId());
    }

    public function test_job_unique_id_for_retry(): void
    {
        $job = new ProcessPayoutBatch(42);

        $this->assertEquals('payout-batch-retry-42', $job->uniqueId());
    }

    // ── Job dispatch ──────────────────────────────────

    public function test_job_can_be_dispatched(): void
    {
        Queue::fake();

        ProcessPayoutBatch::dispatch();

        Queue::assertPushed(ProcessPayoutBatch::class, function ($job) {
            return $job->queue === 'payouts';
        });
    }

    public function test_retry_job_can_be_dispatched_with_batch_id(): void
    {
        Queue::fake();

        ProcessPayoutBatch::dispatch(99);

        Queue::assertPushed(ProcessPayoutBatch::class, function ($job) {
            return $job->uniqueId() === 'payout-batch-retry-99';
        });
    }

    // ── Job execution — create flow ──────────────────────────

    public function test_handle_creates_and_submits_batch(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')
            ->once()
            ->andReturn(['spendable_balance' => 5_000_000_000_000]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending']);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn($batch);
        $payoutMock->shouldReceive('submitBatch')
            ->once()
            ->andReturn(true);

        $job = new ProcessPayoutBatch();
        $job->handle($payoutMock, $walletMock);

        // No exception means success
        $this->assertTrue(true);
    }

    public function test_handle_skips_when_no_balance(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')
            ->once()
            ->andReturn(['spendable_balance' => 0]);

        $payoutMock = Mockery::mock(PayoutService::class);
        // createPayoutBatch should NOT be called
        $payoutMock->shouldNotReceive('createPayoutBatch');

        $job = new ProcessPayoutBatch();
        $job->handle($payoutMock, $walletMock);

        $this->assertTrue(true);
    }

    public function test_handle_skips_when_no_eligible_farmers(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')
            ->once()
            ->andReturn(['spendable_balance' => 5_000_000_000_000]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn(null);
        // submitBatch should NOT be called
        $payoutMock->shouldNotReceive('submitBatch');

        $job = new ProcessPayoutBatch();
        $job->handle($payoutMock, $walletMock);

        $this->assertTrue(true);
    }

    // ── Job execution — retry flow ──────────────────────────

    public function test_handle_retry_calls_retry_failed_batch(): void
    {
        $batch = PayoutBatch::factory()->create([
            'status' => 'failed',
            'attempts' => 1,
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('retryFailedBatch')
            ->once()
            ->with(Mockery::on(function ($arg) use ($batch) {
                return $arg instanceof PayoutBatch && $arg->id === $batch->id;
            }))
            ->andReturn(true);

        $walletMock = Mockery::mock(WalletService::class);
        // Wallet should NOT be called during retry
        $walletMock->shouldNotReceive('getWalletBalance');

        $job = new ProcessPayoutBatch($batch->id);
        $job->handle($payoutMock, $walletMock);

        $this->assertTrue(true);
    }

    public function test_handle_retry_skips_non_failed_batch(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldNotReceive('retryFailedBatch');

        $walletMock = Mockery::mock(WalletService::class);

        $job = new ProcessPayoutBatch($batch->id);
        $job->handle($payoutMock, $walletMock);

        $this->assertTrue(true);
    }

    // ── Additional Error Paths ──────────────────────────

    public function test_handle_create_fails_on_null_balance(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')
            ->once()
            ->andReturn(null);

        $payoutMock = Mockery::mock(PayoutService::class);

        $job = new class extends ProcessPayoutBatch {
            public bool $failCalled = false;
            public string $failMessage = '';

            public function fail($exception = null): void
            {
                $this->failCalled = true;
                $this->failMessage = $exception ? $exception->getMessage() : '';
            }
        };

        $job->handle($payoutMock, $walletMock);

        $this->assertTrue($job->failCalled);
        $this->assertEquals('Could not connect to wallet RPC', $job->failMessage);
    }

    public function test_handle_create_fails_on_submission_error(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')
            ->once()
            ->andReturn(['spendable_balance' => 5_000_000_000_000]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending']);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn($batch);
        $payoutMock->shouldReceive('submitBatch')
            ->once()
            ->with(Mockery::on(function ($arg) use ($batch) {
                // Simulate service setting error before returning false
                $arg->error_message = 'RPC timeout';
                $arg->save();
                return true;
            }))
            ->andReturn(false);

        $job = new class extends ProcessPayoutBatch {
            public function fail($exception = null): void
            {
                throw $exception;
            }
        };

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage("Batch #{$batch->id} submission failed: RPC timeout");

        $job->handle($payoutMock, $walletMock);
    }

    public function test_handle_retry_aborts_if_batch_not_found(): void
    {
        $payoutMock = Mockery::mock(PayoutService::class);
        $walletMock = Mockery::mock(WalletService::class);

        // 999 does not exist
        $job = new ProcessPayoutBatch(999);
        $job->handle($payoutMock, $walletMock);

        $this->assertTrue(true); // Should return early without exception
    }

    public function test_handle_retry_fails_on_retry_error(): void
    {
        $batch = PayoutBatch::factory()->create([
            'status' => 'failed',
            'attempts' => 1,
            'error_message' => 'Initial error'
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('retryFailedBatch')
            ->once()
            ->with(Mockery::on(function ($arg) {
                // Modify the batch like the real service would
                $arg->error_message = 'Retry network error';
                $arg->save();
                return true;
            }))
            ->andReturn(false);

        $walletMock = Mockery::mock(WalletService::class);

        $job = new class ($batch->id) extends ProcessPayoutBatch {
            public function fail($exception = null): void
            {
                throw $exception;
            }
        };

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage("Retry of batch #{$batch->id} failed: Retry network error");

        $job->handle($payoutMock, $walletMock);
    }

    public function test_job_failed_method_logs_error(): void
    {
        // We just ensure calling it doesn't crash, since it only logs
        $job = new ProcessPayoutBatch();
        $job->failed(new \RuntimeException('Test fatal error'));

        $job->failed(null);

        $this->assertTrue(true);
    }
}
