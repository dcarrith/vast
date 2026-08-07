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
        Schema::table('farmers', function (Blueprint $table) {
            $table->string('profile_picture')->nullable()->after('email');
            $table->string('nft_pfp_id')->nullable()->after('profile_picture');
            $table->text('nft_pfp_url')->nullable()->after('nft_pfp_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('farmers', function (Blueprint $table) {
            $table->dropColumn(['profile_picture', 'nft_pfp_id', 'nft_pfp_url']);
        });
    }
};
