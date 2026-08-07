<?php

namespace App\Console\Commands;

use App\Events\AdminMetricsUpdated;
use App\Http\Controllers\AdminController;
use App\Services\PoolSettingService;
use Illuminate\Console\Command;

class BroadcastAdminMetrics extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'broadcast:admin-metrics';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Broadcast admin dashboard metrics to all connected admin clients';

    public function handle(PoolSettingService $settingService): int
    {
        /** @var AdminController $controller */
        $controller = app(AdminController::class, ['settingService' => $settingService]);

        // Use reflection to access the protected getMetrics method
        $reflection = new \ReflectionMethod($controller, 'getMetrics');
        $reflection->setAccessible(true);

        /** @var array<string, mixed> $metrics */
        $metrics = $reflection->invoke($controller);

        event(new AdminMetricsUpdated($metrics));

        $this->info('Admin metrics broadcast complete.');

        return self::SUCCESS;
    }
}
