<?php

namespace Database\Seeders;

use App\Models\Farmer;
use App\Models\Partial;
use Illuminate\Database\Seeder;

class PartialSeeder extends Seeder
{
    public function run(): void
    {
        $farmers = Farmer::all();

        foreach ($farmers as $farmer) {
            // Generate partials for the last 24 hours
            for ($i = 0; $i < 24; $i++) {
                // Determine difficulty based on points (simulating hashrate)
                $difficulty = max(1, $farmer->points / 100);

                // Create partials for each hour
                $numPartials = rand(5, 15);
                for ($j = 0; $j < $numPartials; $j++) {
                    Partial::create([
                        'launcher_id' => $farmer->launcher_id,
                        'timestamp' => now()->subHours(24 - $i)->timestamp + rand(0, 3600),
                        'difficulty' => $difficulty,
                        'harvester_id' => '0x' . bin2hex(random_bytes(32)),
                    ]);
                }
            }
        }
    }
}
