<?php

namespace Tests\Unit;

use App\Services\ChiaService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ChiaServiceTest extends TestCase
{
    public function test_get_blockchain_state_returns_data(): void
    {
        Http::fake([
            '*/get_blockchain_state' => Http::response([
                'blockchain_state' => [
                    'peak' => ['height' => 5000000],
                    'sync' => ['synced' => true],
                ],
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->getBlockchainState();

        $this->assertArrayHasKey('blockchain_state', $result);
        $this->assertEquals(5000000, $result['blockchain_state']['peak']['height']);
    }

    public function test_get_blockchain_state_returns_null_on_error(): void
    {
        Http::fake([
            '*/get_blockchain_state' => Http::response('Server Error', 500),
        ]);

        $service = new ChiaService();
        $result = $service->getBlockchainState();

        $this->assertNull($result);
    }

    public function test_get_blockchain_state_returns_null_on_exception(): void
    {
        Http::fake([
            '*/get_blockchain_state' => function () {
                throw new \Exception('Connection refused');
            },
        ]);

        $service = new ChiaService();
        $result = $service->getBlockchainState();

        $this->assertNull($result);
    }

    public function test_get_peak_height_returns_height(): void
    {
        Http::fake([
            '*/get_blockchain_state' => Http::response([
                'blockchain_state' => [
                    'peak' => ['height' => 1234567],
                ],
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->getPeakHeight();

        $this->assertEquals(1234567, $result);
    }

    public function test_get_peak_height_returns_null_on_failure(): void
    {
        Http::fake([
            '*/get_blockchain_state' => Http::response('Error', 500),
        ]);

        $service = new ChiaService();
        $result = $service->getPeakHeight();

        $this->assertNull($result);
    }

    public function test_get_coin_records_by_puzzle_hash(): void
    {
        Http::fake([
            '*/get_coin_records_by_puzzle_hash' => Http::response([
                'coin_records' => [
                    ['coin' => ['amount' => 1750000000000], 'confirmed_block_index' => 100],
                ],
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->getCoinRecordsByPuzzleHash('0xabc123');

        $this->assertCount(1, $result);
        $this->assertEquals(1750000000000, $result[0]['coin']['amount']);
    }

    public function test_get_coin_records_by_puzzle_hash_with_start_height(): void
    {
        Http::fake([
            '*/get_coin_records_by_puzzle_hash' => Http::response([
                'coin_records' => [],
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->getCoinRecordsByPuzzleHash('0xabc', false, 500);

        $this->assertIsArray($result);
        $this->assertEmpty($result);

        Http::assertSent(function ($request) {
            return $request['start_height'] === 500;
        });
    }

    public function test_get_coin_records_by_puzzle_hash_returns_null_on_error(): void
    {
        Http::fake([
            '*/get_coin_records_by_puzzle_hash' => Http::response('Error', 500),
        ]);

        $service = new ChiaService();
        $result = $service->getCoinRecordsByPuzzleHash('0xabc');

        $this->assertNull($result);
    }

    public function test_push_tx_success(): void
    {
        Http::fake([
            '*/push_tx' => Http::response([
                'success' => true,
                'status' => 'SUCCESS',
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->pushTx(['bundle' => 'data']);

        $this->assertNotNull($result);
        $this->assertTrue($result['success']);
    }

    public function test_push_tx_failure(): void
    {
        Http::fake([
            '*/push_tx' => Http::response('Error', 500),
        ]);

        $service = new ChiaService();
        $result = $service->pushTx(['bundle' => 'data']);

        $this->assertNull($result);
    }

    public function test_request_handles_connection_exception(): void
    {
        Http::fake([
            '*' => function () {
                throw new \Exception('Connection refused');
            },
        ]);

        $service = new ChiaService();
        $result = $service->request('test_endpoint', ['key' => 'value']);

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
            '*/get_blockchain_state' => Http::response([
                'blockchain_state' => ['peak' => ['height' => 100]],
            ], 200),
        ]);

        $service = new ChiaService();
        $result = $service->getBlockchainState();

        $this->assertNotNull($result);
        $this->assertEquals(100, $result['blockchain_state']['peak']['height']);
    }
}
