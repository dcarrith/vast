<?php

namespace Tests\Unit;

use App\Http\Middleware\AdminMiddleware;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class AdminMiddlewareTest extends TestCase
{
    use RefreshDatabase;

    protected function passRequestThroughMiddleware(Request $request): \Symfony\Component\HttpFoundation\Response
    {
        $middleware = new AdminMiddleware();

        return $middleware->handle($request, function ($req) {
            return new Response('OK', 200);
        });
    }

    public function test_admin_user_passes_through(): void
    {
        $admin = Farmer::factory()->create(['is_admin' => true]);

        $request = Request::create('/admin', 'GET');
        $request->setUserResolver(fn() => $admin);

        $response = $this->passRequestThroughMiddleware($request);

        $this->assertEquals(200, $response->getStatusCode());
        $this->assertEquals('OK', $response->getContent());
    }

    public function test_non_admin_user_gets_403(): void
    {
        $farmer = Farmer::factory()->create(['is_admin' => false]);

        $request = Request::create('/admin', 'GET');
        $request->setUserResolver(fn() => $farmer);

        $this->expectException(HttpException::class);

        $this->passRequestThroughMiddleware($request);
    }

    public function test_unauthenticated_user_gets_403(): void
    {
        $request = Request::create('/admin', 'GET');
        $request->setUserResolver(fn() => null);

        $this->expectException(HttpException::class);

        $this->passRequestThroughMiddleware($request);
    }

    public function test_non_admin_abort_has_403_status(): void
    {
        $farmer = Farmer::factory()->create(['is_admin' => false]);

        $request = Request::create('/admin', 'GET');
        $request->setUserResolver(fn() => $farmer);

        try {
            $this->passRequestThroughMiddleware($request);
            $this->fail('Expected HttpException was not thrown');
        } catch (HttpException $e) {
            $this->assertEquals(403, $e->getStatusCode());
            $this->assertStringContainsString('Admin privileges required', $e->getMessage());
        }
    }
}
