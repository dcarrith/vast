<?php

namespace Tests\Unit;

use App\Models\Farmer;
use App\Models\Partial;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PartialModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_partial_belongs_to_farmer(): void
    {
        $farmer = Farmer::factory()->create();
        $partial = Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => time(),
            'difficulty' => 10,
        ]);

        $this->assertInstanceOf(Farmer::class, $partial->farmer);
        $this->assertEquals($farmer->launcher_id, $partial->farmer->launcher_id);
    }

    public function test_partial_fillable_attributes(): void
    {
        $farmer = Farmer::factory()->create();
        $partial = Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => 1700000000,
            'difficulty' => 25,
            'harvester_id' => '0xharvester123',
            'status' => 'ok',
            'points' => 100,
            'plot_public_key' => '0xplotkey123',
            'signage_point' => '0xsignage456',
            'time_taken' => 5.432,
        ]);

        $this->assertEquals(1700000000, $partial->timestamp);
        $this->assertEquals(25, $partial->difficulty);
        $this->assertEquals('0xharvester123', $partial->harvester_id);
        $this->assertEquals('ok', $partial->status);
        $this->assertEquals(100, $partial->points);
        $this->assertEquals('0xplotkey123', $partial->plot_public_key);
        $this->assertEquals('0xsignage456', $partial->signage_point);
        $this->assertEquals(5.432, $partial->time_taken);
    }

    public function test_partial_status_defaults_to_ok(): void
    {
        $farmer = Farmer::factory()->create();
        $partial = Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => time(),
            'difficulty' => 10,
        ]);

        $this->assertEquals('ok', $partial->fresh()->status);
    }

    public function test_partial_points_defaults_to_zero(): void
    {
        $farmer = Farmer::factory()->create();
        $partial = Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => time(),
            'difficulty' => 10,
        ]);

        $this->assertEquals(0, $partial->fresh()->points);
    }
}
