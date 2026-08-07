<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        // Create a farmer to ensure the query in PoolController::index doesn't fail
        \App\Models\Farmer::factory()->create();

        $response = $this->get('/');

        $response->assertStatus(200);
    }
}
