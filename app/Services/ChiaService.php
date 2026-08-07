<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChiaService
{
    protected string $host;
    protected string $port;
    protected string $caPath;
    protected string $crtPath;
    protected string $keyPath;

    public function __construct()
    {
        $this->host = (string) config('chia.node.host', 'localhost');
        $this->port = (string) config('chia.node.port', '8555');
        $this->caPath = (string) config('chia.ssl.ca_path', '');
        $this->crtPath = (string) config('chia.ssl.crt_path', '');
        $this->keyPath = (string) config('chia.ssl.key_path', '');
    }

    /**
     * Get the current blockchain state.
     *
     * @return array<string, mixed>|null
     */
    public function getBlockchainState(): ?array
    {
        return $this->request('get_blockchain_state');
    }

    /**
     * Get coin records for a puzzle hash (used to find unclaimed pool rewards).
     *
     * @param string $puzzleHash The puzzle hash to query
     * @param bool $includeSpentCoins Whether to include already-spent coins
     * @param int|null $startHeight Optional start height filter
     * @return array<int, mixed>|null List of coin records
     */
    public function getCoinRecordsByPuzzleHash(string $puzzleHash, bool $includeSpentCoins = false, ?int $startHeight = null): ?array
    {
        $data = [
            'puzzle_hash' => $puzzleHash,
            'include_spent_coins' => $includeSpentCoins,
        ];

        if ($startHeight !== null) {
            $data['start_height'] = $startHeight;
        }

        $response = $this->request('get_coin_records_by_puzzle_hash', $data);
        return $response['coin_records'] ?? null;
    }

    /**
     * Push a spend bundle (transaction) to the mempool.
     *
     * @param array<string, mixed> $spendBundle The spend bundle to submit
     * @return array<string, mixed>|null Response with status
     */
    public function pushTx(array $spendBundle): ?array
    {
        return $this->request('push_tx', [
            'spend_bundle' => $spendBundle,
        ]);
    }

    /**
     * Get blockchain peak height.
     *
     * @return int|null The current peak height
     */
    public function getPeakHeight(): ?int
    {
        $state = $this->getBlockchainState();
        return $state['blockchain_state']['peak']['height'] ?? null;
    }

    /**
     * Make an RPC request to the Chia full node.
     *
     * @param string $endpoint RPC endpoint name
     * @param array<string, mixed> $data Request data
     * @return array<string, mixed>|null
     */
    public function request(string $endpoint, array $data = []): ?array
    {
        $url = "https://{$this->host}:{$this->port}/{$endpoint}";

        try {
            $response = Http::withOptions([
                'verify' => false, // Self-signed certs in K8s won't match hostname
                'cert' => $this->crtPath,
                'ssl_key' => $this->keyPath,
                'curl' => [
                    CURLOPT_SSLVERSION => CURL_SSLVERSION_TLSv1_3, // Chia 2.6.0 requires TLS 1.3
                ],
            ])->post($url, $data);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Chia RPC Error: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Chia RPC Exception: " . $e->getMessage());
            return null;
        }
    }
}
