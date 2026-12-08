<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create("overtime_requests", function (Blueprint $table) {
            $table->id();
            $table->string("employee_id", 100)->index();
            $table->date("overtime_date")->index();
            $table->decimal("duration_hours", 5, 2);
            $table->text("reason");
            $table->string("status", 30)->default("pending")->index();
            $table->string("approved_by", 100)->nullable();
            $table->dateTime("approved_at")->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists("overtime_requests");
    }
};
