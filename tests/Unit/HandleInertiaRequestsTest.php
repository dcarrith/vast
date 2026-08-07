<?php

namespace Tests\Unit;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Tests\TestCase;

class HandleInertiaRequestsTest extends TestCase
{
    use RefreshDatabase;

    protected function getMiddlewareSharedProps(Request $request): array
    {
        $middleware = new HandleInertiaRequests();
        $shared = $middleware->share($request);

        // Resolve callables in the shared array
        return array_map(fn($value) => is_callable($value) ? $value() : $value, $shared);
    }

    public function test_shares_authenticated_user_data(): void
    {
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0x' . str_repeat('a', 64),
        ]);

        $request = Request::create('/', 'GET');
        $request->setUserResolver(fn() => $farmer);

        $shared = $this->getMiddlewareSharedProps($request);

        $this->assertArrayHasKey('auth', $shared);
        $this->assertNotNull($shared['auth']['user']);
        $this->assertEquals($farmer->id, $shared['auth']['user']['id'] ?? $shared['auth']['user']->id);
    }

    public function test_shares_null_when_guest(): void
    {
        $request = Request::create('/', 'GET');
        $request->setUserResolver(fn() => null);

        $shared = $this->getMiddlewareSharedProps($request);

        $this->assertArrayHasKey('auth', $shared);
        $this->assertNull($shared['auth']['user']);
    }
}
