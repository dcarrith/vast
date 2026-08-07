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
        Schema::create('payout_batches', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('total_amount')->default(0)->comment('Total mojos distributed to farmers');
            $table->unsignedBigInteger('pool_fee_amount')->default(0)->comment('Mojos kept as pool fee');
            $table->unsignedInteger('farmer_count')->default(0)->comment('Number of farmers in this batch');
            $table->string('transaction_id')->nullable()->comment('On-chain transaction ID');
            $table->unsignedBigInteger('confirmed_at_height')->nullable()->comment('Blockchain height when confirmed');
            $table->enum('status', ['pending', 'submitted', 'confirmed', 'failed'])->default('pending');
            $table->text('error_message')->nullable()->comment('Error details if status is failed');
            $table->timestamps();

            $table->index('status');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payout_batches');
    }
};
