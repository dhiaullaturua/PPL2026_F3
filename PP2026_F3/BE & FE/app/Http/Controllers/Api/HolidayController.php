<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Holiday;
use Carbon\Carbon;
use Illuminate\Http\Request;

class HolidayController extends Controller
{
    public function index()
    {
        $holidays = Holiday::orderBy('holiday_date')->get();

        return response()->json([
            'status' => 'success',
            'data' => $holidays,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'holiday_date' => ['required', 'date'],
            'name' => ['required', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string'],
        ]);

        $dateStr = Carbon::parse($validated['holiday_date'], 'Asia/Jakarta')->format('Y-m-d');

        if (Holiday::whereDate('holiday_date', $dateStr)->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tanggal libur sudah terdaftar.',
            ], 409);
        }

        $holiday = Holiday::create([
            'holiday_date' => $dateStr,
            'name' => trim($validated['name']),
            'category' => $validated['category'] ?? 'holiday',
            'description' => $validated['description'] ?? null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Hari libur berhasil ditambahkan.',
            'data' => $holiday,
        ], 201);
    }

    public function update(Request $request, int $id)
    {
        $validated = $request->validate([
            'holiday_date' => ['sometimes', 'required', 'date'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string'],
        ]);

        $holiday = Holiday::findOrFail($id);

        if (isset($validated['holiday_date'])) {
            $dateStr = Carbon::parse($validated['holiday_date'], 'Asia/Jakarta')->format('Y-m-d');

            if (Holiday::whereDate('holiday_date', $dateStr)->whereKeyNot($id)->exists()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Tanggal libur sudah terdaftar.',
                ], 409);
            }

            $validated['holiday_date'] = $dateStr;
        }

        if (isset($validated['name'])) {
            $validated['name'] = trim($validated['name']);
        }

        $holiday->update($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Hari libur berhasil diperbarui.',
            'data' => $holiday->fresh(),
        ]);
    }

    public function destroy(int $id)
    {
        $holiday = Holiday::findOrFail($id);
        $holiday->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Hari libur berhasil dihapus.',
        ]);
    }
}