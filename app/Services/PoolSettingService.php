<?php

namespace App\Services;

use App\Models\PoolSetting;
use Illuminate\Support\Facades\Cache;

/**
 * PoolSettingService — Read/write pool settings with DB override + config fallback.
 *
 * Priority: DB (pool_settings table) → config/pool.php → default
 * Caches all settings for 1 hour.
 */
class PoolSettingService
{
    protected const CACHE_KEY = 'pool_settings';
    protected const CACHE_TTL = 3600; // 1 hour

    /**
     * Get a pool setting value.
     *
     * @param string $key Setting key (e.g. 'pool_fee', 'payout_time')
     * @param mixed $default Fallback default
     * @return mixed
     */
    public function get(string $key, mixed $default = null): mixed
    {
        $settings = $this->getAllCached();

        if (isset($settings[$key])) {
            return $settings[$key];
        }

        // Fall back to config/pool.php (map setting key to config key)
        $configKey = $this->mapToConfigKey($key);
        if ($configKey) {
            return config($configKey, $default);
        }

        return $default;
    }

    /**
     * Set a pool setting value.
     *
     * @param string $key Setting key
     * @param mixed $value Value to store
     * @param string $type Value type (string, integer, decimal, boolean, json)
     * @param string $group Setting group (general, payout, wallet)
     * @param string|null $label Human-readable label
     */
    public function set(string $key, mixed $value, string $type = 'string', string $group = 'general', ?string $label = null): void
    {
        $storeValue = $type === 'json' ? json_encode($value) : (string) $value;

        PoolSetting::updateOrCreate(
            ['key' => $key],
            [
                'value' => $storeValue,
                'type' => $type,
                'group' => $group,
                'label' => $label,
            ]
        );

        $this->clearCache();
    }

    /**
     * Get all settings as key-value array.
     *
     * @return array<string, mixed>
     */
    public function getAll(): array
    {
        return PoolSetting::all()
            ->pluck('typed_value', 'key')
            ->toArray();
    }

    /**
     * Get settings by group.
     *
     * @return array<string, mixed>
     */
    public function getByGroup(string $group): array
    {
        return PoolSetting::where('group', $group)
            ->get()
            ->mapWithKeys(fn($s) => [$s->key => $s->typed_value])
            ->toArray();
    }

    /**
     * Bulk update settings from key-value array.
     *
     * @param array<string, mixed> $settings
     */
    public function bulkUpdate(array $settings, string $group = 'general'): void
    {
        foreach ($settings as $key => $value) {
            $type = $this->inferType($value);
            $this->set($key, $value, $type, $group);
        }
    }

    /**
     * Get effective pool fee (DB setting or config default).
     */
    public function getPoolFee(): float
    {
        return (float) $this->get('pool_fee', config('pool.fee', 0.01));
    }

    /**
     * Get effective payout time.
     */
    public function getPayoutTime(): string
    {
        return $this->get('payout_time', config('pool.payout_time', '00:00'));
    }

    /**
     * Get effective payout timezone.
     */
    public function getPayoutTimezone(): string
    {
        return $this->get('payout_timezone', 'UTC');
    }

    /**
     * Get effective wallet type.
     */
    public function getWalletType(): string
    {
        return $this->get('wallet_type', config('pool.wallet_type', 'sage'));
    }

    /**
     * Clear the settings cache.
     */
    public function clearCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * Get all settings cached.
     *
     * @return array<string, mixed>
     */
    protected function getAllCached(): array
    {
        return Cache::remember(self::CACHE_KEY, self::CACHE_TTL, function () {
            return $this->getAll();
        });
    }

    /**
     * Map a setting key to its config/pool.php equivalent.
     */
    protected function mapToConfigKey(string $key): ?string
    {
        $map = [
            'pool_fee' => 'pool.fee',
            'payout_time' => 'pool.payout_time',
            'min_payout_amount' => 'pool.min_payout_amount',
            'wallet_type' => 'pool.wallet_type',
            'wallet_host' => 'pool.wallet_host',
            'wallet_port' => 'pool.wallet_port',
            'wallet_fingerprint' => 'pool.wallet_fingerprint',
            'wallet_ssl_cert_path' => 'pool.wallet_ssl_cert_path',
            'wallet_ssl_key_path' => 'pool.wallet_ssl_key_path',
            'wallet_verify_ssl' => 'pool.wallet_verify_ssl',
            'wallet_k8s_namespace' => 'pool.wallet_k8s_namespace',
            'wallet_k8s_service' => 'pool.wallet_k8s_service',
        ];

        return $map[$key] ?? null;
    }

    /**
     * Infer the type from a PHP value.
     */
    protected function inferType(mixed $value): string
    {
        if (is_bool($value))
            return 'boolean';
        if (is_int($value))
            return 'integer';
        if (is_float($value))
            return 'decimal';
        if (is_array($value))
            return 'json';
        return 'string';
    }
}
