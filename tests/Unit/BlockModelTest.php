<?php

namespace Tests\Unit;

use App\Models\Block;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BlockModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_block_can_be_created_with_factory(): void
    {
        $block = Block::factory()->create();

        $this->assertDatabaseHas('blocks', [
            'id' => $block->id,
            'height' => $block->height,
        ]);
    }

    public function test_block_has_correct_fillable_attributes(): void
    {
        $block = new Block();

        $this->assertEquals([
            'height',
            'hash',
            'farmer_puzzle_hash',
            'pool_puzzle_hash',
            'amount',
            'timestamp',
            'luck',
            'confirmed',
        ], $block->getFillable());
    }

    public function test_confirmed_is_cast_to_boolean(): void
    {
        $block = Block::factory()->create(['confirmed' => 1]);

        $this->assertTrue($block->confirmed);
        $this->assertIsBool($block->confirmed);
    }

    public function test_unconfirmed_state(): void
    {
        $block = Block::factory()->unconfirmed()->create();

        $this->assertFalse($block->confirmed);
    }

    public function test_block_stores_correct_values(): void
    {
        $block = Block::factory()->create([
            'height' => 4_500_000,
            'hash' => '0x' . str_repeat('a', 64),
            'farmer_puzzle_hash' => '0x' . str_repeat('b', 64),
            'pool_puzzle_hash' => '0x' . str_repeat('c', 64),
            'amount' => 1_750_000_000_000,
            'timestamp' => 1700000000,
            'confirmed' => true,
        ]);

        $this->assertEquals(4_500_000, $block->height);
        $this->assertEquals('0x' . str_repeat('a', 64), $block->hash);
        $this->assertEquals('0x' . str_repeat('b', 64), $block->farmer_puzzle_hash);
        $this->assertEquals('0x' . str_repeat('c', 64), $block->pool_puzzle_hash);
        $this->assertEquals(1_750_000_000_000, $block->amount);
        $this->assertEquals(1700000000, $block->timestamp);
        $this->assertTrue($block->confirmed);
    }

    public function test_block_mass_assignment(): void
    {
        $data = [
            'height' => 3_000_000,
            'hash' => '0x' . str_repeat('d', 64),
            'farmer_puzzle_hash' => '0x' . str_repeat('e', 64),
            'pool_puzzle_hash' => '0x' . str_repeat('f', 64),
            'amount' => 250_000_000_000,
            'timestamp' => 1700000001,
            'confirmed' => false,
        ];

        $block = Block::create($data);

        $this->assertDatabaseHas('blocks', ['height' => 3_000_000]);
        $this->assertFalse($block->confirmed);
    }
}
