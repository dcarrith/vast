<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use Inertia\Inertia;
use Inertia\Response;

class LeaderboardController extends Controller
{
    public function index(): Response
    {
        $farmers = Farmer::where('is_pool_member', true)
            ->orderByDesc('points')
            ->limit(100)
            ->paginate(25);

        // Transform each farmer to include est_size and profile_picture_url
        $farmers->getCollection()->transform(function ($farmer, $key) use ($farmers) {
            return [
                'launcher_id' => $farmer->launcher_id,
                'points' => $farmer->points,
                'est_size_tib' => number_format($farmer->points / 100, 2),
                'profile_picture_url' => $farmer->profile_picture_url,
                'has_custom_picture' => (bool) ($farmer->profile_picture || $farmer->nft_pfp_url),
                'rank' => ($farmers->currentPage() - 1) * $farmers->perPage() + $key + 1,
            ];
        });

        return Inertia::render('Leaderboard', [
            'farmers' => $farmers,
        ]);
    }
}
