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
    public function handle()
    {
        $launcherId = $this->argument('launcher_id') ?? '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef';
        $seed = $this->option('seed');

        $farmer = Farmer::find($launcherId);
        if (!$farmer) {
            $this->error("Farmer with launcher_id $launcherId not found.");
            return 1;
        }

        $this->info("Generating login link for farmer: $launcherId");

        // Use python to generate signature
        $pythonScript = <<<PYTHON
try:
    from blspy import AugSchemeMPL
    import time
    import sys
    import hashlib
    
    seed_val = int("$seed")
    seed = bytes([seed_val]*32) 
    sk = AugSchemeMPL.key_gen(seed)
    pk = sk.get_g1()
    token = int(time.time()) 
    
    msg_bytes = token.to_bytes(8, "big")
    msg_hash = hashlib.sha256(msg_bytes).digest()
    
    sig = AugSchemeMPL.sign(sk, msg_hash)
    
    print(f"TOKEN:{token}:TOKEN")
    print(f"SIG:{sig}:SIG")
except Exception as e:
    print(f"ERROR:{e}:ERROR")
    sys.exit(1)
PYTHON;

        $result = Process::run(['/var/www/html/.venv/bin/python3', '-c', $pythonScript]);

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

        // Manually construct URL to respect port
        $url = "$baseUrl/farmer/login?launcher_id=$launcherId&authentication_token=$token&signature=$signature";

        $this->info("Login Link (Port $port):");
        $this->line($url);

        return 0;
    }
}
