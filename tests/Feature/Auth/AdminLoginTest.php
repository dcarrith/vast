<?php

namespace Tests\Feature\Auth;

use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_login_screen_can_be_rendered(): void
    {
        $response = $this->get('/admin/login');

        $response->assertStatus(200);
    }

    public function test_admins_can_authenticate_using_the_login_screen(): void
    {
        $admin = Farmer::factory()->create([
            'email' => 'admin@vast.farm',
            'password' => Hash::make('password'),
            'is_admin' => true,
        ]);

        $response = $this->post('/admin/login', [
            'email' => $admin->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('admin.dashboard', absolute: false));
    }

    public function test_standard_farmers_cannot_authenticate_via_admin_login(): void
    {
        $farmer = Farmer::factory()->create([
            'email' => 'farmer@vast.farm',
            'password' => Hash::make('password'),
            'is_admin' => false,
        ]);

        $response = $this->post('/admin/login', [
            'email' => $farmer->email,
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'email' => 'You do not have administrative access.',
        ]);
    }

    public function test_users_can_not_authenticate_with_invalid_password(): void
    {
        $admin = Farmer::factory()->create([
            'email' => 'admin@vast.farm',
            'password' => Hash::make('password'),
            'is_admin' => true,
        ]);

        $this->post('/admin/login', [
            'email' => $admin->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }
}
