<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Farmer;
use Illuminate\Support\Facades\Process;

class GenerateLoginLink extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'vast:generate-login-link {launcher_id?} {--seed=5} {--port=8989}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Generate a signed login link for a farmer. Default seed 5 corresponds to the demo farmer.';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $launcherId = $this->argument('launcher_id') ?? '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef';
        $seed = $this->option('seed');

        $farmer = Farmer::find($launcherId);
        if (!$farmer) {
            $this->error("Farmer with launcher_id $launcherId not found.");
            return 1;
        }

        $this->info("Generating login link for farmer: $launcherId");

        // Get pool config values needed for AuthenticationPayload
        $timeout = config('pool.authentication_token_timeout', 5);
        $targetPuzzleHash = config('pool.target_puzzle_hash');

        // Strip 0x prefix for python hex parsing
        $launcherIdHex = str_starts_with($launcherId, '0x') ? substr($launcherId, 2) : $launcherId;
        $targetPuzzleHashHex = str_starts_with($targetPuzzleHash, '0x') ? substr($targetPuzzleHash, 2) : $targetPuzzleHash;

        // Use python to generate signature using Chia protocol's AuthenticationPayload format
        // Manually serializes the payload (no dependency on full 'chia' package)
        $pythonScript = <<<PYTHON
try:
    from chia_rs import AugSchemeMPL
    import hashlib
    import struct
    import time
    import sys
    
    seed_val = int("$seed")
    seed = bytes([seed_val]*32) 
    sk = AugSchemeMPL.key_gen(seed)
    pk = sk.get_g1()
    
    # Token per Chia protocol: int(floor(current_utc_minutes / timeout))
    timeout = $timeout
    token = int(time.time() // 60 // timeout)
    
    # Manually serialize AuthenticationPayload (Chia Streamable format)
    # String: uint32(len) + utf-8 bytes
    # bytes32: raw 32 bytes
    # uint64: 8-byte big-endian
    method = b"get_login"
    launcher_id = bytes.fromhex("$launcherIdHex")
    target_puzzle_hash = bytes.fromhex("$targetPuzzleHashHex")
    
    payload = (
        struct.pack(">I", len(method)) + method
        + launcher_id
        + target_puzzle_hash
        + struct.pack(">Q", token)
    )
    message = hashlib.sha256(payload).digest()
    
    sig = AugSchemeMPL.sign(sk, message)
    
    print(f"TOKEN:{token}:TOKEN")
    print(f"SIG:{bytes(sig).hex()}:SIG")
except Exception as e:
    print(f"ERROR:{e}:ERROR")
    sys.exit(1)
PYTHON;

        $pythonPath = base_path('.venv/bin/python3');
        $result = Process::run([$pythonPath, '-c', $pythonScript]);

        if ($result->failed()) {
            $this->error("Failed to execute python script: " . $result->errorOutput());
            return 1;
        }

        $output = $result->output();
        preg_match('/TOKEN:(.*?):TOKEN/', $output, $tokenMatch);
        preg_match('/SIG:(.*?):SIG/', $output, $sigMatch);

        if (!isset($tokenMatch[1]) || !isset($sigMatch[1])) {
            $this->error("Failed to parse python output: $output");
            return 1;
        }

        $token = $tokenMatch[1];
        $signature = $sigMatch[1];

        $port = $this->option('port');
        $baseUrl = "http://localhost:$port";

        // Use /login path to match Chia client format
        $url = "$baseUrl/login?launcher_id=$launcherId&authentication_token=$token&signature=$signature";

        $this->info("Login Link (Port $port):");
        $this->line($url);

        return 0;
    }
}
