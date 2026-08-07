<?php

namespace Database\Factories;

use App\Models\PoolSetting;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\PoolSetting>
 */
class PoolSettingFactory extends Factory
{
    protected $model = PoolSetting::class;

    public function definition(): array
    {
        return [
            'key' => $this->faker->unique()->slug(2),
            'value' => $this->faker->word(),
            'type' => 'string',
            'group' => 'general',
            'label' => $this->faker->sentence(3),
        ];
    }

    public function integer(): static
    {
        return $this->state(fn() => [
            'value' => (string) $this->faker->numberBetween(1, 1000),
            'type' => 'integer',
        ]);
    }

    public function decimal(): static
    {
        return $this->state(fn() => [
            'value' => (string) $this->faker->randomFloat(2, 0, 1),
            'type' => 'decimal',
        ]);
    }

    public function boolean(): static
    {
        return $this->state(fn() => [
            'value' => $this->faker->boolean() ? '1' : '0',
            'type' => 'boolean',
        ]);
    }
}
