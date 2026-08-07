<?php

namespace Database\Factories;

use App\Models\PayoutBatch;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\PayoutBatch>
 */
class PayoutBatchFactory extends Factory
{
    protected $model = PayoutBatch::class;

    public function definition(): array
    {
        return [
            'total_amount' => $this->faker->numberBetween(1_000_000_000, 10_000_000_000_000),
            'pool_fee_amount' => $this->faker->numberBetween(10_000_000, 100_000_000_000),
            'farmer_count' => $this->faker->numberBetween(1, 50),
            'status' => 'pending',
        ];
    }

    public function submitted(): static
    {
        return $this->state(fn() => [
            'status' => 'submitted',
            'transaction_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
        ]);
    }

    public function confirmed(): static
    {
        return $this->state(fn() => [
            'status' => 'confirmed',
            'transaction_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'confirmed_at_height' => $this->faker->numberBetween(1_000_000, 5_000_000),
        ]);
    }

    public function failed(): static
    {
        return $this->state(fn() => [
            'status' => 'failed',
            'error_message' => 'Test error: wallet RPC timeout',
        ]);
    }
}
