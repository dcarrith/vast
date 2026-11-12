<?php

use Illuminate\Support\Facades\Schedule;

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Pool Scheduler
|--------------------------------------------------------------------------
|
| These scheduled commands follow the Chia reference pool protocol:
|  - Collect rewards: Absorb 7/8 block rewards from singletons
|  - Create payouts:  Configurable interval — distribute by farmer points
|  - Check payouts:   Poll for blockchain confirmation
|
| Payout schedule is config-driven via pool.payout_interval:
|  - 'daily'       → once per day at pool.payout_time (default 00:00)
|  - 'twice_daily' → twice per day at 00:00 and 12:00
|  - 'weekly'      → every Sunday at pool.payout_time
|
*/

Schedule::command('pool:collect-rewards')->everyThirtyMinutes();

$payoutInterval = config('pool.payout_interval', 'daily');
$payoutTime = config('pool.payout_time', '00:00');

$payoutSchedule = Schedule::command('pool:create-payouts');
match ($payoutInterval) {
    'twice_daily' => $payoutSchedule->twiceDailyAt(0, 12),
    'weekly' => $payoutSchedule->weeklyOn(0, $payoutTime),
    default => $payoutSchedule->dailyAt($payoutTime),
};

Schedule::command('pool:check-payouts')->everyFiveMinutes();

/*
|--------------------------------------------------------------------------
| Real-Time Broadcasting
|--------------------------------------------------------------------------
|
| These commands broadcast live updates to connected WebSocket clients:
|  - Pool stats: Global pool metrics + leaderboard rankings
|  - Admin metrics: Dashboard panels for admin users
|
*/

Schedule::command('broadcast:pool-stats')->everyThirtySeconds();
Schedule::command('broadcast:admin-metrics')->everyMinute();
Schedule::command('vast:record-stats')->daily();
Schedule::command('model:prune', ['--model' => [\App\Models\JobMetric::class]])->hourly();

