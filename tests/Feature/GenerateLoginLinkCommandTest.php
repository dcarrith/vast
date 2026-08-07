<?php

namespace Tests\Feature;

use App\Models\Farmer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

class GenerateLoginLinkCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_fails_when_farmer_not_found(): void
    {
        $this->artisan('vast:generate-login-link', [
            'launcher_id' => '0x' . str_repeat('f', 64),
        ])
            ->expectsOutputToContain('not found')
            ->assertExitCode(1);
    }

    public function test_generates_login_link_with_default_farmer(): void
    {
        // Create the default demo farmer
        Farmer::factory()->create([
            'launcher_id' => '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef',
        ]);

        Process::fake([
            '*' => Process::result(
                output: "TOKEN:1700000000:TOKEN\nSIG:0xsignature123:SIG\n",
                exitCode: 0
            ),
        ]);

        $this->artisan('vast:generate-login-link')
            ->expectsOutputToContain('Login Link')
            ->assertExitCode(0);
    }

    public function test_fails_on_python_script_error(): void
    {
        Farmer::factory()->create([
            'launcher_id' => '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef',
        ]);

        Process::fake([
            '*' => Process::result(
                output: '',
                errorOutput: 'ModuleNotFoundError: No module named chia_rs',
                exitCode: 1
            ),
        ]);

        $this->artisan('vast:generate-login-link')
            ->expectsOutputToContain('Failed to execute python script')
            ->assertExitCode(1);
    }

    public function test_fails_on_unparseable_output(): void
    {
        Farmer::factory()->create([
            'launcher_id' => '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef',
        ]);

        Process::fake([
            '*' => Process::result(
                output: 'garbage output',
                exitCode: 0
            ),
        ]);

        $this->artisan('vast:generate-login-link')
            ->expectsOutputToContain('Failed to parse python output')
            ->assertExitCode(1);
    }

    public function test_uses_custom_port(): void
    {
        Farmer::factory()->create([
            'launcher_id' => '0x5555555555abcdef5555555555abcdef5555555555abcdef5555555555abcdef',
        ]);

        Process::fake([
            '*' => Process::result(
                output: "TOKEN:1700000000:TOKEN\nSIG:0xsig:SIG\n",
                exitCode: 0
            ),
        ]);

        $this->artisan('vast:generate-login-link', ['--port' => '3000'])
            ->expectsOutputToContain('Port 3000')
            ->assertExitCode(0);
    }
}
