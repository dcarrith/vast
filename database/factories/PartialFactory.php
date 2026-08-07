<?php

namespace Database\Factories;

use App\Models\Partial;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Partial>
 */
class PartialFactory extends Factory
{
    protected $model = Partial::class;

    public function definition(): array
    {
        $difficulty = $this->faker->numberBetween(1, 50);

        return [
            'launcher_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'timestamp' => now()->timestamp,
            'difficulty' => $difficulty,
            'harvester_id' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'status' => 'ok',
            'points' => $difficulty,
            'plot_public_key' => '0x' . $this->faker->regexify('[a-f0-9]{96}'),
            'signage_point' => '0x' . $this->faker->regexify('[a-f0-9]{64}'),
            'time_taken' => $this->faker->randomFloat(2, 0.1, 25.0),
        ];
    }
}
