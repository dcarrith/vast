<?php

namespace Tests\Feature;

use App\Models\Block;
use App\Models\Farmer;
use App\Models\Partial;
use App\Models\Payout;
use App\Services\BlsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class PoolControllerTest extends TestCase
{
    use RefreshDatabase;

    // --- Welcome / Index ---

    public function test_welcome_page_loads(): void
    {
        $response = $this->get('/');
        $response->assertStatus(200);
    }

    // --- Login ---

    public function test_login_unknown_farmer_redirects(): void
    {
        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => '0x' . str_repeat('f', 64),
            'authentication_token' => time(),
            'signature' => '0xsig123',
        ]));

        $response->assertRedirect('/');
    }

    public function test_login_expired_token_redirects(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => 1000000, // very old protocol token
            'signature' => '0xsig123',
        ]));

        $response->assertRedirect('/');
    }

    public function test_login_invalid_signature_redirects(): void
    {
        $farmer = Farmer::factory()->create();

        $mock = Mockery::mock(BlsService::class);
        $mock->shouldReceive('validateAuthenticationToken')->once()->andReturn(true);
        $mock->shouldReceive('verifyLogin')->once()->andReturn(false);
        $this->app->instance(BlsService::class, $mock);

        $token = intdiv(intdiv(time(), 60), 5);
        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => '0xbadsig',
        ]));

        $response->assertRedirect('/');
    }

    public function test_login_valid_signature_redirects_to_dashboard(): void
    {
        $farmer = Farmer::factory()->create();

        $mock = Mockery::mock(BlsService::class);
        $mock->shouldReceive('validateAuthenticationToken')->once()->andReturn(true);
        $mock->shouldReceive('verifyLogin')->once()->andReturn(true);
        $this->app->instance(BlsService::class, $mock);

        $token = intdiv(intdiv(time(), 60), 5);
        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => '0xvalidsig',
        ]));

        $response->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($farmer);
    }

    public function test_login_ensures_hex_prefix(): void
    {
        $rawId = str_repeat('a', 64);
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0x' . $rawId,
        ]);

        $mock = Mockery::mock(BlsService::class);
        $mock->shouldReceive('validateAuthenticationToken')->once()->andReturn(true);
        $mock->shouldReceive('verifyLogin')->once()->andReturn(true);
        $this->app->instance(BlsService::class, $mock);

        // Pass launcher_id WITHOUT 0x prefix
        $token = intdiv(intdiv(time(), 60), 5);
        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => $rawId,
            'authentication_token' => $token,
            'signature' => '0xvalidsig',
        ]));

        $response->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($farmer);
    }

    public function test_login_applies_custom_session_lifetime(): void
    {
        $farmer = Farmer::factory()->create([
            'session_lifetime' => 120, // Custom 2-hour lifetime
        ]);

        $mock = Mockery::mock(BlsService::class);
        $mock->shouldReceive('validateAuthenticationToken')->once()->andReturn(true);
        $mock->shouldReceive('verifyLogin')->once()->andReturn(true);
        $this->app->instance(BlsService::class, $mock);

        $token = intdiv(intdiv(time(), 60), 5);
        $response = $this->get('/farmer/login?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => '0xvalidsig',
        ]));

        $response->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($farmer);
        $this->assertEquals(120, config('session.lifetime'));
    }

    // --- Dashboard ---

    public function test_dashboard_requires_authentication(): void
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_dashboard_loads_for_authenticated_farmer(): void
    {
        $farmer = Farmer::factory()->create(['is_pool_member' => true]);

        Block::create([
            'height' => 1000,
            'hash' => '0x' . str_repeat('b', 64),
            'farmer_puzzle_hash' => $farmer->p2_singleton_puzzle_hash,
            'pool_puzzle_hash' => '0x' . str_repeat('c', 64),
            'amount' => 1750000000000,
            'timestamp' => now()->timestamp,
        ]);

        Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => now()->subHour()->timestamp,
            'difficulty' => 10,
        ]);

        Payout::create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 1000000000,
            'status' => 'confirmed',
        ]);

        $response = $this->actingAs($farmer)->get(route('dashboard'));
        $response->assertStatus(200);
        $response->assertInertia(fn($page) => $page->component('FarmerProfile'));
    }

    public function test_dashboard_loads_with_no_data(): void
    {
        $farmer = Farmer::factory()->create(['is_pool_member' => true]);

        $response = $this->actingAs($farmer)->get(route('dashboard'));
        $response->assertStatus(200);
        $response->assertInertia(fn($page) => $page->component('FarmerProfile'));
    }

    public function test_welcome_handles_chia_service_exception(): void
    {
        $this->mock(\App\Services\ChiaService::class, function ($mock) {
            $mock->shouldReceive('getBlockchainState')->andThrow(new \Exception('Test Exception'));
        });

        $response = $this->get('/');
        $response->assertStatus(200);
        $response->assertInertia(fn($page) => $page->component('Welcome'));
    }

    public function test_welcome_loads_with_block_displays_human_time(): void
    {
        // Ensure a block exists
        Block::factory()->create([
            'created_at' => now()->subMinutes(5),
            'timestamp' => now()->subMinutes(5)->timestamp,
        ]);

        $response = $this->get('/');
        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('Welcome')
                ->has(
                    'globalStats',
                    fn($page) => $page
                        ->where('time_since_block', '5 minutes')
                        ->etc()
                )
        );
    }

    public function test_welcome_loads_with_missing_blocks_displays_na_time(): void
    {
        // Ensure no blocks exist
        Block::query()->delete();

        $response = $this->get('/');
        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('Welcome')
                ->has(
                    'globalStats',
                    fn($page) => $page
                        ->where('time_since_block', 'N/A')
                        ->etc()
                )
        );
    }

    // --- Docs ---

    public function test_docs_loads_for_guest(): void
    {
        $response = $this->get(route('docs'));
        $response->assertStatus(200);
    }

    public function test_docs_loads_for_authenticated_user(): void
    {
        $farmer = Farmer::factory()->create();
        $response = $this->actingAs($farmer)->get(route('docs'));
        $response->assertStatus(200);
    }

    // --- Reports ---

    public function test_testing_page_requires_admin(): void
    {
        $farmer = Farmer::factory()->create(['is_admin' => false]);
        $response = $this->actingAs($farmer)->get('/testing');
        $response->assertStatus(403);
    }

    public function test_testing_page_loads_for_admin(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $response = $this->actingAs($admin)->get('/testing');
        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('Reports/Testing')
                ->has('reportData')
                ->has('coverageStats')
                ->has('coverageHistory')
                ->has('scanData')
                ->has('analysisData')
                ->has('frontendData')
                ->has('activeTab')
        );
    }

    public function test_testing_page_tab_param(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);
        $response = $this->actingAs($admin)->get('/testing/security');
        $response->assertStatus(200);
        $response->assertInertia(
            fn($page) => $page
                ->component('Reports/Testing')
                ->where('activeTab', 'security')
        );
    }
}
