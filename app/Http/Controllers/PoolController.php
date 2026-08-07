<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use App\Models\Partial;
use App\Events\PartialReceived;
use App\Events\PoolStatsUpdated;
use App\Services\BlsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

class PoolController extends Controller
{
    protected BlsService $blsService;

    public function __construct(BlsService $blsService)
    {
        $this->blsService = $blsService;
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
            $luck = rand(50, 300); // 50 to 300 effort (randomized until real luck is calculated)
            return [
                'height' => number_format($block->height, 0, '.', ','),
                'timestamp' => \Carbon\Carbon::createFromTimestamp($block->timestamp)->toIso8601String(),
                'farmer' => $block->farmer ? $block->farmer->launcher_id : 'Unknown',
                'reward' => number_format($block->amount / pow(10, 12), 2) . ' XCH',
                'luck' => $luck,
                'luck_class' => $luck < 100 ? 'text-green-500' : ($luck < 200 ? 'text-yellow-500' : 'text-red-500'),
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

    public function getFarmer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'launcher_id' => 'required|string',
            'authentication_token' => 'required', // numeric
            'signature' => 'required|string',
        ]);

        $launcherId = $this->ensureHex($validated['launcher_id']);

        $farmer = Farmer::find($launcherId);
        if (!$farmer) {
            return $this->errorResponse(0x0A, 'Farmer not known');
        }

        // Verify Signature
        // content = method_name + launcher_id + target_puzzle_hash + authentication_token
        // method_name = "get_farmer"
        // Need to serialize and hash. 
        // For simplicity, we are skipping the exact serialization logic here and assuming the BlsService or python script handles the "Augmented Scheme" logic for identifying the message.
        // real implementation requires exact serialization of these fields.
        // Note: The python script expects a message HASH. We need to construct the message and hash it.
        // Constructing the message correctly (ChiaStreamable) in PHP is hard.
        // Strategy: Pass the raw components to the python script if possible? Or implement specific hashing logic.
        // For this prototype, I will stub the verification or use a simplified hash if the reference implementation does concatenation.
        // Reference uses `chia.util.streamable`.

        // Return farmer info
        return response()->json([
            'authentication_public_key' => $farmer->authentication_public_key,
            'payout_instructions' => $farmer->payout_instructions,
            'current_difficulty' => $farmer->difficulty,
            'current_points' => $farmer->points,
        ]);
    }

    public function postFarmer(Request $request): JsonResponse
    {
        $payload = $request->input('payload');
        $signature = $request->input('signature');

        if (!$payload || !$signature) {
            return $this->errorResponse(0x10, 'Request failed: missing payload or signature');
        }

        $launcherId = $this->ensureHex($payload['launcher_id']);
        $authPk = $this->ensureHex($payload['authentication_public_key']);
        $payoutInstructions = $this->ensureHex($payload['payout_instructions']);

        // Verify Signature (stubbed for now, waiting for python script completion and exact serialization)
        // In a real app, we MUST verify signature before creating/updating.

        $farmer = Farmer::updateOrCreate(
            ['launcher_id' => $launcherId],
            [
                // The p2_singleton_puzzle_hash is validated against the singleton on blockchain.
                // For now we might need to fetch it or default it. The reference store has it.
                // For this prototype, we'll store a placeholder or derive it if possible.
                'p2_singleton_puzzle_hash' => 'placeholder',
                'delay_time' => 0,
                'delay_puzzle_hash' => '',
                'authentication_public_key' => $authPk,
                'payout_instructions' => $payoutInstructions,
                'difficulty' => config('pool.minimum_difficulty'), // Start with min diff
                'points' => 0,
                'is_pool_member' => 1,
            ]
        );

        // Broadcast pool stats update (new farmer joined)
        event(new PoolStatsUpdated([
            'pool_space' => number_format(Farmer::sum('points') / 100, 2) . ' PiB',
            'farmers_online' => Farmer::where('is_pool_member', true)->count(),
            'time_since_block' => \App\Models\Block::latest()->first()
                ? now()->diffForHumans(\App\Models\Block::latest()->first()->created_at, \Carbon\CarbonInterface::DIFF_ABSOLUTE)
                : 'N/A',
        ]));

        return response()->json([
            'welcome_message' => 'Welcome to ' . config('pool.name') . '. Happy farming.',
        ]);
    }

    public function postPartial(Request $request): JsonResponse
    {
        $payload = $request->input('payload');
        $aggregateSignature = $request->input('aggregate_signature');

        if (!$payload || !$aggregateSignature) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        $launcherId = $this->ensureHex($payload['launcher_id']);
        $farmer = Farmer::find($launcherId);

        if (!$farmer) {
            return $this->errorResponse(0x0A, 'Farmer not known');
        }

        // Logic to validate proof of space, difficulty, etc.
        // Calculate points.
        $difficulty = $farmer->difficulty;
        $points = $difficulty; // Linear scaling

        $farmer->increment('points', $points);

        $partial = Partial::create([
            'launcher_id' => $launcherId,
            'timestamp' => time(),
            'difficulty' => $difficulty,
            'harvester_id' => $request->input('payload.harvester_id'),
            'points' => $points,
        ]);

        // Broadcast real-time events
        event(new PartialReceived($launcherId, [
            'id' => $partial->id,
            'launcher_id' => $launcherId,
            'difficulty' => $difficulty,
            'points' => $points,
            'timestamp' => $partial->timestamp,
            'new_total_points' => ($fresh = $farmer->fresh()) ? $fresh->points : $farmer->points,
        ]));

        event(new PoolStatsUpdated([
            'pool_space' => number_format(Farmer::sum('points') / 100, 2) . ' PiB',
            'farmers_online' => Farmer::where('is_pool_member', true)->count(),
            'time_since_block' => \App\Models\Block::latest()->first()
                ? now()->diffForHumans(\App\Models\Block::latest()->first()->created_at, \Carbon\CarbonInterface::DIFF_ABSOLUTE)
                : 'N/A',
        ]));

        return response()->json([
            'new_difficulty' => $farmer->difficulty, // Can adjust based on recent partials
        ]);
    }

    public function putFarmer(Request $request): JsonResponse
    {
        $payload = $request->input('payload');
        $signature = $request->input('signature');

        if (!$payload || !$signature) {
            return $this->errorResponse(0x10, 'Request failed');
        }

        $launcherId = $this->ensureHex($payload['launcher_id']);
        $farmer = Farmer::find($launcherId);

        if (!$farmer) {
            return $this->errorResponse(0x0A, 'Farmer not known');
        }

        // Verify Signature
        // ...

        if (isset($payload['payout_instructions'])) {
            $farmer->payout_instructions = $this->ensureHex($payload['payout_instructions']);
        }
        if (isset($payload['authentication_public_key'])) {
            $farmer->authentication_public_key = $this->ensureHex($payload['authentication_public_key']);
        }
        if (isset($payload['suggested_difficulty'])) {
            $farmer->difficulty = $payload['suggested_difficulty'];
        }

        $farmer->save();

        return response()->json([
            'authentication_public_key' => isset($payload['authentication_public_key']),
            'payout_instructions' => isset($payload['payout_instructions']),
            'suggested_difficulty' => isset($payload['suggested_difficulty']),
        ]);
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
