<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $maxId = DB::table('job_metrics')->max('id');
        if ($maxId !== null && (int) $maxId > 10000 && in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement('CREATE TEMPORARY TABLE job_metrics_recent AS SELECT * FROM job_metrics ORDER BY id DESC LIMIT 10000');
            DB::statement('TRUNCATE TABLE job_metrics');
            DB::statement('INSERT INTO job_metrics SELECT * FROM job_metrics_recent ORDER BY id ASC');
            DB::statement('DROP TEMPORARY TABLE IF EXISTS job_metrics_recent');
        }

        Schema::table('job_metrics', function (Blueprint $table) {
            if (!Schema::hasIndex('job_metrics', 'job_metrics_handled_at_index')) {
                $table->index('handled_at', 'job_metrics_handled_at_index');
            }
            if (!Schema::hasIndex('job_metrics', 'job_metrics_status_handled_at_index')) {
                $table->index(['status', 'handled_at'], 'job_metrics_status_handled_at_index');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_metrics', function (Blueprint $table) {
            $table->dropIndex('job_metrics_handled_at_index');
            $table->dropIndex('job_metrics_status_handled_at_index');
        });
    }
};
