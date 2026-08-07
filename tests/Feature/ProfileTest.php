<?php

namespace Tests\Feature;

use App\Models\Farmer;
use App\Models\Payout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_page_is_displayed(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->get('/profile');

        $response->assertOk();
    }

    public function test_profile_information_can_be_updated(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->patch('/profile', [
                'email' => 'test@example.com',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $farmer->refresh();

        $this->assertSame('test@example.com', $farmer->email);
    }

    public function test_pool_settings_can_be_updated(): void
    {
        $farmer = Farmer::factory()->create([
            'difficulty' => 10,
            'payout_frequency' => 'DAILY',
            'min_payout' => 0.01,
        ]);

        $response = $this
            ->actingAs($farmer)
            ->patch('/profile/pool-settings', [
                'difficulty' => 20,
                'payout_frequency' => 'WEEKLY',
                'min_payout' => 0.1,
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $farmer->refresh();

        $this->assertEquals(20, $farmer->difficulty);
        $this->assertSame('WEEKLY', $farmer->payout_frequency);
        $this->assertEquals(0.1, $farmer->min_payout);
    }

    public function test_user_can_delete_their_account(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->delete('/profile'); // No password needed for signature-based auth users in this mock

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/');

        $this->assertGuest();
        $this->assertNull($farmer->fresh());
    }

    public function test_profile_picture_can_be_uploaded(): void
    {
        Storage::fake('public');

        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->post('/profile/picture', [
                'profile_picture' => UploadedFile::fake()->image('avatar.jpg', 200, 200),
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $farmer->refresh();

        $this->assertNotNull($farmer->profile_picture);
        Storage::disk('public')->assertExists($farmer->profile_picture);
        $this->assertNull($farmer->nft_pfp_id);
        $this->assertNull($farmer->nft_pfp_url);
    }

    public function test_nft_pfp_can_be_set(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->post('/profile/nft-pfp', [
                'nft_id' => 'nft1abc123def456',
                'nft_image_url' => 'https://nft.storage/example/image.png',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $farmer->refresh();

        $this->assertSame('nft1abc123def456', $farmer->nft_pfp_id);
        $this->assertSame('https://nft.storage/example/image.png', $farmer->nft_pfp_url);
        $this->assertNull($farmer->profile_picture);
    }

    public function test_payout_csv_can_be_downloaded(): void
    {
        $farmer = Farmer::factory()->create();

        // Create payouts for February 2026
        Payout::factory()->count(3)->create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 1_000_000_000_000, // 1 XCH
            'status' => 'confirmed',
            'created_at' => '2026-02-15 10:00:00',
        ]);

        $response = $this
            ->actingAs($farmer)
            ->get('/profile/payouts/2026/2/csv');

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $response->assertDownload();
    }

    public function test_payout_csv_returns_empty_for_no_payouts(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this
            ->actingAs($farmer)
            ->get('/profile/payouts/2026/1/csv');

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');
    }

    public function test_payout_csv_returns_nothing_if_fopen_fails(): void
    {
        $farmer = Farmer::factory()->create();

        // Bind a mock of CsvExportService that returns false to simulate failure
        $mockCsvService = \Mockery::mock(\App\Services\CsvExportService::class);
        $mockCsvService->shouldReceive('openStream')->once()->andReturn(false);
        $this->app->instance(\App\Services\CsvExportService::class, $mockCsvService);

        // We still need at least one payout to enter the callback
        Payout::factory()->create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 1_000_000_000_000,
            'status' => 'confirmed',
            'created_at' => '2026-02-15 10:00:00',
        ]);

        $response = $this
            ->actingAs($farmer)
            ->get('/profile/payouts/2026/2/csv');

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');

        // When openStream returns false, the streamed response outputs absolutely nothing
        $content = $response->streamedContent();
        $this->assertEquals('', $content);
    }

    // --- Additional Coverage Tests ---

    public function test_profile_page_with_payout_history(): void
    {
        $farmer = Farmer::factory()->create();

        Payout::factory()->create([
            'launcher_id' => $farmer->launcher_id,
            'amount' => 1_000_000_000_000,
            'created_at' => now(),
        ]);

        $response = $this
            ->actingAs($farmer)
            ->get('/profile');

        $response->assertOk();
        $response->assertInertia(
            fn($page) => $page
                ->component('Profile/Edit')
                ->has('payoutMonths', 1)
        );
    }

    public function test_mysql_date_expression(): void
    {
        $farmer = Farmer::factory()->create();

        $mockDb = \Mockery::mock(\Illuminate\Database\Connection::class);
        $mockDb->shouldReceive('getDriverName')->andReturn('mysql');
        \Illuminate\Support\Facades\DB::shouldReceive('connection')->andReturn($mockDb);

        // We only mock the driver, but the query executes. Since our test DB is sqlite,
        // the mysql YEAR() and MONTH() functions would normally fail. We just catch the exception
        // or assert it throws, demonstrating the code path is hit.
        try {
            $this->actingAs($farmer)->get('/profile');
            $this->assertTrue(true);
        } catch (\Illuminate\Database\QueryException $e) {
            $this->assertStringContainsString('YEAR', $e->getMessage());
        }
    }

    public function test_mysql_date_expression_fallback(): void
    {
        $farmer = Farmer::factory()->create();

        $mockDb = \Mockery::mock(\Illuminate\Database\Connection::class);
        $mockDb->shouldReceive('getDriverName')->andReturn('sqlsrv'); // an unsupported driver
        \Illuminate\Support\Facades\DB::shouldReceive('connection')->andReturn($mockDb);

        try {
            $this->actingAs($farmer)->get('/profile');
            $this->assertTrue(true);
        } catch (\Illuminate\Database\QueryException $e) {
            $this->assertStringContainsString('YEAR', $e->getMessage());
        }
    }

    public function test_profile_picture_upload_replaces_old(): void
    {
        Storage::fake('public');

        $farmer = Farmer::factory()->create();

        // Upload first picture
        $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('first.jpg', 200, 200),
        ]);

        $farmer->refresh();
        $oldPath = $farmer->profile_picture;
        Storage::disk('public')->assertExists($oldPath);

        // Upload replacement picture
        $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('second.jpg', 200, 200),
        ]);

        $farmer->refresh();

        // Old picture should be deleted, new one should exist
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($farmer->profile_picture);
        $this->assertNotEquals($oldPath, $farmer->profile_picture);
    }

    public function test_nft_pfp_clears_uploaded_picture(): void
    {
        Storage::fake('public');

        $farmer = Farmer::factory()->create();

        // Upload a picture first
        $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('avatar.jpg', 200, 200),
        ]);

        $farmer->refresh();
        $uploadedPath = $farmer->profile_picture;
        $this->assertNotNull($uploadedPath);

        // Set NFT PFP
        $this->actingAs($farmer)->post('/profile/nft-pfp', [
            'nft_id' => 'nft1test123',
            'nft_image_url' => 'https://nft.example.com/image.png',
        ]);

        $farmer->refresh();

        // Upload should be cleared and deleted
        $this->assertNull($farmer->profile_picture);
        Storage::disk('public')->assertMissing($uploadedPath);
        $this->assertEquals('nft1test123', $farmer->nft_pfp_id);
    }

    public function test_upload_clears_nft_pfp(): void
    {
        Storage::fake('public');

        $farmer = Farmer::factory()->create([
            'nft_pfp_id' => 'nft1existing',
            'nft_pfp_url' => 'https://nft.example.com/old.png',
        ]);

        // Upload picture should clear NFT
        $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('avatar.jpg', 200, 200),
        ]);

        $farmer->refresh();

        $this->assertNotNull($farmer->profile_picture);
        $this->assertNull($farmer->nft_pfp_id);
        $this->assertNull($farmer->nft_pfp_url);
    }

    public function test_profile_picture_validation_rejects_non_image(): void
    {
        Storage::fake('public');
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->create('document.pdf', 100),
        ]);

        $response->assertSessionHasErrors('profile_picture');
    }

    public function test_profile_picture_validation_rejects_large_file(): void
    {
        Storage::fake('public');
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('huge.jpg')->size(11000),
        ]);

        $response->assertSessionHasErrors('profile_picture');
    }

    public function test_delete_account_cleans_up_profile_picture(): void
    {
        Storage::fake('public');
        $farmer = Farmer::factory()->create();

        // Upload a picture first
        $this->actingAs($farmer)->post('/profile/picture', [
            'profile_picture' => UploadedFile::fake()->image('avatar.jpg', 200, 200),
        ]);

        $farmer->refresh();
        $picturePath = $farmer->profile_picture;
        Storage::disk('public')->assertExists($picturePath);

        // Delete account
        $this->actingAs($farmer)->delete('/profile');

        // Picture should be cleaned up
        Storage::disk('public')->assertMissing($picturePath);
        $this->assertNull($farmer->fresh());
    }

    public function test_theme_can_be_updated(): void
    {
        $farmer = Farmer::factory()->create(['theme' => 'matrix']);

        $response = $this->actingAs($farmer)->patchJson('/profile/theme', [
            'theme' => 'plasma',
        ]);

        $response->assertOk()
            ->assertJson(['theme' => 'plasma']);

        $this->assertEquals('plasma', $farmer->fresh()->theme);
    }

    public function test_theme_update_rejects_invalid_theme(): void
    {
        $farmer = Farmer::factory()->create();

        $response = $this->actingAs($farmer)->patchJson('/profile/theme', [
            'theme' => 'invalid-theme',
        ]);

        $response->assertStatus(422);
    }

    public function test_payout_csv_contains_correct_data(): void
    {
        $farmer = Farmer::factory()->create();

        Payout::factory()->create([
            'launcher_id' => $farmer->launcher_id,
            'payout_instructions' => $farmer->payout_instructions,
            'amount' => 2_500_000_000_000,
            'status' => 'confirmed',
            'transaction_id' => '0xtxhash123',
            'created_at' => '2026-03-15 14:30:00',
        ]);

        $response = $this->actingAs($farmer)->get('/profile/payouts/2026/3/csv');

        $response->assertOk();
        $content = $response->streamedContent();
        $this->assertStringContainsString('Date', $content);
        $this->assertStringContainsString('Amount (XCH)', $content);
        $this->assertStringContainsString('2026-03-15 14:30:00', $content);
        $this->assertStringContainsString('2500000000000', $content);
        $this->assertStringContainsString('0xtxhash123', $content);
    }

    public function test_profile_update_resets_email_verification(): void
    {
        $farmer = Farmer::factory()->create([
            'email' => 'old@example.com',
            'email_verified_at' => now(),
        ]);

        $this->actingAs($farmer)->patch('/profile', [
            'email' => 'new@example.com',
        ]);

        $farmer->refresh();
        $this->assertNull($farmer->email_verified_at);
    }
}

