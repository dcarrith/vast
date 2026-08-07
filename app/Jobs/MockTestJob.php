<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class MockTestJob implements ShouldQueue
{
    use Queueable;

    /**
     * Create a new job instance.
     */
    public function __construct()
    {
        //
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        // Random execution delay between 10ms and 500ms
        usleep(rand(10000, 500000));

        // 20% chance to fail
        if (rand(1, 100) <= 20) {
            throw new \Exception("Random simulated job failure for testing.");
        }
    }
}
