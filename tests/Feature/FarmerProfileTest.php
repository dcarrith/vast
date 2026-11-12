<?php

namespace Tests\Feature;

use App\Models\Block;
use App\Models\Farmer;
use App\Models\Partial;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FarmerProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_farmer_profile_page_loads(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 1000,
            'difficulty' => 10,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('FarmerProfile')
                ->has('farmer')
                ->has('stats')
                ->has('partials24h')
                ->has('partialsChart')
                ->has('harvesters')
                ->has('blocks')
                ->has('luckAnalytics')
        );
    }

    public function test_farmer_profile_with_partials_data(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 500,
            'difficulty' => 5,
        ]);

        // Create recent partials (within 24h)
        Partial::factory()->count(3)->create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => now()->subHours(2)->timestamp,
            'harvester_id' => '0xharvester123abc',
            'difficulty' => 5,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->where('farmer.launcher_id', $farmer->launcher_id)
                ->has('stats.partials_24h')
                ->has('stats.total_blocks')
                ->has('stats.est_size_tib')
                ->has('stats.avg_effort')
        );
    }

    public function test_farmer_profile_with_blocks_data(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 2000,
            'difficulty' => 10,
        ]);

        // Blocks link via farmer_puzzle_hash <-> p2_singleton_puzzle_hash
        Block::factory()->count(2)->create([
            'farmer_puzzle_hash' => $farmer->p2_singleton_puzzle_hash,
            'timestamp' => now()->subDays(3)->timestamp,
            'amount' => 1_750_000_000_000,
            'confirmed' => true,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->has('blocks', 2)
                ->has('luckAnalytics')
                ->has('luckAnalytics.cumulative_luck')
                ->has('luckAnalytics.streaks')
                ->has('luckAnalytics.effort_distribution')
                ->has('luckAnalytics.win_cadence')
        );
    }

    public function test_farmer_profile_not_found_returns_404(): void
    {
        $response = $this->get('/farmer/0xnonexistent_launcher_id');

        $response->assertStatus(404);
    }

    public function test_farmer_profile_non_pool_member_returns_404(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => false,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(404);
    }

    public function test_farmer_profile_harvester_data(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 1000,
            'difficulty' => 10,
        ]);

        // Create partials with harvester_id (for harvester aggregation)
        Partial::factory()->count(5)->create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => now()->subHours(1)->timestamp,
            'harvester_id' => '0xharvester_abc123',
            'difficulty' => 10,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->has('harvesters', 1) // 1 unique harvester
                ->has('harvesters.0.harvester_id')
                ->has('harvesters.0.partial_count')
                ->has('harvesters.0.proof_time_sparkline')
        );
    }

    public function test_farmer_profile_empty_data(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 0,
            'difficulty' => 1,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('FarmerProfile')
                ->where('stats.partials_24h', 0)
                ->where('stats.total_blocks', 0)
        );
    }

    public function test_farmer_profile_stats_structure(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 1500,
            'difficulty' => 15,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->has('stats.total_partials')
                ->has('stats.partials_24h')
                ->has('stats.total_blocks')
                ->has('stats.est_size_tib')
                ->has('stats.avg_effort')
                ->has('stats.current_effort')
                ->has('stats.etw_days')
                ->has('stats.member_since')
                ->has('stats.luck_score')
                ->has('stats.avg_win_time_days')
                ->has('stats.pos2_partials_24h')
                ->has('stats.pos1_partials_24h')
                ->has('stats.pos2_share_pct')
        );
    }

    public function test_farmer_profile_exposes_pos2_partial_and_harvester_metrics(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 2000,
            'difficulty' => 20,
            'protocol_version' => 2,
        ]);

        Partial::factory()->pos2(strength: 4, plotIndex: 77, metaGroup: 5)->count(2)->create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => now()->subHour()->timestamp,
            'harvester_id' => '0xharvester_pos2',
            'difficulty' => 20,
        ]);

        $response = $this->get("/farmer/{$farmer->launcher_id}");

        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->where('farmer.protocol_version', 2)
                ->where('stats.pos2_partials_24h', 2)
                ->where('stats.pos2_share_pct', 100)
                ->where('stats.avg_plot_strength', 4)
                ->where('partials24h.0.pos_version', 1)
                ->where('partials24h.0.plot_format', 'PoS2')
                ->where('partials24h.0.plot_size', 28)
                ->where('partials24h.0.plot_strength', 4)
                ->where('partials24h.0.plot_index', 77)
                ->where('partials24h.0.meta_group', 5)
                ->where('harvesters.0.plot_format', 'PoS2')
                ->where('harvesters.0.avg_strength', 4)
        );
    }
}
