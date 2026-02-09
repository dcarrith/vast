<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('farmers', function (Blueprint $table) {
            $table->string('launcher_id')->primary();
            $table->string('p2_singleton_puzzle_hash');
            $table->bigInteger('delay_time');
            $table->string('delay_puzzle_hash');
            $table->text('authentication_public_key');
            $table->binary('singleton_tip')->nullable();
            $table->binary('singleton_tip_state')->nullable();
            $table->unsignedBigInteger('points')->default(0);
            $table->unsignedBigInteger('difficulty')->default(1);
            $table->text('payout_instructions');
            $table->boolean('is_pool_member')->default(true);
            $table->timestamps();
            
            $table->index('p2_singleton_puzzle_hash');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('farmers');
    }
};
