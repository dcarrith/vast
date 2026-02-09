<?php

namespace App\Services;

use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Log;

class BlsService
{
    /**
     * Verify a BLS signature using the python script.
     *
     * @param string $publicKey Hex string of public key
     * @param string $messageHash Hex string of the message hash (sha256 of serialized payload)
     * @param string $signature Hex string of the signature
     * @return bool
     */
    public function verify(string $publicKey, string $messageHash, string $signature): bool
    {
        // Ensure hex strings don't have 0x prefix for the script, or handle it there.
        // The script uses bytes.fromhex which handles strings without 0x.
        // If they have 0x, we should strip it.
        $publicKey = $this->stripPrefix($publicKey);
        $messageHash = $this->stripPrefix($messageHash);
        $signature = $this->stripPrefix($signature);

        $scriptPath = base_path('scripts/verify_signature.py');
        $pythonPath = base_path('.venv/bin/python3');
        $command = [$pythonPath, $scriptPath, '--pk', $publicKey, '--msg', $messageHash, '--sig', $signature];

        Log::info('Running BLS verification command', ['command' => implode(' ', $command)]);

        try {
            $result = Process::run($command);
        } catch (\Exception $e) {
            Log::error('BLS Verification Exception: ' . $e->getMessage());
            return false;
        }

        if ($result->successful()) {
            return true;
        }

        if ($result->exitCode() !== 1) {
            // Script failed with checks (valid signature returns 0, invalid returns 1)
            // Anything else is an error (missing lib, etc)
            Log::error('BLS Verification Error: ' . $result->errorOutput());
        }

        return false;
    }

    private function stripPrefix(string $hex): string
    {
        if (str_starts_with($hex, '0x')) {
            return substr($hex, 2);
        }
        return $hex;
    }
}
