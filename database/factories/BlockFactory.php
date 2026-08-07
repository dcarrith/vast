<?php

namespace Database\Factories;

use App\Models\Block;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Block>
 */
class BlockFactory extends Factory
{
    protected $model = Block::class;

    public function definition(): array
    {
        return [
            'height' => $this->faker->numberBetween(1_000_000, 5_000_000),
            'hash' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'farmer_puzzle_hash' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'pool_puzzle_hash' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'amount' => 1_750_000_000_000,
            'timestamp' => now()->timestamp,
            'confirmed' => true,
        ];
    }

    public function unconfirmed(): static
    {
        return $this->state(fn() => [
            'confirmed' => false,
        ]);
    }
}
