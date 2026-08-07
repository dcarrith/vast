<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use App\Models\Partial;
use App\Models\Payout;
use App\Models\PayoutBatch;
use App\Services\ChiaService;
use App\Services\PoolSettingService;
use App\Services\WalletService;
use Illuminate\Http\RedirectResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Queue;
use App\Models\JobMetric;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    protected PoolSettingService $settingService;

    public function __construct(PoolSettingService $settingService)
    {
        $this->settingService = $settingService;
    }

    /**
     * Admin Dashboard — 6 metrics panels.
     */
    public function dashboard(): Response
    {
        return Inertia::render('Admin/Dashboard', [
            'metrics' => $this->getMetrics(),
            'recentBatches' => PayoutBatch::orderBy('created_at', 'desc')
                ->take(10)
                ->get()
                ->map(fn($b) => [
                    'id' => $b->id,
                    'total_xch' => round($b->total_amount / 1e12, 6),
                    'pool_fee_xch' => round($b->pool_fee_amount / 1e12, 6),
                    'farmer_count' => $b->farmer_count,
                    'status' => $b->status,
                    'transaction_id' => $b->transaction_id,
                    'created_at' => $b->created_at?->toISOString(),
                ]),
            'settings' => [
                'pool_fee' => $this->settingService->getPoolFee(),
                'payout_time' => $this->settingService->getPayoutTime(),
                'payout_timezone' => $this->settingService->getPayoutTimezone(),
                'wallet_type' => $this->settingService->getWalletType(),
            ],
        ]);
    }

    /**
     * Pool Settings page.
     */
    public function settings(): Response
    {
        return Inertia::render('Admin/Settings', [
            'settings' => [
                'pool_fee' => $this->settingService->getPoolFee(),
                'payout_time' => $this->settingService->getPayoutTime(),
                'payout_timezone' => $this->settingService->getPayoutTimezone(),
                'min_payout_amount' => (int) $this->settingService->get('min_payout_amount', config('pool.min_payout_amount', 100000000)),
                'pool_name' => $this->settingService->get('pool_name', config('pool.name', 'Vast.Farm')),
                'pool_description' => $this->settingService->get('pool_description', config('pool.description', '')),
            ],
            'timezones' => \DateTimeZone::listIdentifiers(),
        ]);
    }

    /**
     * Save pool settings.
     */
    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pool_fee' => 'required|numeric|min:0|max:1',
            'payout_time' => 'required|regex:/^\d{2}:\d{2}$/',
            'payout_timezone' => 'required|string',
            'min_payout_amount' => 'required|integer|min:0',
            'pool_name' => 'nullable|string|max:255',
            'pool_description' => 'nullable|string|max:1000',
        ]);

        $this->settingService->set('pool_fee', $validated['pool_fee'], 'decimal', 'general', 'Pool Fee');
        $this->settingService->set('payout_time', $validated['payout_time'], 'string', 'payout', 'Payout Time');
        $this->settingService->set('payout_timezone', $validated['payout_timezone'], 'string', 'payout', 'Payout Timezone');
        $this->settingService->set('min_payout_amount', $validated['min_payout_amount'], 'integer', 'payout', 'Min Payout Amount');

        if (isset($validated['pool_name'])) {
            $this->settingService->set('pool_name', $validated['pool_name'], 'string', 'general', 'Pool Name');
        }
        if (isset($validated['pool_description'])) {
            $this->settingService->set('pool_description', $validated['pool_description'], 'string', 'general', 'Pool Description');
        }

        Log::info('Admin: Pool settings updated', $validated);

        return redirect()->route('admin.settings')->with('success', 'Settings saved.');
    }

    /**
     * Wallet Configuration page.
     */
    public function walletConfig(): Response
    {
        $walletService = app(WalletService::class);

        return Inertia::render('Admin/WalletConfig', [
            'config' => [
                'wallet_type' => $this->settingService->get('wallet_type', config('pool.wallet_type', 'sage')),
                'wallet_host' => $this->settingService->get('wallet_host', config('pool.wallet_host', 'localhost')),
                'wallet_port' => (int) $this->settingService->get('wallet_port', config('pool.wallet_port', 9256)),
                'wallet_fingerprint' => $this->settingService->get('wallet_fingerprint', config('pool.wallet_fingerprint', '')),
                'wallet_ssl_cert_path' => $this->settingService->get('wallet_ssl_cert_path', config('pool.wallet_ssl_cert_path', '')),
                'wallet_ssl_key_path' => $this->settingService->get('wallet_ssl_key_path', config('pool.wallet_ssl_key_path', '')),
                'wallet_verify_ssl' => (bool) $this->settingService->get('wallet_verify_ssl', config('pool.wallet_verify_ssl', false)),
                'wallet_k8s_namespace' => $this->settingService->get('wallet_k8s_namespace', config('pool.wallet_k8s_namespace', 'chia')),
                'wallet_k8s_service' => $this->settingService->get('wallet_k8s_service', config('pool.wallet_k8s_service', 'chia-wallet')),
            ],
            'connectionStatus' => $walletService->testConnection(),
        ]);
    }

    /**
     * Save wallet configuration.
     */
    public function updateWalletConfig(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'wallet_type' => 'required|in:sage,k8s_chia_wallet,chia_cloud',
            'wallet_host' => 'nullable|string|max:255',
            'wallet_port' => 'nullable|integer|min:1|max:65535',
            'wallet_fingerprint' => 'nullable|string|max:255',
            'wallet_ssl_cert_path' => 'nullable|string|max:1000',
            'wallet_ssl_key_path' => 'nullable|string|max:1000',
            'wallet_verify_ssl' => 'boolean',
            'wallet_k8s_namespace' => 'nullable|string|max:255',
            'wallet_k8s_service' => 'nullable|string|max:255',
        ]);

        foreach ($validated as $key => $value) {
            $type = is_bool($value) ? 'boolean' : (is_int($value) ? 'integer' : 'string');
            $this->settingService->set($key, $value, $type, 'wallet', ucfirst(str_replace('_', ' ', $key)));
        }

        Log::info('Admin: Wallet config updated', $validated);

        return redirect()->route('admin.wallet')->with('success', 'Wallet configuration saved.');
    }

    /**
     * Test wallet RPC connection.
     */
    public function testWalletConnection(): \Illuminate\Http\JsonResponse
    {
        $walletService = app(WalletService::class);
        $result = $walletService->testConnection();

        return response()->json($result);
    }

    /**
     * Gather all dashboard metrics.
     *
     * @return array<string, mixed>
     */
    protected function getMetrics(): array
    {
        return [
            'pool_revenue' => $this->getRevenueMetrics(),
            'farmer_growth' => $this->getFarmerGrowthMetrics(),
            'payout_history' => $this->getPayoutHistoryMetrics(),
            'partial_throughput' => $this->getPartialThroughputMetrics(),
            'system_health' => $this->getSystemHealthMetrics(),
            'wallet_status' => $this->getWalletStatusMetrics(),
        ];
    }

    /**
     * Pool Revenue — cumulative pool fee earned over time.
     *
     * @return array<string, mixed>
     */
    protected function getRevenueMetrics(): array
    {
        $batches = PayoutBatch::where('status', 'confirmed')
            ->orderBy('created_at')
            ->get(['pool_fee_amount', 'total_amount', 'created_at']);

        $totalFeeXch = $batches->sum('pool_fee_amount') / 1e12;
        $totalDistributedXch = $batches->sum('total_amount') / 1e12;

        // Daily revenue for chart (last 30 days)
        $dailyRevenue = PayoutBatch::where('status', 'confirmed') // @phpstan-ignore method.unresolvableReturnType
            ->where('created_at', '>=', now()->subDays(30))
            ->selectRaw('DATE(created_at) as date, SUM(pool_fee_amount) as fee, SUM(total_amount) as distributed')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(function ($row) { // @phpstan-ignore argument.unresolvableType
                return [
                    'date' => $row->date, // @phpstan-ignore property.notFound
                    'fee_xch' => round((float) $row->fee / 1e12, 6), // @phpstan-ignore property.notFound
                    'distributed_xch' => round((float) $row->distributed / 1e12, 6), // @phpstan-ignore property.notFound
                ];
            });

        return [
            'total_fee_xch' => round($totalFeeXch, 6),
            'total_distributed_xch' => round($totalDistributedXch, 6),
            'daily' => $dailyRevenue,
        ];
    }

    /**
     * Farmer Growth — active farmers over time.
     *
     * @return array<string, mixed>
     */
    protected function getFarmerGrowthMetrics(): array
    {
        $totalFarmers = Farmer::count();
        $activeFarmers = Farmer::where('is_pool_member', true)->count();

        // New farmers per day (last 30 days)
        $dailyGrowth = Farmer::where('created_at', '>=', now()->subDays(30)) // @phpstan-ignore method.unresolvableReturnType
            ->selectRaw('DATE(created_at) as date, COUNT(*) as count')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(function ($row) { // @phpstan-ignore argument.unresolvableType
                return [
                    'date' => $row->date, // @phpstan-ignore property.notFound
                    'count' => (int) $row->count, // @phpstan-ignore property.notFound
                ];
            });

        return [
            'total' => $totalFarmers,
            'active' => $activeFarmers,
            'inactive' => $totalFarmers - $activeFarmers,
            'daily' => $dailyGrowth,
        ];
    }

    /**
     * Payout History — daily payouts for the chart.
     *
     * @return array<string, mixed>
     */
    protected function getPayoutHistoryMetrics(): array
    {
        $totalPayouts = Payout::count();
        $totalDistributedMojos = Payout::where('status', 'confirmed')->sum('amount');

        $dailyPayouts = PayoutBatch::where('created_at', '>=', now()->subDays(30)) // @phpstan-ignore method.unresolvableReturnType
            ->selectRaw('DATE(created_at) as date, COUNT(*) as batch_count, SUM(total_amount) as total, SUM(farmer_count) as farmers')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(function ($row) { // @phpstan-ignore argument.unresolvableType
                return [
                    'date' => $row->date, // @phpstan-ignore property.notFound
                    'batch_count' => (int) $row->batch_count, // @phpstan-ignore property.notFound
                    'total_xch' => round((float) $row->total / 1e12, 6), // @phpstan-ignore property.notFound
                    'farmer_count' => (int) $row->farmers, // @phpstan-ignore property.notFound
                ];
            });

        return [
            'total_payouts' => $totalPayouts,
            'total_distributed_xch' => round($totalDistributedMojos / 1e12, 6),
            'daily' => $dailyPayouts,
        ];
    }

    /**
     * Partial Throughput — partials per hour for the chart.
     *
     * @return array<string, mixed>
     */
    protected function getPartialThroughputMetrics(): array
    {
        $totalPartials = Partial::count();
        $last24h = Partial::where('timestamp', '>=', now()->subHours(24)->timestamp)->count();
        $lastHour = Partial::where('timestamp', '>=', now()->subHour()->timestamp)->count();

        // Hourly breakdown (last 24h) — uses PHP Collection for database-agnostic grouping
        $hourly = Partial::where('timestamp', '>=', now()->subHours(24)->timestamp)
            ->get(['timestamp', 'difficulty'])
            ->groupBy(fn($p) => date('Y-m-d H:00', $p->timestamp))
            ->map(fn($group, $hour) => [
                'hour' => $hour,
                'count' => $group->count(),
                'avg_difficulty' => round((float) ($group->avg('difficulty') ?? 0), 1),
            ])
            ->sortKeys()
            ->values();

        return [
            'total' => $totalPartials,
            'last_24h' => $last24h,
            'last_hour' => $lastHour,
            'hourly' => $hourly,
        ];
    }

    /**
     * System Health — status indicators.
     *
     * @return array<string, mixed>
     */
    protected function getSystemHealthMetrics(): array
    {
        // Check full node
        $chiaService = app(ChiaService::class);
        $peakHeight = null;
        $nodeOnline = false;
        try {
            $peakHeight = $chiaService->getPeakHeight();
            $nodeOnline = $peakHeight !== null;
        } catch (\Exception $e) {
            // Node offline
        }

        // Check wallet
        $walletService = app(WalletService::class);
        $walletStatus = $walletService->testConnection();

        // DB stats
        $dbSize = null;
        try {
            $result = DB::select("SELECT SUM(data_length + index_length) as size FROM information_schema.tables WHERE table_schema = DATABASE()");
            $dbSize = $result[0]->size ?? null;
        } catch (\Exception $e) {
            // Ignore
        }

        // Last batch time
        $lastBatch = PayoutBatch::orderBy('created_at', 'desc')->first();
        $lastPartial = Partial::orderBy('timestamp', 'desc')->first();

        return [
            'node_online' => $nodeOnline,
            'peak_height' => $peakHeight,
            'wallet_connected' => $walletStatus['connected'] ?? false,
            'wallet_type' => $walletStatus['wallet_type'] ?? 'unknown',
            'db_size_mb' => $dbSize ? round($dbSize / 1048576, 1) : null,
            'last_batch_at' => $lastBatch?->created_at?->toISOString(),
            'last_partial_at' => $lastPartial ? date('c', $lastPartial->timestamp) : null,
        ];
    }

    /**
     * Wallet Status — balance and recent transactions.
     *
     * @return array<string, mixed>
     */
    protected function getWalletStatusMetrics(): array
    {
        $walletService = app(WalletService::class);
        $balance = $walletService->getWalletBalance();

        return [
            'balance_xch' => $balance ? round(($balance['confirmed_wallet_balance'] ?? 0) / 1e12, 6) : null,
            'pending_xch' => $balance ? round(($balance['unconfirmed_wallet_balance'] ?? 0) / 1e12, 6) : null,
            'spendable_xch' => $balance ? round(($balance['spendable_balance'] ?? 0) / 1e12, 6) : null,
            'pending_batches' => PayoutBatch::where('status', 'submitted')->count(),
            'failed_batches' => PayoutBatch::where('status', 'failed')->count(),
        ];
    }

    /**
     * Payouts management page — stats, charts, batch table.
     */
    public function payouts(Request $request): Response
    {
        $statusFilter = $request->query('status');

        // Summary stats
        $totalDistributed = PayoutBatch::where('status', 'confirmed')->sum('total_amount');
        $totalFees = PayoutBatch::where('status', 'confirmed')->sum('pool_fee_amount');
        $totalBatches = PayoutBatch::count();
        $uniqueFarmers = Payout::distinct('launcher_id')->count('launcher_id');

        // Payout volume — daily distributed over last 90 days
        $dailyVolume = PayoutBatch::where('status', 'confirmed') // @phpstan-ignore method.unresolvableReturnType
            ->where('created_at', '>=', now()->subDays(90))
            ->selectRaw('DATE(created_at) as date, SUM(total_amount) as total, COUNT(*) as batches, SUM(farmer_count) as farmers')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(fn($row) => [ // @phpstan-ignore argument.unresolvableType
                'date' => $row->date, // @phpstan-ignore property.notFound
                'total_xch' => round((float) $row->total / 1e12, 6), // @phpstan-ignore property.notFound
                'batches' => (int) $row->batches, // @phpstan-ignore property.notFound
                'farmers' => (int) $row->farmers, // @phpstan-ignore property.notFound
            ]);

        // Batch status breakdown
        $statusBreakdown = PayoutBatch::selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->get()
            ->map(fn($row) => [
                'status' => $row->status,
                'count' => (int) $row->count, // @phpstan-ignore property.notFound
            ]);

        // Fee revenue trend — daily pool fees over 90 days
        $dailyFees = PayoutBatch::where('status', 'confirmed') // @phpstan-ignore method.unresolvableReturnType
            ->where('created_at', '>=', now()->subDays(90))
            ->selectRaw('DATE(created_at) as date, SUM(pool_fee_amount) as fees')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(fn($row) => [ // @phpstan-ignore argument.unresolvableType
                'date' => $row->date, // @phpstan-ignore property.notFound
                'fee_xch' => round((float) $row->fees / 1e12, 6), // @phpstan-ignore property.notFound
            ]);

        // Top 10 farmers by total payout
        $topFarmers = Payout::where('status', 'confirmed')
            ->selectRaw('launcher_id, SUM(amount) as total_amount, COUNT(*) as payout_count')
            ->groupBy('launcher_id')
            ->orderByRaw('SUM(amount) DESC')
            ->limit(10)
            ->get()
            ->map(fn($row) => [
                'launcher_id' => $row->launcher_id,
                'label' => substr($row->launcher_id, 0, 8) . '…',
                'total_xch' => round((float) $row->total_amount / 1e12, 6), // @phpstan-ignore property.notFound
                'payout_count' => (int) $row->payout_count, // @phpstan-ignore property.notFound
            ]);

        // Paginated batch table
        $batchQuery = PayoutBatch::orderBy('created_at', 'desc');
        if ($statusFilter && in_array($statusFilter, ['pending', 'submitted', 'confirmed', 'failed'])) {
            $batchQuery->where('status', $statusFilter);
        }

        $batches = $batchQuery->paginate(20)->through(fn($b) => [
            'id' => $b->id,
            'total_xch' => round($b->total_amount / 1e12, 6),
            'pool_fee_xch' => round($b->pool_fee_amount / 1e12, 6),
            'farmer_count' => $b->farmer_count,
            'status' => $b->status,
            'transaction_id' => $b->transaction_id,
            'confirmed_at_height' => $b->confirmed_at_height,
            'created_at' => $b->created_at?->toISOString(),
        ]);

        return Inertia::render('Admin/Payouts', [
            'stats' => [
                'total_distributed_xch' => round($totalDistributed / 1e12, 6),
                'total_fees_xch' => round($totalFees / 1e12, 6),
                'total_batches' => $totalBatches,
                'unique_farmers' => $uniqueFarmers,
            ],
            'dailyVolume' => $dailyVolume,
            'statusBreakdown' => $statusBreakdown,
            'dailyFees' => $dailyFees,
            'topFarmers' => $topFarmers,
            'batches' => $batches,
            'statusFilter' => $statusFilter,
        ]);
    }

    /**
     * Payout batch detail — "Secure the Bag" drill-down.
     */
    public function payoutBatch(PayoutBatch $batch): Response
    {
        $payouts = $batch->payouts()
            ->orderBy('amount', 'desc')
            ->get()
            ->map(fn(Payout $p) => [
                'id' => $p->id,
                'launcher_id' => $p->launcher_id,
                'label' => 'Farmer ' . substr($p->launcher_id, 0, 8),
                'payout_instructions' => $p->payout_instructions,
                'amount_xch' => round($p->amount / 1e12, 6),
                'amount_mojos' => $p->amount,
                'status' => $p->status,
                'transaction_id' => $p->transaction_id,
                'confirmed_at_height' => $p->confirmed_at_height,
            ]);

        // Distribution data for pie chart (top 10 + "Others")
        $sorted = $payouts->sortByDesc('amount_xch')->values();
        $distribution = $sorted->take(10)->toArray();
        if ($sorted->count() > 10) {
            $othersXch = $sorted->slice(10)->sum('amount_xch');
            $distribution[] = [
                'launcher_id' => 'others',
                'label' => 'Others (' . ($sorted->count() - 10) . ')',
                'amount_xch' => round($othersXch, 6),
            ];
        }

        return Inertia::render('Admin/PayoutBatch', [
            'batch' => [
                'id' => $batch->id,
                'total_xch' => round($batch->total_amount / 1e12, 6),
                'pool_fee_xch' => round($batch->pool_fee_amount / 1e12, 6),
                'farmer_count' => $batch->farmer_count,
                'status' => $batch->status,
                'transaction_id' => $batch->transaction_id,
                'confirmed_at_height' => $batch->confirmed_at_height,
                'error_message' => $batch->error_message,
                'created_at' => $batch->created_at?->toISOString(),
                'updated_at' => $batch->updated_at?->toISOString(),
            ],
            'payouts' => $payouts,
            'distribution' => array_values($distribution),
        ]);
    }

    /**
     * Export payouts as CSV.
     */
    public function payoutExport(Request $request): StreamedResponse
    {
        $status = $request->query('status');

        $query = Payout::orderBy('created_at', 'desc');
        if ($status && in_array($status, ['pending', 'submitted', 'confirmed', 'failed'])) {
            $query->where('status', $status);
        }

        $payouts = $query->get();

        return response()->streamDownload(function () use ($payouts) {
            $handle = fopen('php://output', 'w');
            /** @var resource $handle */
            fputcsv($handle, ['Batch ID', 'Launcher ID', 'Amount (XCH)', 'Amount (mojos)', 'Transaction ID', 'Status', 'Confirmed Height', 'Date']);

            foreach ($payouts as $p) {
                fputcsv($handle, [
                    $p->batch_id,
                    $p->launcher_id,
                    round($p->amount / 1e12, 12),
                    $p->amount,
                    $p->transaction_id ?? '',
                    $p->status ?? 'pending',
                    $p->confirmed_at_height ?? '',
                    $p->created_at?->toISOString() ?? '',
                ]);
            }

            fclose($handle);
        }, 'payouts-export-' . now()->format('Y-m-d') . '.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    /**
     * Queue Viewer Dashboard
     */
    public function queue(): Response
    {
        try {
            $pendingJobs = Queue::size();
        } catch (\Exception $e) {
            Log::warning('Could not connect to queue backend to get size: ' . $e->getMessage());
            $pendingJobs = 'ERR';
        }

        $failedJobs = DB::table('failed_jobs')->orderBy('failed_at', 'desc')->get();

        // Calculate average processing time over the last 24 hours
        $avgProcessingTime = JobMetric::where('status', 'processed')
            ->where('handled_at', '>=', now()->subHours(24))
            ->avg('processing_time_ms');

        // Real-time throughput metrics
        $jobsLast15Min = JobMetric::where('status', 'processed')
            ->where('handled_at', '>=', now()->subMinutes(15))
            ->count();
        $jobsPerMinute = round($jobsLast15Min / 15, 1);

        $jobsLastMinute = JobMetric::where('status', 'processed')
            ->where('handled_at', '>=', now()->subMinutes(1))
            ->count();
        $jobsPerSecond = round($jobsLastMinute / 60, 2);

        $jobsIn24h = JobMetric::where('handled_at', '>=', now()->subHours(24))->count();

        $throughput = [
            'jobs_per_minute' => $jobsPerMinute,
            'jobs_per_second' => $jobsPerSecond,
            'jobs_24h' => $jobsIn24h,
        ];

        $completedJobs = JobMetric::where('status', 'processed')
            ->orderBy('handled_at', 'desc')
            ->paginate(50)
            ->withQueryString();

        // Fetch pending jobs from Redis
        $pendingJobsList = [];
        try {
            $redis = \Illuminate\Support\Facades\Redis::connection('default');
            // Assuming default queue name is 'default'. Adjust if needed.
            $jobsInRedis = $redis->lrange('queues:default', 0, -1);
            $pendingJobsList = collect($jobsInRedis)->map(function ($jobStr) {
                $jobData = json_decode($jobStr, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($jobData)) {
                    return [
                        'uuid' => $jobData['uuid'] ?? null,
                        'displayName' => $jobData['displayName'] ?? 'Unknown Job',
                        'job' => $jobData['job'] ?? null,
                        'maxTries' => $jobData['maxTries'] ?? null,
                        'maxExceptions' => $jobData['maxExceptions'] ?? null,
                        'failOnTimeout' => $jobData['failOnTimeout'] ?? false,
                        'backoff' => $jobData['backoff'] ?? null,
                        'timeout' => $jobData['timeout'] ?? null,
                        'retryUntil' => $jobData['retryUntil'] ?? null,
                        'pushedAt' => isset($jobData['pushedAt']) ? date('c', $jobData['pushedAt']) : null,
                        'data' => $jobData['data'] ?? [],
                        'raw' => $jobStr,
                    ];
                }
                return ['raw' => $jobStr, 'displayName' => 'Unparseable Job'];
            })->all();
        } catch (\Exception $e) {
            Log::warning('Could not fetch pending jobs from Redis: ' . $e->getMessage());
        }

        return Inertia::render('Admin/Queue', [
            'metrics' => [
                'pending_jobs' => $pendingJobs,
                'failed_jobs' => $failedJobs->count(),
                'avg_processing_time_ms' => $avgProcessingTime ? round((float) $avgProcessingTime, 2) : 0,
            ],
            'pending_jobs_list' => $pendingJobsList,
            'completed_jobs' => $completedJobs,
            'failed_jobs' => $failedJobs,
            'throughput' => $throughput,
        ]);
    }

    /**
     * Delete a pending job from the queue.
     */
    public function queueDeletePending(Request $request, string $uuid): RedirectResponse
    {
        try {
            $redis = \Illuminate\Support\Facades\Redis::connection('default');
            $jobsInRedis = $redis->lrange('queues:default', 0, -1);
            $deleted = false;

            foreach ($jobsInRedis as $jobStr) {
                $jobData = json_decode($jobStr, true);
                if (is_array($jobData) && isset($jobData['uuid']) && $jobData['uuid'] === $uuid) {
                    $redis->lrem('queues:default', 1, $jobStr);
                    $deleted = true;
                    break;
                }
            }

            if ($deleted) {
                return redirect()->route('admin.queue')->with('success', "Pending job {$uuid} deleted.");
            }

            return redirect()->route('admin.queue')->with('error', "Pending job {$uuid} not found.");
        } catch (\Exception $e) {
            Log::error('Error deleting pending job: ' . $e->getMessage());
            return redirect()->route('admin.queue')->with('error', "Error deleting job: " . $e->getMessage());
        }
    }

    /**
     * Process immediately via Artisan
     */
    public function queueProcessPending(Request $request): RedirectResponse
    {
        try {
            // Run exactly one job from the default queue or a small batch
            // You can also push this to the background or use stop-when-empty.
            // Executing the command directly might take up to a minute, 
            // so maybe we trigger a background process or rely on workers.
            // For now, let's run `queue:work` once.
            $exitCode = Artisan::call('queue:work', [
                '--once' => true,
                '--timeout' => 60,
                '--tries' => 1
            ]);

            if ($exitCode === 0) {
                return redirect()->route('admin.queue')->with('success', "Processed a job from the queue successfully.");
            }
            return redirect()->route('admin.queue')->with('success', "Processed queue. Exit code: {$exitCode}");
        } catch (\Exception $e) {
            Log::error('Error processing pending queue: ' . $e->getMessage());
            return redirect()->route('admin.queue')->with('error', "Error processing queue: " . $e->getMessage());
        }
    }

    /**
     * Retry a failed job.
     */
    public function queueRetry(Request $request, string $id): RedirectResponse
    {
        Artisan::call('queue:retry', ['id' => [$id]]);
        return redirect()->route('admin.queue')->with('success', "Job $id queued for retry.");
    }

    /**
     * Forget a failed job.
     */
    public function queueForget(Request $request, string $id): RedirectResponse
    {
        Artisan::call('queue:forget', ['id' => [$id]]);
        return redirect()->route('admin.queue')->with('success', "Job $id removed from failed jobs.");
    }
}
