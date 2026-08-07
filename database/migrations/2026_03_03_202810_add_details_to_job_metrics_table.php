<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('job_metrics', function (Blueprint $table) {
            $table->uuid('uuid')->nullable()->after('id');
            $table->json('payload')->nullable()->after('job_name');
            $table->text('exception')->nullable()->after('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_metrics', function (Blueprint $table) {
            $table->dropColumn(['uuid', 'payload', 'exception']);
        });
    }
};
