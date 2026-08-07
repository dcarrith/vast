<?php

namespace Tests\Unit;

use App\Models\PoolSetting;
use App\Services\PoolSettingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class PoolSettingServiceTest extends TestCase
{
    use RefreshDatabase;

    protected PoolSettingService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new PoolSettingService();
    }

    public function test_get_returns_default_when_no_setting_exists(): void
    {
        $this->assertEquals('fallback', $this->service->get('nonexistent', 'fallback'));
    }

    public function test_get_returns_db_value_over_config(): void
    {
        PoolSetting::create([
            'key' => 'pool_fee',
            'value' => '0.05',
            'type' => 'decimal',
            'group' => 'general',
        ]);

        $this->service->clearCache();

        $this->assertEquals(0.05, $this->service->get('pool_fee'));
    }

    public function test_get_falls_back_to_config_when_no_db_value(): void
    {
        config(['pool.fee' => 0.02]);
        $this->service->clearCache();

        $value = $this->service->get('pool_fee');

        $this->assertEquals(0.02, $value);
    }

    public function test_set_creates_new_setting(): void
    {
        $this->service->set('test_key', 'test_value', 'string', 'general', 'Test');

        $this->assertDatabaseHas('pool_settings', [
            'key' => 'test_key',
            'value' => 'test_value',
            'type' => 'string',
            'group' => 'general',
        ]);
    }

    public function test_set_updates_existing_setting(): void
    {
        $this->service->set('my_setting', 'first', 'string', 'general');
        $this->service->set('my_setting', 'second', 'string', 'general');

        $this->assertEquals(1, PoolSetting::where('key', 'my_setting')->count());
        $this->assertDatabaseHas('pool_settings', [
            'key' => 'my_setting',
            'value' => 'second',
        ]);
    }

    public function test_get_all_returns_typed_values(): void
    {
        PoolSetting::create(['key' => 'int_val', 'value' => '42', 'type' => 'integer', 'group' => 'general']);
        PoolSetting::create(['key' => 'bool_val', 'value' => '1', 'type' => 'boolean', 'group' => 'general']);
        PoolSetting::create(['key' => 'str_val', 'value' => 'hello', 'type' => 'string', 'group' => 'general']);
        PoolSetting::create(['key' => 'dec_val', 'value' => '3.14', 'type' => 'decimal', 'group' => 'general']);

        $all = $this->service->getAll();

        $this->assertSame(42, $all['int_val']);
        $this->assertTrue($all['bool_val']);
        $this->assertSame('hello', $all['str_val']);
        $this->assertSame(3.14, $all['dec_val']);
    }

    public function test_get_by_group_filters_settings(): void
    {
        PoolSetting::create(['key' => 'fee', 'value' => '0.01', 'type' => 'decimal', 'group' => 'general']);
        PoolSetting::create(['key' => 'time', 'value' => '00:00', 'type' => 'string', 'group' => 'payout']);

        $generalSettings = $this->service->getByGroup('general');
        $payoutSettings = $this->service->getByGroup('payout');

        $this->assertArrayHasKey('fee', $generalSettings);
        $this->assertArrayNotHasKey('time', $generalSettings);

        $this->assertArrayHasKey('time', $payoutSettings);
        $this->assertArrayNotHasKey('fee', $payoutSettings);
    }

    public function test_bulk_update_creates_multiple_settings(): void
    {
        $this->service->bulkUpdate([
            'key_a' => 'value_a',
            'key_b' => 123,
            'key_c' => true,
        ], 'general');

        $this->assertDatabaseHas('pool_settings', ['key' => 'key_a', 'type' => 'string']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'key_b', 'type' => 'integer']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'key_c', 'type' => 'boolean']);
    }

    public function test_cache_is_cleared_after_set(): void
    {
        // Warm the cache
        $this->service->get('cached_key', 'default');

        // Set a value (should clearc cache)
        $this->service->set('cached_key', 'new_value', 'string', 'general');

        // Should get the new value
        $this->assertEquals('new_value', $this->service->get('cached_key'));
    }

    public function test_get_pool_fee_returns_default_config_value(): void
    {
        config(['pool.fee' => 0.03]);
        $this->service->clearCache();

        $this->assertEquals(0.03, $this->service->getPoolFee());
    }

    public function test_get_payout_time_returns_default(): void
    {
        config(['pool.payout_time' => '12:30']);
        $this->service->clearCache();

        $this->assertEquals('12:30', $this->service->getPayoutTime());
    }

    public function test_get_wallet_type_returns_default(): void
    {
        config(['pool.wallet_type' => 'k8s_chia_wallet']);
        $this->service->clearCache();

        $this->assertEquals('k8s_chia_wallet', $this->service->getWalletType());
    }

    public function test_json_type_setting(): void
    {
        $this->service->set('json_setting', ['a' => 1, 'b' => 2], 'json', 'general');
        $this->service->clearCache();

        $result = $this->service->getAll();

        $this->assertIsArray($result['json_setting']);
        $this->assertEquals(1, $result['json_setting']['a']);
        $this->assertEquals(2, $result['json_setting']['b']);
    }

    public function test_get_payout_timezone_returns_default(): void
    {
        $timezone = $this->service->getPayoutTimezone();

        $this->assertEquals('UTC', $timezone);
    }

    public function test_get_payout_timezone_returns_stored_value(): void
    {
        PoolSetting::create([
            'key' => 'payout_timezone',
            'value' => 'America/New_York',
            'type' => 'string',
            'group' => 'payout',
        ]);
        $this->service->clearCache();

        $timezone = $this->service->getPayoutTimezone();

        $this->assertEquals('America/New_York', $timezone);
    }

    public function test_bulk_update_infers_decimal_and_json_types(): void
    {
        $settings = [
            'test_decimal' => 3.14159,
            'test_json' => ['foo' => 'bar'],
        ];

        $this->service->bulkUpdate($settings);

        $decimalSetting = PoolSetting::where('key', 'test_decimal')->first();
        $this->assertEquals('decimal', $decimalSetting->type);
        $this->assertEquals('3.14159', $decimalSetting->value);
        $this->assertEquals(3.14159, $decimalSetting->typed_value);

        $jsonSetting = PoolSetting::where('key', 'test_json')->first();
        $this->assertEquals('json', $jsonSetting->type);
        $this->assertEquals('{"foo":"bar"}', $jsonSetting->value);
        $this->assertEquals(['foo' => 'bar'], $jsonSetting->typed_value);
    }
}
