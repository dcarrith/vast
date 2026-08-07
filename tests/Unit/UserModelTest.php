<?php

namespace Tests\Unit;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_be_created_with_factory(): void
    {
        $user = User::factory()->create();

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'email' => $user->email,
        ]);
    }

    public function test_user_has_correct_fillable_attributes(): void
    {
        $user = new User();

        $this->assertEquals([
            'name',
            'email',
            'password',
            'difficulty',
            'payout_frequency',
            'min_payout',
        ], $user->getFillable());
    }

    public function test_user_hides_sensitive_attributes(): void
    {
        $user = new User();

        $this->assertContains('password', $user->getHidden());
        $this->assertContains('remember_token', $user->getHidden());
    }

    public function test_password_is_not_visible_in_array(): void
    {
        $user = User::factory()->create(['password' => 'secret123']);

        $array = $user->toArray();

        $this->assertArrayNotHasKey('password', $array);
        $this->assertArrayNotHasKey('remember_token', $array);
    }

    public function test_email_verified_at_is_cast_to_datetime(): void
    {
        $user = User::factory()->create();

        $this->assertInstanceOf(\Illuminate\Support\Carbon::class, $user->email_verified_at);
    }

    public function test_unverified_user_has_null_email_verified_at(): void
    {
        $user = User::factory()->unverified()->create();

        $this->assertNull($user->email_verified_at);
    }

    public function test_password_is_hashed(): void
    {
        $user = User::factory()->create(['password' => 'plaintext']);

        // The stored password should NOT equal the plaintext input
        $this->assertNotEquals('plaintext', $user->password);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('plaintext', $user->password));
    }

    public function test_user_mass_assignment(): void
    {
        $user = User::create([
            'name' => 'Test Farmer',
            'email' => 'farmer@vast.farm',
            'password' => 'secure_password',
            'difficulty' => 20,
            'payout_frequency' => 'WEEKLY',
            'min_payout' => 0.5,
        ]);

        $this->assertDatabaseHas('users', [
            'name' => 'Test Farmer',
            'email' => 'farmer@vast.farm',
        ]);
        $this->assertEquals(20, $user->difficulty);
        $this->assertEquals('WEEKLY', $user->payout_frequency);
        $this->assertEquals(0.5, $user->min_payout);
    }
}
