<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Client for the Python pool protocol engine (app_protocol).
 *
 * The engine is the pool's source of truth for the Chia pooling protocol:
 * farmer add/update, partial verification (aggregate BLS + proof-of-space),
 * singleton-state resolution, difficulty adjustment, reward collection and
 * payouts. These PHP methods forward the chia-farmer request verbatim to the
 * engine and return its (protocol-shaped) JSON response, so the PHP API
 * endpoints behave exactly like a Chia pool without re-implementing the
 * consensus/cryptographic logic in PHP.
 */
class PoolEngineService
{
    protected string $baseUrl;
    protected string $v2BaseUrl;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('pool.engine_url', 'http://127.0.0.1:8443'), '/');
        $this->v2BaseUrl = rtrim((string) config('pool.engine_v2_url', 'http://127.0.0.1:8443'), '/');
    }

    /**
     * Forward a protocol request to the engine and return its decoded JSON.
     *
     * @param  array<string, mixed>  $query
     * @param  array<string, mixed>|null  $json  JSON body for POST/PUT
     * @return array<string, mixed>  The engine's response (success or error wire format)
     */
    public function forward(string $method, string $path, array $query = [], ?array $json = null, ?string $base = null): array
    {
        $url = ($base ?? $this->baseUrl) . $path;
        if ($query !== []) {
            $url .= '?' . http_build_query($query);
        }

        try {
            $pending = Http::timeout(60)->acceptJson()->withHeaders(['Content-Type' => 'application/json']);
            if (in_array($method, ['POST', 'PUT'], true) && $json !== null) {
                $pending = $pending->withBody((string) json_encode($json), 'application/json');
            }
            $response = $pending->send($method, $url);

            $decoded = $response->json();
            if ($decoded === null) {
                return ['error_code' => 1, 'error_message' => 'Empty response from pool engine'];
            }

            // Surface non-2xx transport failures as a protocol error.
            if (! $response->successful()) {
                $error = is_array($decoded) && isset($decoded['error_code'])
                    ? $decoded
                    : ['error_code' => 1, 'error_message' => 'Pool engine returned HTTP ' . $response->status()];

                return $error;
            }

            return $decoded;
        } catch (\Exception $e) {
            Log::error('Pool engine request failed', [
                'method' => $method,
                'path' => $path,
                'url' => $this->baseUrl,
                'error' => $e->getMessage(),
            ]);

            return ['error_code' => 1, 'error_message' => 'Pool engine unavailable: ' . $e->getMessage()];
        }
    }

    // ------------------------------------------------------------------ #
    // Protocol endpoints
    // ------------------------------------------------------------------ #

    /**
     * @return array<string, mixed>
     */
    public function poolInfo(): array
    {
        return $this->forward('GET', '/pool_info');
    }

    /**
     * @return array<string, mixed>
     */
    public function getFarmer(string $launcherId, string $authenticationToken, string $signature): array
    {
        return $this->forward('GET', '/farmer', [
            'launcher_id' => $launcherId,
            'authentication_token' => $authenticationToken,
            'signature' => $signature,
        ]);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function postFarmer(array $body): array
    {
        return $this->forward('POST', '/farmer', [], $body);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function putFarmer(array $body): array
    {
        return $this->forward('PUT', '/farmer', [], $body);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function postPartial(array $body): array
    {
        return $this->forward('POST', '/partial', [], $body);
    }

    /**
     * @return array<string, mixed>
     */
    public function login(string $launcherId, string $authenticationToken, string $signature): array
    {
        return $this->forward('GET', '/login', [
            'launcher_id' => $launcherId,
            'authentication_token' => $authenticationToken,
            'signature' => $signature,
        ]);
    }

    // ------------------------------------------------------------------ #
    // V2 (pool2 / Chia 3.0 PoS2) protocol endpoints
    // ------------------------------------------------------------------ #

    /**
     * @return array<string, mixed>
     */
    public function poolInfoV2(): array
    {
        return $this->forward('GET', '/v2/pool_info', base: $this->v2BaseUrl);
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    public function authV2(array $query): array
    {
        return $this->forward('GET', '/v2/auth', $query, base: $this->v2BaseUrl);
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    public function getFarmerV2(array $query): array
    {
        return $this->forward('GET', '/v2/farmer', $query, base: $this->v2BaseUrl);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function postFarmerV2(array $body): array
    {
        return $this->forward('POST', '/v2/farmer', [], $body, base: $this->v2BaseUrl);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function putFarmerV2(array $body): array
    {
        return $this->forward('PUT', '/v2/farmer', [], $body, base: $this->v2BaseUrl);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function postPartialV2(array $body): array
    {
        return $this->forward('POST', '/v2/partial', [], $body, base: $this->v2BaseUrl);
    }

    // ------------------------------------------------------------------ #
    // Internal (non-protocol) endpoints
    // ------------------------------------------------------------------ #

    /**
     * Fetch the authoritative farmer record from the engine's internal API.
     *
     * The engine derives p2_singleton_puzzle_hash and the backup delays
     * on-chain; only it knows them, so the dashboard mirror reads them back
     * here after a successful protocol call. Returns null when the internal
     * API is unconfigured/unreachable (the mirror falls back to best-effort).
     *
     * @return array<string, mixed>|null  FarmerRecord::to_dict() shape
     */
    public function farmerRecord(string $launcherId): ?array
    {
        $token = (string) config('pool.engine_internal_token', '');
        if ($token === '') {
            return null;
        }

        $url = $this->baseUrl . '/internal/farmer?' . http_build_query(['launcher_id' => $launcherId]);

        try {
            $response = Http::timeout(15)
                ->acceptJson()
                ->withHeaders(['X-Pool-Internal' => $token])
                ->get($url);

            if (! $response->successful()) {
                return null;
            }

            $decoded = $response->json();

            return (is_array($decoded) && isset($decoded['farmer_record']) && is_array($decoded['farmer_record']))
                ? $decoded['farmer_record']
                : null;
        } catch (\Exception $e) {
            Log::warning('Failed to fetch farmer record from engine', ['error' => $e->getMessage()]);

            return null;
        }
    }
}
