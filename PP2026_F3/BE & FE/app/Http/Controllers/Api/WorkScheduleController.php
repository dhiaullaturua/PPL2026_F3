<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WorkSchedule;
use Illuminate\Http\Request;

class WorkScheduleController extends Controller
{
    public function show()
    {
        $schedule = WorkSchedule::query()->latest('id')->first();

        return response()->json([
            'status' => 'success',
            'data' => $schedule,
        ]);
    }

    public function upsert(Request $request)
    {
        $validated = $request->validate([
            'work_start' => ['required', 'date_format:H:i'],
            'work_end' => ['required', 'date_format:H:i'],
            'break_start' => ['required', 'date_format:H:i'],
            'break_end' => ['required', 'date_format:H:i'],
        ]);

        if (! (
            $validated['work_start'] < $validated['break_start']
            && $validated['break_start'] < $validated['break_end']
            && $validated['break_end'] < $validated['work_end']
        )) {
            return response()->json([
                'status' => 'error',
                'message' => 'Jadwal tidak valid. Jam masuk harus sebelum istirahat, dan istirahat selesai sebelum jam pulang.',
            ], 422);
        }

        $schedule = WorkSchedule::query()->latest('id')->first();
        if ($schedule) {
            $schedule->update($validated);
        } else {
            $schedule = WorkSchedule::create($validated);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Jadwal kerja berhasil disimpan.',
            'data' => $schedule->fresh(),
        ], $schedule->wasRecentlyCreated ? 201 : 200);
    }
}
