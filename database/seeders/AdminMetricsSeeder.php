<?php

namespace Database\Seeders;

use App\Models\JobMetric;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;

class AdminMetricsSeeder extends Seeder
{
    /**
     * Generate 30 days of JobMetric data representing background job executions
     * (e.g. App\\Jobs\\ProcessPartial and App\\Jobs\\UpdateFarmerPoints).
     * 
     * Algorithm: Simulate varying throughput across hours to approximate peaks/troughs.
     * For each hour in the last 30 days, generate a batch of executed jobs with
     * processing times between 10ms - 250ms and realistic failure rates (<0.1%).
     */
    public function run(): void
    {
        $this->command->info("Seeding realistic 30-day JobMetric data for Admin Queue...");

        // Clear existing metrics
        JobMetric::truncate();

        $metricsBatch = [];
        $batchSize = 2500;

        $now = Carbon::now();
        $startDate = $now->copy()->subDays(30);

        // Total realistic jobs per day. Network creates ~4608 blocks per day and 
        // 144 * 64 = 9216 signage points per day. 
        // A pool of our size might process ~5,000 to ~15,000 partials per day.
        $baseDailyJobs = 10000;

        $totalSeeded = 0;

        for ($day = 0; $day < 30; $day++) {
            $currentDate = $startDate->copy()->addDays($day);

            // Add a slight day-to-day variance (-20% to +20%) to the total job count
            $dailyVariance = mt_rand(80, 120) / 100;
            $jobsToday = (int) ($baseDailyJobs * $dailyVariance);

            for ($hour = 0; $hour < 24; $hour++) {
                // Determine hourly weight. Simulates diurnal load patterns.
                // Peak load ~2x off-peak. Let's say peak is around 18:00 to 22:00.
                $hourWeight = 1.0;
                if ($hour >= 18 && $hour <= 22) {
                    $hourWeight = 1.5;
                } elseif ($hour >= 2 && $hour <= 6) {
                    $hourWeight = 0.6;
                }

                // Normalizing weight over 24 hours (roughly 1.0 avg)
                $expectedHourlyJobs = (int) (($jobsToday / 24) * $hourWeight);
                // Introduce some hour-to-hour random jitter +/- 15%
                $hourlyJobs = (int) ($expectedHourlyJobs * (mt_rand(85, 115) / 100));

                for ($i = 0; $i < $hourlyJobs; $i++) {
                    // Distribute timestamp randomly within the hour
                    $timestamp = $currentDate->copy()->addHours($hour)->addSeconds(mt_rand(0, 3599));

                    // Realistic processing time: mostly 10-50ms, occasionally 50-150ms, rarely 150-250ms+
                    $procRoll = mt_rand(1, 100);
                    if ($procRoll <= 80) {
                        $procTime = mt_rand(5, 45) + (mt_rand(0, 99) / 100);
                    } elseif ($procRoll <= 95) {
                        $procTime = mt_rand(46, 120) + (mt_rand(0, 99) / 100);
                    } else {
                        $procTime = mt_rand(121, 350) + (mt_rand(0, 99) / 100);
                    }

                    // Status: 99.8% succeed, 0.2% fail
                    $status = mt_rand(1, 1000) <= 998 ? 'completed' : 'failed';

                    // Job names
                    $jobs = [
                        'App\\Jobs\\ProcessPartial' => 95,
                        'App\\Jobs\\UpdateFarmerPoints' => 5,
                    ];

                    $jobRoll = mt_rand(1, 100);
                    $jobName = 'App\\Jobs\\ProcessPartial';
                    if ($jobRoll > 95) {
                        $jobName = 'App\\Jobs\\UpdateFarmerPoints';
                    }

                    $metricsBatch[] = [
                        'queue' => 'default',
                        'job_name' => $jobName,
                        'processing_time_ms' => $procTime,
                        'status' => $status,
                        'handled_at' => $timestamp,
                    ];

                    if (count($metricsBatch) >= $batchSize) {
                        JobMetric::insert($metricsBatch);
                        $totalSeeded += count($metricsBatch);
                        $metricsBatch = [];
                    }
                }
            }
        }

        // Insert remainder
        if (!empty($metricsBatch)) {
            JobMetric::insert($metricsBatch);
            $totalSeeded += count($metricsBatch);
        }

        $this->command->info("  Total JobMetrics seeded: " . number_format($totalSeeded));

        // Generate Fake Pending Jobs in Redis
        $this->command->info("Seeding fake pending jobs in Redis...");
        try {
            $redis = Redis::connection('default');
            $redis->del('queues:default');

            for ($i = 0; $i < 15; $i++) {
                $jobRoll = mt_rand(1, 100);
                $jobClass = $jobRoll > 80 ? 'App\\Jobs\\UpdateFarmerPoints' : 'App\\Jobs\\ProcessPartial';
                $uuid = Str::uuid()->toString();
                $dummySerialized = 'O:' . strlen($jobClass) . ':"' . $jobClass . '":0:{}';

                $payload = [
                    'uuid' => $uuid,
                    'displayName' => $jobClass,
                    'job' => 'Illuminate\Queue\CallQueuedHandler@call',
                    'maxTries' => null,
                    'maxExceptions' => null,
                    'failOnTimeout' => false,
                    'backoff' => null,
                    'timeout' => null,
                    'retryUntil' => null,
                    'data' => [
                        'commandName' => $jobClass,
                        'command' => $dummySerialized,
                    ],
                    'pushedAt' => now()->timestamp,
                ];

                $redis->rpush('queues:default', json_encode($payload));
            }
            $this->command->info("  Total pending jobs seeded: 15");
        } catch (\Exception $e) {
            $this->command->warn("  Could not seed pending jobs. Is Redis running? " . $e->getMessage());
        }

        // Generate Fake Failed Jobs in Database
        $this->command->info("Seeding fake failed jobs in database...");
        DB::table('failed_jobs')->truncate();
        $failedJobs = [];

        for ($i = 0; $i < 25; $i++) {
            $jobRoll = mt_rand(1, 100);
            $jobClass = $jobRoll > 80 ? 'App\\Jobs\\UpdateFarmerPoints' : 'App\\Jobs\\ProcessPartial';
            $uuid = Str::uuid()->toString();
            $dummySerialized = 'O:' . strlen($jobClass) . ':"' . $jobClass . '":0:{}';
            $failedAt = Carbon::now()->subDays(mt_rand(0, 10))->subHours(mt_rand(0, 23))->subMinutes(mt_rand(0, 59));

            $payload = [
                'uuid' => $uuid,
                'displayName' => $jobClass,
                'job' => 'Illuminate\Queue\CallQueuedHandler@call',
                'maxTries' => null,
                'maxExceptions' => null,
                'failOnTimeout' => false,
                'backoff' => null,
                'timeout' => null,
                'retryUntil' => null,
                'data' => [
                    'commandName' => $jobClass,
                    'command' => $dummySerialized,
                ],
            ];

            $failedJobs[] = [
                'uuid' => $uuid,
                'connection' => 'redis',
                'queue' => 'default',
                'payload' => json_encode($payload),
                'exception' => "Exception: Simulated failure for testing purposes.\nStack trace:\n#0 [internal function]: Illuminate\\Queue\\CallQueuedHandler->call()\n#1 {main}",
                'failed_at' => $failedAt,
            ];
        }

        DB::table('failed_jobs')->insert($failedJobs);
        $this->command->info("  Total failed jobs seeded: 25");
    }
}
