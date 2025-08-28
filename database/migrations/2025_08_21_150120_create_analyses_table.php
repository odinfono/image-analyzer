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
        Schema::create('analyses', function (Blueprint $table) {
            $table->id();
            $table->string('status')->default('queued'); // queued|processing|completed|failed
            $table->string('original_filename')->nullable();
            $table->string('image_path')->nullable();
            $table->string('disk')->default('public');
            $table->string('path')->nullable(); // relative path on disk
            $table->text('prompt')->nullable();
            $table->longText('result')->nullable(); // JSON or text
            $table->text('error')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('analyses');
    }
};
