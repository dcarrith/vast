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

    /**
     * Verify a BLS login signature using the Chia pooling protocol format.
     *
     * Constructs AuthenticationPayload("get_login", launcher_id, target_puzzle_hash, token)
     * and verifies with AugSchemeMPL.
     *
     * @param string $publicKey Authentication public key (hex)
     * @param string $launcherId Farmer's launcher_id (hex)
     * @param string $targetPuzzleHash Pool's target_puzzle_hash (hex)
     * @param int $token Authentication token (uint64)
     * @param string $signature BLS signature (hex)
     * @return bool
     */
    public function verifyLogin(string $publicKey, string $launcherId, string $targetPuzzleHash, int $token, string $signature): bool
    {
        $publicKey = $this->stripPrefix($publicKey);
        $launcherId = $this->stripPrefix($launcherId);
        $targetPuzzleHash = $this->stripPrefix($targetPuzzleHash);
        $signature = $this->stripPrefix($signature);

        $scriptPath = base_path('scripts/verify_login.py');
        $pythonPath = base_path('.venv/bin/python3');
        $command = [
            $pythonPath,
            $scriptPath,
            '--pk',
            $publicKey,
            '--launcher-id',
            $launcherId,
            '--target-puzzle-hash',
            $targetPuzzleHash,
            '--token',
            (string) $token,
            '--sig',
            $signature,
        ];

        Log::info('Running BLS login verification', ['launcher_id' => $launcherId]);

        try {
            $result = Process::run($command);
        } catch (\Exception $e) {
            Log::error('BLS Login Verification Exception: ' . $e->getMessage());
            return false;
        }

        if ($result->successful()) {
            return true;
        }

        if ($result->exitCode() !== 1) {
            Log::error('BLS Login Verification Error: ' . $result->errorOutput());
        }

        return false;
    }

    /**
     * Validate an authentication token per the Chia pooling protocol.
     *
     * The token is computed as: int(floor(current_utc_minutes / timeout))
     * We accept the current token or ±1 to handle clock skew and boundary crossings.
     *
     * @param int $token The authentication token from the client
     * @param int $timeout The authentication_token_timeout (in minutes)
     * @return bool
     */
    public function validateAuthenticationToken(int $token, int $timeout): bool
    {
        $currentMinutes = intdiv(time(), 60);
        $currentToken = intdiv($currentMinutes, $timeout);

        // Accept current token or ±1 (same as Chia's validate_authentication_token)
        return abs($currentToken - $token) <= 1;
    }
}
