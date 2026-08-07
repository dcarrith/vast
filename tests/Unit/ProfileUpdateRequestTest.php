<?php

namespace Tests\Unit;

use App\Http\Requests\ProfileUpdateRequest;
use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class ProfileUpdateRequestTest extends TestCase
{
    use RefreshDatabase;

    protected function getRules(Farmer $farmer): array
    {
        $request = new ProfileUpdateRequest();
        $request->setUserResolver(fn() => $farmer);

        return $request->rules();
    }

    public function test_email_must_be_valid_email(): void
    {
        $farmer = Farmer::factory()->create();
        $rules = $this->getRules($farmer);

        $this->assertArrayHasKey('email', $rules);

        // Check that the rules contain email validation
        $emailRules = $rules['email'];
        // Convert Rule objects to strings for inspection
        $ruleStrings = is_array($emailRules) ? $emailRules : explode('|', $emailRules);
        $ruleString = implode('|', array_map('strval', $ruleStrings));

        $this->assertStringContainsString('email', $ruleString);
        $this->assertStringContainsString('max:255', $ruleString);
    }

    public function test_valid_email_passes_validation(): void
    {
        $farmer = Farmer::factory()->create();
        $rules = $this->getRules($farmer);

        $validator = Validator::make(
            ['email' => 'farmer@vast.farm'],
            $rules
        );

        $this->assertFalse($validator->fails());
    }

    public function test_invalid_email_fails_validation(): void
    {
        $farmer = Farmer::factory()->create();
        $rules = $this->getRules($farmer);

        $validator = Validator::make(
            ['email' => 'not-an-email'],
            $rules
        );

        $this->assertTrue($validator->fails());
        $this->assertArrayHasKey('email', $validator->errors()->toArray());
    }

    public function test_email_over_255_chars_fails(): void
    {
        $farmer = Farmer::factory()->create();
        $rules = $this->getRules($farmer);

        $validator = Validator::make(
            ['email' => str_repeat('a', 250) . '@b.com'],
            $rules
        );

        $this->assertTrue($validator->fails());
    }

    public function test_same_farmer_email_passes_unique_check(): void
    {
        $farmer = Farmer::factory()->create(['email' => 'existing@vast.farm']);
        $rules = $this->getRules($farmer);

        // Same farmer updating with their own email should pass
        $validator = Validator::make(
            ['email' => 'existing@vast.farm'],
            $rules
        );

        $this->assertFalse($validator->fails());
    }
}
