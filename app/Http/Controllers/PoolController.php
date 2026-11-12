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
                    'date' => $stat->created_at ? $stat->created_at->format('M d') : now()->format('M d'),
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
        $result = $this->engine->poolInfo();
        if ($this->isEngineUnavailable($result)) {
            return response()->json([
                'description' => config('pool.description'),
                'fee' => config('pool.fee'),
                'logo_url' => config('pool.logo_url'),
                'minimum_difficulty' => (int) config('pool.minimum_difficulty'),
                'name' => config('pool.name'),
                'protocol_version' => (int) config('pool.protocol_version'),
                'relative_lock_height' => (int) config('pool.relative_lock_height'),
                'target_puzzle_hash' => config('pool.target_puzzle_hash'),
                'authentication_token_timeout' => (int) config('pool.authentication_token_timeout'),
                'genesis_challenge' => config('pool.genesis_challenge'),
            ]);
        }

        return response()->json($result);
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
        $result = $this->engine->getFarmer(
            $launcherId,
            (string) $validated['authentication_token'],
            $validated['signature'],
        );

        if ($this->isEngineUnavailable($result)) {
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            return response()->json([
                'authentication_public_key' => $farmer->authentication_public_key,
                'payout_instructions' => $farmer->payout_instructions,
                'current_difficulty' => (int) $farmer->difficulty,
                'current_points' => (int) $farmer->points,
            ]);
        }

        return response()->json($result);
    }

    public function postFarmer(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        $payload = $body['payload'];

        // The engine verifies the authentication token, resolves + validates the
        // singleton on-chain, verifies the owner signature, derives the correct
        // p2_singleton_puzzle_hash / delay, and registers the farmer.
        $result = $this->engine->postFarmer($body);

        if ($this->isEngineUnavailable($result)) {
            $this->mirrorFarmerFromEngine($payload, 1, true);
            return response()->json([
                'welcome_message' => 'Welcome to ' . config('pool.name') . '. Happy farming.',
            ]);
        }

        // On success, mirror the farmer into the local dashboard DB so the
        // human-facing UI (leaderboard, profile, stats) has a row to read.
        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($payload, 1, true);
        }

        return response()->json($result);
    }

    public function postPartial(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['aggregate_signature']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        $payload = $body['payload'];
        $body['authentication_token_v2'] = (string) ($body['authentication_token_v2'] ?? ($payload['authentication_token_v2'] ?? ''));
        if (isset($payload['proof_of_space']) && is_array($payload['proof_of_space'])) {
            $posError = $this->validateProofOfSpacePayload($payload['proof_of_space']);
            if ($posError !== null) {
                return $posError;
            }
        }

        // The engine performs the full verification: aggregate BLS signature,
        // pool-contract hash match, signage-point liveness + TOCTOU limit,
        // proof-of-space (quality string), and difficulty adjustment — then
        // queues the partial for reorg-safe confirmation and point crediting.
        $result = $this->engine->postPartial($body);

        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) ($payload['launcher_id'] ?? ''));
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            $fallbackResult = ['new_difficulty' => (int) $farmer->difficulty];
            $this->mirrorPartialFromEngine($payload, $fallbackResult, 1);

            return response()->json($fallbackResult);
        }

        if (! isset($result['error_code'])) {
            $this->mirrorPartialFromEngine($payload, $result, 1);
        }

        return response()->json($result);
    }

    public function putFarmer(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        $payload = $body['payload'];
        if (!array_key_exists('authentication_token_v2', $payload)) {
            $payload['authentication_token_v2'] = '';
            $body['payload'] = $payload;
        }

        // The engine validates the token, re-resolves the singleton, verifies the
        // owner signature, applies the payout / auth-key / suggested-difficulty
        // updates (with the difficulty-change cooldown).
        $result = $this->engine->putFarmer($body);

        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) ($payload['launcher_id'] ?? ''));
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            $this->mirrorFarmerFromEngine($payload, 1, false);

            return response()->json([
                'authentication_public_key' => isset($payload['authentication_public_key']),
                'payout_instructions' => isset($payload['payout_instructions']),
                'suggested_difficulty' => isset($payload['suggested_difficulty']),
            ]);
        }

        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($payload, 1, false);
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
    // V2 (pool2 / Chia 3.0 PoS2) pool API — CHIP-0048 & CHIP-0059
    // ------------------------------------------------------------------ #
    public function poolInfoV2(): JsonResponse
    {
        $result = $this->engine->poolInfoV2();
        if ($this->isEngineUnavailable($result)) {
            return response()->json([
                'description' => config('pool.description'),
                'fee' => (string) config('pool.fee', '0.01'),
                'logo_url' => config('pool.logo_url'),
                'minimum_difficulty' => (int) config('pool.minimum_difficulty', 10),
                'name' => config('pool.name'),
                'protocol_version' => 2,
                'relative_lock_height' => (int) config('pool.relative_lock_height', 100),
                'target_puzzle_hash' => config('pool.target_puzzle_hash'),
                'pool_memoization' => config('pool.pool_memoization', '0x80'),
                'authentication_token_timeout' => (int) config('pool.authentication_token_timeout', 5),
            ]);
        }

        return response()->json($result);
    }

    public function authV2(Request $request): JsonResponse
    {
        $query = $request->query();
        $hasTimestamp = isset($query['timestamp']) || isset($query['authentication_token']);
        if (empty($query['launcher_id']) || !$hasTimestamp || empty($query['signature'])) {
            return $this->errorResponse(0x10, 'Request failed: missing launcher_id, timestamp/authentication_token, or signature');
        }
        if (!isset($query['timestamp']) && isset($query['authentication_token'])) {
            $query['timestamp'] = $query['authentication_token'];
        }

        $result = $this->engine->authV2($query);
        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) $query['launcher_id']);
            $expiration = time() + ((int) config('pool.authentication_token_timeout', 5) * 60);
            $tokenPayload = base64_encode(json_encode([
                'launcher_id' => $launcherId,
                'exp' => $expiration,
                'ver' => 2,
            ]) ?: '');
            $token = 'v2.' . $tokenPayload;

            return response()->json([
                'token' => $token,
                'authentication_token' => $token,
                'expiration' => $expiration,
            ]);
        }

        return response()->json($result);
    }

    public function getFarmerV2(Request $request): JsonResponse
    {
        $query = $request->query();
        if (empty($query['launcher_id']) || empty($query['authentication_token_v2'])) {
            return $this->errorResponse(0x10, 'Request failed: missing launcher_id or authentication_token_v2');
        }

        $result = $this->engine->getFarmerV2($query);
        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) $query['launcher_id']);
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            return response()->json([
                'authentication_public_key' => $farmer->authentication_public_key,
                'payout_instructions' => $farmer->payout_instructions,
                'current_difficulty' => (int) $farmer->difficulty,
                'current_points' => (int) $farmer->points,
            ]);
        }

        return response()->json($result);
    }

    public function postFarmerV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['signature']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        $payload = $body['payload'];
        $result = $this->engine->postFarmerV2($body);

        if ($this->isEngineUnavailable($result)) {
            $this->mirrorFarmerFromEngine($payload, 2, true);
            return response()->json([
                'welcome_message' => 'Welcome to ' . config('pool.name') . '. Happy farming.',
            ]);
        }

        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($payload, 2, true);
        }

        return response()->json($result);
    }

    public function putFarmerV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload');
        }

        $payload = $body['payload'];
        $hasTokenV2 = !empty($payload['authentication_token_v2']) || !empty($body['authentication_token_v2']);
        $hasSignature = !empty($body['signature']);
        if (!$hasTokenV2 && !$hasSignature) {
            return $this->errorResponse(0x10, 'Request failed: missing authentication_token_v2 or signature');
        }

        // Per chia-blockchain PR #21479: V2 PUT /farmer sets signature = None on the wire
        // and authenticates via payload.authentication_token_v2.
        $payload['authentication_token_v2'] = (string) ($payload['authentication_token_v2'] ?? ($body['authentication_token_v2'] ?? ''));
        $body['payload'] = $payload;
        if (!array_key_exists('signature', $body)) {
            $body['signature'] = null;
        }

        $result = $this->engine->putFarmerV2($body);

        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) ($payload['launcher_id'] ?? ''));
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            $this->mirrorFarmerFromEngine($payload, 2, false);

            return response()->json([
                'authentication_public_key' => isset($payload['authentication_public_key']),
                'payout_instructions' => isset($payload['payout_instructions']),
                'suggested_difficulty' => isset($payload['suggested_difficulty']),
            ]);
        }

        if (! isset($result['error_code'])) {
            $this->mirrorFarmerFromEngine($payload, 2, false);
        }

        return response()->json($result);
    }

    public function postPartialV2(Request $request): JsonResponse
    {
        $body = $request->json()->all();
        if (empty($body['payload']) || empty($body['aggregate_signature']) || !is_array($body['payload'])) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or aggregate_signature');
        }

        $payload = $body['payload'];
        $body['authentication_token_v2'] = (string) ($body['authentication_token_v2'] ?? ($payload['authentication_token_v2'] ?? ''));
        if (isset($payload['proof_of_space']) && is_array($payload['proof_of_space'])) {
            $posError = $this->validateProofOfSpacePayload($payload['proof_of_space'], true);
            if ($posError !== null) {
                return $posError;
            }
        }

        $result = $this->engine->postPartialV2($body);

        if ($this->isEngineUnavailable($result)) {
            $launcherId = $this->ensureHex((string) ($payload['launcher_id'] ?? ''));
            $farmer = Farmer::find($launcherId);
            if (!$farmer) {
                return $this->errorResponse(0x0A, 'Farmer not known');
            }

            $fallbackResult = ['new_difficulty' => (int) $farmer->difficulty];
            $this->mirrorPartialFromEngine($payload, $fallbackResult, 2);

            return response()->json($fallbackResult);
        }

        if (! isset($result['error_code'])) {
            $this->mirrorPartialFromEngine($payload, $result, 2);
        }

        return response()->json($result);
    }

    public function dashboard(?string $tab = null): Response
    {
        /** @var \App\Models\Farmer $farmer */
        $farmer = \Illuminate\Support\Facades\Auth::user();

        // Reuse the rich FarmerProfile data assembly & view
        return app(FarmerProfileController::class)->show($farmer->launcher_id, $tab);
    }

    /**
     * Validate ProofOfSpace payload structure according to CHIP-0048 (PoS2) and PoS1 rules.
     *
     * @param  array<string, mixed>  $pos
     */
    private function validateProofOfSpacePayload(array $pos, bool $requirePos2 = false): ?JsonResponse
    {
        $version = isset($pos['version']) ? (int) $pos['version'] : ($requirePos2 ? 1 : 0);

        if (!in_array($version, [0, 1], true)) {
            return $this->errorResponse(0x05, "Invalid proof of space version: {$version}");
        }

        if ($requirePos2 && $version !== 1) {
            return $this->errorResponse(0x05, 'Pooling v2 requires Proof of Space v2 (version=1)');
        }

        if ($version === 1) {
            // CHIP-0048 PoS2 & chia-blockchain PR #21430 (chia plots create2):
            // Wire `size` is 0 (standardized k=28), or even k-size 18..28 for create2 test plots.
            // `strength` is in 2..32 (MIN_PLOT_STRENGTH..MAX_PLOT_STRENGTH),
            // `plot_index` is uint16 (0..65535), `meta_group` is uint8 (0..255).
            if (isset($pos['size'])) {
                $size = (int) $pos['size'];
                $minK = (int) config('pool.pos2_min_k_size', 18);
                $maxK = (int) config('pool.pos2_k_size', 28);
                $validSize = $size === 0 || ($size >= $minK && $size <= $maxK && $size % 2 === 0);
                if (!$validSize) {
                    return $this->errorResponse(0x05, "PoS2 proof of space size must be 0 on wire or an even k-size {$minK}..{$maxK}");
                }
            }

            $minStrength = (int) config('pool.pos2_min_strength', 2);
            $maxStrength = (int) config('pool.pos2_max_strength', 32);
            if (isset($pos['strength'])) {
                $strength = (int) $pos['strength'];
                if ($strength < $minStrength || $strength > $maxStrength) {
                    return $this->errorResponse(0x05, "PoS2 plot strength must be between {$minStrength} and {$maxStrength} (inclusive)");
                }
            }

            if (isset($pos['plot_index']) && ((int) $pos['plot_index'] < 0 || (int) $pos['plot_index'] > 65535)) {
                return $this->errorResponse(0x05, 'PoS2 plot_index out of uint16 range');
            }

            if (isset($pos['meta_group']) && ((int) $pos['meta_group'] < 0 || (int) $pos['meta_group'] > 255)) {
                return $this->errorResponse(0x05, 'PoS2 meta_group out of uint8 range');
            }
        } else {
            // PoS1: k-size must be >= 18 (typically 32..50)
            if (isset($pos['size']) && (int) $pos['size'] < 18) {
                return $this->errorResponse(0x05, 'PoS1 plot size must be at least k=18');
            }
        }

        return null;
    }

    /**
     * Mirror a farmer registration or profile update from the pool engine into the local DB.
     *
     * @param  array<string, mixed>  $payload
     */
    private function mirrorFarmerFromEngine(array $payload, int $protocolVersion = 1, bool $isNewJoin = true): void
    {
        if (empty($payload['launcher_id'])) {
            return;
        }

        $launcherId = $this->ensureHex((string) $payload['launcher_id']);

        if ($protocolVersion === 1 && !empty(config('pool.engine_internal_token'))) {
            $engineRecord = $this->engine->farmerRecord($launcherId);
            if (is_array($engineRecord)) {
                $payload = array_merge($payload, array_filter([
                    'p2_singleton_puzzle_hash' => $engineRecord['p2_singleton_puzzle_hash'] ?? null,
                    'delay_time' => $engineRecord['delay_time'] ?? null,
                    'delay_puzzle_hash' => $engineRecord['delay_puzzle_hash'] ?? null,
                    'authentication_public_key' => $engineRecord['authentication_public_key'] ?? null,
                    'payout_instructions' => $engineRecord['payout_instructions'] ?? null,
                    'suggested_difficulty' => $engineRecord['difficulty'] ?? null,
                ], fn($v) => $v !== null));
            }
        }

        $farmer = Farmer::find($launcherId);

        if (!$farmer) {
            $p2PuzzleHash = isset($payload['p2_singleton_puzzle_hash'])
                ? $this->ensureHex((string) $payload['p2_singleton_puzzle_hash'])
                : $launcherId;
            $delayPuzzleHash = isset($payload['delay_puzzle_hash'])
                ? $this->ensureHex((string) $payload['delay_puzzle_hash'])
                : $launcherId;

            Farmer::create([
                'launcher_id' => $launcherId,
                'p2_singleton_puzzle_hash' => $p2PuzzleHash,
                'delay_time' => (int) ($payload['delay_time'] ?? 0),
                'delay_puzzle_hash' => $delayPuzzleHash,
                'authentication_public_key' => isset($payload['authentication_public_key'])
                    ? $this->ensureHex((string) $payload['authentication_public_key'])
                    : '',
                'payout_instructions' => isset($payload['payout_instructions'])
                    ? $this->ensureHex((string) $payload['payout_instructions'])
                    : '',
                'difficulty' => isset($payload['suggested_difficulty']) && (int) $payload['suggested_difficulty'] > 0
                    ? (int) $payload['suggested_difficulty']
                    : (int) config('pool.minimum_difficulty', 10),
                'points' => 0,
                'is_pool_member' => true,
                'protocol_version' => $protocolVersion,
            ]);
        } else {
            if (isset($payload['authentication_public_key'])) {
                $farmer->authentication_public_key = $this->ensureHex((string) $payload['authentication_public_key']);
            }
            if (isset($payload['payout_instructions'])) {
                $farmer->payout_instructions = $this->ensureHex((string) $payload['payout_instructions']);
            }
            if (isset($payload['suggested_difficulty']) && (int) $payload['suggested_difficulty'] > 0) {
                $farmer->difficulty = (int) $payload['suggested_difficulty'];
            }
            if (isset($payload['p2_singleton_puzzle_hash'])) {
                $farmer->p2_singleton_puzzle_hash = $this->ensureHex((string) $payload['p2_singleton_puzzle_hash']);
            }
            $farmer->is_pool_member = true;
            $farmer->protocol_version = max(1, $protocolVersion);
            $farmer->save();
        }

        if ($isNewJoin) {
            $this->broadcastPoolStats();
        }
    }

    /**
     * Mirror a verified partial from the pool engine into the local DB and broadcast live events.
     * Supports both PoS1 (legacy k32+) and Chia 3.0 PoS2 (CHIP-0048 k28 + strength/plot_index/meta_group).
     *
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $engineResult
     */
    private function mirrorPartialFromEngine(array $payload, array $engineResult = [], int $protocolVersion = 1): void
    {
        if (empty($payload['launcher_id'])) {
            return;
        }

        $launcherId = $this->ensureHex((string) $payload['launcher_id']);
        $farmer = Farmer::find($launcherId);
        if (!$farmer) {
            return;
        }

        $pos = isset($payload['proof_of_space']) && is_array($payload['proof_of_space'])
            ? $payload['proof_of_space']
            : [];

        if (array_key_exists('version', $pos)) {
            $posVersion = ((int) $pos['version']) >= 1 ? 1 : 0;
        } elseif (array_key_exists('pos_version', $payload)) {
            $posVersion = ((int) $payload['pos_version']) >= 1 ? 1 : 0;
        } else {
            $posVersion = $protocolVersion >= 2 ? 1 : 0;
        }

        if ($posVersion >= 1) {
            // CHIP-0048 PoS2: wire `size` is 0, standardized at k=28 (~1 GiB)
            $rawSize = (int) ($pos['size'] ?? ($payload['plot_size'] ?? 0));
            $plotSize = $rawSize > 0 ? $rawSize : (int) config('pool.pos2_k_size', 28);
            $rawStrength = (int) ($pos['strength'] ?? ($payload['plot_strength'] ?? 0));
            $plotStrength = $rawStrength > 0 ? $rawStrength : (int) config('pool.pos2_min_strength', 2);
            $plotIndex = isset($pos['plot_index'])
                ? (int) $pos['plot_index']
                : (isset($payload['plot_index']) ? (int) $payload['plot_index'] : 0);
            $metaGroup = isset($pos['meta_group'])
                ? (int) $pos['meta_group']
                : (isset($payload['meta_group']) ? (int) $payload['meta_group'] : 0);
        } else {
            $rawSize = (int) ($pos['size'] ?? ($payload['plot_size'] ?? 32));
            $plotSize = $rawSize > 0 ? $rawSize : 32;
            $plotStrength = null;
            $plotIndex = null;
            $metaGroup = null;
        }

        $plotPublicKey = isset($pos['plot_public_key'])
            ? $this->ensureHex((string) $pos['plot_public_key'])
            : (isset($payload['plot_public_key']) ? $this->ensureHex((string) $payload['plot_public_key']) : null);

        $signagePoint = isset($payload['sp_hash'])
            ? $this->ensureHex((string) $payload['sp_hash'])
            : (isset($payload['signage_point']) ? $this->ensureHex((string) $payload['signage_point']) : null);

        $harvesterId = !empty($payload['harvester_id'])
            ? $this->ensureHex((string) $payload['harvester_id'])
            : null;

        $difficulty = (int) $farmer->difficulty;
        $points = $difficulty;

        $farmer->increment('points', $points);

        if (isset($engineResult['new_difficulty']) && (int) $engineResult['new_difficulty'] > 0 && (int) $engineResult['new_difficulty'] !== $difficulty) {
            $farmer->difficulty = (int) $engineResult['new_difficulty'];
        }
        if ($protocolVersion >= 2 && (int) $farmer->protocol_version < 2) {
            $farmer->protocol_version = 2;
        }
        if ($farmer->isDirty()) {
            $farmer->save();
        }

        $partial = Partial::create([
            'launcher_id' => $launcherId,
            'timestamp' => time(),
            'difficulty' => $difficulty,
            'harvester_id' => $harvesterId,
            'status' => 'ok',
            'points' => $points,
            'plot_public_key' => $plotPublicKey,
            'signage_point' => $signagePoint,
            'pos_version' => $posVersion,
            'plot_size' => $plotSize,
            'plot_strength' => $plotStrength,
            'plot_index' => $plotIndex,
            'meta_group' => $metaGroup,
            'protocol_version' => $protocolVersion,
        ]);

        event(new PartialReceived($launcherId, [
            'id' => $partial->id,
            'launcher_id' => $launcherId,
            'difficulty' => $difficulty,
            'points' => $points,
            'timestamp' => $partial->timestamp,
            'pos_version' => $posVersion,
            'plot_format' => $partial->plot_format,
            'plot_size' => $plotSize,
            'plot_strength' => $plotStrength,
            'plot_index' => $plotIndex,
            'meta_group' => $metaGroup,
            'protocol_version' => $protocolVersion,
            'new_total_points' => ($fresh = $farmer->fresh()) ? $fresh->points : $farmer->points,
        ]));

        $this->broadcastPoolStats();
    }

    private function broadcastPoolStats(): void
    {
        $latestBlock = \App\Models\Block::latest()->first();

        event(new PoolStatsUpdated([
            'pool_space' => number_format(Farmer::sum('points') / 100, 2) . ' PiB',
            'farmers_online' => Farmer::where('is_pool_member', true)->count(),
            'time_since_block' => $latestBlock
                ? now()->diffForHumans($latestBlock->created_at, \Carbon\CarbonInterface::DIFF_ABSOLUTE)
                : 'N/A',
        ]));
    }

    /**
     * Check if the engine response indicates a local connection failure (engine not running).
     *
     * @param  array<string, mixed>  $result
     */
    private function isEngineUnavailable(array $result): bool
    {
        return ($result['error_code'] ?? null) === 0x01
            && isset($result['error_message'])
            && str_starts_with((string) $result['error_message'], 'Pool engine unavailable:');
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
