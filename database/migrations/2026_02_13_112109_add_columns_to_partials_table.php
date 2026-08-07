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
        Schema::table('partials', function (Blueprint $table) {
            $table->string('status', 20)->default('ok')->after('harvester_id');
            $table->unsignedBigInteger('points')->default(0)->after('status');
            $table->string('plot_public_key')->nullable()->after('points');
            $table->string('signage_point')->nullable()->after('plot_public_key');
            $table->decimal('time_taken', 8, 3)->nullable()->after('signage_point');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('partials', function (Blueprint $table) {
            $table->dropColumn(['status', 'points', 'plot_public_key', 'signage_point', 'time_taken']);
        });
    }
};
