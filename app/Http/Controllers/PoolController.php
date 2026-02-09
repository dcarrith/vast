<?php

namespace App\Http\Controllers;

use App\Models\Farmer;
use App\Models\Partial;
use App\Services\BlsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PoolController extends Controller
{
    protected $blsService;

    public function __construct(BlsService $blsService)
    {
        $this->blsService = $blsService;
    }

    public function index()
    {
        $blockchainState = null;
        try {
            $service = app(\App\Services\ChiaService::class);
            $state = $service->getBlockchainState();
            $blockchainState = $state['blockchain_state'] ?? null;
        } catch (\Exception $e) {
            Log::error("Failed to fetch blockchain state: " . $e->getMessage());
        }

        return \Inertia\Inertia::render('Welcome', [
            'canLogin' => \Illuminate\Support\Facades\Route::has('login'),
            'canRegister' => \Illuminate\Support\Facades\Route::has('register'),
            'laravelVersion' => \Illuminate\Foundation\Application::VERSION,
            'phpVersion' => PHP_VERSION,
            'blockchainState' => $blockchainState,
        ]);
    }



    public function poolInfo()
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
        ]);
    }

    public function getFarmer(Request $request)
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

    public function postFarmer(Request $request)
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

        return response()->json([
            'welcome_message' => 'Welcome to ' . config('pool.name') . '. Happy farming.',
        ]);
    }

    public function postPartial(Request $request)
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

        Partial::create([
            'launcher_id' => $launcherId,
            'timestamp' => time(),
            'difficulty' => $difficulty,
            'harvester_id' => $request->input('payload.harvester_id'), // Not always present? Spec has `harvester_id` in root of body?
            // Spec says `harvester_id` is in `payload`? No, example request shows `payload` and `aggregate_signature`.
            // Wait, spec example:
            // { "payload": { ..., "harvester_id": "..." }, "aggregate_signature": "..." }
            // So it is inside payload.
        ]);

        return response()->json([
            'new_difficulty' => $farmer->difficulty, // Can adjust based on recent partials
        ]);
    }

    public function putFarmer(Request $request)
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

    public function login(Request $request)
    {
        $validated = $request->validate([
            'launcher_id' => 'required|string',
            'authentication_token' => 'required',
            'signature' => 'required|string',
        ]);

        $launcherId = $this->ensureHex($validated['launcher_id']);
        $farmer = Farmer::find($launcherId);

        if (!$farmer) {
            return redirect('/')->withErrors(['login_error' => 'Unknown farmer. Please join the pool first.']);
        }

        // Validate token freshness
        $token = (int) $validated['authentication_token'];
        $timeout = config('pool.authentication_token_timeout', 90); // Default to 90s if not set
        if (abs(time() - $token) > $timeout) {
            return redirect('/')->withErrors(['login_error' => 'Login link expired. Please generate a new one.']);
        }

        // Verify Signature
        // The message is the authentication_token (uint64) serialized (8 bytes, big-endian).
        // SHA256 hash of the serialized message.
        $msgBytes = pack('J', $token);
        $msgHash = hash('sha256', $msgBytes);

        if (!$this->blsService->verify($farmer->authentication_public_key, $msgHash, $validated['signature'])) {
            return redirect('/')->withErrors(['login_error' => 'Invalid signature.']);
        }

        \Illuminate\Support\Facades\Auth::login($farmer);

        return redirect()->route('dashboard');
    }

    public function dashboard()
    {
        $farmer = \Illuminate\Support\Facades\Auth::user();

        // 1. Chart Data: Points (Sum of difficulty) per hour for the last 24h
        $partials = Partial::where('launcher_id', $farmer->launcher_id)
            ->where('timestamp', '>=', now()->subHours(24)->timestamp)
            ->get()
            ->groupBy(function ($item) {
                return date('H:00', $item->timestamp);
            })
            ->map(function ($group) {
                return $group->sum('difficulty');
            });

        // Fill in missing hours for a complete chart
        $chartData = [];
        for ($i = 23; $i >= 0; $i--) {
            $hour = now()->subHours($i)->format('H:00');
            $chartData[] = [
                'time' => $hour,
                'points' => $partials->get($hour, 0),
            ];
        }

        // 2. Recent Payouts
        $payouts = \App\Models\Payout::where('launcher_id', $farmer->launcher_id)
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(function ($payout) {
                return [
                    'id' => $payout->id,
                    'date' => $payout->created_at->format('Y-m-d'),
                    'amount' => number_format($payout->amount / 1000000000000, 4), // Mojos to XCH
                    'tx' => $payout->transaction_id ?? 'Pending',
                ];
            });

        // 3. Stats
        // Estimate size: Simple approximation (Points * k32_size / constant) - purely illustrative for now
        // Assuming 10 points/day ~= 1 TiB (Total guess for mock logic, real math requires specific difficulty params)
        $points24h = $partials->sum();
        $estSizeTiB = number_format($points24h / 100, 2);

        return \Inertia\Inertia::render('Dashboard', [
            'farmer' => $farmer,
            'stats' => [
                'current_points' => number_format($farmer->points),
                'difficulty' => $farmer->difficulty,
                'total_paid' => '0.00 XCH', // Need to calculate sum from payouts table
                'est_size' => $estSizeTiB . ' TiB',
            ],
            'chartData' => $chartData,
            'recentPayouts' => $payouts,
        ]);
    }

    private function errorResponse($code, $message)
    {
        return response()->json([
            'error_code' => $code,
            'error_message' => $message,
        ]);
    }

    private function ensureHex($str)
    {
        if (!str_starts_with($str, '0x')) {
            return '0x' . $str;
        }
        return $str;
    }
}
