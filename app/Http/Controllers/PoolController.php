<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use App\Models\Partial;
use App\Events\PartialReceived;
use App\Events\PoolStatsUpdated;
use App\Services\BlsService;
use App\Services\PoolEngineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

class PoolController extends Controller
{
    protected BlsService $blsService;
    protected PoolEngineService $engine;

    public function __construct(BlsService $blsService, PoolEngineService $engine)
    {
        $this->blsService = $blsService;
        $this->engine = $engine;
    }

    public function index(): Response
    {
        $blockchainState = null;
        try {
            $service = app(\App\Services\ChiaService::class);
            $state = $service->getBlockchainState();
            $blockchainState = $state['blockchain_state'] ?? null;
        } catch (\Exception $e) {
            Log::error("Failed to fetch blockchain state: " . $e->getMessage());
        }

        // 1. Global Stats (Moved from Dashboard)
        $latestStat = \App\Models\PoolStat::latest('created_at')->first();
        $netspaceString = $latestStat
            ? round($latestStat->netspace / pow(1024, 6), 2) . ' EiB'
            : 'N/A';

        $globalStats = [
            'network_space' => $netspaceString,
            'pool_space' => number_format(\App\Models\Farmer::sum('points') / 100, 2) . ' PiB',
            'farmers_online' => \App\Models\Farmer::where('is_pool_member', true)->count(),
            'time_since_block' => \App\Models\Block::latest()->first()
                ? now()->diffForHumans(\App\Models\Block::latest()->first()->created_at, \Carbon\CarbonInterface::DIFF_ABSOLUTE)
                : 'N/A',
        ];

        // 2. Chart Data (Network Space vs Pool Space vs Difficulty vs ETW)
        $chartData = \App\Models\PoolStat::where('created_at', '>=', now()->subDays(30))
            ->orderBy('created_at', 'asc')
            ->get()
            ->map(function ($stat) {
                return [
                    'date' => $stat->created_at->format('M d'),
                    'netspace' => round($stat->netspace / pow(1024, 6), 2),
                    'poolspace' => round($stat->pool_space / 100, 2), // pool_space is measured in difficulty points, formula is points/100 = PiB
                    'difficulty' => $stat->difficulty,
                    'etw' => round((float) $stat->etw, 4),
                ];
            })->toArray();

        if (empty($chartData)) {
            $chartData[] = [
                'date' => now()->format('M d'),
                'netspace' => 0,
                'poolspace' => 0,
                'difficulty' => 0,
                'etw' => 0,
            ];
        }

        // 3. Recent Blocks (Last 20) with Luck
        $blocks = \App\Models\Block::with('farmer')->latest('timestamp')->take(20)->get();

        $recentBlocks = $blocks->map(function ($block) {
            $luck = $block->luck;
            return [
                'height' => number_format($block->height, 0, '.', ','),
                'timestamp' => \Carbon\Carbon::createFromTimestamp($block->timestamp)->toIso8601String(),
                'farmer' => $block->farmer ? $block->farmer->launcher_id : 'Unknown',
                'reward' => number_format($block->amount / pow(10, 12), 2) . ' XCH',
                'luck' => $luck !== null ? $luck : '—',
                'luck_class' => $luck === null ? 'text-gray-400' : ($luck < 100 ? 'text-green-500' : ($luck < 200 ? 'text-yellow-500' : 'text-red-500')),
            ];
        });

        return Inertia::render('Welcome', [
            'canLogin' => \Illuminate\Support\Facades\Route::has('login'),
            'canRegister' => \Illuminate\Support\Facades\Route::has('register'),
            'laravelVersion' => \Illuminate\Foundation\Application::VERSION,
            'phpVersion' => PHP_VERSION,
            'blockchainState' => $blockchainState,
            'globalStats' => $globalStats,
            'chartData' => $chartData,
            'recentBlocks' => $recentBlocks,
        ]);
    }



    public function poolInfo(): JsonResponse
    {
        // The pool engine (app_protocol) is the source of truth for pool identity.
        return response()->json($this->engine->poolInfo());
    }

