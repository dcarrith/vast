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
            'pos_version' => 0,
            'plot_size' => 32,
            'plot_strength' => null,
            'plot_index' => null,
            'meta_group' => null,
            'protocol_version' => 1,
        ];
    }

    /**
     * Configure the factory for a Chia 3.0 Proof of Space 2.0 (CHIP-0048) partial.
     */
    public function pos2(int $strength = 2, int $plotIndex = 0, int $metaGroup = 0): static
    {
        return $this->state(fn(array $attributes) => [
            'pos_version' => 1,
            'plot_size' => 28,
            'plot_strength' => $strength,
            'plot_index' => $plotIndex,
            'meta_group' => $metaGroup,
            'protocol_version' => 2,
        ]);
    }
}
