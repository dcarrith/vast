<?php

namespace Tests\Unit;

use App\Models\PayoutBatch;
use App\Models\Payout;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayoutBatchTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_create_payout_batch(): void
    {
        $batch = PayoutBatch::factory()->create();

        $this->assertDatabaseHas('payout_batches', [
            'id' => $batch->id,
            'status' => 'pending',
        ]);
    }

    public function test_status_checkers_return_correct_values(): void
    {
        $pending = PayoutBatch::factory()->create(['status' => 'pending']);
        $submitted = PayoutBatch::factory()->submitted()->create();
        $confirmed = PayoutBatch::factory()->confirmed()->create();
        $failed = PayoutBatch::factory()->failed()->create();

        $this->assertTrue($pending->isPending());
        $this->assertFalse($pending->isSubmitted());
        $this->assertFalse($pending->isConfirmed());

        $this->assertFalse($submitted->isPending());
        $this->assertTrue($submitted->isSubmitted());
        $this->assertFalse($submitted->isConfirmed());

        $this->assertFalse($confirmed->isPending());
        $this->assertFalse($confirmed->isSubmitted());
        $this->assertTrue($confirmed->isConfirmed());

        $this->assertFalse($failed->isPending());
        $this->assertFalse($failed->isSubmitted());
        $this->assertFalse($failed->isConfirmed());
    }

    public function test_mark_submitted_updates_status_and_transaction_id(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending']);
        $txId = '0x' . str_repeat('ab', 32);

        $batch->markSubmitted($txId);

        $batch->refresh();
        $this->assertEquals('submitted', $batch->status);
        $this->assertEquals($txId, $batch->transaction_id);
    }

    public function test_mark_confirmed_updates_batch_and_payouts(): void
    {
        $batch = PayoutBatch::factory()->submitted()->create();
        $farmer = Farmer::factory()->create();

        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'submitted',
        ]);

        $batch->markConfirmed(1_234_567);

        $batch->refresh();
        $this->assertEquals('confirmed', $batch->status);
        $this->assertEquals(1_234_567, $batch->confirmed_at_height);

        // Individual payouts should also be confirmed
        $payout = $batch->payouts->first();
        $this->assertEquals('confirmed', $payout->status);
        $this->assertEquals(1_234_567, $payout->confirmed_at_height);
    }

    public function test_mark_failed_updates_batch_and_payouts(): void
    {
        $batch = PayoutBatch::factory()->create(['status' => 'pending']);
        $farmer = Farmer::factory()->create();

        Payout::factory()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'status' => 'pending',
        ]);

        $batch->markFailed('Wallet RPC error');

        $batch->refresh();
        $this->assertEquals('failed', $batch->status);
        $this->assertEquals('Wallet RPC error', $batch->error_message);

        $payout = $batch->payouts->first();
        $this->assertEquals('failed', $payout->status);
    }

    public function test_total_xch_accessor(): void
    {
        $batch = PayoutBatch::factory()->create([
            'total_amount' => 1_750_000_000_000, // 1.75 XCH
        ]);

        $this->assertEquals(1.75, $batch->total_xch);
    }

    public function test_pool_fee_xch_accessor(): void
    {
        $batch = PayoutBatch::factory()->create([
            'pool_fee_amount' => 17_500_000_000, // 0.0175 XCH
        ]);

        $this->assertEquals(0.0175, $batch->pool_fee_xch);
    }

    public function test_has_many_payouts_relationship(): void
    {
        $batch = PayoutBatch::factory()->create();
        $farmer1 = Farmer::factory()->create();
        $farmer2 = Farmer::factory()->create();

        Payout::factory()->create(['batch_id' => $batch->id, 'launcher_id' => $farmer1->launcher_id]);
        Payout::factory()->create(['batch_id' => $batch->id, 'launcher_id' => $farmer2->launcher_id]);

        $this->assertCount(2, $batch->payouts);
    }
}
