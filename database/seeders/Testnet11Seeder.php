<?php

namespace Database\Seeders;

use App\Models\Block;
use App\Models\Farmer;
use App\Models\Partial;
use App\Models\Payout;
use App\Models\PayoutBatch;
use App\Models\User;
use Illuminate\Database\Seeder;

class Testnet11Seeder extends Seeder
{
    public function run(): void
    {
        \Illuminate\Support\Facades\Schema::disableForeignKeyConstraints();
        Farmer::truncate();
        Partial::truncate();
        Block::truncate();
        Payout::truncate();
        PayoutBatch::truncate();
        \App\Models\PoolStat::truncate();
        \Illuminate\Support\Facades\Schema::enableForeignKeyConstraints();
        // ──────────────────────────────────────────────────────────────
        // 1. Create "Hero" Farmer — the testable login account
        // ──────────────────────────────────────────────────────────────
        $heroLauncherId = '0x1111111111111111111111111111111111111111111111111111111111111111';
        $heroPuzzleHash = '0xaabbccddaabbccddaabbccddaabbccddaabbccddaabbccddaabbccddaabbccdd';

        $hero = Farmer::firstOrCreate(
            ['launcher_id' => $heroLauncherId],
            [
                'p2_singleton_puzzle_hash' => $heroPuzzleHash,
                'delay_time' => 0,
                'delay_puzzle_hash' => '0x' . bin2hex(random_bytes(32)),
                'authentication_public_key' => '0x' . bin2hex(random_bytes(48)),
                'payout_instructions' => '0x' . bin2hex(random_bytes(32)),
                'points' => 125000,
                'difficulty' => 18,
                'is_pool_member' => true,
                'protocol_version' => 2,
                'is_admin' => true,
                'email' => 'admin@vast.farm',
                'password' => 'password', // Auto-hashed by Farmer model cast
                'payout_frequency' => 'DAILY',
                'min_payout' => 0.01,
            ]
        );

        // ──────────────────────────────────────────────────────────────
        // 1b. Create Admin User for Laravel Breeze login
        // ──────────────────────────────────────────────────────────────
        User::firstOrCreate(
            ['email' => 'admin@vast.farm'],
            [
                'name' => 'Pool Admin',
                'password' => 'password', // Auto-hashed by User model cast
                'email_verified_at' => now(),
            ]
        );

        // ──────────────────────────────────────────────────────────────
        // 2. Create 30 diverse farmers with varying farm sizes
        //    Each gets a unique set of harvesters (1-20 per farmer)
        // ──────────────────────────────────────────────────────────────
        $farmerProfiles = [
            // Whales (3) — 15-20 harvesters
            ['points' => 500000, 'difficulty' => 40, 'harvesters' => 20],
            ['points' => 350000, 'difficulty' => 30, 'harvesters' => 17],
            ['points' => 250000, 'difficulty' => 25, 'harvesters' => 15],
            // Large (4) — 8-12 harvesters
            ['points' => 180000, 'difficulty' => 20, 'harvesters' => 12],
            ['points' => 150000, 'difficulty' => 18, 'harvesters' => 10],
            ['points' => 120000, 'difficulty' => 16, 'harvesters' => 9],
            ['points' => 100000, 'difficulty' => 14, 'harvesters' => 8],
            // Medium (8) — 4-7 harvesters
            ['points' => 80000, 'difficulty' => 12, 'harvesters' => 7],
            ['points' => 65000, 'difficulty' => 10, 'harvesters' => 6],
            ['points' => 50000, 'difficulty' => 8, 'harvesters' => 6],
            ['points' => 42000, 'difficulty' => 7, 'harvesters' => 5],
            ['points' => 35000, 'difficulty' => 6, 'harvesters' => 5],
            ['points' => 28000, 'difficulty' => 5, 'harvesters' => 4],
            ['points' => 22000, 'difficulty' => 5, 'harvesters' => 4],
            ['points' => 18000, 'difficulty' => 4, 'harvesters' => 4],
            // Small (8) — 2-3 harvesters
            ['points' => 14000, 'difficulty' => 3, 'harvesters' => 3],
            ['points' => 11000, 'difficulty' => 3, 'harvesters' => 3],
            ['points' => 8000, 'difficulty' => 2, 'harvesters' => 3],
            ['points' => 6000, 'difficulty' => 2, 'harvesters' => 2],
            ['points' => 4500, 'difficulty' => 1, 'harvesters' => 2],
            ['points' => 3500, 'difficulty' => 1, 'harvesters' => 2],
            ['points' => 2500, 'difficulty' => 1, 'harvesters' => 2],
            ['points' => 2000, 'difficulty' => 1, 'harvesters' => 2],
            // Micro (7) — 1 harvester
            ['points' => 1500, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 1000, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 800, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 500, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 350, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 200, 'difficulty' => 1, 'harvesters' => 1],
            ['points' => 100, 'difficulty' => 1, 'harvesters' => 1],
        ];

        $allFarmers = collect([['farmer' => $hero, 'harvesters' => 10, 'profile' => ['points' => 125000, 'difficulty' => 18]]]);

        foreach ($farmerProfiles as $profile) {
            $farmer = Farmer::create([
                'launcher_id' => '0x' . bin2hex(random_bytes(32)),
                'p2_singleton_puzzle_hash' => '0x' . bin2hex(random_bytes(32)),
                'delay_time' => 0,
                'delay_puzzle_hash' => '0x' . bin2hex(random_bytes(32)),
                'authentication_public_key' => '0x' . bin2hex(random_bytes(48)),
                'payout_instructions' => '0x' . bin2hex(random_bytes(32)),
                'points' => $profile['points'],
                'difficulty' => $profile['difficulty'],
                'is_pool_member' => true,
            ]);
            $allFarmers->push([
                'farmer' => $farmer,
                'harvesters' => $profile['harvesters'],
                'profile' => $profile,
            ]);
        }

        $this->command->info("Created {$allFarmers->count()} farmers");

        // ──────────────────────────────────────────────────────────────
        // 3. Pre-generate harvester IDs for each farmer
        //    (consistent IDs so the harvester tab shows distinct machines)
        // ──────────────────────────────────────────────────────────────
        $farmerHarvesterIds = [];
        foreach ($allFarmers as $entry) {
            $farmer = $entry['farmer'];
            $numHarvesters = $entry['harvesters'];
            $ids = [];
            for ($h = 0; $h < $numHarvesters; $h++) {
                $ids[] = '0x' . bin2hex(random_bytes(32));
            }
            $farmerHarvesterIds[$farmer->launcher_id] = $ids;
        }

        // ──────────────────────────────────────────────────────────────
        // 4. GENERATE REALISTIC 30-DAY DATA (Blocks, Partials, Payouts)
        //    Using Chia Sub-slots (10m), Signage Points (9s), and 
        //    Block target (~18.75s) / Tx Block (52s) mechanics.
        // ──────────────────────────────────────────────────────────────
        $this->command->info("Generating 30 days of realistic history...");

        $days = 30;
        $subSlotsPerDay = 144; // 144 * 10m = 24h
        $totalSubSlots = $days * $subSlotsPerDay;
        $blocksPerSubSlotTarget = 32;

        $now = now();
        $startDate = $now->copy()->subDays($days);

        $baseNetworkSpace = 30; // EB 

        // Setup batches
        $partialsBatch = [];
        $blocksBatch = [];
        $payoutsBatch = [];
        $payoutBatchesBatch = [];
        $batchSize = 1000;

        $totalPartialsSeeded = 0;
        $totalBlocksSeeded = 0;

        $currentHeight = 3400000;

        // Weight farmers by points for block assignment
        $totalPoints = $allFarmers->sum(fn($e) => $e['farmer']->points);
        $farmerWeights = $allFarmers->map(fn($e) => [
            'farmer' => $e['farmer'],
            'weight' => $e['farmer']->points / $totalPoints,
        ]);

        for ($day = 0; $day < $days; $day++) {
            // Adjust difficulty slightly every 24h (4608 blocks)
            $dayDifficultyJitter = mt_rand(90, 110) / 100;

            // Generate a PoolStat record for this day
            $statDate = $startDate->copy()->addDays($day);
            \App\Models\PoolStat::create([
                'netspace' => ($baseNetworkSpace * pow(1024, 6)) * $dayDifficultyJitter,
                'pool_space' => $totalPoints, // Use pre-calculated pool space
                'difficulty' => (int) (4000 * $dayDifficultyJitter),
                'etw' => mt_rand(5, 15) + (mt_rand(0, 99) / 100), // Random ETW 5-15 days
                'created_at' => $statDate,
                'updated_at' => $statDate,
            ]);

            // For blocks & payouts
            $dailyBlocksWon = 0;
            $payoutDate = $startDate->copy()->addDays($day)->addHours(12); // Payouts usually run mid-day

            for ($slot = 0; $slot < $subSlotsPerDay; $slot++) {
                $subSlotStart = $startDate->copy()->addDays($day)->addMinutes($slot * 10);

                // 1. GENERATE BLOCKS FOR THIS SUBSLOT
                // Our pool finds a predictable subset of the 32 blocks/slot
                // ~ 4608 daily blocks globally -> maybe our pool size gets 1-2 blocks per 10m
                $poolSlotBlocks = mt_rand(1, 100) > 60 ? mt_rand(0, 2) : 0;
                if ($poolSlotBlocks > 0) {
                    for ($b = 0; $b < $poolSlotBlocks; $b++) {
                        $currentHeight++;
                        $dailyBlocksWon++;
                        $blockTime = $subSlotStart->copy()->addSeconds(mt_rand(0, 599));

                        // Select winner
                        $roll = mt_rand() / mt_getrandmax();
                        $cumulative = 0;
                        $winner = $allFarmers->first()['farmer'];
                        foreach ($farmerWeights as $w) {
                            $cumulative += $w['weight'];
                            if ($roll <= $cumulative) {
                                $winner = $w['farmer'];
                                break;
                            }
                        }

                        $blocksBatch[] = [
                            'height' => $currentHeight,
                            'hash' => '0x' . bin2hex(random_bytes(16)) . sprintf('%032x', mt_rand()),
                            'farmer_puzzle_hash' => $winner->p2_singleton_puzzle_hash,
                            'pool_puzzle_hash' => '0xPOOL' . str_pad('0', 60, '0'),
                            'amount' => 1750000000000, // 1.75 XCH (transaction block assumed for simplicity in pool UX)
                            'timestamp' => $blockTime->timestamp,
                            'confirmed' => true,
                            'created_at' => $blockTime,
                            'updated_at' => $blockTime,
                        ];

                        if (count($blocksBatch) >= $batchSize) {
                            Block::insert($blocksBatch);
                            $totalBlocksSeeded += count($blocksBatch);
                            $blocksBatch = [];
                        }
                    }
                }

                // 2. GENERATE PARTIALS FOR THIS SUBSLOT
                // Only generate partials heavily for the last 2 days to save DB space and seeding time,
                // but still generate sparse partials for older days to populate charts.
                $isRecent = $day >= ($days - 2);
                $isHeroOrWhale = false;

                foreach ($allFarmers as $entry) {
                    $farmer = $entry['farmer'];
                    $harvesterIds = $farmerHarvesterIds[$farmer->launcher_id];
                    $isHero = $farmer->launcher_id === $heroLauncherId;
                    $isWhale = $farmer->points >= 250000;

                    // Sparsify older partials to keep seed fast, but keep whales/hero active
                    if (!$isRecent && !$isHero && !$isWhale && mt_rand(1, 100) > 10)
                        continue;

                    // Expected partials per sub-slot based on farm size vs difficulty
                    $sizeMultiplier = min(1.0, $farmer->points / 100000);
                    $expectedPartials = $isRecent ? max(1, (int) (15 * $sizeMultiplier * $dayDifficultyJitter)) : 1;

                    // Add standard variance
                    $actualPartials = max(0, $expectedPartials + mt_rand(-2, 2));

                    for ($p = 0; $p < $actualPartials; $p++) {
                        // Distribute across the 64 signage points (~9s segments)
                        $spIndex = mt_rand(0, 63);
                        $partialTime = $subSlotStart->copy()->addSeconds((int) ($spIndex * 9.375) + mt_rand(0, 2)); // Add jitter

                        $selectedHarvester = $harvesterIds[array_rand($harvesterIds)];

                        // Small variations in partial difficulty for realism
                        $diffJitter = mt_rand(90, 110) / 100;
                        $partialDifficulty = max(1, (int) ($farmer->difficulty * $diffJitter));

                        $status = mt_rand(1, 100) > 95 && $isRecent ? (mt_rand(0, 1) ? 'stale' : 'invalid') : 'ok';
                        $points = $status === 'ok' ? $partialDifficulty : 0;

                        // Chia 3.0 PoS2 (CHIP-0048) vs PoS1 plot distribution
                        $isPos2 = (crc32($selectedHarvester) % 3) !== 0;
                        $posVersion = $isPos2 ? 1 : 0;
                        $plotSize = $isPos2 ? 28 : 32;
                        $plotStrength = $isPos2 ? [2, 2, 3, 4][abs(crc32($selectedHarvester)) % 4] : null;
                        $plotIndex = $isPos2 ? mt_rand(0, 4095) : null;
                        $metaGroup = $isPos2 ? (abs(crc32($selectedHarvester)) % 16) : null;
                        $protocolVersion = $isPos2 ? 2 : 1;

                        $partialsBatch[] = [
                            'launcher_id' => $farmer->launcher_id,
                            'timestamp' => $partialTime->timestamp,
                            'difficulty' => $partialDifficulty,
                            'harvester_id' => $selectedHarvester,
                            'status' => $status,
                            'points' => $points,
                            'pos_version' => $posVersion,
                            'plot_size' => $plotSize,
                            'plot_strength' => $plotStrength,
                            'plot_index' => $plotIndex,
                            'meta_group' => $metaGroup,
                            'protocol_version' => $protocolVersion,
                            'created_at' => $partialTime,
                            'updated_at' => $partialTime,
                        ];

                        if (count($partialsBatch) >= $batchSize) {
                            Partial::insert($partialsBatch);
                            $totalPartialsSeeded += count($partialsBatch);
                            $partialsBatch = [];
                        }
                    }
                }
            } // End of Subslots

            // 3. GENERATE PAYOUT BATCH FOR THIS DAY
            if ($dailyBlocksWon > 0) {
                // Approximate total payout based on 1.75 XCH per block
                $totalBatchAmount = $dailyBlocksWon * 1750000000000;
                $poolFee = (int) ($totalBatchAmount * 0.01);

                $batchId = PayoutBatch::insertGetId([
                    'total_amount' => $totalBatchAmount,
                    'pool_fee_amount' => $poolFee,
                    'farmer_count' => $allFarmers->count(),
                    'status' => $day === ($days - 1) ? 'pending' : 'confirmed',
                    'transaction_id' => $day === ($days - 1) ? null : '0x' . bin2hex(random_bytes(32)),
                    'confirmed_at_height' => $day === ($days - 1) ? null : $currentHeight,
                    'created_at' => $payoutDate,
                    'updated_at' => $payoutDate,
                ]);

                $distributableAmount = $totalBatchAmount - $poolFee;

                foreach ($allFarmers as $entry) {
                    $farmer = $entry['farmer'];
                    $share = $farmer->points / $totalPoints;
                    $amount = max(100000, (int) ($distributableAmount * $share));

                    $payoutsBatch[] = [
                        'batch_id' => $batchId,
                        'launcher_id' => $farmer->launcher_id,
                        'payout_instructions' => $farmer->payout_instructions,
                        'amount' => $amount,
                        'status' => $day === ($days - 1) ? 'pending' : 'confirmed',
                        'transaction_id' => $day === ($days - 1) ? null : '0x' . bin2hex(random_bytes(32)),
                        'confirmed_at_height' => $day === ($days - 1) ? null : $currentHeight,
                        'created_at' => $payoutDate,
                        'updated_at' => $payoutDate,
                    ];

                    if (count($payoutsBatch) >= $batchSize) {
                        Payout::insert($payoutsBatch);
                        $payoutsBatch = [];
                    }
                }
            }
        } // End of Days Loop

        // Insert any remaining items
        if (!empty($blocksBatch)) {
            Block::insert($blocksBatch);
            $totalBlocksSeeded += count($blocksBatch);
        }
        if (!empty($partialsBatch)) {
            Partial::insert($partialsBatch);
            $totalPartialsSeeded += count($partialsBatch);
        }
        if (!empty($payoutsBatch)) {
            Payout::insert($payoutsBatch);
        }

        // ──────────────────────────────────────────────────────────────
        // Summary
        // ──────────────────────────────────────────────────────────────
        $this->command->info('');
        $this->command->info("═══════════════════════════════════════");
        $this->command->info("  Testnet11 Seed Complete");
        $this->command->info("  Farmers:  " . Farmer::count());
        $this->command->info("  Partials: " . number_format($totalPartialsSeeded));
        $this->command->info("  Blocks:   " . number_format($totalBlocksSeeded));
        $this->command->info("  Payouts:  " . Payout::count());
        $this->command->info("  Batches:  " . PayoutBatch::count());
        $this->command->info("═══════════════════════════════════════");
    }
}
