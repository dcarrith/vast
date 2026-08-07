<?php

namespace Tests\Unit;

use App\Models\Farmer;
use App\Models\Payout;
use App\Models\PayoutBatch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayoutModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_payout_amount_xch_accessor(): void
    {
        $payout = new Payout(['amount' => 1_750_000_000_000]);
        $this->assertEquals(1.75, $payout->amount_xch);
    }

    public function test_payout_amount_xch_accessor_small_amount(): void
    {
        $payout = new Payout(['amount' => 1_000_000]);
        $this->assertEquals(0.000001, $payout->amount_xch);
    }

    public function test_payout_belongs_to_farmer(): void
    {
        $farmer = Farmer::factory()->create();
        $payout = Payout::create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 1000,
            'status' => 'pending',
        ]);

        $this->assertInstanceOf(Farmer::class, $payout->farmer);
        $this->assertEquals($farmer->launcher_id, $payout->farmer->launcher_id);
    }

    public function test_payout_belongs_to_batch(): void
    {
        $farmer = Farmer::factory()->create();
        $batch = PayoutBatch::create([
            'total_amount' => 10000,
            'pool_fee_amount' => 100,
            'farmer_count' => 1,
            'status' => 'pending',
        ]);

        $payout = Payout::create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 9900,
            'status' => 'pending',
        ]);

        $this->assertInstanceOf(PayoutBatch::class, $payout->batch);
        $this->assertEquals($batch->id, $payout->batch->id);
    }

    public function test_payout_casts(): void
    {
        $farmer = Farmer::factory()->create();
        $payout = Payout::create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 5000,
            'confirmed_at_height' => 100000,
            'status' => 'confirmed',
        ]);

        $this->assertIsInt($payout->amount);
        $this->assertIsInt($payout->confirmed_at_height);
    }
}
