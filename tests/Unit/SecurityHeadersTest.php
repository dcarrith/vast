<?php

namespace Tests\Unit;

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Tests\TestCase;

class SecurityHeadersTest extends TestCase
{
    private function sendThroughMiddleware(?Request $request = null): Response
    {
        $middleware = new SecurityHeaders();
        $request = $request ?? Request::create('/test', 'GET');

        return $middleware->handle($request, function () {
            return new Response('OK');
        });
    }

    public function test_adds_strict_transport_security_header(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals(
            'max-age=31536000; includeSubDomains; preload',
            $response->headers->get('Strict-Transport-Security')
        );
    }

    public function test_adds_x_frame_options_header(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals('SAMEORIGIN', $response->headers->get('X-Frame-Options'));
    }

    public function test_adds_x_content_type_options_header(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals('nosniff', $response->headers->get('X-Content-Type-Options'));
    }

    public function test_adds_referrer_policy_header(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals(
            'strict-origin-when-cross-origin',
            $response->headers->get('Referrer-Policy')
        );
    }

    public function test_adds_permissions_policy_header(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals(
            'camera=(), microphone=(), geolocation=(), payment=()',
            $response->headers->get('Permissions-Policy')
        );
    }

    public function test_all_five_headers_present(): void
    {
        $response = $this->sendThroughMiddleware();

        $requiredHeaders = [
            'Strict-Transport-Security',
            'X-Frame-Options',
            'X-Content-Type-Options',
            'Referrer-Policy',
            'Permissions-Policy',
        ];

        foreach ($requiredHeaders as $header) {
            $this->assertNotNull(
                $response->headers->get($header),
                "Missing security header: {$header}"
            );
        }
    }

    public function test_preserves_original_response_content(): void
    {
        $response = $this->sendThroughMiddleware();

        $this->assertEquals('OK', $response->getContent());
    }

    public function test_works_with_post_request(): void
    {
        $request = Request::create('/test', 'POST');
        $response = $this->sendThroughMiddleware($request);

        $this->assertEquals('nosniff', $response->headers->get('X-Content-Type-Options'));
    }
}
