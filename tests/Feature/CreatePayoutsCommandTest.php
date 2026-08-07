<?php

namespace Tests\Feature;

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

class CreatePayoutsCommandTest extends TestCase
{
    use RefreshDatabase;

    // ── --sync mode (synchronous execution) ──────────────────

    public function test_fails_when_wallet_unavailable(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn(null);
        $this->app->instance(WalletService::class, $walletMock);

        $payoutMock = Mockery::mock(PayoutService::class);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--sync' => true])
            ->expectsOutputToContain('Could not connect to wallet RPC')
            ->assertExitCode(1);
    }

    public function test_skips_when_no_balance(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 0,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $payoutMock = Mockery::mock(PayoutService::class);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--sync' => true])
            ->expectsOutputToContain('No funds available')
            ->assertExitCode(0);
    }

    public function test_skips_when_no_eligible_farmers(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 1000000,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn(null);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--sync' => true])
            ->expectsOutputToContain('No payout batch created')
            ->assertExitCode(0);
    }

    public function test_dry_run_creates_but_does_not_submit(): void
    {
        $farmer = Farmer::factory()->create(['points' => 1000]);

        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 5000000000000,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $batch = PayoutBatch::create([
            'total_amount' => 5000000000000,
            'pool_fee_amount' => 50000000000,
            'farmer_count' => 1,
            'status' => 'pending',
        ]);

        Payout::create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 4950000000000,
            'status' => 'pending',
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn($batch);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--dry-run' => true])
            ->expectsOutputToContain('Dry run')
            ->assertExitCode(0);
    }

    public function test_submits_batch_successfully(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 5000000000000,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $batch = PayoutBatch::create([
            'total_amount' => 5000000000000,
            'pool_fee_amount' => 50000000000,
            'farmer_count' => 1,
            'status' => 'pending',
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn($batch);
        $payoutMock->shouldReceive('submitBatch')
            ->once()
            ->andReturnUsing(function ($b) {
                $b->transaction_id = 'tx_success';
                $b->status = 'submitted';
                $b->save();
                return true;
            });
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--sync' => true])
            ->expectsOutputToContain('submitted')
            ->assertExitCode(0);
    }

    public function test_handles_submit_failure(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 5000000000000,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $batch = PayoutBatch::create([
            'total_amount' => 5000000000000,
            'pool_fee_amount' => 50000000000,
            'farmer_count' => 1,
            'status' => 'pending',
        ]);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn($batch);
        $payoutMock->shouldReceive('submitBatch')
            ->once()
            ->andReturnUsing(function ($b) {
                $b->error_message = 'Wallet locked';
                $b->status = 'failed';
                $b->save();
                return false;
            });
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--sync' => true])
            ->expectsOutputToContain('Failed to submit')
            ->assertExitCode(1);
    }

    // ── Default queue dispatch mode ──────────────────

    public function test_dispatches_job_to_queue_by_default(): void
    {
        Queue::fake();

        $this->artisan('pool:create-payouts')
            ->expectsOutputToContain('Dispatching payout job')
            ->assertExitCode(0);

        Queue::assertPushed(ProcessPayoutBatch::class, function ($job) {
            return $job->queue === 'payouts';
        });
    }

    // ── --dry-run mode edge cases ──────────────────

    public function test_dry_run_fails_when_wallet_unavailable(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn(null);
        $this->app->instance(WalletService::class, $walletMock);

        $this->artisan('pool:create-payouts', ['--dry-run' => true])
            ->expectsOutputToContain('Could not connect to wallet RPC')
            ->assertExitCode(1);
    }

    public function test_dry_run_skips_when_no_balance(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 0,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $this->artisan('pool:create-payouts', ['--dry-run' => true])
            ->expectsOutputToContain('No funds available')
            ->assertExitCode(0);
    }

    public function test_dry_run_skips_when_no_batch_created(): void
    {
        $walletMock = Mockery::mock(WalletService::class);
        $walletMock->shouldReceive('getWalletBalance')->once()->andReturn([
            'spendable_balance' => 1000000,
        ]);
        $this->app->instance(WalletService::class, $walletMock);

        $payoutMock = Mockery::mock(PayoutService::class);
        $payoutMock->shouldReceive('createPayoutBatch')
            ->once()
            ->andReturn(null);
        $this->app->instance(PayoutService::class, $payoutMock);

        $this->artisan('pool:create-payouts', ['--dry-run' => true])
            ->expectsOutputToContain('No payout batch created')
            ->assertExitCode(0);
    }
}

