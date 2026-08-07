<?php

namespace Tests\Feature;

use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ThemeFeatureTest extends TestCase
{
    use RefreshDatabase;

    public function test_farmer_can_update_theme_to_plasma(): void
    {
        $farmer = Farmer::factory()->create(['theme' => 'matrix']);

        $response = $this->actingAs($farmer)
            ->patchJson('/profile/theme', ['theme' => 'plasma']);

        $response->assertOk()
            ->assertJson(['theme' => 'plasma']);

        $this->assertDatabaseHas('farmers', [
            'launcher_id' => $farmer->launcher_id,
            'theme' => 'plasma',
        ]);
    }

    public function test_farmer_can_switch_to_void_theme(): void
    {
        $farmer = Farmer::factory()->create(['theme' => 'matrix']);

        $response = $this->actingAs($farmer)
            ->patchJson('/profile/theme', ['theme' => 'void']);

        $response->assertOk()
            ->assertJson(['theme' => 'void']);

        $this->assertDatabaseHas('farmers', [
            'launcher_id' => $farmer->launcher_id,
            'theme' => 'void',
        ]);
    }

    public function test_invalid_theme_is_rejected(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)
            ->patchJson('/profile/theme', ['theme' => 'invalid']);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['theme']);
    }

    public function test_legacy_theme_names_are_rejected(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)
            ->patchJson('/profile/theme', ['theme' => 'neon']);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['theme']);
    }

    public function test_theme_update_requires_authentication(): void
    {
        $response = $this->patchJson('/profile/theme', ['theme' => 'plasma']);

        $response->assertUnauthorized();
    }

    public function test_theme_persists_across_requests(): void
    {
        $farmer = Farmer::factory()->create(['theme' => 'matrix']);

        // Update to void
        $this->actingAs($farmer)
            ->patchJson('/profile/theme', ['theme' => 'void'])
            ->assertOk();

        // Verify persisted
        $farmer->refresh();
        $this->assertEquals('void', $farmer->theme);
    }

    public function test_default_theme_is_matrix(): void
    {
        $farmer = Farmer::factory()->create();

        $this->assertEquals('matrix', $farmer->theme);
    }
}
