<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * WalletService — Chia wallet RPC client.
 *
 * Supports 3 backend options:
 *  - sage:            Local Sage wallet RPC (localhost:9256)
 *  - k8s_chia_wallet: K8s-hosted Chia wallet service (e.g. chia-wallet.chia.svc.cluster.local:9256)
 *  - chia_cloud:      Future Chia Cloud Wallet API (reserved)
 *
 * All backends use the same Chia Wallet RPC JSON API (send_transaction_multi, etc.)
 */
class WalletService
{
    protected string $host;
    protected int $port;
    protected ?string $certPath;
    protected ?string $keyPath;
    protected bool $verifySSL;
    protected int $walletId;
    protected string $walletType;

    public function __construct()
    {
        $this->walletType = config('pool.wallet_type', 'sage') ?? 'sage';
        $this->walletId = (int) (config('pool.wallet_id', 1) ?? 1);
        $this->verifySSL = (bool) (config('pool.wallet_verify_ssl', false) ?? false);
        $this->certPath = config('pool.wallet_ssl_cert_path') ?? null;
        $this->keyPath = config('pool.wallet_ssl_key_path') ?? null;

        // Resolve host based on wallet type
        $this->host = $this->resolveHost();
        $this->port = (int) (config('pool.wallet_port', 9256) ?? 9256);
    }

    /**
     * Resolve the wallet host based on wallet type.
     */
    protected function resolveHost(): string
    {
        switch ($this->walletType) {
            case 'k8s_chia_wallet':
                // Build K8s service DNS: <service>.<namespace>.svc.cluster.local
                $service = (string) config('pool.wallet_k8s_service', 'chia-wallet');
                $namespace = (string) config('pool.wallet_k8s_namespace', 'chia');
                return "{$service}.{$namespace}.svc.cluster.local";

            case 'chia_cloud':
                // Reserved for future Chia Cloud Wallet API
                Log::warning("WalletService: Chia Cloud Wallet API is not yet available");
                return (string) config('pool.wallet_host', 'localhost');

            case 'sage':
            default:
                return (string) config('pool.wallet_host', 'localhost');
        }
    }

    /**
     * Send a batch of payments as a single transaction.
     *
     * This is the "Secure the Bag" mechanism — the Chia wallet RPC
     * internally constructs a coin tree to batch all additions into
     * one on-chain transaction.
     *
     * @param array<int, array{puzzle_hash: string, amount: int}> $additions
     * @param int $fee Transaction fee in mojos (default: 0)
     * @return array<string, mixed>|null Response with 'transaction_id' on success, or error info
     */
    public function sendTransactionMulti(array $additions, int $fee = 0): ?array
    {
        $data = [
            'wallet_id' => $this->walletId,
            'additions' => $additions,
            'fee' => $fee,
        ];

        Log::info("WalletService: Sending transaction_multi with {$this->count($additions)} additions, fee: {$fee}");

        $response = $this->request('send_transaction_multi', $data);

        if ($response && ($response['success'] ?? false)) {
            $txId = $response['transaction']['name'] ?? $response['transaction_id'] ?? null;
            Log::info("WalletService: Transaction submitted: {$txId}");
            return [
                'transaction_id' => $txId,
                'transaction' => $response['transaction'] ?? null,
            ];
        }

        $error = $response['error'] ?? 'Unknown wallet RPC error';
        Log::error("WalletService: send_transaction_multi failed: {$error}");
        return ['error' => $error];
    }

    /**
     * Get the current wallet balance.
     *
     * @return array<string, mixed>|null Balance info including confirmed, unconfirmed, spendable
     */
    public function getWalletBalance(): ?array
    {
        $response = $this->request('get_wallet_balance', [
            'wallet_id' => $this->walletId,
        ]);

        if ($response && ($response['success'] ?? false)) {
            return $response['wallet_balance'] ?? null;
        }

        return null;
    }

    /**
     * Get transaction details by transaction ID.
     *
     * @param string $transactionId The transaction name/ID
     * @return array<string, mixed>|null Transaction details including confirmed status
     */
    public function getTransaction(string $transactionId): ?array
    {
        $response = $this->request('get_transaction', [
            'transaction_id' => $transactionId,
        ]);

        if ($response && ($response['success'] ?? false)) {
            return $response['transaction'] ?? null;
        }

        return null;
    }

    /**
     * Test the wallet RPC connection.
     *
     * @return array<string, mixed> Connection status with details
     */
    public function testConnection(): array
    {
        try {
            $balance = $this->getWalletBalance();
            if ($balance !== null) {
                return [
                    'connected' => true,
                    'wallet_type' => $this->walletType,
                    'host' => $this->host,
                    'port' => $this->port,
                    'balance_xch' => ($balance['confirmed_wallet_balance'] ?? 0) / 1e12,
                ];
            }

            return [
                'connected' => false,
                'wallet_type' => $this->walletType,
                'host' => $this->host,
                'port' => $this->port,
                'error' => 'Could not retrieve wallet balance',
            ];
        } catch (\Exception $e) {
            return [
                'connected' => false,
                'wallet_type' => $this->walletType,
                'host' => $this->host,
                'port' => $this->port,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Make an RPC request to the Chia wallet.
     *
     * @param string $endpoint RPC endpoint name
     * @param array<string, mixed> $data Request data
     * @return array<string, mixed>|null Response data
     */
    protected function request(string $endpoint, array $data = []): ?array
    {
        $url = "https://{$this->host}:{$this->port}/{$endpoint}";

        try {
            $options = [
                'verify' => $this->verifySSL,
                'timeout' => 30,
                'curl' => [
                    CURLOPT_SSLVERSION => CURL_SSLVERSION_TLSv1_3, // Chia 2.6.0 requires TLS 1.3
                ],
            ];

            // Add client certificate if configured
            if ($this->certPath && file_exists($this->certPath)) {
                $options['cert'] = $this->certPath;
            }
            if ($this->keyPath && file_exists($this->keyPath)) {
                $options['ssl_key'] = $this->keyPath;
            }

            $response = Http::withOptions($options)->post($url, $data);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("WalletService RPC Error [{$endpoint}]: " . $response->body());
            return null;

        } catch (\Exception $e) {
            Log::error("WalletService RPC Exception [{$endpoint}]: " . $e->getMessage());
            return null;
        }
    }

    /**
     * Count additions (helper for logging).
     *
     * @param array<int, mixed> $additions
     */
    private function count(array $additions): int
    {
        return count($additions);
    }
}
