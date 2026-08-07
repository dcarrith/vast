<?php

namespace App\Console\Commands;

use App\Events\LeaderboardUpdated;
use App\Events\PoolStatsUpdated;
use App\Models\Block;
use App\Models\Farmer;
use Carbon\CarbonInterface;
use Illuminate\Console\Command;

class BroadcastPoolStats extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'broadcast:pool-stats';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Broadcast pool stats and leaderboard updates to all connected clients';

    public function handle(): int
    {
        // Broadcast pool-wide stats
        event(new PoolStatsUpdated([
            'pool_space' => number_format(Farmer::sum('points') / 100, 2) . ' PiB',
            'farmers_online' => Farmer::where('is_pool_member', true)->count(),
            'time_since_block' => Block::latest()->first()
                ? now()->diffForHumans(Block::latest()->first()->created_at, CarbonInterface::DIFF_ABSOLUTE)
                : 'N/A',
        ]));

        // Broadcast leaderboard rankings (top 100)
        $rankings = Farmer::where('is_pool_member', true)
            ->orderByDesc('points')
            ->limit(100)
            ->get()
            ->map(fn(Farmer $farmer, int $key) => [
                'launcher_id' => $farmer->launcher_id,
                'points' => $farmer->points,
                'est_size_tib' => number_format($farmer->points / 100, 2),
                'profile_picture_url' => $farmer->profile_picture_url,
                'rank' => $key + 1,
            ])
            ->all();

        event(new LeaderboardUpdated($rankings));

        $this->info('Pool stats and leaderboard broadcast complete.');

        return self::SUCCESS;
    }
}
