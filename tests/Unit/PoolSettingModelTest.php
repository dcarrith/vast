<?php

namespace Tests\Unit;

use App\Models\PoolSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PoolSettingModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_pool_setting_can_be_created_with_factory(): void
    {
        $setting = PoolSetting::factory()->create();

        $this->assertDatabaseHas('pool_settings', [
            'id' => $setting->id,
            'key' => $setting->key,
        ]);
    }

    public function test_pool_setting_has_correct_fillable_attributes(): void
    {
        $setting = new PoolSetting();

        $this->assertEquals(['key', 'value', 'type', 'group', 'label'], $setting->getFillable());
    }

    public function test_typed_value_returns_integer(): void
    {
        $setting = PoolSetting::create([
            'key' => 'block_count',
            'value' => '42',
            'type' => 'integer',
            'group' => 'general',
        ]);

        $this->assertSame(42, $setting->typed_value);
        $this->assertIsInt($setting->typed_value);
    }

    public function test_typed_value_returns_decimal(): void
    {
        $setting = PoolSetting::create([
            'key' => 'pool_fee',
            'value' => '0.025',
            'type' => 'decimal',
            'group' => 'general',
        ]);

        $this->assertSame(0.025, $setting->typed_value);
        $this->assertIsFloat($setting->typed_value);
    }

    public function test_typed_value_returns_boolean_true(): void
    {
        $setting = PoolSetting::create([
            'key' => 'enabled',
            'value' => '1',
            'type' => 'boolean',
            'group' => 'general',
        ]);

        $this->assertTrue($setting->typed_value);
        $this->assertIsBool($setting->typed_value);
    }

    public function test_typed_value_returns_boolean_false(): void
    {
        $setting = PoolSetting::create([
            'key' => 'disabled',
            'value' => '0',
            'type' => 'boolean',
            'group' => 'general',
        ]);

        $this->assertFalse($setting->typed_value);
        $this->assertIsBool($setting->typed_value);
    }

    public function test_typed_value_returns_json(): void
    {
        $setting = PoolSetting::create([
            'key' => 'config',
            'value' => json_encode(['host' => 'localhost', 'port' => 9256]),
            'type' => 'json',
            'group' => 'general',
        ]);

        $result = $setting->typed_value;

        $this->assertIsArray($result);
        $this->assertEquals('localhost', $result['host']);
        $this->assertEquals(9256, $result['port']);
    }

    public function test_typed_value_returns_string_by_default(): void
    {
        $setting = PoolSetting::create([
            'key' => 'pool_name',
            'value' => 'Vast Pool',
            'type' => 'string',
            'group' => 'general',
        ]);

        $this->assertSame('Vast Pool', $setting->typed_value);
        $this->assertIsString($setting->typed_value);
    }

    public function test_typed_value_returns_string_for_unknown_type(): void
    {
        $setting = PoolSetting::create([
            'key' => 'custom',
            'value' => 'some_value',
            'type' => 'unknown_type',
            'group' => 'general',
        ]);

        $this->assertSame('some_value', $setting->typed_value);
    }

    public function test_pool_setting_mass_assignment(): void
    {
        $setting = PoolSetting::create([
            'key' => 'test_key',
            'value' => 'test_value',
            'type' => 'string',
            'group' => 'payout',
            'label' => 'Test Setting',
        ]);

        $this->assertDatabaseHas('pool_settings', [
            'key' => 'test_key',
            'value' => 'test_value',
            'type' => 'string',
            'group' => 'payout',
            'label' => 'Test Setting',
        ]);
    }
}
