<?php

namespace Database\Seeders;

use App\Models\Block;
use App\Models\Farmer;
use Illuminate\Database\Seeder;

class BlockSeeder extends Seeder
{
    public function run(): void
    {
        $farmers = Farmer::where('is_pool_member', true)->get();

        if ($farmers->isEmpty()) {
            return;
        }

        // Generate 5 random block wins in the last week
        for ($i = 0; $i < 5; $i++) {
            $farmer = $farmers->random();
            Block::create([
                'height' => 1000000 + rand(1, 10000),
                'timestamp' => now()->subDays(rand(0, 7))->timestamp,
                'hash' => '0x' . bin2hex(random_bytes(32)),
                'farmer_puzzle_hash' => $farmer->p2_singleton_puzzle_hash,
                'pool_puzzle_hash' => '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                'amount' => 1750000000000, // 1.75 XCH
                'confirmed' => true,
            ]);
        }
    }
}
