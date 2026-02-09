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
        $this->host = config('chia.node.host', env('CHIA_NODE_HOST', 'localhost'));
        $this->port = config('chia.node.port', env('CHIA_NODE_PORT', '8555'));
        $this->caPath = config('chia.ssl.ca_path', env('CHIA_SSL_CA_PATH', ''));
        $this->crtPath = config('chia.ssl.crt_path', env('CHIA_SSL_CRT_PATH', ''));
        $this->keyPath = config('chia.ssl.key_path', env('CHIA_SSL_KEY_PATH', ''));
    }

    public function getBlockchainState()
    {
        return $this->request('get_blockchain_state');
    }

    public function request(string $endpoint, array $data = [])
    {
        $url = "https://{$this->host}:{$this->port}/{$endpoint}";

        try {
            $response = Http::withOptions([
                'verify' => false, // Self-signed certs in K8s won't match hostname
                'cert' => $this->crtPath,
                'ssl_key' => $this->keyPath,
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
