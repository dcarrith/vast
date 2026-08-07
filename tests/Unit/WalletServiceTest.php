<?php

namespace Tests\Unit;

use App\Services\WalletService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WalletServiceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Set config values for wallet service
        config([
            'pool.wallet_type' => 'sage',
            'pool.wallet_id' => 1,
            'pool.wallet_verify_ssl' => false,
            'pool.wallet_host' => 'localhost',
            'pool.wallet_port' => 9256,
            'pool.wallet_ssl_cert_path' => null,
            'pool.wallet_ssl_key_path' => null,
        ]);
    }

    public function test_get_wallet_balance_success(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => true,
                'wallet_balance' => [
                    'confirmed_wallet_balance' => 5000000000000,
                    'spendable_balance' => 4000000000000,
                    'unconfirmed_wallet_balance' => 5000000000000,
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNotNull($result);
        $this->assertEquals(5000000000000, $result['confirmed_wallet_balance']);
        $this->assertEquals(4000000000000, $result['spendable_balance']);
    }

    public function test_get_wallet_balance_returns_null_on_failure(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => false,
                'error' => 'Wallet not synced',
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNull($result);
    }

    public function test_get_wallet_balance_returns_null_on_http_error(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response('Error', 500),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNull($result);
    }

    public function test_send_transaction_multi_success(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response([
                'success' => true,
                'transaction' => [
                    'name' => 'tx_abc123',
                    'confirmed' => false,
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $additions = [
            ['puzzle_hash' => '0xabc', 'amount' => 1000],
            ['puzzle_hash' => '0xdef', 'amount' => 2000],
        ];
        $result = $service->sendTransactionMulti($additions, 100);

        $this->assertNotNull($result);
        $this->assertEquals('tx_abc123', $result['transaction_id']);
    }

    public function test_send_transaction_multi_failure(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response([
                'success' => false,
                'error' => 'Insufficient funds',
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->sendTransactionMulti([['puzzle_hash' => '0x1', 'amount' => 1]]);

        $this->assertArrayHasKey('error', $result);
        $this->assertEquals('Insufficient funds', $result['error']);
    }

    public function test_get_transaction_success(): void
    {
        Http::fake([
            '*/get_transaction' => Http::response([
                'success' => true,
                'transaction' => [
                    'name' => 'tx_123',
                    'confirmed' => true,
                    'confirmed_at_height' => 5000,
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getTransaction('tx_123');

        $this->assertNotNull($result);
        $this->assertTrue($result['confirmed']);
    }

    public function test_get_transaction_returns_null_on_failure(): void
    {
        Http::fake([
            '*/get_transaction' => Http::response([
                'success' => false,
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getTransaction('tx_nonexistent');

        $this->assertNull($result);
    }

    public function test_test_connection_success(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => true,
                'wallet_balance' => [
                    'confirmed_wallet_balance' => 2000000000000,
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertTrue($result['connected']);
        $this->assertEquals('sage', $result['wallet_type']);
        $this->assertEquals(2.0, $result['balance_xch']);
    }

    public function test_test_connection_failure(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response('Error', 500),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertFalse($result['connected']);
        $this->assertArrayHasKey('error', $result);
    }

    public function test_test_connection_exception(): void
    {
        Http::fake([
            '*' => function () {
                throw new \Exception('Connection refused');
            },
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertFalse($result['connected']);
        // WalletService catches exceptions internally in request() and returns null
        // testConnection then gets null from getWalletBalance and returns error message
        $this->assertArrayHasKey('error', $result);
    }

    public function test_resolve_host_sage(): void
    {
        config(['pool.wallet_type' => 'sage']);
        config(['pool.wallet_host' => 'my-sage-host']);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertEquals('my-sage-host', $result['host']);
    }

    public function test_resolve_host_k8s(): void
    {
        config([
            'pool.wallet_type' => 'k8s_chia_wallet',
            'pool.wallet_k8s_service' => 'chia-wallet',
            'pool.wallet_k8s_namespace' => 'chia',
        ]);

        Http::fake([
            '*' => Http::response('Error', 500),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertEquals('chia-wallet.chia.svc.cluster.local', $result['host']);
    }

    public function test_resolve_host_chia_cloud(): void
    {
        config([
            'pool.wallet_type' => 'chia_cloud',
            'pool.wallet_host' => 'cloud-host.example.com',
        ]);

        Http::fake([
            '*' => Http::response('Error', 500),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertEquals('cloud-host.example.com', $result['host']);
    }

    public function test_request_exception_handling(): void
    {
        Http::fake([
            '*' => function () {
                throw new \Exception('Network timeout');
            },
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNull($result);
    }

    public function test_send_transaction_multi_with_zero_fee(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response([
                'success' => true,
                'transaction' => [
                    'name' => 'tx_nofee',
                    'confirmed' => false,
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->sendTransactionMulti([
            ['puzzle_hash' => '0xabc', 'amount' => 500],
        ]); // No fee parameter = default 0

        $this->assertNotNull($result);
        $this->assertEquals('tx_nofee', $result['transaction_id']);
    }

    public function test_send_transaction_multi_null_response(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response('Error', 500),
        ]);

        $service = new WalletService();
        $result = $service->sendTransactionMulti([
            ['puzzle_hash' => '0xabc', 'amount' => 500],
        ]);

        $this->assertNotNull($result);
        $this->assertArrayHasKey('error', $result);
    }

    public function test_chia_cloud_wallet_type(): void
    {
        config([
            'pool.wallet_type' => 'chia_cloud',
            'pool.wallet_host' => 'cloud.example.com',
        ]);

        Http::fake([
            '*' => Http::response(['success' => true, 'wallet_balance' => ['confirmed_wallet_balance' => 0]], 200),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertEquals('cloud.example.com', $result['host']);
        $this->assertEquals('chia_cloud', $result['wallet_type']);
    }

    public function test_get_transaction_http_error(): void
    {
        Http::fake([
            '*/get_transaction' => Http::response('Server error', 500),
        ]);

        $service = new WalletService();
        $result = $service->getTransaction('tx_error');

        $this->assertNull($result);
    }

    public function test_request_enforces_tls_1_3(): void
    {
        // Verify the CURL_SSLVERSION_TLSv1_3 constant exists (requires PHP 7.3+/cURL 7.52+)
        $this->assertTrue(
            defined('CURL_SSLVERSION_TLSv1_3'),
            'CURL_SSLVERSION_TLSv1_3 constant must be available for Chia 2.6.0 compatibility'
        );

        // Verify requests succeed with TLS 1.3 option set (doesn't break the client)
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => true,
                'wallet_balance' => ['confirmed_wallet_balance' => 0],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNotNull($result);
        $this->assertEquals(0, $result['confirmed_wallet_balance']);
    }

    // ── Additional edge-case tests ──────────────────────────────────

    public function test_send_transaction_multi_falls_back_to_transaction_id_key(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response([
                'success' => true,
                'transaction_id' => 'tx_fallback_id',
                'transaction' => [
                    'confirmed' => false,
                    // Note: no 'name' key — forces fallback to transaction_id
                ],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->sendTransactionMulti([
            ['puzzle_hash' => '0xabc', 'amount' => 1000],
        ]);

        $this->assertEquals('tx_fallback_id', $result['transaction_id']);
    }

    public function test_get_wallet_balance_returns_null_when_wallet_balance_key_missing(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => true,
                // Missing 'wallet_balance' key
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNull($result);
    }

    public function test_request_with_cert_and_key_files(): void
    {
        // Create temp cert/key files
        $certPath = tempnam(sys_get_temp_dir(), 'cert');
        $keyPath = tempnam(sys_get_temp_dir(), 'key');

        config([
            'pool.wallet_ssl_cert_path' => $certPath,
            'pool.wallet_ssl_key_path' => $keyPath,
        ]);

        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => true,
                'wallet_balance' => ['confirmed_wallet_balance' => 100],
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->getWalletBalance();

        $this->assertNotNull($result);
        $this->assertEquals(100, $result['confirmed_wallet_balance']);

        // Cleanup
        @unlink($certPath);
        @unlink($keyPath);
    }

    public function test_send_transaction_multi_unknown_error_when_no_error_key(): void
    {
        Http::fake([
            '*/send_transaction_multi' => Http::response([
                'success' => false,
                // No 'error' key — should default to "Unknown wallet RPC error"
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->sendTransactionMulti([
            ['puzzle_hash' => '0x1', 'amount' => 1],
        ]);

        $this->assertArrayHasKey('error', $result);
        $this->assertEquals('Unknown wallet RPC error', $result['error']);
    }

    public function test_test_connection_returns_error_array_on_null_balance(): void
    {
        Http::fake([
            '*/get_wallet_balance' => Http::response([
                'success' => false,
                'error' => 'Not available',
            ], 200),
        ]);

        $service = new WalletService();
        $result = $service->testConnection();

        $this->assertFalse($result['connected']);
        $this->assertEquals('Could not retrieve wallet balance', $result['error']);
    }

    public function test_test_connection_returns_error_array_on_exception(): void
    {
        // To reach the catch block in testConnection, we use an anonymous class
        // to override getWalletBalance and throw an Exception, avoiding Mockery property
        // initialization issues.
        $service = new class extends WalletService {
            public function getWalletBalance(): ?array
            {
                throw new \Exception('Forced Exception');
            }
        };

        $result = $service->testConnection();

        $this->assertFalse($result['connected']);
        $this->assertEquals('Forced Exception', $result['error']);
    }
}

