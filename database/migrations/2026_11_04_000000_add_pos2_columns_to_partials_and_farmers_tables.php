<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     *
     * Adds Chia 3.0 Proof of Space 2.0 (CHIP-0048) and Pooling Protocol v2 (CHIP-0059)
     * metadata columns to `partials` and `farmers`.
     */
    public function up(): void
    {
        Schema::table('partials', function (Blueprint $table) {
            $table->unsignedTinyInteger('pos_version')->default(0)->after('time_taken');
            $table->unsignedTinyInteger('plot_size')->default(32)->after('pos_version');
            $table->unsignedTinyInteger('plot_strength')->nullable()->after('plot_size');
            $table->unsignedSmallInteger('plot_index')->nullable()->after('plot_strength');
            $table->unsignedTinyInteger('meta_group')->nullable()->after('plot_index');
            $table->unsignedTinyInteger('protocol_version')->default(1)->after('meta_group');
        });

        Schema::table('farmers', function (Blueprint $table) {
            $table->unsignedTinyInteger('protocol_version')->default(1)->after('is_pool_member');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('partials', function (Blueprint $table) {
            $table->dropColumn([
                'pos_version',
                'plot_size',
                'plot_strength',
                'plot_index',
                'meta_group',
                'protocol_version',
            ]);
        });

        Schema::table('farmers', function (Blueprint $table) {
            $table->dropColumn(['protocol_version']);
        });
    }
};
