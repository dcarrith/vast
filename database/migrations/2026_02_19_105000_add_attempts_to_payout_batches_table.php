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
        Schema::table('payout_batches', function (Blueprint $table) {
            $table->unsignedTinyInteger('attempts')->default(0)
                ->after('error_message')
                ->comment('Number of submission attempts (for retry logic)');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('payout_batches', function (Blueprint $table) {
            $table->dropColumn('attempts');
        });
    }
};
