<?php

namespace Tests\Feature;

use App\Models\Farmer;
use App\Models\Payout;
use App\Models\PayoutBatch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPayoutsTest extends TestCase
{
    use RefreshDatabase;

    // ── Auth Guard ──────────────────────────────────────────

    public function test_payouts_page_requires_admin(): void
    {
        $farmer = Farmer::factory()->create(['is_admin' => false]);

        $this->actingAs($farmer)
            ->get(route('admin.payouts'))
            ->assertStatus(403);
    }

    public function test_payouts_page_renders_for_admin(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get(route('admin.payouts'))
            ->assertOk()
            ->assertInertia(
                fn($page) => $page
                    ->component('Admin/Payouts')
                    ->has('stats')
                    ->has('batches')
            );
    }

    // ── Stats & Data ────────────────────────────────────────

    public function test_payouts_page_includes_stats_and_batches(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $farmer = Farmer::factory()->create();

        $batch = PayoutBatch::factory()->confirmed()->create([
            'total_amount' => 2_000_000_000_000,
            'pool_fee_amount' => 20_000_000_000,
            'farmer_count' => 1,
        ]);

        Payout::factory()->confirmed()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
            'amount' => 1_980_000_000_000,
        ]);

        $this->actingAs($admin)
            ->get(route('admin.payouts'))
            ->assertOk()
            ->assertInertia(
                fn($page) => $page
                    ->component('Admin/Payouts')
                    ->where('stats.total_distributed_xch', fn($v) => abs($v - 2.0) < 0.000001)
                    ->where('stats.total_fees_xch', fn($v) => abs($v - 0.02) < 0.000001)
                    ->where('stats.total_batches', 1)
                    ->where('stats.unique_farmers', 1)
                    ->has('dailyVolume')
                    ->has('statusBreakdown')
                    ->has('dailyFees')
                    ->has('topFarmers')
                    ->has('batches.data', 1)
            );
    }

    // ── Status Filter ───────────────────────────────────────

    public function test_payouts_page_filters_by_status(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);

        PayoutBatch::factory()->confirmed()->create();
        PayoutBatch::factory()->create(); // pending
        PayoutBatch::factory()->failed()->create();

        $this->actingAs($admin)
            ->get(route('admin.payouts', ['status' => 'confirmed']))
            ->assertOk()
            ->assertInertia(
                fn($page) => $page
                    ->has('batches.data', 1)
                    ->where('statusFilter', 'confirmed')
            );
    }

    // ── Batch Detail ────────────────────────────────────────

    public function test_payout_batch_detail_renders(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $farmer = Farmer::factory()->create();

        $batch = PayoutBatch::factory()->confirmed()->create([
            'farmer_count' => 1,
        ]);

        Payout::factory()->confirmed()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
        ]);

        $this->actingAs($admin)
            ->get(route('admin.payouts.batch', $batch))
            ->assertOk()
            ->assertInertia(
                fn($page) => $page
                    ->component('Admin/PayoutBatch')
                    ->where('batch.id', $batch->id)
                    ->has('payouts', 1)
                    ->has('distribution')
            );
    }

    public function test_payout_batch_detail_includes_farmer_payouts(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $farmers = Farmer::factory()->count(3)->create();

        $batch = PayoutBatch::factory()->confirmed()->create([
            'farmer_count' => 3,
        ]);

        foreach ($farmers as $farmer) {
            Payout::factory()->confirmed()->create([
                'batch_id' => $batch->id,
                'launcher_id' => $farmer->launcher_id,
            ]);
        }

        $this->actingAs($admin)
            ->get(route('admin.payouts.batch', $batch))
            ->assertOk()
            ->assertInertia(
                fn($page) => $page
                    ->has('payouts', 3)
                    ->has('payouts.0.launcher_id')
                    ->has('payouts.0.amount_xch')
                    ->has('payouts.0.amount_mojos')
            );
    }

    public function test_payout_batch_detail_404_for_invalid_id(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get(route('admin.payouts.batch', 999999))
            ->assertNotFound();
    }

    // ── CSV Export ───────────────────────────────────────────

    public function test_payout_export_returns_csv(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $farmer = Farmer::factory()->create();

        $batch = PayoutBatch::factory()->confirmed()->create();
        Payout::factory()->confirmed()->create([
            'batch_id' => $batch->id,
            'launcher_id' => $farmer->launcher_id,
        ]);

        $response = $this->actingAs($admin)
            ->get(route('admin.payouts.export'));

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=utf-8');
        $response->assertDownload();
    }

    public function test_payout_export_filters_by_status(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $farmer = Farmer::factory()->create();

        $confirmed = PayoutBatch::factory()->confirmed()->create();
        $pending = PayoutBatch::factory()->create();

        Payout::factory()->confirmed()->create([
            'batch_id' => $confirmed->id,
            'launcher_id' => $farmer->launcher_id,
        ]);
        Payout::factory()->create([
            'batch_id' => $pending->id,
            'launcher_id' => $farmer->launcher_id,
        ]);

        $response = $this->actingAs($admin)
            ->get(route('admin.payouts.export', ['status' => 'confirmed']));

        $response->assertOk();
        $content = $response->streamedContent();
        $lines = explode("\n", trim($content));
        // Header + 1 confirmed payout
        $this->assertCount(2, $lines);
    }
}
