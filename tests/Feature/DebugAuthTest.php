<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DebugAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_debug_auth(): void
    {
        $user = User::factory()->create();

        echo "\n--- Debug Info ---\n";
        echo "User ID: " . $user->id . "\n";
        echo "User Email: " . $user->email . "\n";
        echo "User Password Hash: " . $user->password . "\n";
        echo "Factory Password Helper: " . 'password' . "\n";

        $check = Hash::check('password', $user->password);
        echo "Hash::check('password', user->password): " . ($check ? 'TRUE' : 'FALSE') . "\n";

        $loginResponse = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        echo "Login Response Status: " . $loginResponse->status() . "\n";
        if ($loginResponse->getSession()) {
            echo "Session Errors: " . json_encode($loginResponse->getSession()->get('errors')?->getBag('default')->messages()) . "\n";
        }
        echo "------------------\n";
    }
}
