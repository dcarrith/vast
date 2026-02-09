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
        Schema::create('partials', function (Blueprint $table) {
            $table->id();
            $table->string('launcher_id');
            $table->unsignedBigInteger('timestamp');
            $table->unsignedBigInteger('difficulty');
            $table->string('harvester_id')->nullable();
            $table->timestamps();

            $table->index('launcher_id');
            $table->index('timestamp');

            $table->foreign('launcher_id')->references('launcher_id')->on('farmers')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('partials');
    }
};
