<?php

namespace Tests\Unit;

use App\Services\BlsService;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

class BlsServiceTest extends TestCase
{
    public function test_verify_returns_true_on_successful_verification(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Valid', exitCode: 0),
        ]);

        $service = new BlsService();
        $result = $service->verify('0xpublickey123', '0xmsghash456', '0xsignature789');

        $this->assertTrue($result);
        Process::assertRan(function ($process) {
            $cmd = $process->command;
            return str_contains(implode(' ', $cmd), 'verify_signature.py');
        });
    }

    public function test_verify_returns_false_on_invalid_signature(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Invalid', exitCode: 1),
        ]);

        $service = new BlsService();
        $result = $service->verify('0xpk', '0xmsg', '0xsig');

        $this->assertFalse($result);
    }

    public function test_verify_returns_false_on_script_error(): void
    {
        Process::fake([
            '*' => Process::result(output: '', errorOutput: 'Python error', exitCode: 2),
        ]);

        $service = new BlsService();
        $result = $service->verify('0xpk', '0xmsg', '0xsig');

        $this->assertFalse($result);
    }

    public function test_verify_returns_false_on_exception(): void
    {
        Process::fake([
            '*' => Process::result(output: '', exitCode: 0),
        ]);

        // Force an exception by temporarily replacing Process with a throwing fake
        Process::fake(function () {
            throw new \RuntimeException('Process failed');
        });

        $service = new BlsService();
        $result = $service->verify('pk', 'msg', 'sig');

        $this->assertFalse($result);
    }

    public function test_verify_strips_0x_prefix(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Valid', exitCode: 0),
        ]);

        $service = new BlsService();
        $service->verify('0xabc123', '0xdef456', '0x789abc');

        Process::assertRan(function ($process) {
            $cmd = implode(' ', $process->command);
            // The 0x prefix should be stripped before passing to script
            return str_contains($cmd, 'abc123') && !str_contains($cmd, '0xabc123');
        });
    }

    public function test_verify_handles_no_prefix(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Valid', exitCode: 0),
        ]);

        $service = new BlsService();
        $result = $service->verify('abc123', 'def456', '789abc');

        $this->assertTrue($result);
    }

    // ── verifyLogin() tests ─────────────────────────────────────────

    public function test_verify_login_returns_true_on_success(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Valid', exitCode: 0),
        ]);

        $service = new BlsService();
        $result = $service->verifyLogin('0xpk', '0xlauncher', '0xtarget', 12345, '0xsig');

        $this->assertTrue($result);
        Process::assertRan(function ($process) {
            $cmd = implode(' ', $process->command);
            return str_contains($cmd, 'verify_login.py')
                && str_contains($cmd, '--launcher-id')
                && str_contains($cmd, '--target-puzzle-hash')
                && str_contains($cmd, '--token');
        });
    }

    public function test_verify_login_returns_false_on_invalid_signature(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Invalid', exitCode: 1),
        ]);

        $service = new BlsService();
        $result = $service->verifyLogin('pk', 'launcher', 'target', 12345, 'sig');

        $this->assertFalse($result);
    }

    public function test_verify_login_returns_false_on_script_error(): void
    {
        Process::fake([
            '*' => Process::result(output: '', errorOutput: 'Python error', exitCode: 2),
        ]);

        $service = new BlsService();
        $result = $service->verifyLogin('pk', 'launcher', 'target', 12345, 'sig');

        $this->assertFalse($result);
    }

    public function test_verify_login_returns_false_on_exception(): void
    {
        Process::fake(function () {
            throw new \RuntimeException('Process failed');
        });

        $service = new BlsService();
        $result = $service->verifyLogin('pk', 'launcher', 'target', 12345, 'sig');

        $this->assertFalse($result);
    }

    public function test_verify_login_strips_0x_prefix(): void
    {
        Process::fake([
            '*' => Process::result(output: 'Valid', exitCode: 0),
        ]);

        $service = new BlsService();
        $service->verifyLogin('0xabc', '0xdef', '0xghi', 1, '0xjkl');

        Process::assertRan(function ($process) {
            $cmd = implode(' ', $process->command);
            return str_contains($cmd, 'abc') && !str_contains($cmd, '0xabc');
        });
    }

    // ── validateAuthenticationToken() tests ──────────────────────────

    public function test_validate_token_accepts_current_token(): void
    {
        $timeout = 5; // 5-minute window
        $currentMinutes = intdiv(time(), 60);
        $currentToken = intdiv($currentMinutes, $timeout);

        $service = new BlsService();

        $this->assertTrue($service->validateAuthenticationToken($currentToken, $timeout));
    }

    public function test_validate_token_accepts_plus_one_skew(): void
    {
        $timeout = 5;
        $currentMinutes = intdiv(time(), 60);
        $currentToken = intdiv($currentMinutes, $timeout);

        $service = new BlsService();

        // Token one window ahead should be accepted (clock skew tolerance)
        $this->assertTrue($service->validateAuthenticationToken($currentToken + 1, $timeout));
    }

    public function test_validate_token_accepts_minus_one_skew(): void
    {
        $timeout = 5;
        $currentMinutes = intdiv(time(), 60);
        $currentToken = intdiv($currentMinutes, $timeout);

        $service = new BlsService();

        // Token one window behind should be accepted
        $this->assertTrue($service->validateAuthenticationToken($currentToken - 1, $timeout));
    }

    public function test_validate_token_rejects_out_of_range(): void
    {
        $timeout = 5;
        $currentMinutes = intdiv(time(), 60);
        $currentToken = intdiv($currentMinutes, $timeout);

        $service = new BlsService();

        // Token 2 windows away should be rejected
        $this->assertFalse($service->validateAuthenticationToken($currentToken + 2, $timeout));
        $this->assertFalse($service->validateAuthenticationToken($currentToken - 2, $timeout));
    }
}
