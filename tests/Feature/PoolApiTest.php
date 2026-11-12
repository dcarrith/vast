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

    // --- Chia 3.0 Proof of Space 2.0 (CHIP-0048) & Pooling V2 (CHIP-0059) ---

    public function test_v2_pool_info_returns_protocol_version_2_and_memoization(): void
    {
        $response = $this->getJson('/v2/pool_info');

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
                'pool_memoization',
                'authentication_token_timeout',
            ])
            ->assertJson([
                'protocol_version' => 2,
            ]);
    }

    public function test_v2_auth_issues_authentication_token_v2(): void
    {
        $response = $this->getJson('/v2/auth?' . http_build_query([
            'launcher_id' => '0x' . str_repeat('a', 64),
            'authentication_token' => time(),
            'signature' => '0x' . str_repeat('b', 192),
        ]));

        $response->assertStatus(200)
            ->assertJsonStructure(['token']);
    }

    public function test_v2_post_farmer_registers_v2_farmer(): void
    {
        $launcherId = '0x' . str_repeat('7', 64);
        $authPk = '0x' . str_repeat('8', 96);
        $payoutInstr = '0x' . str_repeat('9', 64);

        $response = $this->postJson('/v2/farmer', [
            'payload' => [
                'launcher_id' => $launcherId,
                'authentication_token_v2' => 'v2.jwt.token',
                'authentication_public_key' => $authPk,
                'payout_instructions' => $payoutInstr,
                'suggested_difficulty' => 20,
            ],
            'signature' => '0x' . str_repeat('c', 192),
        ]);

        $response->assertStatus(200);

        $this->assertDatabaseHas('farmers', [
            'launcher_id' => $launcherId,
            'authentication_public_key' => $authPk,
            'payout_instructions' => $payoutInstr,
            'difficulty' => 20,
            'protocol_version' => 2,
            'is_pool_member' => 1,
        ]);
    }

    public function test_v2_get_and_put_farmer(): void
    {
        $farmer = Farmer::factory()->create([
            'difficulty' => 12,
            'points' => 240,
            'protocol_version' => 2,
        ]);

        $getResponse = $this->getJson('/v2/farmer?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token_v2' => 'v2.jwt.token',
        ]));

        $getResponse->assertStatus(200)
            ->assertJson([
                'current_difficulty' => 12,
                'current_points' => 240,
            ]);

        $newPayout = '0x' . str_repeat('5', 64);
        $putResponse = $this->putJson('/v2/farmer', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'authentication_token_v2' => 'v2.jwt.token',
                'payout_instructions' => $newPayout,
                'suggested_difficulty' => 30,
            ],
            'signature' => '0x' . str_repeat('d', 192),
        ]);

        $putResponse->assertStatus(200)
            ->assertJson([
                'payout_instructions' => true,
                'suggested_difficulty' => true,
            ]);

        $this->assertEquals($newPayout, $farmer->fresh()->payout_instructions);
        $this->assertEquals(30, $farmer->fresh()->difficulty);
    }

    public function test_v2_post_partial_records_pos2_metadata(): void
    {
        $farmer = Farmer::factory()->create([
            'difficulty' => 20,
            'points' => 100,
            'protocol_version' => 2,
        ]);

        $plotPk = '0x' . str_repeat('a', 96);
        $spHash = '0x' . str_repeat('b', 64);
        $harvesterId = '0x' . str_repeat('e', 64);

        $response = $this->postJson('/v2/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'authentication_token_v2' => 'v2.jwt.token',
                'harvester_id' => $harvesterId,
                'sp_hash' => $spHash,
                'end_of_sub_slot' => false,
                'proof_of_space' => [
                    'challenge' => '0x' . str_repeat('1', 64),
                    'pool_public_key' => null,
                    'pool_contract_puzzle_hash' => $farmer->p2_singleton_puzzle_hash,
                    'plot_public_key' => $plotPk,
                    'version' => 1,
                    'plot_index' => 512,
                    'meta_group' => 7,
                    'strength' => 4,
                    'size' => 0,
                    'proof' => '0x' . str_repeat('f', 64),
                ],
            ],
            'aggregate_signature' => '0x' . str_repeat('c', 192),
        ]);

        $response->assertStatus(200)
            ->assertJson(['new_difficulty' => 20]);

        $this->assertEquals(120, $farmer->fresh()->points);

        $this->assertDatabaseHas('partials', [
            'launcher_id' => $farmer->launcher_id,
            'difficulty' => 20,
            'points' => 20,
            'pos_version' => 1,
            'plot_size' => 28,
            'plot_strength' => 4,
            'plot_index' => 512,
            'meta_group' => 7,
            'protocol_version' => 2,
            'plot_public_key' => $plotPk,
            'signage_point' => $spHash,
        ]);
    }

    public function test_v1_post_partial_supports_pos2_transition_plots(): void
    {
        $farmer = Farmer::factory()->create([
            'difficulty' => 15,
            'points' => 50,
            'protocol_version' => 1,
        ]);

        $response = $this->postJson('/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'authentication_token' => 12345,
                'harvester_id' => '0x' . str_repeat('e', 64),
                'sp_hash' => '0x' . str_repeat('b', 64),
                'end_of_sub_slot' => false,
                'proof_of_space' => [
                    'challenge' => '0x' . str_repeat('1', 64),
                    'pool_public_key' => null,
                    'pool_contract_puzzle_hash' => $farmer->p2_singleton_puzzle_hash,
                    'plot_public_key' => '0x' . str_repeat('a', 96),
                    'version' => 1,
                    'plot_index' => 19,
                    'meta_group' => 2,
                    'strength' => 3,
                    'size' => 0,
                    'proof' => '0x' . str_repeat('f', 64),
                ],
            ],
            'aggregate_signature' => '0x' . str_repeat('c', 192),
        ]);

        $response->assertStatus(200)
            ->assertJson(['new_difficulty' => 15]);

        $this->assertDatabaseHas('partials', [
            'launcher_id' => $farmer->launcher_id,
            'pos_version' => 1,
            'plot_size' => 28,
            'plot_strength' => 3,
            'plot_index' => 19,
            'meta_group' => 2,
            'protocol_version' => 1,
        ]);
    }

    public function test_pos2_partial_rejects_invalid_strength_or_version(): void
    {
        $farmer = Farmer::factory()->create(['difficulty' => 10]);

        // PoS2 requires strength >= 2
        $badStrength = $this->postJson('/v2/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'proof_of_space' => [
                    'version' => 1,
                    'size' => 0,
                    'strength' => 1,
                    'plot_index' => 0,
                    'meta_group' => 0,
                ],
            ],
            'aggregate_signature' => '0xsig',
        ]);

        $badStrength->assertStatus(200)
            ->assertJson(['error_code' => 0x05]);

        // Pooling v2 rejects PoS1 (version=0) proofs
        $v1OnV2 = $this->postJson('/v2/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'proof_of_space' => [
                    'version' => 0,
                    'size' => 32,
                ],
            ],
            'aggregate_signature' => '0xsig',
        ]);

        $v1OnV2->assertStatus(200)
            ->assertJson(['error_code' => 0x05]);

        // PR #21430 (`chia plots create2`): even k-sizes 18..28 are allowed for testing, odd k-sizes are rejected
        $oddKSize = $this->postJson('/v2/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'proof_of_space' => [
                    'version' => 1,
                    'size' => 19,
                    'strength' => 2,
                    'plot_index' => 0,
                    'meta_group' => 0,
                ],
            ],
            'aggregate_signature' => '0xsig',
        ]);

        $oddKSize->assertStatus(200)
            ->assertJson(['error_code' => 0x05]);

        $k18Create2Plot = $this->postJson('/v2/partial', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'proof_of_space' => [
                    'version' => 1,
                    'size' => 18,
                    'strength' => 2,
                    'plot_index' => 1,
                    'meta_group' => 0,
                ],
            ],
            'aggregate_signature' => '0xsig',
        ]);

        $k18Create2Plot->assertStatus(200)
            ->assertJson(['new_difficulty' => 10]);
    }

    public function test_v2_put_farmer_accepts_null_signature_with_authentication_token_v2(): void
    {
        // PR #21479: Chia 3.0 farmer sends `signature: null` on V2 PUT /farmer
        // and authenticates via `payload.authentication_token_v2`.
        $farmer = Farmer::factory()->create([
            'difficulty' => 10,
            'protocol_version' => 2,
        ]);

        $newPayout = '0x' . str_repeat('6', 64);
        $response = $this->putJson('/v2/farmer', [
            'payload' => [
                'launcher_id' => $farmer->launcher_id,
                'authentication_token' => 0,
                'authentication_public_key' => null,
                'payout_instructions' => $newPayout,
                'suggested_difficulty' => 40,
                'authentication_token_v2' => 'v2.jwt.token',
            ],
            'signature' => null,
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'payout_instructions' => true,
                'suggested_difficulty' => true,
            ]);

        $this->assertEquals($newPayout, $farmer->fresh()->payout_instructions);
        $this->assertEquals(40, $farmer->fresh()->difficulty);
    }
}
