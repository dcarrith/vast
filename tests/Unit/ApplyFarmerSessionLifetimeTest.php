<?php

namespace Tests\Unit;

use App\Http\Middleware\ApplyFarmerSessionLifetime;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class ApplyFarmerSessionLifetimeTest extends TestCase
{
    use RefreshDatabase;

    protected function passRequestThroughMiddleware(Request $request): \Symfony\Component\HttpFoundation\Response
    {
        $middleware = new ApplyFarmerSessionLifetime();

        return $middleware->handle($request, function ($req) {
            return new Response('OK', 200);
        });
    }

    public function test_authenticated_farmer_with_custom_lifetime_overrides_config(): void
    {
        $farmer = Farmer::factory()->create(['session_lifetime' => 10080]);

        Auth::login($farmer);

        $request = Request::create('/dashboard', 'GET');
        $request->setUserResolver(fn() => $farmer);

        $this->passRequestThroughMiddleware($request);

        $this->assertEquals(10080, config('session.lifetime'));
    }

    public function test_authenticated_farmer_without_custom_lifetime_keeps_default(): void
    {
        $defaultLifetime = config('session.lifetime');

        $farmer = Farmer::factory()->create(['session_lifetime' => null]);

        Auth::login($farmer);

        $request = Request::create('/dashboard', 'GET');
        $request->setUserResolver(fn() => $farmer);

        $this->passRequestThroughMiddleware($request);

        $this->assertEquals($defaultLifetime, config('session.lifetime'));
    }

    public function test_unauthenticated_request_keeps_default_config(): void
    {
        $defaultLifetime = config('session.lifetime');

        $request = Request::create('/login', 'GET');
        $request->setUserResolver(fn() => null);

        $this->passRequestThroughMiddleware($request);

        $this->assertEquals($defaultLifetime, config('session.lifetime'));
    }

    public function test_middleware_passes_request_through(): void
    {
        $farmer = Farmer::factory()->create(['session_lifetime' => 480]);

        Auth::login($farmer);

        $request = Request::create('/dashboard', 'GET');
        $request->setUserResolver(fn() => $farmer);

        $response = $this->passRequestThroughMiddleware($request);

        $this->assertEquals(200, $response->getStatusCode());
        $this->assertEquals('OK', $response->getContent());
    }

    public function test_each_preset_value_is_applied_correctly(): void
    {
        $presets = [120, 480, 1440, 10080, 43200];

        foreach ($presets as $lifetime) {
            $farmer = Farmer::factory()->create(['session_lifetime' => $lifetime]);

            Auth::login($farmer);

            $request = Request::create('/dashboard', 'GET');
            $request->setUserResolver(fn() => $farmer);

            $this->passRequestThroughMiddleware($request);

            $this->assertEquals($lifetime, config('session.lifetime'), "Failed for preset: {$lifetime}");

            // Reset config for next iteration
            config(['session.lifetime' => 120]);
            Auth::logout();
        }
    }
}
