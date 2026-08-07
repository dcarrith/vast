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
        Schema::table('payouts', function (Blueprint $table) {
            $table->unsignedBigInteger('batch_id')->nullable()->after('id');
            $table->enum('status', ['pending', 'submitted', 'confirmed', 'failed'])->default('pending')->after('confirmed_at_height');

            $table->foreign('batch_id')->references('id')->on('payout_batches')->nullOnDelete();
            $table->index('batch_id');
            $table->index('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('payouts', function (Blueprint $table) {
            $table->dropForeign(['batch_id']);
            $table->dropIndex(['batch_id']);
            $table->dropIndex(['status']);
            $table->dropColumn(['batch_id', 'status']);
        });
    }
};
