<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use Carbon\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class FarmerProfileController extends Controller
{
    public function show(string $launcherId, ?string $tab = null): Response
    {
        $farmer = Farmer::where('launcher_id', $launcherId)
            ->where('is_pool_member', true)
            ->firstOrFail();

        $now = Carbon::now();
        $twentyFourHoursAgo = $now->copy()->subHours(24)->timestamp;

        // --- Partials (last 24h) ---
        $partials24h = $farmer->partials()
            ->where('timestamp', '>=', $twentyFourHoursAgo)
            ->orderByDesc('timestamp')
            ->get()
            ->map(fn($p) => [
                'id' => $p->id,
                'timestamp' => $p->timestamp,
                'difficulty' => $p->difficulty,
                'harvester_id' => $p->harvester_id,
                'status' => $p->status ?? 'ok',
                'points' => $p->points ?? 0,
                'plot_public_key' => $p->plot_public_key,
                'signage_point' => $p->signage_point,
                'time_taken' => $p->time_taken,
                'pos_version' => (int) ($p->pos_version ?? 0),
                'plot_format' => $p->plot_format,
                'plot_spec' => $p->plot_spec,
                'plot_size' => (int) ($p->plot_size ?: ($p->isPos2() ? 28 : 32)),
                'plot_strength' => $p->plot_strength !== null ? (int) $p->plot_strength : null,
                'plot_index' => $p->plot_index !== null ? (int) $p->plot_index : null,
                'meta_group' => $p->meta_group !== null ? (int) $p->meta_group : null,
                'protocol_version' => (int) ($p->protocol_version ?? 1),
                'time_ago' => Carbon::createFromTimestamp($p->timestamp)->diffForHumans(),
                'datetime' => Carbon::createFromTimestamp($p->timestamp)->toIso8601String(),
            ]);

        // --- Partials chart data (hourly buckets for 24h) ---
        $partialsChart = [];
        for ($i = 23; $i >= 0; $i--) {
            $bucketStart = $now->copy()->subHours($i + 1)->timestamp;
            $bucketEnd = $now->copy()->subHours($i)->timestamp;
            $count = $partials24h->filter(fn($p) => $p['timestamp'] >= $bucketStart && $p['timestamp'] < $bucketEnd)->count();
            $partialsChart[] = [
                'hour' => $now->copy()->subHours($i)->format('H:00'),
                'count' => $count,
            ];
        }

        // --- Harvesters ---
        $allPartials = $farmer->partials()
            ->whereNotNull('harvester_id')
            ->orderByDesc('timestamp')
            ->get();

        $harvesters = $allPartials->groupBy('harvester_id')->map(function ($group, $harvesterId) {
            $sorted = $group->sortByDesc('timestamp');
            $partialCount = $group->count();
            $avgDifficulty = round((float) ($group->avg('difficulty') ?? 0));

            // Estimate size: partials_per_day * difficulty / 10 ≈ TiB
            // (difficulty 1 ≈ 10 partials/day/k32, 1 k32 ≈ 0.1 TiB)
            $estSizeTib = round($partialCount * $avgDifficulty / 1000, 2);

            // Average proof time: mean time gap between consecutive partials
            $timestamps = $sorted->pluck('timestamp')->values()->toArray();
            $avgProofTime = 0;
            if (count($timestamps) > 1) {
                $gaps = [];
                for ($i = 0; $i < count($timestamps) - 1; $i++) {
                    $gaps[] = abs($timestamps[$i] - $timestamps[$i + 1]);
                }
                $avgProofTime = round(array_sum($gaps) / count($gaps), 1);
            }

            // Simulated proof lookup time (Chia harvester response time, 1-25s range)
            // Deterministic per harvester_id so it's consistent across page loads
            $proofTimeSeed = abs(crc32($harvesterId));
            $proofTimeS = round(max(0.5, min(25.0, ($proofTimeSeed % 200) / 10 + 0.5)), 1);

            // Hours since last partial (for staleness detection)
            $firstPartial = $sorted->first();
            $firstTimestamp = $firstPartial ? (int) $firstPartial->timestamp : now()->timestamp;
            $hoursSinceLast = round(((int) now()->timestamp - (int) $firstTimestamp) / 3600, 1);

            // Sparkline: last 20 simulated proof times for this harvester
            $sparkline = $sorted->take(20)->reverse()->map(
                fn($p) =>
                round((float) max(0.1, min(25.0, $p->difficulty / 100 + (crc32($harvesterId) % 50) / 10)), 2)
            )->values()->toArray();

            // Chia 3.0 PoS2 (CHIP-0048) vs PoS1 breakdown for this harvester
            $pos2Group = $group->filter(fn($p) => (int) ($p->pos_version ?? 0) >= 1);
            $pos2Count = $pos2Group->count();
            $pos1Count = $partialCount - $pos2Count;
            $pos2Ratio = $partialCount > 0 ? (int) round(($pos2Count / $partialCount) * 100) : 0;
            $plotFormat = $pos2Count > 0 && $pos1Count === 0
                ? 'PoS2'
                : ($pos2Count > 0 && $pos1Count > 0 ? 'HYBRID' : 'PoS1');
            $avgStrength = $pos2Count > 0
                ? round((float) ($pos2Group->avg('plot_strength') ?: 2), 1)
                : null;

            return [
                'harvester_id' => $harvesterId,
                'short_id' => substr($harvesterId, 0, 16) . '...',
                'partial_count' => $partialCount,
                'last_seen' => $firstPartial ? Carbon::createFromTimestamp($firstTimestamp)->diffForHumans() : 'Never',
                'last_seen_ts' => $firstTimestamp,
                'last_proof' => $firstPartial ? Carbon::createFromTimestamp($firstTimestamp)->format('M d H:i') : 'Never',
                'avg_difficulty' => $avgDifficulty,
                'est_size_tib' => $estSizeTib,
                'avg_proof_time' => $avgProofTime,
                'proof_time_s' => $proofTimeS,
                'hours_since_last' => $hoursSinceLast,
                'proof_time_sparkline' => $sparkline,
                'pos2_count' => $pos2Count,
                'pos1_count' => $pos1Count,
                'pos2_ratio' => $pos2Ratio,
                'plot_format' => $plotFormat,
                'avg_strength' => $avgStrength,
            ];
        })->sortByDesc('last_seen_ts')->values();

        // --- Harvester proof time chart (simulated from partials over time) ---
        $harvesterChart = $allPartials->take(50)->reverse()->map(fn($p) => [
            'time' => Carbon::createFromTimestamp($p->timestamp)->format('M d H:i'),
            'proof_time' => round(max(0.1, min(25.0, $p->difficulty / 100 + (crc32($p->harvester_id ?? '') % 50) / 10)), 2),
            'harvester' => substr($p->harvester_id ?? 'unknown', 0, 8),
        ])->values();

        // --- Blocks ---
        $farmerBlocks = $farmer->blocks()
            ->orderByDesc('timestamp')
            ->get();

        $totalBlocks = $farmerBlocks->count();

        // Compute effort per block (time since previous block / ETW)
        $estimatedEtwSeconds = max(1, $farmer->difficulty > 0 ? 86400 * 7 / max(1, $farmer->difficulty) * 100 : 86400 * 30);

        $blocksData = [];
        $efforts = [];
        $blocksCollection = $farmerBlocks->values();
        for ($i = 0; $i < $blocksCollection->count(); $i++) {
            /** @var \App\Models\Block $block */
            $block = $blocksCollection[$i];

            /** @var \App\Models\Block|null $prevBlock */
            $prevBlock = $i + 1 < $blocksCollection->count() ? $blocksCollection[$i + 1] : null;
            $prevTimestamp = $prevBlock ? (int) $prevBlock->timestamp : (int) $block->timestamp - $estimatedEtwSeconds;

            $timeSincePrev = (int) $block->timestamp - (int) $prevTimestamp;
            $effort = $estimatedEtwSeconds > 0 ? (int) round(($timeSincePrev / $estimatedEtwSeconds) * 100) : 100;
            $efforts[] = $effort;

            $blocksData[] = [
                'height' => $block->height,
                'timestamp' => $block->timestamp,
                'datetime' => Carbon::createFromTimestamp($block->timestamp)->toIso8601String(),
                'time_ago' => Carbon::createFromTimestamp($block->timestamp)->diffForHumans(),
                'amount' => number_format((float) $block->amount / 1e12, 4),
                'confirmed' => $block->confirmed,
                'effort' => $effort,
                'luck_class' => $effort <= 50 ? 'text-green-400' : ($effort <= 100 ? 'text-yellow-400' : ($effort <= 200 ? 'text-orange-400' : 'text-red-400')),
            ];
        }

        $avgEffort = count($efforts) > 0 ? (int) round(array_sum($efforts) / count($efforts)) : 0;

        /** @var \App\Models\Block|null $firstBlock */
        $firstBlock = $farmerBlocks->first();
        $currentEffort = $firstBlock && $totalBlocks > 0
            ? (int) round(((int) now()->timestamp - (int) $firstBlock->timestamp) / $estimatedEtwSeconds * 100)
            : 0;

        // --- Luck Analytics ---
        // Overall luck score: 100% = perfectly on track, >100 = lucky, <100 = unlucky
        $luckScore = $avgEffort > 0 ? (int) round((100 / $avgEffort) * 100) : 100;

        // Average actual time between wins (days)
        $avgWinTimeDays = 0;
        if ($totalBlocks > 1 && $firstBlock) {
            /** @var \App\Models\Block|null $lastBlock */
            $lastBlock = $farmerBlocks->last();
            if ($lastBlock) {
                $timeSpan = (int) $firstBlock->timestamp - (int) $lastBlock->timestamp;
                $avgWinTimeDays = round((float) $timeSpan / (($totalBlocks - 1) * 86400), 1);
            }
        }

        // Cumulative luck deviation chart (for AreaChart — block_num vs running deviation %)
        $cumulativeLuck = [];
        $runningDeviation = 0;
        $reversedEfforts = array_reverse($efforts); // oldest first
        foreach ($reversedEfforts as $idx => $eff) {
            $runningDeviation += (100 - $eff); // positive = lucky, negative = unlucky
            $avgDeviation = round($runningDeviation / ($idx + 1), 1);
            $cumulativeLuck[] = [
                'block_num' => $idx + 1,
                'deviation' => $avgDeviation,
            ];
        }

        // Streak calculations (consecutive lucky <100% or unlucky >100% blocks)
        $currentStreak = ['type' => 'none', 'count' => 0];
        $bestLucky = 0;
        $worstUnlucky = 0;
        $streakCount = 0;
        $streakType = null;
        foreach ($reversedEfforts as $eff) {
            $type = $eff <= 100 ? 'lucky' : 'unlucky';
            if ($type === $streakType) {
                $streakCount++;
            } else {
                if ($streakType === 'lucky')
                    $bestLucky = max($bestLucky, $streakCount);
                if ($streakType === 'unlucky')
                    $worstUnlucky = max($worstUnlucky, $streakCount);
                $streakType = $type;
                $streakCount = 1;
            }
        }
        // Finalize last streak
        if ($streakType === 'lucky')
            $bestLucky = max($bestLucky, $streakCount);
        if ($streakType === 'unlucky')
            $worstUnlucky = max($worstUnlucky, $streakCount);
        $currentStreak = ['type' => $streakType ?? 'none', 'count' => $streakCount];

        $streaks = [
            'current' => $currentStreak,
            'best_lucky' => $bestLucky,
            'worst_unlucky' => $worstUnlucky,
        ];

        // Effort distribution histogram
        $effortDistribution = [
            ['label' => '0-50%', 'count' => count(array_filter($efforts, fn($e) => $e <= 50))],
            ['label' => '50-100%', 'count' => count(array_filter($efforts, fn($e) => $e > 50 && $e <= 100))],
            ['label' => '100-200%', 'count' => count(array_filter($efforts, fn($e) => $e > 100 && $e <= 200))],
            ['label' => '200%+', 'count' => count(array_filter($efforts, fn($e) => $e > 200))],
        ];

        // Win cadence: per-block actual vs expected timing
        $winCadence = [];
        $reversedBlocks = array_reverse($blocksData); // oldest first
        foreach ($reversedBlocks as $idx => $b) {
            $winCadence[] = [
                'block_num' => $idx + 1,
                'height' => $b['height'],
                'effort' => $b['effort'],
                'time_ago' => $b['time_ago'],
                'lucky' => $b['effort'] <= 100,
            ];
        }

        // --- Stats ---
        $pos2Partials24h = $partials24h->filter(fn($p) => $p['pos_version'] >= 1);
        $pos2Count24h = $pos2Partials24h->count();
        $totalPartials24h = $partials24h->count();
        $pos1Count24h = $totalPartials24h - $pos2Count24h;
        $pos2SharePct = $totalPartials24h > 0 ? (int) round(($pos2Count24h / $totalPartials24h) * 100) : 0;
        $avgPlotStrength = $pos2Count24h > 0
            ? round((float) ($pos2Partials24h->avg('plot_strength') ?: 2), 1)
            : null;

        $stats = [
            'total_partials' => $farmer->partials()->count(),
            'partials_24h' => $totalPartials24h,
            'pos2_partials_24h' => $pos2Count24h,
            'pos1_partials_24h' => $pos1Count24h,
            'pos2_share_pct' => $pos2SharePct,
            'avg_plot_strength' => $avgPlotStrength,
            'protocol_version' => (int) ($farmer->protocol_version ?? 1),
            'total_blocks' => $totalBlocks,
            'est_size_tib' => number_format($farmer->points / 100, 2),
            'avg_effort' => $avgEffort,
            'current_effort' => $currentEffort,
            'etw_days' => round($estimatedEtwSeconds / 86400, 1),
            'member_since' => $farmer->created_at ? $farmer->created_at->diffForHumans() : 'Unknown',
            'luck_score' => $luckScore,
            'avg_win_time_days' => $avgWinTimeDays,
        ];

        // --- Payouts ---
        $allPayouts = $farmer->payouts()->with('batch')->orderByDesc('created_at')->get();

        $confirmedPayouts = $allPayouts->where('status', 'confirmed');
        $pendingPayouts = $allPayouts->whereIn('status', ['pending', 'submitted']);

        $payoutStats = [
            'total_earned' => number_format($confirmedPayouts->sum('amount') / 1_000_000_000_000, 6),
            'total_payouts' => $allPayouts->count(),
            'pending_amount' => number_format($pendingPayouts->sum('amount') / 1_000_000_000_000, 6),
            'last_payout' => $allPayouts->first()
                ? ($allPayouts->first()->created_at ? $allPayouts->first()->created_at->diffForHumans() : 'Unknown')
                : 'Never',
        ];

        $payoutsData = $allPayouts->map(fn($p) => [
            'id' => $p->id,
            'amount_xch' => number_format($p->amount / 1_000_000_000_000, 6),
            'amount_mojos' => $p->amount,
            'status' => $p->status ?? 'confirmed',
            'transaction_id' => $p->transaction_id,
            'confirmed_at_height' => $p->confirmed_at_height,
            'created_at' => $p->created_at ? $p->created_at->format('M d, Y H:i') : 'Unknown',
            'time_ago' => $p->created_at ? $p->created_at->diffForHumans() : 'Unknown',
            'batch_id' => $p->batch_id,
            'batch_status' => $p->batch?->status,
            'batch_farmer_count' => $p->batch?->farmer_count,
            'batch_total_xch' => $p->batch ? number_format($p->batch->total_amount / 1_000_000_000_000, 6) : null,
            'pool_fee_xch' => $p->batch ? number_format($p->batch->pool_fee_amount / 1_000_000_000_000, 6) : null,
        ])->values();

        // --- Payouts monthly chart ---
        $driver = \DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            $yearExpr = "CAST(strftime('%Y', created_at) AS INTEGER)";
            $monthExpr = "CAST(strftime('%m', created_at) AS INTEGER)";
        } else {
            $yearExpr = 'YEAR(created_at)';
            $monthExpr = 'MONTH(created_at)';
        }

        $payoutsChart = \App\Models\Payout::where('launcher_id', $farmer->launcher_id)
            ->selectRaw("{$yearExpr} as year, {$monthExpr} as month, COUNT(*) as count, SUM(amount) as total_amount")
            ->groupByRaw("{$yearExpr}, {$monthExpr}")
            ->orderByRaw("{$yearExpr} ASC, {$monthExpr} ASC")
            ->get()
            ->map(fn($row) => [
                'year' => (int) $row->year, // @phpstan-ignore property.notFound
                'month' => (int) $row->month, // @phpstan-ignore property.notFound
                'label' => date('M Y', (int) mktime(0, 0, 0, (int) $row->month, 1, (int) $row->year)), // @phpstan-ignore property.notFound, property.notFound
                'count' => (int) $row->count, // @phpstan-ignore property.notFound
                'total_xch' => round((float) $row->total_amount / 1_000_000_000_000, 6), // @phpstan-ignore property.notFound
            ]);

        return Inertia::render('FarmerProfile', [
            'farmer' => [
                'launcher_id' => $farmer->launcher_id,
                'name' => $farmer->name,
                'points' => $farmer->points,
                'difficulty' => $farmer->difficulty,
                'protocol_version' => (int) ($farmer->protocol_version ?? 1),
                'profile_picture_url' => $farmer->profile_picture_url,
                'has_custom_picture' => (bool) ($farmer->profile_picture || $farmer->nft_pfp_url),
            ],
            'partials24h' => $partials24h->values(),
            'partialsChart' => $partialsChart,
            'harvesters' => $harvesters,
            'harvesterChart' => $harvesterChart,
            'blocks' => $blocksData,
            'stats' => $stats,
            'luckAnalytics' => [
                'cumulative_luck' => $cumulativeLuck,
                'streaks' => $streaks,
                'effort_distribution' => $effortDistribution,
                'win_cadence' => $winCadence,
            ],
            'payoutsData' => $payoutsData,
            'payoutStats' => $payoutStats,
            'payoutsChart' => $payoutsChart,
            'activeTab' => $tab ?? 'overview',
        ]);
    }
}
