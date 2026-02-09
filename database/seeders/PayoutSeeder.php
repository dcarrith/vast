<?php

namespace Database\Seeders;

use App\Models\Farmer;
use App\Models\Payout;
use Illuminate\Database\Seeder;

class PayoutSeeder extends Seeder
{
    public function run(): void
    {
        $farmers = Farmer::all();

        foreach ($farmers as $farmer) {
            // Generate 3 payouts for each farmer
            for ($i = 0; $i < 3; $i++) {
                Payout::create([
                    'launcher_id' => $farmer->launcher_id,
                    'payout_instructions' => $farmer->payout_instructions,
                    'amount' => rand(1000000000, 50000000000), // Random amount
                    'transaction_id' => '0x' . bin2hex(random_bytes(32)),
                    'confirmed_at_height' => 1000000 + rand(1, 10000),
                ]);
            }
        }
    }
}
