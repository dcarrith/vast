<?php

namespace Database\Factories;

use App\Models\Payout;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Payout>
 */
class PayoutFactory extends Factory
{
    protected $model = Payout::class;

    public function definition(): array
    {
        return [
            'launcher_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'payout_instructions' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'amount' => $this->faker->numberBetween(100_000_000, 5_000_000_000_000),
            'status' => 'pending',
        ];
    }

    public function confirmed(): static
    {
        return $this->state(fn() => [
            'status' => 'confirmed',
            'transaction_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'confirmed_at_height' => $this->faker->numberBetween(1_000_000, 5_000_000),
        ]);
    }
}
