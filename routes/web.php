<?php

use App\Http\Controllers\ProfileController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

use App\Http\Controllers\PoolController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\FarmerProfileController;

Route::get('/', [PoolController::class, 'index']);
Route::get('/farmer/login', [PoolController::class, 'login'])->name('farmer.login');
Route::get('/farmer/{launcher_id}/{tab?}', [FarmerProfileController::class, 'show'])->name('farmer.profile')
    ->whereIn('tab', ['overview', 'partials', 'harvesters', 'blocks', 'payouts']);

// Chia client generates login links at {pool_url}/login — handled by PoolController::login
Route::get('/login', [PoolController::class, 'login'])->name('login');

Route::get('/dashboard/{tab?}', [PoolController::class, 'dashboard'])
    ->middleware(['auth', 'verified'])
    ->whereIn('tab', ['overview', 'partials', 'harvesters', 'blocks', 'payouts'])
    ->name('dashboard');

Route::get('/leaderboard', [LeaderboardController::class, 'index'])
    ->middleware(['auth'])
    ->name('leaderboard');

Route::get('/docs', function () {
    return Inertia::render('Docs');
})->name('docs');

Route::get('/testing/{tab?}', function (string $tab = 'coverage') {
    $tab = in_array($tab, ['coverage', 'security', 'analysis', 'frontend', 'vulnerabilities', 'pentest']) ? $tab : 'coverage';

    // --- Test Results (Coverage tab) ---
    $reportData = ['suites' => [], 'summary' => ['tests' => 0, 'assertions' => 0, 'failures' => 0, 'errors' => 0, 'time' => 0]];

    $xmlPath = public_path('reports/test-results.xml');
    if (file_exists($xmlPath)) {
        try {
            $xml = simplexml_load_file($xmlPath);
            $rootSuite = $xml->testsuite;
            $reportData['summary'] = [
                'tests' => (int) $rootSuite['tests'],
                'assertions' => (int) $rootSuite['assertions'],
                'failures' => (int) $rootSuite['failures'],
                'errors' => (int) $rootSuite['errors'],
                'time' => round((float) $rootSuite['time'], 2),
            ];
            foreach ($rootSuite->testsuite as $groupSuite) {
                $groupName = (string) $groupSuite['name'];
                foreach ($groupSuite->testsuite as $suite) {
                    $tests = [];
                    foreach ($suite->testcase as $case) {
                        $tests[] = [
                            'name' => (string) $case['name'],
                            'time' => round((float) $case['time'], 3),
                            'passed' => !isset($case->failure) && !isset($case->error),
                        ];
                    }
                    $reportData['suites'][] = [
                        'name' => (string) $suite['name'],
                        'tests' => (int) $suite['tests'],
                        'assertions' => (int) $suite['assertions'],
                        'failures' => (int) $suite['failures'],
                        'errors' => (int) $suite['errors'],
                        'time' => round((float) $suite['time'], 2),
                        'testCases' => $tests,
                        'group' => strtolower($groupName) === 'unit' ? 'unit' : 'feature',
                    ];
                }
            }
        } catch (\Exception $e) {
            // Silently fail — show empty report
        }
    }

    $mdPath = public_path('reports/test-report.md');
    $reportData['markdownAvailable'] = file_exists($mdPath);

    // --- Coverage Statistics ---
    $coverageStats = [
        'overall' => ['lines_pct' => 0, 'methods_pct' => 0, 'classes_pct' => 0],
        'directories' => [],
    ];

    $parseCoverageHtml = null;
    $parseCoverageHtml = function (string $htmlPath, string $baseDir, int $depth = 0) use (&$parseCoverageHtml): array {
        if ($depth > 5 || !file_exists($htmlPath)) {
            return [];
        }
        $html = file_get_contents($htmlPath);
        $entries = [];

        preg_match_all('/<tr>\s*<td[^>]*>(.*?)<\/td>(.*?)<\/tr>/s', $html, $rows, PREG_SET_ORDER);

        foreach ($rows as $row) {
            $firstCell = $row[1];
            $restCells = $row[2];
            $label = trim(preg_replace('/\s+/', ' ', strip_tags($firstCell)));

            if ($label === 'Total' || $label === '' || $label === '&nbsp;') {
                continue;
            }

            $isDir = str_contains($firstCell, 'file-directory');
            preg_match_all('/aria-valuenow="([\d.]+)"/', $restCells, $pctMatches);
            $pcts = $pctMatches[1] ?? [];

            $entry = [
                'name' => $label,
                'type' => $isDir ? 'directory' : 'file',
                'lines_pct' => isset($pcts[0]) ? round((float) $pcts[0], 2) : null,
                'methods_pct' => isset($pcts[1]) ? round((float) $pcts[1], 2) : null,
                'classes_pct' => isset($pcts[2]) ? round((float) $pcts[2], 2) : null,
            ];

            if ($isDir) {
                if (preg_match('/href="([^"]+)"/', $firstCell, $hrefMatch)) {
                    $childPath = $baseDir . '/' . $hrefMatch[1];
                    $childBaseDir = dirname($childPath);
                    $entry['children'] = $parseCoverageHtml($childPath, $childBaseDir, $depth + 1);
                } else {
                    $entry['children'] = [];
                }
            }

            $entries[] = $entry;
        }

        return $entries;
    };

    $coverageHtml = public_path('coverage/index.html');
    if (file_exists($coverageHtml)) {
        try {
            $coverageBaseDir = public_path('coverage');
            $allEntries = $parseCoverageHtml($coverageHtml, $coverageBaseDir);

            $html = file_get_contents($coverageHtml);
            if (preg_match('/<tr>\s*<td[^>]*>Total<\/td>(.*?)<\/tr>/s', $html, $totalRow)) {
                preg_match_all('/aria-valuenow="([\d.]+)"/', $totalRow[1], $totalPcts);
                $pcts = $totalPcts[1] ?? [];
                $coverageStats['overall'] = [
                    'name' => 'Total',
                    'lines_pct' => isset($pcts[0]) ? round((float) $pcts[0], 2) : 0,
                    'methods_pct' => isset($pcts[1]) ? round((float) $pcts[1], 2) : 0,
                    'classes_pct' => isset($pcts[2]) ? round((float) $pcts[2], 2) : 0,
                ];
            }

            $coverageStats['directories'] = $allEntries;
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    $historyPath = public_path('reports/coverage-history.json');
    $coverageHistory = [];
    if (file_exists($historyPath)) {
        $decoded = json_decode(file_get_contents($historyPath), true);
        if (is_array($decoded)) {
            $coverageHistory = $decoded;
        }
    }

    // --- Security Scan Data ---
    $scanData = ['summary' => [], 'targets' => [], 'vulnerabilities' => [], 'metadata' => []];

    $jsonPath = public_path('reports/security-scan.json');
    if (file_exists($jsonPath)) {
        try {
            $data = json_decode(file_get_contents($jsonPath), true);
            $scanData['metadata'] = [
                'image' => $data['ArtifactName'] ?? 'unknown',
                'os' => ($data['Metadata']['OS']['Family'] ?? '?') . ' ' . ($data['Metadata']['OS']['Name'] ?? '?'),
            ];
            $severityCounts = ['CRITICAL' => 0, 'HIGH' => 0, 'MEDIUM' => 0, 'LOW' => 0, 'UNKNOWN' => 0];
            foreach ($data['Results'] ?? [] as $result) {
                $vulnCount = count($result['Vulnerabilities'] ?? []);
                $scanData['targets'][] = [
                    'target' => $result['Target'] ?? '?',
                    'type' => $result['Type'] ?? '?',
                    'vulnerabilities' => $vulnCount,
                ];
                foreach ($result['Vulnerabilities'] ?? [] as $v) {
                    $sev = $v['Severity'] ?? 'UNKNOWN';
                    $severityCounts[$sev] = ($severityCounts[$sev] ?? 0) + 1;
                    $scanData['vulnerabilities'][] = [
                        'id' => $v['VulnerabilityID'] ?? '?',
                        'package' => $v['PkgName'] ?? '?',
                        'installed' => $v['InstalledVersion'] ?? '?',
                        'fixed' => $v['FixedVersion'] ?? 'n/a',
                        'severity' => $sev,
                        'title' => substr($v['Title'] ?? '', 0, 120),
                    ];
                }
            }
            $scanData['summary'] = $severityCounts;
            $scanData['total'] = array_sum($severityCounts);
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    // --- Static Analysis Data (Larastan) ---
    // Read configured Larastan level from phpstan.neon
    $larastanLevel = 6;
    $phpstanNeonPath = base_path('phpstan.neon');
    if (file_exists($phpstanNeonPath)) {
        $neonContent = file_get_contents($phpstanNeonPath);
        if ($neonContent !== false && preg_match('/level:\s*(\d+)/', $neonContent, $m)) {
            $larastanLevel = (int) $m[1];
        }
    }
    $analysisData = ['totals' => ['errors' => 0, 'file_errors' => 0], 'files' => [], 'metadata' => ['level' => $larastanLevel]];

    $analysisPath = public_path('reports/analysis-report.json');
    if (file_exists($analysisPath)) {
        try {
            $decoded = json_decode(file_get_contents($analysisPath), true);
            if (is_array($decoded)) {
                $analysisData = $decoded;
                $analysisData['metadata'] = $analysisData['metadata'] ?? ['level' => $larastanLevel];
            }
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    // --- Frontend (Vitest) Test Results ---
    $frontendData = [
        'suites' => [],
        'summary' => ['tests' => 0, 'failures' => 0, 'errors' => 0, 'time' => 0, 'skipped' => 0],
        'coverage' => ['total' => null, 'files' => []],
    ];

    $feXmlPath = public_path('reports/frontend-test-results.xml');
    if (file_exists($feXmlPath)) {
        try {
            $feXml = simplexml_load_file($feXmlPath);
            $frontendData['summary'] = [
                'tests' => (int) $feXml['tests'],
                'failures' => (int) $feXml['failures'],
                'errors' => (int) $feXml['errors'],
                'time' => round((float) $feXml['time'], 2),
                'skipped' => 0,
            ];
            foreach ($feXml->testsuite as $suite) {
                $tests = [];
                $skipped = 0;
                foreach ($suite->testcase as $case) {
                    $passed = !isset($case->failure) && !isset($case->error);
                    $isSkipped = isset($case->skipped);
                    if ($isSkipped)
                        $skipped++;
                    $tests[] = [
                        'name' => (string) $case['name'],
                        'time' => round((float) $case['time'], 3),
                        'passed' => $passed && !$isSkipped,
                        'skipped' => $isSkipped,
                    ];
                }
                // Derive short suite name from classname path
                $suiteName = (string) $suite['name'];
                $shortName = preg_replace('/\.test\.(jsx|js|tsx|ts)$/', '', basename($suiteName));
                $frontendData['suites'][] = [
                    'name' => $shortName,
                    'file' => $suiteName,
                    'tests' => (int) $suite['tests'],
                    'failures' => (int) $suite['failures'],
                    'errors' => (int) $suite['errors'],
                    'skipped' => $skipped,
                    'time' => round((float) $suite['time'], 3),
                    'testCases' => $tests,
                ];
            }
            // Sum skipped
            $frontendData['summary']['skipped'] = array_sum(array_column($frontendData['suites'], 'skipped'));
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    // --- Frontend Coverage (V8 json-summary) ---
    $feCoveragePath = public_path('frontend-coverage/coverage-summary.json');
    if (file_exists($feCoveragePath)) {
        try {
            $feCov = json_decode(file_get_contents($feCoveragePath), true);
            if (is_array($feCov)) {
                // Extract totals
                if (isset($feCov['total'])) {
                    $frontendData['coverage']['total'] = [
                        'lines' => $feCov['total']['lines']['pct'] ?? 0,
                        'statements' => $feCov['total']['statements']['pct'] ?? 0,
                        'functions' => $feCov['total']['functions']['pct'] ?? 0,
                        'branches' => $feCov['total']['branches']['pct'] ?? 0,
                    ];
                }
                // Per-file entries (strip absolute path prefix)
                $projectRoot = base_path() . '/';
                foreach ($feCov as $filePath => $metrics) {
                    if ($filePath === 'total')
                        continue;
                    $relativePath = str_starts_with($filePath, $projectRoot)
                        ? substr($filePath, strlen($projectRoot))
                        : $filePath;
                    $frontendData['coverage']['files'][] = [
                        'file' => $relativePath,
                        'name' => basename($relativePath),
                        'lines' => $metrics['lines']['pct'] ?? 0,
                        'statements' => $metrics['statements']['pct'] ?? 0,
                        'functions' => $metrics['functions']['pct'] ?? 0,
                        'branches' => $metrics['branches']['pct'] ?? 0,
                    ];
                }
                // Sort files by name
                usort($frontendData['coverage']['files'], fn($a, $b) => strcmp($a['name'], $b['name']));
            }
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    // --- Network Vulnerability Scan Data (Nuclei) ---
    $vulnScanData = ['metadata' => [], 'summary' => [], 'total' => 0, 'targets' => [], 'findings' => []];

    $vulnPath = public_path('reports/vuln-scan.json');
    if (file_exists($vulnPath)) {
        try {
            $decoded = json_decode(file_get_contents($vulnPath), true);
            if (is_array($decoded)) {
                $vulnScanData = $decoded;
            }
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    // --- AI Pentest Scan Data (NeuroSploit) ---
    $pentestData = null;
    $pentestPath = public_path('reports/neurosploit-report.json');
    if (file_exists($pentestPath)) {
        try {
            $decoded = json_decode(file_get_contents($pentestPath), true);
            if (is_array($decoded)) {
                $pentestData = $decoded;
            }
        } catch (\Exception $e) {
            // Silently fail
        }
    }

    return Inertia::render('Reports/Testing', [
        'reportData' => $reportData,
        'coverageStats' => $coverageStats,
        'coverageHistory' => $coverageHistory,
        'scanData' => $scanData,
        'analysisData' => $analysisData,
        'frontendData' => $frontendData,
        'vulnScanData' => $vulnScanData,
        'pentestData' => $pentestData,
        'activeTab' => $tab,
    ]);
})->middleware(['auth', 'admin'])->name('testing');

// Dev Route for easy testing
if (app()->environment('local', 'testing', 'production')) {
    Route::get('/dev/login', function () {
        $farmers = \App\Models\Farmer::all()->map(function ($farmer) {
            $farmer->is_hero = $farmer->launcher_id === '0x1111111111111111111111111111111111111111111111111111111111111111';
            return $farmer;
        });
        return Inertia::render('DevLogin', ['farmers' => $farmers]);
    })->name('dev.login');

    Route::post('/dev/login/{launcher_id}', function ($launcherId) {
        $farmer = \App\Models\Farmer::findOrFail($launcherId);
        \Illuminate\Support\Facades\Auth::login($farmer);
        return redirect()->route('dashboard');
    })->name('dev.login.submit');
}

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::patch('/profile/pool-settings', [ProfileController::class, 'updatePoolSettings'])->name('profile.pool-settings.update');
    Route::patch('/profile/session-lifetime', [ProfileController::class, 'updateSessionLifetime'])->name('profile.session-lifetime.update');
    Route::patch('/profile/theme', [ProfileController::class, 'updateTheme'])->name('profile.theme');
    Route::post('/profile/picture', [ProfileController::class, 'uploadProfilePicture'])->name('profile.picture.upload');
    Route::post('/profile/nft-pfp', [ProfileController::class, 'setNftPfp'])->name('profile.nft-pfp');
    Route::get('/profile/payouts/{year}/{month}/csv', [ProfileController::class, 'downloadPayoutsCsv'])->name('profile.payouts.csv');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

use App\Http\Controllers\AdminController;
use App\Http\Controllers\CostReportController;

Route::middleware(['auth', 'admin'])->prefix('admin')->group(function () {
    Route::get('/', [AdminController::class, 'dashboard'])->name('admin.dashboard');
    Route::get('/settings', [AdminController::class, 'settings'])->name('admin.settings');
    Route::post('/settings', [AdminController::class, 'updateSettings'])->name('admin.settings.update');
    Route::get('/wallet', [AdminController::class, 'walletConfig'])->name('admin.wallet');
    Route::post('/wallet', [AdminController::class, 'updateWalletConfig'])->name('admin.wallet.update');
    Route::post('/wallet/test', [AdminController::class, 'testWalletConnection'])->name('admin.wallet.test');
    Route::get('/payouts', [AdminController::class, 'payouts'])->name('admin.payouts');
    Route::get('/payouts/export', [AdminController::class, 'payoutExport'])->name('admin.payouts.export');
    Route::get('/payouts/{batch}', [AdminController::class, 'payoutBatch'])->name('admin.payouts.batch');
    Route::get('/queue', [AdminController::class, 'queue'])->name('admin.queue');
    Route::post('/queue/process', [AdminController::class, 'queueProcessPending'])->name('admin.queue.process');
    Route::delete('/queue/pending/{uuid}', [AdminController::class, 'queueDeletePending'])->name('admin.queue.delete-pending');
    Route::post('/queue/retry/{id}', [AdminController::class, 'queueRetry'])->name('admin.queue.retry');
    Route::delete('/queue/forget/{id}', [AdminController::class, 'queueForget'])->name('admin.queue.forget');
    Route::get('/costs', [CostReportController::class, 'show'])->name('admin.cost-report');
});

require __DIR__ . '/auth.php';
