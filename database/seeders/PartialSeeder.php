<?php

namespace Database\Seeders;

use App\Models\Farmer;
use App\Models\Partial;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PartialSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        Partial::truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        $farmers = Farmer::all();

        $statuses = [
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'ok',
            'duplicate',
            'invalid',
            'stale',
            'reverted'
        ];

        foreach ($farmers as $farmer) {
            // Generate 1-20 consistent harvester IDs per farmer, scaled by size
            $numHarvesters = max(1, min(20, (int) ceil($farmer->points / 10000)));
            $harvesterIds = [];
            $plotKeys = [];
            for ($h = 0; $h < $numHarvesters; $h++) {
                $harvesterIds[] = '0x' . bin2hex(random_bytes(32));
                $plotKeys[] = '0x' . bin2hex(random_bytes(48));
            }

            // Generate partials for the last 24 hours
            for ($i = 0; $i < 24; $i++) {
                // Determine difficulty based on points (simulating hashrate)
                $difficulty = max(1, $farmer->points / 100);

                // Create partials for each hour
                $numPartials = rand(5, 15);
                for ($j = 0; $j < $numPartials; $j++) {
                    $status = $statuses[array_rand($statuses)];
                    $harvesterIdx = array_rand($harvesterIds);
                    $timeTaken = round(mt_rand(100, 25000) / 1000, 3);

                    // Points: only awarded for 'ok' status, and equal to difficulty (matches postPartial logic)
                    $points = $status === 'ok' ? (int) $difficulty : 0;

                    // Mix Chia 3.0 PoS2 (CHIP-0048) and legacy PoS1 plots
                    $isPos2 = ($harvesterIdx % 3) !== 0; // ~67% PoS2 adoption
                    $posVersion = $isPos2 ? 1 : 0;
                    $plotSize = $isPos2 ? 28 : 32;
                    $plotStrength = $isPos2 ? [2, 2, 3, 4, 6][array_rand([2, 2, 3, 4, 6])] : null;
                    $plotIndex = $isPos2 ? rand(0, 4095) : null;
                    $metaGroup = $isPos2 ? ($harvesterIdx % 256) : null;
                    $protocolVersion = $isPos2 ? 2 : 1;

                    Partial::create([
                        'launcher_id' => $farmer->launcher_id,
                        'timestamp' => now()->subHours(24 - $i)->timestamp + rand(0, 3600),
                        'difficulty' => $difficulty,
                        'harvester_id' => $harvesterIds[$harvesterIdx],
                        'status' => $status,
                        'points' => $points,
                        'plot_public_key' => $plotKeys[$harvesterIdx],
                        'signage_point' => '0x' . bin2hex(random_bytes(32)),
                        'time_taken' => $timeTaken,
                        'pos_version' => $posVersion,
                        'plot_size' => $plotSize,
                        'plot_strength' => $plotStrength,
                        'plot_index' => $plotIndex,
                        'meta_group' => $metaGroup,
                        'protocol_version' => $protocolVersion,
                    ]);
                }
            }
        }
    }
}
