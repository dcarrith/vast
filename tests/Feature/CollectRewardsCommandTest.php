<?php

namespace Tests\Feature;

use App\Services\ChiaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class CollectRewardsCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_fails_when_peak_height_unavailable(): void
    {
        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(null);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('Could not get blockchain state')
            ->assertExitCode(1);
    }

    public function test_fails_when_target_puzzle_hash_not_configured(): void
    {
        config(['pool.target_puzzle_hash' => null]);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('target_puzzle_hash not configured')
            ->assertExitCode(1);
    }

    public function test_fails_when_coin_records_unavailable(): void
    {
        config(['pool.target_puzzle_hash' => '0xabc123']);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        $mock->shouldReceive('getCoinRecordsByPuzzleHash')
            ->once()
            ->andReturn(null);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('Could not query coin records')
            ->assertExitCode(1);
    }

    public function test_no_unclaimed_rewards(): void
    {
        config(['pool.target_puzzle_hash' => '0xabc123']);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        $mock->shouldReceive('getCoinRecordsByPuzzleHash')
            ->once()
            ->andReturn([]);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('No unclaimed rewards found')
            ->assertExitCode(0);
    }

    public function test_finds_unclaimed_rewards(): void
    {
        config(['pool.target_puzzle_hash' => '0xabc123']);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        $mock->shouldReceive('getCoinRecordsByPuzzleHash')
            ->once()
            ->andReturn([
                ['coin' => ['amount' => 1750000000000], 'confirmed_block_index' => 4999900],
                ['coin' => ['amount' => 250000000000], 'confirmed_block_index' => 4999800],
            ]);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('Found 2 unclaimed reward coins')
            ->expectsOutputToContain('Reward scan complete')
            ->assertExitCode(0);
    }

    public function test_dry_run_no_transactions(): void
    {
        config(['pool.target_puzzle_hash' => '0xabc123']);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        $mock->shouldReceive('getCoinRecordsByPuzzleHash')
            ->once()
            ->andReturn([
                ['coin' => ['amount' => 1750000000000], 'confirmed_block_index' => 4999900],
            ]);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards', ['--dry-run' => true])
            ->expectsOutputToContain('Dry run')
            ->assertExitCode(0);
    }

    public function test_skips_unconfirmed_coins(): void
    {
        config(['pool.target_puzzle_hash' => '0xabc123']);

        $mock = Mockery::mock(ChiaService::class);
        $mock->shouldReceive('getPeakHeight')->once()->andReturn(5000000);
        // This coin is too recent (within 32 blocks)
        $mock->shouldReceive('getCoinRecordsByPuzzleHash')
            ->once()
            ->andReturn([
                ['coin' => ['amount' => 1750000000000], 'confirmed_block_index' => 4999990],
            ]);
        $this->app->instance(ChiaService::class, $mock);

        $this->artisan('pool:collect-rewards')
            ->expectsOutputToContain('Found 0 unclaimed reward coins')
            ->assertExitCode(0);
    }
}
