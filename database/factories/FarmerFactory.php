<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Farmer>
 */
class FarmerFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'launcher_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'p2_singleton_puzzle_hash' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'delay_time' => 0,
            'delay_puzzle_hash' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'authentication_public_key' => '0x' . $this->faker->regexify('[a-f0-9]{96}'),
            'payout_instructions' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'difficulty' => 10,
            'points' => 100,
            'is_pool_member' => true,
            'is_admin' => false,
            'payout_frequency' => 'DAILY',
            'min_payout' => 0.01,
            'profile_picture' => null,
            'nft_pfp_id' => null,
            'nft_pfp_url' => null,
            'theme' => 'matrix',
        ];
    }
}
