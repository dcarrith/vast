<?php

namespace Tests\Feature;

use App\Models\Farmer;
use App\Services\BlsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class PoolLoginTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Helper: compute the Chia protocol authentication token.
     * Token = int(floor(current_utc_minutes / timeout))
     */
    private function currentAuthToken(int $timeout = 5): int
    {
        return intdiv(intdiv(time(), 60), $timeout);
    }

    public function test_farmer_can_login_with_valid_signature(): void
    {
        $farmer = Farmer::factory()->create();

        // Mock BlsService
        $this->mock(BlsService::class, function ($mock) {
            $mock->shouldReceive('validateAuthenticationToken')
                ->andReturn(true);
            $mock->shouldReceive('verifyLogin')
                ->andReturn(true);
        });

        $token = $this->currentAuthToken();
        $signature = 'valid_signature';

        $response = $this->get(route('farmer.login', [
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => $signature,
        ]));

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($farmer);
    }

    public function test_farmer_can_login_via_login_route(): void
    {
        $farmer = Farmer::factory()->create();

        // Mock BlsService
        $this->mock(BlsService::class, function ($mock) {
            $mock->shouldReceive('validateAuthenticationToken')
                ->andReturn(true);
            $mock->shouldReceive('verifyLogin')
                ->andReturn(true);
        });

        $token = $this->currentAuthToken();
        $signature = 'valid_signature';

        // The Chia client sends to /login, not /farmer/login
        $response = $this->get('/login?' . http_build_query([
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => $signature,
        ]));

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($farmer);
    }

    public function test_login_route_redirects_to_docs_without_chia_params(): void
    {
        // When /login is accessed without Chia params, redirect to docs
        $response = $this->get('/login');

        $response->assertRedirect(route('docs', ['tab' => 'setup']));
        $response->assertSessionHas('status', 'Login and registration is handled automatically through the Chia client.');
    }

    public function test_farmer_cannot_login_with_invalid_signature(): void
    {
        $farmer = Farmer::factory()->create();

        // Mock BlsService
        $this->mock(BlsService::class, function ($mock) {
            $mock->shouldReceive('validateAuthenticationToken')
                ->andReturn(true);
            $mock->shouldReceive('verifyLogin')
                ->andReturn(false);
        });

        $token = $this->currentAuthToken();
        $signature = 'invalid_signature';

        $response = $this->get(route('farmer.login', [
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => $signature,
        ]));

        $response->assertRedirect('/');
        $response->assertSessionHasErrors('login_error');
        $this->assertGuest();
    }

    public function test_farmer_cannot_login_with_expired_token(): void
    {
        $farmer = Farmer::factory()->create();

        // Mock BlsService - token validation fails
        $this->mock(BlsService::class, function ($mock) {
            $mock->shouldReceive('validateAuthenticationToken')
                ->andReturn(false);
        });

        // A very old token
        $token = 1000000;
        $signature = 'any_signature';

        $response = $this->get(route('farmer.login', [
            'launcher_id' => $farmer->launcher_id,
            'authentication_token' => $token,
            'signature' => $signature,
        ]));

        $response->assertRedirect('/');
        $response->assertSessionHasErrors('login_error');
        $this->assertGuest();
    }

    public function test_unknown_farmer_cannot_login(): void
    {
        $token = $this->currentAuthToken();
        $signature = 'signature';
        $unknownLauncherId = '0x' . str_repeat('0', 64);

        $response = $this->get(route('farmer.login', [
            'launcher_id' => $unknownLauncherId,
            'authentication_token' => $token,
            'signature' => $signature,
        ]));

        $response->assertRedirect('/');
        $response->assertSessionHasErrors('login_error');
        $this->assertGuest();
    }
}
