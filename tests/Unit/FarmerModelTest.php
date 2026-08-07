<?php

namespace Tests\Unit;

use App\Models\Farmer;
use App\Models\Partial;
use App\Models\Payout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FarmerModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_farmer_has_name_accessor(): void
    {
        $farmer = Farmer::factory()->create([
            'launcher_id' => '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        ]);

        $this->assertEquals('Farmer 0xabcdef', $farmer->name);
    }

    public function test_farmer_uses_string_primary_key(): void
    {
        $farmer = Farmer::factory()->create();

        $this->assertFalse($farmer->incrementing);
        $this->assertEquals('string', $farmer->getKeyType());
        $this->assertEquals('launcher_id', $farmer->getKeyName());
    }

    public function test_farmer_casts_booleans(): void
    {
        $farmer = Farmer::factory()->create([
            'is_pool_member' => 1,
            'is_admin' => 0,
        ]);

        $this->assertTrue($farmer->is_pool_member);
        $this->assertFalse($farmer->is_admin);
    }

    public function test_farmer_has_partials_relationship(): void
    {
        $farmer = Farmer::factory()->create();
        Partial::create([
            'launcher_id' => $farmer->launcher_id,
            'timestamp' => time(),
            'difficulty' => 10,
        ]);

        $this->assertCount(1, $farmer->partials);
        $this->assertInstanceOf(Partial::class, $farmer->partials->first());
    }

    public function test_farmer_has_payouts_relationship(): void
    {
        $farmer = Farmer::factory()->create();
        Payout::create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 1000000,
            'status' => 'pending',
        ]);

        $this->assertCount(1, $farmer->payouts);
        $this->assertInstanceOf(Payout::class, $farmer->payouts->first());
    }

    public function test_farmer_fillable_attributes(): void
    {
        $data = [
            'launcher_id' => '0x' . str_repeat('a', 64),
            'p2_singleton_puzzle_hash' => '0x' . str_repeat('b', 64),
            'delay_time' => 0,
            'delay_puzzle_hash' => '0x' . str_repeat('e', 64),
            'authentication_public_key' => '0x' . str_repeat('c', 96),
            'payout_instructions' => '0x' . str_repeat('d', 64),
            'difficulty' => 20,
            'points' => 500,
            'is_pool_member' => true,
            'is_admin' => true,
            'email' => 'test@example.com',
            'payout_frequency' => 'WEEKLY',
            'min_payout' => 0.05,
            'profile_picture' => 'profile-pictures/test.jpg',
            'nft_pfp_id' => 'nft1abc',
            'nft_pfp_url' => 'https://example.com/nft.png',
        ];

        $farmer = Farmer::create($data);

        $this->assertEquals($data['launcher_id'], $farmer->launcher_id);
        $this->assertEquals(500, $farmer->points);
        $this->assertTrue($farmer->is_admin);
        $this->assertEquals('test@example.com', $farmer->email);
        $this->assertEquals('profile-pictures/test.jpg', $farmer->profile_picture);
        $this->assertEquals('nft1abc', $farmer->nft_pfp_id);
        $this->assertEquals('https://example.com/nft.png', $farmer->nft_pfp_url);
    }

    public function test_profile_picture_url_returns_uploaded_image(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('profile-pictures/test.jpg', 'fake-image');

        $farmer = Farmer::factory()->create([
            'profile_picture' => 'profile-pictures/test.jpg',
            'nft_pfp_url' => null,
        ]);

        $this->assertStringContainsString('profile-pictures/test.jpg', $farmer->profile_picture_url);
    }

    public function test_profile_picture_url_returns_nft_when_no_upload(): void
    {
        $farmer = Farmer::factory()->create([
            'profile_picture' => null,
            'nft_pfp_url' => 'https://nft.storage/my-nft.png',
        ]);

        $this->assertEquals('https://nft.storage/my-nft.png', $farmer->profile_picture_url);
    }

    public function test_profile_picture_url_returns_identicon_fallback(): void
    {
        $farmer = Farmer::factory()->create([
            'profile_picture' => null,
            'nft_pfp_url' => null,
        ]);

        $url = $farmer->profile_picture_url;
        $this->assertStringContainsString('gravatar.com/avatar/', $url);
        $this->assertStringContainsString('d=identicon', $url);
    }
}
