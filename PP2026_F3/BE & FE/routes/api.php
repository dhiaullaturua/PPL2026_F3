<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AttendanceCorrectionController;
use App\Http\Controllers\Api\HolidayController;
use App\Http\Controllers\Api\IntegrationStatusController;
use App\Http\Controllers\Api\OvertimeController;
use App\Http\Controllers\Api\WorkScheduleController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - Modul Kehadiran & Kalender Kerja (Kelompok F-3)
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->middleware('f1.bearer:*')->group(function () {
    Route::get('/integration/status', [IntegrationStatusController::class, 'index']);
    // FTR-KF3-01: Presensi Barcode & Status Kehadiran
    Route::get('/attendance', [AttendanceController::class, 'index']);
    Route::post('/attendance/clock-in', [AttendanceController::class, 'clockIn'])->middleware('f1.bearer:karyawan');
    Route::post('/attendance/clock-out', [AttendanceController::class, 'clockOut'])->middleware('f1.bearer:karyawan');
    Route::patch('/attendance/status', [AttendanceController::class, 'updateStatus'])->middleware('f1.bearer:coo|staf admin');
    Route::get('/attendance/recap', [AttendanceController::class, 'recap']);
    Route::get('/admin/overview', [AttendanceController::class, 'adminOverview'])->middleware('f1.bearer:coo|admin|staf admin');

    Route::get('/attendance/corrections', [AttendanceCorrectionController::class, 'index']);
    Route::post('/attendance/corrections', [AttendanceCorrectionController::class, 'store'])->middleware('f1.bearer:karyawan');
    Route::patch('/attendance/corrections/{id}/status', [AttendanceCorrectionController::class, 'updateStatus'])->middleware('f1.bearer:coo|staf admin');

    // FTR-KF3-02: Pengajuan & Persetujuan Lembur
    Route::get('/overtime', [OvertimeController::class, 'index']);
    Route::post('/overtime/request', [OvertimeController::class, 'store'])->middleware('f1.bearer:karyawan');
    Route::patch('/overtime/{id}/status', [OvertimeController::class, 'updateStatus'])->middleware('f1.bearer:coo|staf admin');

    // FTR-KF3-03: Kalender Kerja & Hari Libur
    Route::get('/calendar/schedule', [WorkScheduleController::class, 'show']);
    Route::put('/calendar/schedule', [WorkScheduleController::class, 'upsert'])->middleware('f1.bearer:coo|staf admin');
    Route::get('/calendar/holidays', [HolidayController::class, 'index']);
    Route::post('/calendar/holidays', [HolidayController::class, 'store'])->middleware('f1.bearer:coo|staf admin');
    Route::patch('/calendar/holidays/{id}', [HolidayController::class, 'update'])->middleware('f1.bearer:coo|staf admin');
    Route::delete('/calendar/holidays/{id}', [HolidayController::class, 'destroy'])->middleware('f1.bearer:coo|staf admin');
});