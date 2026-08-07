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
        Schema::table('users', function (Blueprint $table) {
            $table->integer('difficulty')->default(18);
            $table->string('payout_frequency')->default('DAILY'); // INSTANT, DAILY, WEEKLY
            $table->decimal('min_payout', 16, 12)->default(0.01);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['difficulty', 'payout_frequency', 'min_payout']);
        });
    }
};
