<?php

namespace Tests\Feature;

use App\Events\LeaderboardUpdated;
use App\Events\PoolStatsUpdated;
use App\Models\Block;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class BroadcastPoolStatsCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_broadcasts_pool_stats_with_farmers(): void
    {
        Event::fake();

        Farmer::factory()->count(3)->create([
            'is_pool_member' => true,
            'points' => 500,
        ]);

        Block::factory()->create([
            'created_at' => now()->subMinutes(30),
        ]);

        $this->artisan('broadcast:pool-stats')
            ->expectsOutput('Pool stats and leaderboard broadcast complete.')
            ->assertExitCode(0);

        Event::assertDispatched(PoolStatsUpdated::class);
        Event::assertDispatched(LeaderboardUpdated::class);
    }

    public function test_broadcasts_pool_stats_with_no_blocks(): void
    {
        Event::fake();

        Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 100,
        ]);

        // No blocks in DB — should produce "N/A" for time_since_block

        $this->artisan('broadcast:pool-stats')
            ->expectsOutput('Pool stats and leaderboard broadcast complete.')
            ->assertExitCode(0);

        Event::assertDispatched(PoolStatsUpdated::class, function ($event) {
            return $event->stats['time_since_block'] === 'N/A';
        });
    }

    public function test_broadcasts_pool_stats_with_no_farmers(): void
    {
        Event::fake();

        // No farmers — should still broadcast successfully
        $this->artisan('broadcast:pool-stats')
            ->expectsOutput('Pool stats and leaderboard broadcast complete.')
            ->assertExitCode(0);

        Event::assertDispatched(PoolStatsUpdated::class);
        Event::assertDispatched(LeaderboardUpdated::class, function ($event) {
            return empty($event->rankings);
        });
    }

    public function test_leaderboard_ranks_top_farmers(): void
    {
        Event::fake();

        $highPoints = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 1000,
        ]);

        $lowPoints = Farmer::factory()->create([
            'is_pool_member' => true,
            'points' => 100,
        ]);

        $this->artisan('broadcast:pool-stats')->assertExitCode(0);

        Event::assertDispatched(LeaderboardUpdated::class, function ($event) use ($highPoints, $lowPoints) {
            if (count($event->rankings) !== 2) {
                return false;
            }
            // Higher points should be ranked first
            return $event->rankings[0]['launcher_id'] === $highPoints->launcher_id
                && $event->rankings[0]['rank'] === 1
                && $event->rankings[1]['launcher_id'] === $lowPoints->launcher_id
                && $event->rankings[1]['rank'] === 2;
        });
    }
}
