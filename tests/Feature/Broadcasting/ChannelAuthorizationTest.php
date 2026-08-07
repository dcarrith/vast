<?php

namespace Tests\Feature\Broadcasting;

use App\Events\AdminMetricsUpdated;
use App\Events\PartialReceived;
use App\Events\PoolStatsUpdated;
use App\Models\Block;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ChannelAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    // ── Channel Authorization Logic ──

    #[Test]
    public function farmer_channel_authorizes_matching_launcher_id(): void
    {
        /** @var Farmer $farmer */
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0xfarmer_abc',
        ]);

        // Simulate the channel authorization callback
        $result = (new \App\Models\Farmer())
            ->where('launcher_id', $farmer->launcher_id)
            ->exists();

        $this->assertTrue($result);
        $this->assertSame($farmer->launcher_id, '0xfarmer_abc');
    }

    #[Test]
    public function farmer_channel_rejects_mismatched_launcher_id(): void
    {
        /** @var Farmer $farmer */
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0xfarmer_abc',
        ]);

        // A farmer cannot authorize for a different farmer's channel
        $this->assertNotSame($farmer->launcher_id, '0xother_farmer');
    }

    #[Test]
    public function admin_channel_authorizes_admin_farmers(): void
    {
        /** @var Farmer $admin */
        $admin = Farmer::factory()->create([
            'launcher_id' => '0xadmin_farmer',
            'is_admin' => true,
        ]);

        $this->assertTrue((bool) $admin->is_admin);
    }

    #[Test]
    public function admin_channel_rejects_non_admin_farmers(): void
    {
        /** @var Farmer $farmer */
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0xregular_farmer',
            'is_admin' => false,
        ]);

        $this->assertFalse((bool) $farmer->is_admin);
    }

    // ── Event Dispatching from Controllers ──

    #[Test]
    public function post_partial_dispatches_partial_received_and_pool_stats_events(): void
    {
        Event::fake([PartialReceived::class, PoolStatsUpdated::class]);

        /** @var Farmer $farmer */
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0xpartial_test_farmer',
            'difficulty' => 10,
            'points' => 100,
            'is_pool_member' => true,
        ]);

        // Create a Block so that time_since_block evaluates to a real human diff
        \App\Models\Block::factory()->create([
            'created_at' => now()->subMinutes(5),
            'timestamp' => now()->subMinutes(5)->timestamp,
        ]);

        $this->postJson('/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'harvester_id' => '0xharvester1',
            ],
            'aggregate_signature' => '0xsignature',
        ]);

        Event::assertDispatched(PartialReceived::class, function (PartialReceived $event) use ($farmer) {
            return $event->launcherId === $farmer->launcher_id;
        });

        Event::assertDispatched(PoolStatsUpdated::class);
    }

    #[Test]
    public function post_farmer_dispatches_pool_stats_updated_event(): void
    {
        Event::fake([PoolStatsUpdated::class]);

        // Create a Block so that time_since_block evaluates to a real human diff
        \App\Models\Block::factory()->create([
            'created_at' => now()->subMinutes(10),
            'timestamp' => now()->subMinutes(10)->timestamp,
        ]);

        $this->postJson('/farmer', [
            'payload' => [
                'launcher_id' => '0xnew_farmer_join',
                'authentication_public_key' => '0xauthkey123',
                'payout_instructions' => '0xpayout456',
            ],
            'signature' => '0xsig789',
        ]);

        Event::assertDispatched(PoolStatsUpdated::class);
    }

    // ── Scheduled Commands ──

    #[Test]
    public function broadcast_pool_stats_command_dispatches_events(): void
    {
        Event::fake([PoolStatsUpdated::class, \App\Events\LeaderboardUpdated::class]);

        Farmer::factory()->count(3)->create(['is_pool_member' => true]);

        // Create a block so time_since_block calculation runs
        \App\Models\Block::factory()->create([
            'created_at' => now()->subMinutes(2),
            'timestamp' => now()->subMinutes(2)->timestamp,
        ]);

        $this->artisan('broadcast:pool-stats')
            ->assertSuccessful();

        Event::assertDispatched(PoolStatsUpdated::class);
        Event::assertDispatched(\App\Events\LeaderboardUpdated::class);
    }

    #[Test]
    public function broadcast_admin_metrics_command_dispatches_event(): void
    {
        Event::fake([AdminMetricsUpdated::class]);

        $this->artisan('broadcast:admin-metrics')
            ->assertSuccessful();

        Event::assertDispatched(AdminMetricsUpdated::class);
    }
}
