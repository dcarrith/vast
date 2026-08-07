<?php

namespace Tests\Unit;

use App\Jobs\MockTestJob;
use App\Jobs\TestJob;
use Tests\TestCase;

class MockTestJobTest extends TestCase
{
    public function test_mock_job_can_be_instantiated_and_handled(): void
    {
        $job = new MockTestJob();
        $this->assertInstanceOf(MockTestJob::class, $job);

        $thrown = false;
        $succeeded = false;

        // Run it up to 50 times to guarantee hitting both the 80% success and 20% exception paths
        for ($i = 0; $i < 50; $i++) {
            try {
                $job->handle();
                $succeeded = true;
            } catch (\Exception $e) {
                $this->assertEquals("Random simulated job failure for testing.", $e->getMessage());
                $thrown = true;
            }

            if ($thrown && $succeeded) {
                break;
            }
        }

        $this->assertTrue($thrown, "The mock job should have thrown an exception at least once.");
        $this->assertTrue($succeeded, "The mock job should have succeeded at least once.");
    }

    public function test_test_job_can_be_instantiated_and_handled(): void
    {
        $job = new TestJob();
        $this->assertInstanceOf(TestJob::class, $job);

        $job->handle();
        $this->assertTrue(true);
    }
}
