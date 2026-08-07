<?php

namespace App\Console\Commands;

use App\Services\ChiaService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CollectRewards extends Command
{
    protected $signature = 'pool:collect-rewards
                            {--dry-run : Only scan for rewards without claiming}';

    protected $description = 'Scan for unclaimed block rewards and absorb them into the pool wallet';

    protected ChiaService $chiaService;

    public function __construct(ChiaService $chiaService)
    {
        parent::__construct();
        $this->chiaService = $chiaService;
    }

    public function handle(): int
    {
        $this->info('[POOL] Scanning for block rewards...');

        // Get current blockchain state
        $peakHeight = $this->chiaService->getPeakHeight();
        if ($peakHeight === null) {
            $this->error('Could not get blockchain state. Is the full node running?');
            Log::error('CollectRewards: Failed to get blockchain peak height');
            return self::FAILURE;
        }

        $this->info("Peak height: {$peakHeight}");

        // Get pool target puzzle hash
        $targetPuzzleHash = config('pool.target_puzzle_hash');
        if (!$targetPuzzleHash) {
            $this->error('Pool target_puzzle_hash not configured');
            return self::FAILURE;
        }

        // Scan for unclaimed coins sent to the pool's target puzzle hash
        $coinRecords = $this->chiaService->getCoinRecordsByPuzzleHash(
            $targetPuzzleHash,
            false, // Only unspent coins
        );

        if ($coinRecords === null) {
            $this->warn('Could not query coin records');
            return self::FAILURE;
        }

        if (empty($coinRecords)) {
            $this->info('No unclaimed rewards found.');
            return self::SUCCESS;
        }

        // Sum unclaimed rewards
        $totalUnclaimedMojos = 0;
        $coinbaseCount = 0;

        // Confirmation threshold (32 blocks for security)
        $confirmationThreshold = 32;

        foreach ($coinRecords as $cr) {
            $confirmedHeight = $cr['confirmed_block_index'] ?? 0;

            // Skip coins not yet buried deep enough
            if ($confirmedHeight > $peakHeight - $confirmationThreshold) {
                continue;
            }

            $totalUnclaimedMojos += $cr['coin']['amount'] ?? 0;
            $coinbaseCount++;
        }

        $totalXch = $totalUnclaimedMojos / 1e12;
        $this->info("Found {$coinbaseCount} unclaimed reward coins totaling {$totalXch} XCH");

        if ($this->option('dry-run')) {
            $this->warn('Dry run — no transactions submitted.');
            return self::SUCCESS;
        }

        // In a full implementation, this would create absorb transactions
        // for each farmer's singleton to claim the 7/8 pool reward.
        // For now, we log the findings for the payout command to use.
        Log::info("CollectRewards: Found {$coinbaseCount} coins ({$totalXch} XCH) at height {$peakHeight}");

        $this->info('[POOL] Reward scan complete.');
        return self::SUCCESS;
    }
}
