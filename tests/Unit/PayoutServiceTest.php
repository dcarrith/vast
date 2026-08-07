<?php

namespace Tests\Unit;

use App\Models\Farmer;
use App\Models\Payout;
use App\Models\PayoutBatch;
use App\Services\PayoutService;
use App\Services\WalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class PayoutServiceTest extends TestCase
{
    use RefreshDatabase;

    protected PayoutService $service;
    protected $mockWalletService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->mockWalletService = Mockery::mock(WalletService::class);
        $this->service = new PayoutService($this->mockWalletService);
    }

    // ── createPayoutBatch ──────────────────────────────────────

    public function test_create_batch_returns_null_below_minimum_threshold(): void
    {
        $batch = $this->service->createPayoutBatch(100_000_000); // Way below 1.75 XCH

        $this->assertNull($batch);
    }

    public function test_create_batch_returns_null_when_no_farmers_have_points(): void
    {
        // Create farmers with zero points
        Farmer::factory()->create(['points' => 0, 'is_pool_member' => true]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000); // 2 XCH

        $this->assertNull($batch);
    }

    public function test_create_batch_returns_null_when_total_points_is_zero(): void
    {
        // Must set minimum payout to 0 so the farmer isn't skipped during the initial filter
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        // Must create at least one pool member with valid instructions but 0 points,
        // otherwise they are skipped before the total points calculation even runs!
        Farmer::factory()->create([
            'points' => 0,
            'is_pool_member' => true,
            'payout_instructions' => '0xvalid',
        ]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000); // 2 XCH

        $this->assertNull($batch);
    }

    public function test_create_batch_returns_null_for_non_pool_members(): void
    {
        // Create farmer that is NOT a pool member
        Farmer::factory()->create(['points' => 500, 'is_pool_member' => false]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000);

        $this->assertNull($batch);
    }

    public function test_create_batch_distributes_proportionally_by_points(): void
    {
        config(['pool.fee' => 0.01, 'pool.min_payout_amount' => 0]);

        $farmer1 = Farmer::factory()->create(['points' => 300, 'is_pool_member' => true]);
        $farmer2 = Farmer::factory()->create(['points' => 700, 'is_pool_member' => true]);

        $totalBalance = 2_000_000_000_000; // 2 XCH
        $batch = $this->service->createPayoutBatch($totalBalance);

        $this->assertNotNull($batch);
        $this->assertEquals(2, $batch->farmer_count);

        // Pool fee = 1% of 2 XCH = 0.02 XCH = 20,000,000,000 mojos
        $expectedFee = (int) floor($totalBalance * 0.01);
        $this->assertEquals($expectedFee, $batch->pool_fee_amount);

        // Distributable = 2 XCH - fee
        $distributable = $totalBalance - $expectedFee;
        $mojoPerPoint = (int) floor($distributable / 1000);

        // Farmer1 gets 300 * mojoPerPoint, Farmer2 gets 700 * mojoPerPoint
        $payout1 = Payout::where('launcher_id', $farmer1->launcher_id)->first();
        $payout2 = Payout::where('launcher_id', $farmer2->launcher_id)->first();

        $this->assertEquals(300 * $mojoPerPoint, $payout1->amount);
        $this->assertEquals(700 * $mojoPerPoint, $payout2->amount);
    }

    public function test_create_batch_does_not_clear_farmer_points(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        $farmer = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $this->service->createPayoutBatch(2_000_000_000_000);

        $farmer->refresh();
        // Points should NOT be reset during batch creation — only after successful submission
        $this->assertEquals(500, $farmer->points);
    }

    public function test_create_batch_skips_farmers_below_minimum(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 1_000_000_000_000]); // 1 XCH minimum

        // Small farmer won't hit minimum
        $smallFarmer = Farmer::factory()->create(['points' => 1, 'is_pool_member' => true]);
        // Large farmer will
        $largeFarmer = Farmer::factory()->create(['points' => 999, 'is_pool_member' => true]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000); // 2 XCH

        $this->assertNotNull($batch);
        $this->assertEquals(1, $batch->farmer_count);

        // Only the large farmer should have a payout
        $this->assertNull(Payout::where('launcher_id', $smallFarmer->launcher_id)->first());
        $this->assertNotNull(Payout::where('launcher_id', $largeFarmer->launcher_id)->first());
    }

    public function test_create_batch_returns_null_when_mojo_per_point_is_zero(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        $availableBalance = 1_750_000_000_000;

        Farmer::factory()->create(['points' => 2_000_000_000_000, 'is_pool_member' => true]);

        $batch = $this->service->createPayoutBatch($availableBalance);

        $this->assertNull($batch);
    }

    public function test_create_batch_returns_null_when_all_below_minimum(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 100_000_000_000_000]); // Very high

        Farmer::factory()->create(['points' => 10, 'is_pool_member' => true]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000);

        $this->assertNull($batch);
    }

    // ── submitBatch ──────────────────────────────────────

    public function test_submit_batch_fails_if_not_pending(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
    }

    public function test_submit_batch_marks_failed_if_no_payouts(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending']);

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
    }

    public function test_submit_batch_includes_pool_fee_in_additions(): void
    {
        config(['pool.target_puzzle_hash' => '0xpoolfee']);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 1000]);
        $farmer = Farmer::factory()->create();
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
            'amount' => 500,
        ]);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->with(\Mockery::on(function ($additions) {
                return count($additions) === 2 && $additions[0]['puzzle_hash'] === '0xpoolfee';
            }))
            ->once()
            ->andReturn(['transaction_id' => '0x...']);

        $result = $this->service->submitBatch($batch);

        $this->assertTrue($result);
    }

    public function test_submit_batch_success_updates_status(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        $farmer = Farmer::factory()->create();
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $txId = '0x' . str_repeat('cd', 32);
        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['transaction_id' => $txId]);

        $result = $this->service->submitBatch($batch);

        $this->assertTrue($result);
        $batch->refresh();
        $this->assertEquals('submitted', $batch->status);
        $this->assertEquals($txId, $batch->transaction_id);
    }

    public function test_submit_batch_marks_failed_on_rpc_error(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        $farmer = Farmer::factory()->create();
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['error' => 'Connection refused']);

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
    }

    public function test_submit_batch_marks_failed_on_exception(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        $farmer = Farmer::factory()->create();
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andThrow(new \Exception('Network timeout'));

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
        $this->assertStringContainsString('Network timeout', $batch->error_message);
    }

    // ── Points cleared only after successful submission ────────────────

    public function test_submit_batch_clears_farmer_points_on_success(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        $farmer = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $txId = '0x' . str_repeat('ee', 32);
        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['transaction_id' => $txId]);

        $result = $this->service->submitBatch($batch);

        $this->assertTrue($result);
        $farmer->refresh();
        $this->assertEquals(0, $farmer->points, 'Points should be cleared after successful submission');
    }

    public function test_submit_batch_preserves_points_on_rpc_error(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        $farmer = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['error' => 'Connection refused']);

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $farmer->refresh();
        $this->assertEquals(500, $farmer->points, 'Points should be preserved when submission fails');
    }

    public function test_submit_batch_preserves_points_on_exception(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        $farmer = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andThrow(new \Exception('Network timeout'));

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $farmer->refresh();
        $this->assertEquals(500, $farmer->points, 'Points should be preserved when submission throws exception');
    }

    // ── checkBatchConfirmation ──────────────────────────────────

    public function test_check_confirmation_returns_false_if_not_submitted(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending']);

        $result = $this->service->checkBatchConfirmation($batch);

        $this->assertFalse($result);
    }

    public function test_check_confirmation_returns_true_when_confirmed(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $this->mockWalletService
            ->shouldReceive('getTransaction')
            ->with($batch->transaction_id)
            ->once()
            ->andReturn(['confirmed' => true, 'confirmed_at_height' => 999_999]);

        $result = $this->service->checkBatchConfirmation($batch);

        $this->assertTrue($result);
        $batch->refresh();
        $this->assertEquals('confirmed', $batch->status);
        $this->assertEquals(999_999, $batch->confirmed_at_height);
    }

    public function test_check_confirmation_returns_false_when_not_yet_confirmed(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $this->mockWalletService
            ->shouldReceive('getTransaction')
            ->with($batch->transaction_id)
            ->once()
            ->andReturn(['confirmed' => false]);

        $result = $this->service->checkBatchConfirmation($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('submitted', $batch->status); // Unchanged
    }

    public function test_check_confirmation_handles_exception(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();

        $this->mockWalletService
            ->shouldReceive('getTransaction')
            ->with($batch->transaction_id)
            ->once()
            ->andThrow(new \Exception('RPC error'));

        $result = $this->service->checkBatchConfirmation($batch);

        $this->assertFalse($result);
    }

    // ── retryFailedBatch ──────────────────────────────────

    public function test_retry_failed_batch_resubmits_successfully(): void
    {
        $batch = PayoutBatch::factory()->create([
            'status' => 'failed',
            'attempts' => 0,
            'pool_fee_amount' => 0,
            'error_message' => 'Previous error',
        ]);
        $farmer = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'failed',
        ]);

        $txId = '0x' . str_repeat('ff', 32);
        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['transaction_id' => $txId]);

        $result = $this->service->retryFailedBatch($batch);

        $this->assertTrue($result);
        $batch->refresh();
        $this->assertEquals('submitted', $batch->status);
        $this->assertEquals(1, $batch->attempts);
        $this->assertEquals($txId, $batch->transaction_id);
    }

    public function test_retry_failed_batch_rejects_non_failed_batch(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending']);

        $result = $this->service->retryFailedBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('pending', $batch->status);
    }

    public function test_retry_failed_batch_rejects_max_attempts(): void
    {
        $batch = PayoutBatch::factory()->create([
            'status' => 'failed',
            'attempts' => 3,
        ]);

        $result = $this->service->retryFailedBatch($batch, 3);

        $this->assertFalse($result);
    }

    // ── submitBatch chunking ──────────────────────────────

    public function test_submit_batch_chunks_when_over_max_additions(): void
    {
        config(['pool.max_additions_per_tx' => 2]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);

        // Create 3 farmers/payouts — exceeds max_additions_per_tx of 2
        $farmers = [];
        for ($i = 0; $i < 3; $i++) {
            $farmer = Farmer::factory()->create(['points' => 100, 'is_pool_member' => true]);
            Payout::factory()->create([
                'batch_id' => $batch->id,
                'launcher_id' => $farmer->launcher_id,
                'status' => 'pending',
                'amount' => 1_000_000_000_000,
            ]);
            $farmers[] = $farmer;
        }

        $txId1 = '0x' . str_repeat('a1', 32);
        $txId2 = '0x' . str_repeat('a2', 32);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->twice()
            ->andReturn(
                ['transaction_id' => $txId1],
                ['transaction_id' => $txId2]
            );

        $result = $this->service->submitBatch($batch);

        $this->assertTrue($result);
        $batch->refresh();
        $this->assertEquals('submitted', $batch->status);
        $this->assertStringContainsString(',', $batch->transaction_id);
    }

    public function test_submit_batch_does_not_chunk_within_limit(): void
    {
        config(['pool.max_additions_per_tx' => 400]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);
        $farmer = Farmer::factory()->create(['points' => 100, 'is_pool_member' => true]);
        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $txId = '0x' . str_repeat('bb', 32);
        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once()
            ->andReturn(['transaction_id' => $txId]);

        $result = $this->service->submitBatch($batch);

        $this->assertTrue($result);
        $batch->refresh();
        $this->assertStringNotContainsString(',', $batch->transaction_id);
    }

    public function test_submit_batch_chunks_marks_failed_on_error_in_first_chunk(): void
    {
        config(['pool.max_additions_per_tx' => 2]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);

        for ($i = 0; $i < 3; $i++) {
            $farmer = Farmer::factory()->create(['points' => 100, 'is_pool_member' => true]);
            Payout::factory()->create([
                'batch_id' => $batch->id,
                'launcher_id' => $farmer->launcher_id,
                'status' => 'pending',
                'amount' => 1_000_000_000_000,
            ]);
        }

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->once() // Fails on first call
            ->andReturn(['error' => 'Wallet locked']);

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
        $this->assertStringContainsString('Chunk 1 of 2 failed: Wallet locked', $batch->error_message);
    }

    public function test_submit_batch_chunks_marks_failed_on_exception_in_second_chunk(): void
    {
        config(['pool.max_additions_per_tx' => 2]);

        $batch = PayoutBatch::factory()->create(['status' => 'pending', 'pool_fee_amount' => 0]);

        for ($i = 0; $i < 3; $i++) {
            $farmer = Farmer::factory()->create(['points' => 100, 'is_pool_member' => true]);
            Payout::factory()->create([
                'batch_id' => $batch->id,
                'launcher_id' => $farmer->launcher_id,
                'status' => 'pending',
                'amount' => 1_000_000_000_000,
            ]);
        }

        $txId1 = '0x' . str_repeat('a1', 32);

        $this->mockWalletService
            ->shouldReceive('sendTransactionMulti')
            ->twice()
            ->andReturnUsing(function () use (&$callCount, $txId1) {
                $callCount++;
                if ($callCount === 1) {
                    return ['transaction_id' => $txId1];
                }
                throw new \Exception('Network dropped');
            });

        $callCount = 0;

        $result = $this->service->submitBatch($batch);

        $this->assertFalse($result);
        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
        $this->assertStringContainsString('Network dropped', $batch->error_message);
    }

    // ── createPayoutBatch initializes attempts ──────────────────

    public function test_create_batch_initializes_attempts_to_zero(): void
    {
        config(['pool.fee' => 0, 'pool.min_payout_amount' => 0]);

        Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $batch = $this->service->createPayoutBatch(2_000_000_000_000);

        $this->assertNotNull($batch);
        $this->assertEquals(0, $batch->attempts);
    }
}