    public function getFarmer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'launcher_id' => 'required|string',
            'authentication_token' => 'required', // numeric
            'signature' => 'required|string',
        ]);

        $launcherId = $this->ensureHex($validated['launcher_id']);

        // The engine enforces the authentication token + BLS signature and
        // returns the farmer's live record (difficulty, points, payout).
        return response()->json($this->engine->getFarmer(
            $launcherId,
            (string) $validated['authentication_token'],
            $validated['signature'],
        ));
    }

    public function postFarmer(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        // The engine verifies the authentication token, resolves + validates the
        // singleton on-chain, verifies the owner signature, derives the correct
        // p2_singleton_puzzle_hash / delay, and registers the farmer.
        $result = $this->engine->postFarmer($body);

        // On success, mirror the farmer into the local dashboard DB so the
        // human-facing UI (leaderboard, profile, stats) has a row to read.
        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($body['payload'] ?? []);
        }

        return response()->json($result);
    }

    public function postPartial(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['aggregate_signature'])) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        // The engine performs the full verification: aggregate BLS signature,
        // pool-contract hash match, signage-point liveness + TOCTOU limit,
        // proof-of-space (quality string), and difficulty adjustment — then
        // queues the partial for reorg-safe confirmation and point crediting.
        $result = $this->engine->postPartial($body);

        if (! isset($result['error_code'])) {
            $this->mirrorPartialFromEngine($body['payload'] ?? [], $result);
        }

        return response()->json($result);
    }

    public function putFarmer(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature'])) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        // The engine validates the token, re-resolves the singleton, verifies the
        // owner signature, applies the payout / auth-key / suggested-difficulty
        // updates (with the difficulty-change cooldown).
        $result = $this->engine->putFarmer($body);

        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($body['payload'] ?? []);
        }

        return response()->json($result);
    }

    public function login(Request $request): Response|RedirectResponse
    {
        if (!$request->has(['launcher_id', 'authentication_token', 'signature'])) {
            return redirect()->route('docs', ['tab' => 'setup'])
                ->with('status', 'Login and registration is handled automatically through the Chia client.');
        }

        Log::info('Login attempt', ['params' => $request->only(['launcher_id', 'authentication_token', 'signature'])]);

        $validated = $request->validate([
            'launcher_id' => 'required|string',
            'authentication_token' => 'required',
            'signature' => 'required|string',
        ]);

        $launcherId = $this->ensureHex($validated['launcher_id']);
        $farmer = Farmer::find($launcherId);

        if (!$farmer) {
            Log::warning('Login failed: farmer not found', ['launcher_id' => $launcherId]);
            return redirect('/')->withErrors(['login_error' => 'Unknown farmer. Please join the pool first.']);
        }

        Log::info('Login: farmer found', ['launcher_id' => $launcherId, 'auth_pk' => $farmer->authentication_public_key]);

        // Validate token freshness using Chia pooling protocol format
        // Token = int(floor(current_utc_minutes / authentication_token_timeout))
        $token = (int) $validated['authentication_token'];
        $timeout = (int) config('pool.authentication_token_timeout', 5);
        Log::info('Login: validating token', ['token' => $token, 'timeout' => $timeout]);
        if (!$this->blsService->validateAuthenticationToken($token, $timeout)) {
            Log::warning('Login failed: token expired', ['token' => $token]);
            return redirect('/')->withErrors(['login_error' => 'Login link expired. Please generate a new one.']);
        }

        // Verify Signature using Chia pooling protocol AuthenticationPayload
        // message = std_hash(AuthenticationPayload("get_login", launcher_id, target_puzzle_hash, token))
        $targetPuzzleHash = config('pool.target_puzzle_hash');
        Log::info('Login: verifying signature', [
            'launcher_id' => $launcherId,
            'target_puzzle_hash' => $targetPuzzleHash,
            'token' => $token,
        ]);
        if (
            !$this->blsService->verifyLogin(
                $farmer->authentication_public_key,
                $launcherId,
                $targetPuzzleHash,
                $token,
                $validated['signature']
            )
        ) {
            Log::warning('Login failed: invalid signature');
            return redirect('/')->withErrors(['login_error' => 'Invalid signature.']);
        }

        Log::info('Login: signature verified, logging in farmer', ['launcher_id' => $launcherId]);

        \Illuminate\Support\Facades\Auth::login($farmer);

        // Apply the farmer's custom session lifetime if configured
        if ($farmer->session_lifetime) {
            config(['session.lifetime' => (int) $farmer->session_lifetime]);
        }

        return redirect()->route('dashboard');
    }

    // ------------------------------------------------------------------ #
    // V2 (pool2 / Chia 3.0 PoS2) pool API — pure forwarding to the v2 engine.
    // ------------------------------------------------------------------ #
    public function poolInfoV2(): JsonResponse
    {
        return response()->json($this->engine->poolInfoV2());
    }

    public function authV2(Request $request): JsonResponse
    {
        return response()->json($this->engine->authV2($request->query()));
    }

    public function getFarmerV2(Request $request): JsonResponse
    {
        return response()->json($this->engine->getFarmerV2($request->query()));
    }

    public function postFarmerV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        return response()->json($this->engine->postFarmerV2($body));
    }

    public function putFarmerV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        return response()->json($this->engine->putFarmerV2($body));
    }

    public function postPartialV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['aggregate_signature'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or aggregate_signature');
        }

        return response()->json($this->engine->postPartialV2($body));
    }

    public function dashboard(?string $tab = null): Response
    {
        /** @var \App\Models\Farmer $farmer */
        $farmer = \Illuminate\Support\Facades\Auth::user();

        // Reuse the rich FarmerProfile data assembly & view
        return app(FarmerProfileController::class)->show($farmer->launcher_id, $tab);
    }

    private function errorResponse(int $code, string $message): JsonResponse
    {
        return response()->json([
            'error_code' => $code,
            'error_message' => $message,
        ]);
    }

    private function ensureHex(string $str): string
    {
        if (!str_starts_with($str, '0x')) {
            return '0x' . $str;
        }
        return $str;
    }
}
