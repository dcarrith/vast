<?php

namespace Tests\Unit\Events;

use App\Events\PoolStatsUpdated;
use Tests\TestCase;

class PoolStatsUpdatedTest extends TestCase
{
    public function test_pool_updated_event_has_correct_data(): void
    {
        $stats = [
            'pool_space' => '100 PiB',
            'farmers_online' => 50,
            'time_since_block' => 'N/A',
        ];

        $event = new PoolStatsUpdated($stats);

        $this->assertEquals($stats, $event->stats);
        $this->assertEquals(['pool'], array_map(fn($channel) => $channel->name, $event->broadcastOn()));
    }
}
