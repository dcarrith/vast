<?php

namespace Tests\Feature;

use App\Models\Farmer;
use App\Models\PayoutBatch;
use App\Models\PoolSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Create an admin farmer for testing.
     */
    protected function createAdmin(): Farmer
    {
        return Farmer::factory()->create(['is_admin' => true]);
    }

    /**
     * Create a regular (non-admin) farmer.
     */
    protected function createFarmer(): Farmer
    {
        return Farmer::factory()->create(['is_admin' => false]);
    }

    // ── Access Control ──────────────────────────────────

    public function test_admin_dashboard_requires_authentication(): void
    {
        $response = $this->get('/admin');

        $response->assertRedirect('/login');
    }

    public function test_admin_dashboard_denies_non_admin_farmers(): void
    {
        $farmer = $this->createFarmer();

        $response = $this->actingAs($farmer)->get('/admin');

        $response->assertStatus(403);
    }

    public function test_admin_dashboard_accessible_by_admin(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get('/admin');

        $response->assertOk();
    }

    public function test_admin_settings_denies_non_admin(): void
    {
        $farmer = $this->createFarmer();

        $response = $this->actingAs($farmer)->get('/admin/settings');

        $response->assertStatus(403);
    }

    public function test_admin_wallet_denies_non_admin(): void
    {
        $farmer = $this->createFarmer();

        $response = $this->actingAs($farmer)->get('/admin/wallet');

        $response->assertStatus(403);
    }

    public function test_admin_queue_denies_non_admin(): void
    {
        $farmer = $this->createFarmer();

        $response = $this->actingAs($farmer)->get(route('admin.queue'));

        $response->assertStatus(403);
    }

    public function test_admin_cost_report_denies_non_admin(): void
    {
        $farmer = $this->createFarmer();

        $response = $this->actingAs($farmer)->get(route('admin.cost-report'));

        $response->assertStatus(403);
    }

    // ── Route Access (Admin) ──────────────────────────────────

    public function test_admin_queue_page_loads(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get(route('admin.queue'));

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/Queue')
                ->has('metrics')
                ->has('failed_jobs')
                ->has('throughput')
        );
    }

    public function test_admin_cost_report_page_loads(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get(route('admin.cost-report'));

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/CostReport')
                ->has('costData')
        );
    }

    public function test_admin_queue_retry_calls_artisan_and_redirects(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Artisan::shouldReceive('call')
            ->with('queue:retry', ['id' => ['123']])
            ->once();

        $response = $this->actingAs($admin)->post(route('admin.queue.retry', ['id' => '123']));

        $response->assertRedirect(route('admin.queue'));
        $response->assertSessionHas('success', 'Job 123 queued for retry.');
    }

    public function test_admin_queue_forget_calls_artisan_and_redirects(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Artisan::shouldReceive('call')
            ->with('queue:forget', ['id' => ['123']])
            ->once();

        $response = $this->actingAs($admin)->delete(route('admin.queue.forget', ['id' => '123']));

        $response->assertRedirect(route('admin.queue'));
        $response->assertSessionHas('success', 'Job 123 removed from failed jobs.');
    }

    // ── Dashboard ──────────────────────────────────

    public function test_admin_dashboard_returns_metrics(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get('/admin');

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/Dashboard')
                ->has('metrics')
                ->has('recentBatches')
                ->has('settings')
        );
    }

    public function test_admin_dashboard_shows_recent_batches(): void
    {
        $admin = $this->createAdmin();
        PayoutBatch::factory()->count(3)->create();

        $response = $this->actingAs($admin)->get('/admin');

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/Dashboard')
                ->has('recentBatches', 3)
        );
    }

    // ── Settings ──────────────────────────────────

    public function test_admin_settings_page_loads(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get('/admin/settings');

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/Settings')
                ->has('settings')
                ->has('timezones')
        );
    }

    public function test_admin_can_update_pool_settings(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/settings', [
            'pool_fee' => 0.05,
            'payout_time' => '14:30',
            'payout_timezone' => 'America/New_York',
            'min_payout_amount' => 500000000,
            'pool_name' => 'Test Pool',
            'pool_description' => 'A test pool',
        ]);

        $response->assertRedirect(route('admin.settings'));

        $this->assertDatabaseHas('pool_settings', ['key' => 'pool_fee', 'value' => '0.05']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'payout_time', 'value' => '14:30']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'payout_timezone', 'value' => 'America/New_York']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'min_payout_amount', 'value' => '500000000']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'pool_name', 'value' => 'Test Pool']);
    }

    public function test_settings_validation_rejects_invalid_fee(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/settings', [
            'pool_fee' => 1.5, // Invalid: max 1
            'payout_time' => '00:00',
            'payout_timezone' => 'UTC',
            'min_payout_amount' => 0,
        ]);

        $response->assertSessionHasErrors('pool_fee');
    }

    public function test_settings_validation_rejects_invalid_time_format(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/settings', [
            'pool_fee' => 0.01,
            'payout_time' => 'midnight', // Invalid format
            'payout_timezone' => 'UTC',
            'min_payout_amount' => 0,
        ]);

        $response->assertSessionHasErrors('payout_time');
    }

    // ── Wallet Config ──────────────────────────────────

    public function test_admin_wallet_config_page_loads(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->get('/admin/wallet');

        $response->assertOk();
        $response->assertInertia(
            fn($page) =>
            $page->component('Admin/WalletConfig')
                ->has('config')
                ->has('connectionStatus')
        );
    }

    public function test_admin_can_update_wallet_config(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/wallet', [
            'wallet_type' => 'k8s_chia_wallet',
            'wallet_host' => 'chia-wallet.chia.svc',
            'wallet_port' => 9256,
            'wallet_fingerprint' => '1234567890',
            'wallet_ssl_cert_path' => '/etc/chia/certs/wallet.crt',
            'wallet_ssl_key_path' => '/etc/chia/certs/wallet.key',
            'wallet_verify_ssl' => false,
            'wallet_k8s_namespace' => 'chia',
            'wallet_k8s_service' => 'chia-wallet',
        ]);

        $response->assertRedirect(route('admin.wallet'));

        $this->assertDatabaseHas('pool_settings', ['key' => 'wallet_type', 'value' => 'k8s_chia_wallet']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'wallet_host', 'value' => 'chia-wallet.chia.svc']);
        $this->assertDatabaseHas('pool_settings', ['key' => 'wallet_port', 'value' => '9256']);
    }

    public function test_wallet_config_validates_type(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/wallet', [
            'wallet_type' => 'invalid_type',
        ]);

        $response->assertSessionHasErrors('wallet_type');
    }

    public function test_wallet_config_validates_port_range(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->post('/admin/wallet', [
            'wallet_type' => 'sage',
            'wallet_port' => 99999, // Invalid: max 65535
        ]);

        $response->assertSessionHasErrors('wallet_port');
    }

    // ── Farmer is_admin flag ──────────────────────────────────

    public function test_farmer_is_admin_defaults_to_false(): void
    {
        $farmer = Farmer::factory()->create();

        $this->assertFalse($farmer->is_admin);
    }

    public function test_farmer_is_admin_can_be_set_to_true(): void
    {
        $farmer = Farmer::factory()->create(['is_admin' => true]);

        $this->assertTrue($farmer->is_admin);
    }

    // ── Edge Cases for Code Coverage ─────────────────────────

    public function test_wallet_connection_api_endpoint(): void
    {
        $admin = $this->createAdmin();

        $walletMock = \Mockery::mock(\App\Services\WalletService::class);
        $walletMock->shouldReceive('testConnection')->once()->andReturn(['connected' => true]);
        $this->app->instance(\App\Services\WalletService::class, $walletMock);

        $response = $this->actingAs($admin)->post('/admin/wallet/test');

        $response->assertOk();
        $response->assertJson(['connected' => true]);
    }

    public function test_dashboard_metrics_with_data(): void
    {
        $admin = $this->createAdmin();
        $batch = \App\Models\PayoutBatch::factory()->create([
            'status' => 'confirmed',
            'created_at' => now()->subHours(2),
            'total_amount' => 1000000000000,
            'pool_fee_amount' => 10000000000,
        ]);

        $response = $this->actingAs($admin)->get('/admin');
        $response->assertOk();
    }

    public function test_dashboard_system_health_chia_exception(): void
    {
        $admin = $this->createAdmin();

        $chiaMock = \Mockery::mock(\App\Services\ChiaService::class);
        $chiaMock->shouldReceive('getPeakHeight')->once()->andThrow(new \Exception('Connection lost'));
        $this->app->instance(\App\Services\ChiaService::class, $chiaMock);

        $response = $this->actingAs($admin)->get('/admin');
        $response->assertOk();
    }

    public function test_payout_batch_detail_with_more_than_ten_payouts(): void
    {
        $admin = $this->createAdmin();
        $batch = \App\Models\PayoutBatch::factory()->create();

        // Create 12 payouts to trigger the "Others" grouping
        for ($i = 0; $i < 12; $i++) {
            $farmer = \App\Models\Farmer::factory()->create();
            \App\Models\Payout::factory()->create([
                'batch_id' => $batch->id,
                'launcher_id' => $farmer->launcher_id,
                'amount' => 1000000000000 - ($i * 1000000), // Make amounts varied
            ]);
        }

        $response = $this->actingAs($admin)->get(route('admin.payouts.batch', $batch->id));
        $response->assertOk();
    }

    public function test_queue_page_shows_redis_jobs(): void
    {
        $admin = $this->createAdmin();

        // Mock Redis
        $connMock = \Mockery::mock();
        $connMock->shouldReceive('lrange')->with('queues:default', 0, -1)->andReturn([
            json_encode(['uuid' => 'job-123', 'displayName' => 'TestJob']),
            'unparseable string',
        ]);
        \Illuminate\Support\Facades\Redis::shouldReceive('connection')->with('default')->andReturn($connMock);

        $response = $this->actingAs($admin)->get('/admin/queue');
        $response->assertOk();
    }

    public function test_queue_page_handles_redis_exception(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Redis::shouldReceive('connection')->with('default')->andThrow(new \Exception('Redis down'));

        \Illuminate\Support\Facades\Queue::shouldReceive('size')->andThrow(new \Exception('Queue down'));

        $response = $this->actingAs($admin)->get('/admin/queue');
        $response->assertOk();
    }

    public function test_delete_pending_job_success(): void
    {
        $admin = $this->createAdmin();

        $connMock = \Mockery::mock();
        $jobStr = json_encode(['uuid' => 'job-123', 'displayName' => 'TestJob']);

        $connMock->shouldReceive('lrange')->with('queues:default', 0, -1)->andReturn([$jobStr]);
        $connMock->shouldReceive('lrem')->with('queues:default', 1, $jobStr)->once()->andReturn(1);
        \Illuminate\Support\Facades\Redis::shouldReceive('connection')->with('default')->andReturn($connMock);

        $response = $this->actingAs($admin)->delete('/admin/queue/pending/job-123');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('success');
    }

    public function test_delete_pending_job_not_found(): void
    {
        $admin = $this->createAdmin();

        $connMock = \Mockery::mock();

        $connMock->shouldReceive('lrange')->with('queues:default', 0, -1)->andReturn([]);
        \Illuminate\Support\Facades\Redis::shouldReceive('connection')->with('default')->andReturn($connMock);

        $response = $this->actingAs($admin)->delete('/admin/queue/pending/job-123');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('error');
    }

    public function test_delete_pending_job_exception(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Redis::shouldReceive('connection')->with('default')->andThrow(new \Exception('Redis down'));

        $response = $this->actingAs($admin)->delete('/admin/queue/pending/job-123');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('error');
    }

    public function test_admin_cost_report_handles_exception_reading_json(): void
    {
        $admin = $this->createAdmin();

        $path = public_path('reports/cost-report.json');
        $tempPath = public_path('reports/cost-report-temp.json');
        if (file_exists($path) && !is_dir($path)) {
            rename($path, $tempPath);
        }

        if (!file_exists($path)) {
            @mkdir($path, 0777, true);
        }

        $response = $this->actingAs($admin)->get('/admin/costs');
        $response->assertOk();

        @rmdir($path);
        if (file_exists($tempPath)) {
            rename($tempPath, $path);
        }
    }

    public function test_process_pending_queue_success(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Artisan::shouldReceive('call')
            ->with('queue:work', ['--once' => true, '--timeout' => 60, '--tries' => 1])
            ->once()->andReturn(0);

        $response = $this->actingAs($admin)->post('/admin/queue/process');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('success');
    }

    public function test_process_pending_queue_nonzero_exit(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Artisan::shouldReceive('call')
            ->with('queue:work', ['--once' => true, '--timeout' => 60, '--tries' => 1])
            ->once()->andReturn(1);

        $response = $this->actingAs($admin)->post('/admin/queue/process');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('success'); // Code intentionally returns success logic
    }

    public function test_process_pending_queue_exception(): void
    {
        $admin = $this->createAdmin();

        \Illuminate\Support\Facades\Artisan::shouldReceive('call')
            ->with('queue:work', ['--once' => true, '--timeout' => 60, '--tries' => 1])
            ->once()->andThrow(new \Exception('Artisan failed'));

        $response = $this->actingAs($admin)->post('/admin/queue/process');
        $response->assertRedirect('/admin/queue');
        $response->assertSessionHas('error');
    }

    public function test_job_metrics_prunable_deletes_old_records(): void
    {
        \App\Models\JobMetric::create([
            'uuid' => 'old-job-uuid',
            'queue' => 'default',
            'job_name' => 'App\\Jobs\\TestJob',
            'processing_time_ms' => 12.5,
            'status' => 'processed',
            'handled_at' => now()->subDays(10),
        ]);

        \App\Models\JobMetric::create([
            'uuid' => 'recent-job-uuid',
            'queue' => 'default',
            'job_name' => 'App\\Jobs\\TestJob',
            'processing_time_ms' => 8.2,
            'status' => 'processed',
            'handled_at' => now()->subHours(2),
        ]);

        $this->artisan('model:prune', ['--model' => [\App\Models\JobMetric::class]])
            ->assertExitCode(0);

        $this->assertDatabaseMissing('job_metrics', ['uuid' => 'old-job-uuid']);
        $this->assertDatabaseHas('job_metrics', ['uuid' => 'recent-job-uuid']);
    }
}
