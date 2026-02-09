<?php

namespace Database\Seeders;

use App\Models\Farmer;
use Illuminate\Database\Seeder;

class FarmerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Demo Farmer
        Farmer::firstOrCreate(
            ['launcher_id' => '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef'],
            [
                'p2_singleton_puzzle_hash' => '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                'delay_time' => 0,
                'delay_puzzle_hash' => '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
                'authentication_public_key' => '0x8b0e61156d7c662901fa63c407ed8fd51e86ef3907d74e4f9abb3aca3f7f9331ec90507f421efef3bbc3d0775d7ab6b3', // Corresponds to seed 5 from python script
                'singleton_tip' => null,
                'singleton_tip_state' => null,
                'points' => 1000,
                'difficulty' => 10,
                'payout_instructions' => '0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba',
                'is_pool_member' => true,
            ]
        );

        // Create 10 random farmers
        Farmer::factory(10)->create();
    }
}
