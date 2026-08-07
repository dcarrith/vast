<?php

namespace Tests\Unit\Events;

use App\Events\AdminMetricsUpdated;
use App\Events\FarmerStatsUpdated;
use App\Events\LeaderboardUpdated;
use App\Events\NewBlockFound;
use App\Events\PartialReceived;
use App\Events\PayoutProcessed;
use App\Events\PoolStatsUpdated;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class BroadcastEventsTest extends TestCase
{
    // ── Public channel events ──

    #[Test]
    public function pool_stats_updated_broadcasts_on_public_pool_channel(): void
    {
        $stats = ['pool_space' => '1.23 PiB', 'farmers_online' => 42];
        $event = new PoolStatsUpdated($stats);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(Channel::class, $channels[0]);
        $this->assertSame('pool', $channels[0]->name);

        $this->assertSame($stats, $event->broadcastWith());
    }

    #[Test]
    public function new_block_found_broadcasts_on_public_pool_channel(): void
    {
        $block = ['height' => 100000, 'finder' => 'Pool', 'reward' => '1.75 XCH'];
        $event = new NewBlockFound($block);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(Channel::class, $channels[0]);
        $this->assertSame('pool', $channels[0]->name);

        $this->assertSame($block, $event->broadcastWith());
    }

    #[Test]
    public function leaderboard_updated_broadcasts_on_public_pool_channel(): void
    {
        $rankings = [['launcher_id' => '0xabc', 'points' => 1000, 'rank' => 1]];
        $event = new LeaderboardUpdated($rankings);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(Channel::class, $channels[0]);
        $this->assertSame('pool', $channels[0]->name);

        $this->assertSame(['rankings' => $rankings], $event->broadcastWith());
    }

    // ── Private farmer channel events ──

    #[Test]
    public function partial_received_broadcasts_on_private_farmer_channel(): void
    {
        $launcherId = '0xabc123';
        $partial = ['id' => 1, 'difficulty' => 10, 'points' => 10];
        $event = new PartialReceived($launcherId, $partial);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(PrivateChannel::class, $channels[0]);
        $this->assertSame("private-farmer.{$launcherId}", $channels[0]->name);

        $this->assertSame($partial, $event->broadcastWith());
    }

    #[Test]
    public function farmer_stats_updated_broadcasts_on_private_farmer_channel(): void
    {
        $launcherId = '0xdef456';
        $stats = ['points' => 500, 'est_size' => '5 TiB'];
        $event = new FarmerStatsUpdated($launcherId, $stats);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(PrivateChannel::class, $channels[0]);
        $this->assertSame("private-farmer.{$launcherId}", $channels[0]->name);

        $this->assertSame($stats, $event->broadcastWith());
    }

    #[Test]
    public function payout_processed_broadcasts_on_private_farmer_channel(): void
    {
        $launcherId = '0xghi789';
        $payout = ['amount' => '0.5 XCH', 'tx_id' => '0xtx123'];
        $event = new PayoutProcessed($launcherId, $payout);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(PrivateChannel::class, $channels[0]);
        $this->assertSame("private-farmer.{$launcherId}", $channels[0]->name);

        $this->assertSame($payout, $event->broadcastWith());
    }

    // ── Private admin channel event ──

    #[Test]
    public function admin_metrics_updated_broadcasts_on_private_admin_channel(): void
    {
        $metrics = ['pool_revenue' => ['total_fee_xch' => 10], 'farmer_growth' => ['active' => 42]];
        $event = new AdminMetricsUpdated($metrics);

        $channels = $event->broadcastOn();
        $this->assertCount(1, $channels);
        $this->assertInstanceOf(PrivateChannel::class, $channels[0]);
        $this->assertSame('private-admin', $channels[0]->name);

        $this->assertSame($metrics, $event->broadcastWith());
    }

    // ── ShouldBroadcast interface ──

    #[Test]
    #[DataProvider('eventClassProvider')]
    public function all_events_implement_should_broadcast(string $eventClass): void
    {
        $reflection = new \ReflectionClass($eventClass);
        $this->assertTrue(
            $reflection->implementsInterface(\Illuminate\Contracts\Broadcasting\ShouldBroadcast::class),
            "{$eventClass} must implement ShouldBroadcast"
        );
    }

    /**
     * @return array<string, array{0: class-string}>
     */
    public static function eventClassProvider(): array
    {
        return [
            'PoolStatsUpdated' => [PoolStatsUpdated::class],
            'NewBlockFound' => [NewBlockFound::class],
            'LeaderboardUpdated' => [LeaderboardUpdated::class],
            'PartialReceived' => [PartialReceived::class],
            'FarmerStatsUpdated' => [FarmerStatsUpdated::class],
            'PayoutProcessed' => [PayoutProcessed::class],
            'AdminMetricsUpdated' => [AdminMetricsUpdated::class],
        ];
    }
}
