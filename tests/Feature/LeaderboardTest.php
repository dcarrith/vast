<?php

namespace Tests\Feature;

use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LeaderboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_leaderboard_requires_authentication(): void
    {
        $response = $this->get('/leaderboard');

        $response->assertRedirect('/login');
    }

    public function test_leaderboard_loads_for_authenticated_farmer(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)->get('/leaderboard');

        $response->assertOk();
        $response->assertInertia(fn($page) => $page->component('Leaderboard'));
    }

    public function test_leaderboard_paginates_at_25_per_page(): void
    {
        // Create 30 pool-member farmers
        Farmer::factory()->count(30)->create(['is_pool_member' => true, 'points' => 100]);

        $farmer = Farmer::first();
        $response = $this->actingAs($farmer)->get('/leaderboard');

        $response->assertOk();
        $response->assertInertia(
            fn($page) => $page
                ->component('Leaderboard')
                ->has('farmers.data', 25)
                ->where('farmers.last_page', 2)
        );
    }

    public function test_leaderboard_orders_by_points_descending(): void
    {
        $low = Farmer::factory()->create(['points' => 100, 'is_pool_member' => true]);
        $high = Farmer::factory()->create(['points' => 9999, 'is_pool_member' => true]);
        $mid = Farmer::factory()->create(['points' => 500, 'is_pool_member' => true]);

        $response = $this->actingAs($low)->get('/leaderboard');

        $response->assertOk();
        $response->assertInertia(
            fn($page) => $page
                ->component('Leaderboard')
                ->where('farmers.data.0.launcher_id', $high->launcher_id)
                ->where('farmers.data.1.launcher_id', $mid->launcher_id)
                ->where('farmers.data.2.launcher_id', $low->launcher_id)
        );
    }
}
