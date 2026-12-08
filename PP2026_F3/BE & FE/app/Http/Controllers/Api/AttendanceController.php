<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\OvertimeRequest;
use App\Services\F1F2Client;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AttendanceController extends Controller
{
    public function index(Request $request)
    {
        $query = Attendance::query()->orderByDesc('attendance_date')->orderByDesc('id');

        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->string('employee_id'));
        }

        if ($request->filled('date')) {
            $query->whereDate('attendance_date', $request->string('date'));
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    public function clockIn(Request $request)
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'string', 'max:100'],
            'barcode_code' => ['nullable', 'string', 'max:150'],
            'scanner_location' => ['nullable', 'string', 'max:150'],
            'timestamp' => ['nullable', 'date'],
            'status' => ['nullable', 'in:hadir,terlambat,tidak hadir'],
            'late_reason' => ['nullable', 'string'],
        ]);

        $context = $request->attributes->get('f1_context');
        if (is_array($context) && app(F1F2Client::class)->isUuidV7((string) ($context['employeeId'] ?? ''))) {
            $validated['employee_id'] = $context['employeeId'];
        }

        $now = isset($validated['timestamp'])
            ? Carbon::parse($validated['timestamp'], 'Asia/Jakarta')
            : Carbon::now('Asia/Jakarta');

        $dateStr = $now->format('Y-m-d');
        $formattedTime = $now->format('Y-m-d H:i:s');

        $existing = Attendance::where('employee_id', $validated['employee_id'])
            ->whereDate('attendance_date', $dateStr)
            ->first();

        if ($existing && $existing->clock_in) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah melakukan clock-in hari ini.',
            ], 400);
        }

        $status = $validated['status'] ?? ($now->format('H:i:s') > '08:15:00' ? 'terlambat' : 'hadir');

        if ($status === 'terlambat' && blank(trim((string) ($validated['late_reason'] ?? '')))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Wajib mengisi alasan keterlambatan.',
            ], 422);
        }

        $attendance = Attendance::updateOrCreate(
            [
                'employee_id' => $validated['employee_id'],
                'attendance_date' => $dateStr,
            ],
            [
                'clock_in' => $formattedTime,
                'barcode_code' => $validated['barcode_code'] ?? null,
                'scanner_location' => $validated['scanner_location'] ?? null,
                'status' => $status,
                'late_reason' => $status === 'terlambat' ? trim((string) $validated['late_reason']) : null,
                'updated_by_role' => 'karyawan',
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Clock-in berhasil dicatat.',
            'data' => $attendance,
        ], 201);
    }

    public function clockOut(Request $request)
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'string', 'max:100'],
            'timestamp' => ['nullable', 'date'],
        ]);

        $context = $request->attributes->get('f1_context');
        if (is_array($context) && app(F1F2Client::class)->isUuidV7((string) ($context['employeeId'] ?? ''))) {
            $validated['employee_id'] = $context['employeeId'];
        }

        $now = isset($validated['timestamp'])
            ? Carbon::parse($validated['timestamp'], 'Asia/Jakarta')
            : Carbon::now('Asia/Jakarta');

        $dateStr = $now->format('Y-m-d');

        $attendance = Attendance::where('employee_id', $validated['employee_id'])
            ->whereDate('attendance_date', $dateStr)
            ->first();

        if (! $attendance || ! $attendance->clock_in) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data clock-in hari ini belum ditemukan.',
            ], 404);
        }

        if ($attendance->clock_out) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah melakukan clock-out hari ini.',
            ], 400);
        }

        $attendance->update([
            'clock_out' => $now->format('Y-m-d H:i:s'),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Clock-out berhasil dicatat.',
            'data' => $attendance->fresh(),
        ]);
    }

    public function recap(Request $request)
    {
        $validated = $request->validate([
            'month' => ['nullable', 'date_format:Y-m'],
            'employee_id' => ['nullable', 'string', 'max:100'],
        ]);

        $month = isset($validated['month'])
            ? Carbon::createFromFormat('Y-m', $validated['month'], 'Asia/Jakarta')
            : Carbon::now('Asia/Jakarta')->startOfMonth();

        $query = Attendance::query()
            ->whereYear('attendance_date', $month->year)
            ->whereMonth('attendance_date', $month->month);

        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->string('employee_id'));
        }

        $records = $query->get();

        $summary = [
            'month' => $month->format('Y-m'),
            'working_days' => $records->count(),
            'present' => $records->where('status', 'hadir')->count(),
            'late' => $records->where('status', 'terlambat')->count(),
            'absent' => $records->where('status', 'tidak hadir')->count(),
            'records' => $records,
        ];

        return response()->json([
            'status' => 'success',
            'data' => $summary,
        ]);
    }

    public function adminOverview(Request $request)
    {
        $validated = $request->validate([
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        $month = isset($validated['month'])
            ? Carbon::createFromFormat('Y-m', $validated['month'], 'Asia/Jakarta')
            : Carbon::now('Asia/Jakarta')->startOfMonth();

        $attendance = Attendance::query()
            ->whereYear('attendance_date', $month->year)
            ->whereMonth('attendance_date', $month->month)
            ->orderByDesc('attendance_date')
            ->orderByDesc('clock_in')
            ->get();

        $overtime = OvertimeRequest::query()
            ->whereYear('overtime_date', $month->year)
            ->whereMonth('overtime_date', $month->month)
            ->get();

        $employeeIds = $attendance->pluck('employee_id')
            ->merge($overtime->pluck('employee_id'))
            ->filter()
            ->unique()
            ->values();

        $employees = $employeeIds->map(function (string $employeeId) use ($attendance, $overtime) {
            $records = $attendance->where('employee_id', $employeeId);
            $employeeOvertime = $overtime->where('employee_id', $employeeId);

            return [
                'employee_id' => $employeeId,
                'present' => $records->where('status', 'hadir')->count(),
                'late' => $records->where('status', 'terlambat')->count(),
                'absent' => $records->where('status', 'tidak hadir')->count(),
                'overtime_hours' => round((float) $employeeOvertime->sum('duration_hours'), 2),
            ];
        });

        return response()->json([
            'status' => 'success',
            'data' => [
                'month' => $month->format('Y-m'),
                'summary' => [
                    'present' => $attendance->where('status', 'hadir')->count(),
                    'late' => $attendance->where('status', 'terlambat')->count(),
                    'absent' => $attendance->where('status', 'tidak hadir')->count(),
                    'overtime_hours' => round((float) $overtime->sum('duration_hours'), 2),
                    'employee_count' => $employeeIds->count(),
                ],
                'employees' => $employees,
                'attendance' => $attendance,
                'overtime' => $overtime,
            ],
        ]);
    }

    public function updateStatus(Request $request)
    {
        $validated = $request->validate([
            'attendance_id' => ['required', 'integer', 'exists:attendances,id'],
            'status' => ['required', 'in:hadir,terlambat,tidak hadir'],
            'late_reason' => ['nullable', 'string'],
            'role' => ['nullable', 'string', 'max:50'],
        ]);

        if ($validated['status'] === 'terlambat' && blank(trim((string) ($validated['late_reason'] ?? '')))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Wajib mengisi alasan keterlambatan untuk status terlambat.',
            ], 422);
        }

        $attendance = Attendance::findOrFail($validated['attendance_id']);

        $attendance->update([
            'status' => $validated['status'],
            'late_reason' => $validated['status'] === 'terlambat'
                ? trim((string) ($validated['late_reason'] ?? $attendance->late_reason))
                : null,
            'updated_by_role' => $validated['role'] ?? 'admin',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status kehadiran berhasil diperbarui.',
            'data' => $attendance->fresh(),
        ]);
    }
}