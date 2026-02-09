<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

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
            'launcher_id' => '0x' . bin2hex(random_bytes(32)),
            'p2_singleton_puzzle_hash' => '0x' . bin2hex(random_bytes(32)),
            'delay_time' => 0,
            'delay_puzzle_hash' => '0x' . bin2hex(random_bytes(32)),
            'authentication_public_key' => '0x' . bin2hex(random_bytes(48)),
            'points' => rand(0, 5000),
            'difficulty' => 10,
            'payout_instructions' => '0x' . bin2hex(random_bytes(32)),
            'is_pool_member' => true,
        ];
    }
}
