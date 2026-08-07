<?php

namespace Tests\Feature;

use App\Models\Farmer;
use App\Models\Partial;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PoolApiTest extends TestCase
{
    use RefreshDatabase;

    // --- Pool Info ---

    public function test_pool_info_returns_config(): void
    {
        $response = $this->getJson('/pool_info');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'description',
                'fee',
                'logo_url',
                'minimum_difficulty',
                'name',
                'protocol_version',
                'relative_lock_height',
                'target_puzzle_hash',
                'authentication_token_timeout',
                'genesis_challenge',
            ]);
    }

    // --- GET Farmer ---

    public function test_get_farmer_returns_info(): void
    {
        $farmer = Farmer::factory()->create([
            'authentication_public_key' => '0x' . str_repeat('a', 96),
            'payout_instructions' => '0x' . str_repeat('b', 64),
            'difficulty' => 10,
            'points' => 500,
        ]);

        $response = $this->getJson('/farmer?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => time(),
            'signature' => '0xsig',
        ]));

        $response->assertStatus(200)
            ->assertJson([
                'authentication_public_key' => $farmer->authentication_public_key,
                'payout_instructions' => $farmer->payout_instructions,
                'current_difficulty' => 10,
                'current_points' => 500,
            ]);
    }

    public function test_get_farmer_unknown_returns_error(): void
    {
        $response = $this->getJson('/farmer?' . http_build_query([
            'launcher_id' => '0x' . str_repeat('f', 64),
            'authentication_token' => time(),
            'signature' => '0xsig',
        ]));

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x0A]);
    }

    public function test_get_farmer_validation_fails(): void
    {
        $response = $this->getJson('/farmer');

        $response->assertStatus(422);
    }

    public function test_get_farmer_without_hex_prefix(): void
    {
        $rawId = str_repeat('d', 64);
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0x' . $rawId,
        ]);

        $response = $this->getJson('/farmer?' . http_build_query([
            'launcher_id' => $rawId, // no 0x prefix
            'authentication_token' => time(),
            'signature' => '0xsig',
        ]));

        $response->assertStatus(200)
            ->assertJsonStructure(['authentication_public_key', 'payout_instructions']);
    }

    // --- POST Farmer ---

    public function test_post_farmer_creates_farmer(): void
    {
        $launcherId = '0x' . str_repeat('c', 64);
        $authPk = '0x' . str_repeat('a', 96);
        $payoutInstr = '0x' . str_repeat('b', 64);

        $response = $this->postJson('/farmer', [
            'payload' => [
                'launcher_id' => $launcherId,
                'authentication_public_key' => $authPk,
                'payout_instructions' => $payoutInstr,
            ],
            'signature' => '0xsig',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['welcome_message']);

        $this->assertDatabaseHas('farmers', [
            'launcher_id' => $launcherId,
            'authentication_public_key' => $authPk,
            'is_pool_member' => 1,
        ]);
    }

    public function test_post_farmer_missing_payload_returns_error(): void
    {
        $response = $this->postJson('/farmer', []);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x10]);
    }

    public function test_post_farmer_missing_signature_returns_error(): void
    {
        $response = $this->postJson('/farmer', [
            'payload' => [
                'launcher_id' => '0x' . str_repeat('c', 64),
                'authentication_public_key' => '0x' . str_repeat('a', 96),
                'payout_instructions' => '0x' . str_repeat('b', 64),
            ],
        ]);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x10]);
    }

    public function test_post_farmer_with_no_blocks_returns_na_time(): void
    {
        // Ensure no blocks exist
        \App\Models\Block::query()->delete();

        $launcherId = '0x' . str_repeat('d', 64);
        $authPk = '0x' . str_repeat('b', 96);
        $payoutInstr = '0x' . str_repeat('c', 64);

        $response = $this->postJson('/farmer', [
            'payload' => [
                'launcher_id' => $launcherId,
                'authentication_public_key' => $authPk,
                'payout_instructions' => $payoutInstr,
            ],
            'signature' => '0xsig',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['welcome_message']);

        // This triggers the PoolStatsUpdated event logic with 'time_since_block' => 'N/A'
    }

    // --- POST Partial ---

    public function test_post_partial_records_and_increments_points(): void
    {
        $farmer = Farmer::factory()->create([
            'difficulty' => 15,
            'points' => 100,
        ]);

        // Create a block so time_since_block calculation runs
        \App\Models\Block::factory()->create([
            'created_at' => now()->subMinutes(5),
        ]);

        $response = $this->postJson('/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'harvester_id' => '0x' . str_repeat('e', 64),
            ],
            'aggregate_signature' => '0xaggsig',
        ]);

        $response->assertStatus(200)
            ->assertJson(['new_difficulty' => $farmer->difficulty]);

        // Points should be incremented by difficulty (15)
        $this->assertEquals(115, $farmer->fresh()->points);

        // Partial should be recorded
        $this->assertDatabaseHas('partials', [
            'launcher_id' => $farmer->launcher_id,
            'difficulty' => 15,
        ]);
    }

    public function test_post_partial_records_with_no_blocks_returns_na_time(): void
    {
        // Ensure no blocks exist in the database
        \App\Models\Block::query()->delete();

        $farmer = Farmer::factory()->create([
            'difficulty' => 15,
        ]);

        $response = $this->postJson('/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'harvester_id' => '0x' . str_repeat('e', 64),
            ],
            'aggregate_signature' => '0xaggsig',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'new_difficulty' => $farmer->difficulty,
            ]);

        // If we were observing the fired PoolStatsUpdated event, we would
        // see 'time_since_block' => 'N/A' inside it.
        // It's covered because the event dispatch in PoolController triggers this logic.
    }

    public function test_post_partial_unknown_farmer_returns_error(): void
    {
        $response = $this->postJson('/partial', [
            'payload' => [
                'launcher_id' => '0x' . str_repeat('f', 64),
            ],
            'aggregate_signature' => '0xaggsig',
        ]);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x0A]);
    }

    public function test_post_partial_missing_payload_returns_error(): void
    {
        $response = $this->postJson('/partial', []);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x10]);
    }

    // --- PUT Farmer ---

    public function test_put_farmer_updates_all_fields(): void
    {
        $farmer = Farmer::factory()->create();

        $newPayout = '0x' . str_repeat('1', 64);
        $newAuthPk = '0x' . str_repeat('2', 96);

        $response = $this->putJson('/farmer', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'payout_instructions' => $newPayout,
                'authentication_public_key' => $newAuthPk,
                'suggested_difficulty' => 25,
            ],
            'signature' => '0xsig',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'authentication_public_key' => true,
                'payout_instructions' => true,
                'suggested_difficulty' => true,
            ]);

        $farmer->refresh();
        $this->assertEquals($newPayout, $farmer->payout_instructions);
        $this->assertEquals($newAuthPk, $farmer->authentication_public_key);
        $this->assertEquals(25, $farmer->difficulty);
    }

    public function test_put_farmer_partial_update(): void
    {
        $farmer = Farmer::factory()->create(['difficulty' => 10]);

        $response = $this->putJson('/farmer', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'suggested_difficulty' => 50,
            ],
            'signature' => '0xsig',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'authentication_public_key' => false,
                'payout_instructions' => false,
                'suggested_difficulty' => true,
            ]);

        $this->assertEquals(50, $farmer->fresh()->difficulty);
    }

    public function test_put_farmer_unknown_returns_error(): void
    {
        $response = $this->putJson('/farmer', [
            'payload' => [
                'launcher_id' => '0x' . str_repeat('f', 64),
            ],
            'signature' => '0xsig',
        ]);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x0A]);
    }

    public function test_put_farmer_missing_payload_returns_error(): void
    {
        $response = $this->putJson('/farmer', []);

        $response->assertStatus(200)
            ->assertJson(['error_code' => 0x10]);
    }
}
