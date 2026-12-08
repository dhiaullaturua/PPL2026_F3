<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_corrections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attendance_id')->nullable()->constrained('attendances')->nullOnDelete();
            $table->string('employee_id', 100)->index();
            $table->date('correction_date')->index();
            $table->enum('requested_status', ['hadir', 'terlambat', 'tidak hadir']);
            $table->text('description');
            $table->text('late_reason')->nullable();
            $table->string('status', 30)->default('pending')->index();
            $table->string('reviewed_by', 100)->nullable();
            $table->text('rejection_reason')->nullable();
            $table->dateTime('reviewed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_corrections');
    }
};
