<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Services\F1F2Client;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AttendanceCorrectionController extends Controller
{
    public function index(Request $request)
    {
        $query = AttendanceCorrection::query()->orderByDesc('correction_date')->orderByDesc('id');

        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->string('employee_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'string', 'max:100'],
            'attendance_id' => ['nullable', 'integer', 'exists:attendances,id'],
            'correction_date' => ['required', 'date'],
            'requested_status' => ['required', 'in:hadir,terlambat,tidak hadir'],
            'description' => ['required', 'string', 'max:1000'],
            'late_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $context = $request->attributes->get('f1_context');
        if (is_array($context) && app(F1F2Client::class)->isUuidV7((string) ($context['employeeId'] ?? ''))) {
            $validated['employee_id'] = $context['employeeId'];
        }

        if (trim($validated['description']) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Keterangan koreksi wajib diisi.',
            ], 422);
        }

        if ($validated['requested_status'] === 'terlambat' && blank(trim((string) ($validated['late_reason'] ?? '')))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Alasan keterlambatan wajib diisi.',
            ], 422);
        }

        $correction = AttendanceCorrection::create([
            'employee_id' => $validated['employee_id'],
            'attendance_id' => $validated['attendance_id'] ?? null,
            'correction_date' => Carbon::parse($validated['correction_date'], 'Asia/Jakarta')->format('Y-m-d'),
            'requested_status' => $validated['requested_status'],
            'description' => trim($validated['description']),
            'late_reason' => $validated['requested_status'] === 'terlambat'
                ? trim((string) $validated['late_reason'])
                : null,
            'status' => 'pending',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Permohonan koreksi presensi berhasil dikirim.',
            'data' => $correction,
        ], 201);
    }

    public function updateStatus(Request $request, int $id)
    {
        $validated = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'reviewed_by' => ['nullable', 'string', 'max:100'],
            'rejection_reason' => ['nullable', 'string', 'max:1000', 'required_if:status,rejected'],
        ]);

        $correction = AttendanceCorrection::findOrFail($id);

        if ($correction->status !== 'pending') {
            return response()->json([
                'status' => 'error',
                'message' => 'Permohonan koreksi sudah diproses.',
            ], 409);
        }

        if ($validated['status'] === 'rejected' && blank(trim((string) ($validated['rejection_reason'] ?? '')))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Alasan penolakan wajib diisi.',
            ], 422);
        }

        if ($validated['status'] === 'approved') {
            $attendance = $correction->attendance;

            if (! $attendance) {
                $attendance = Attendance::firstOrCreate([
                    'employee_id' => $correction->employee_id,
                    'attendance_date' => $correction->correction_date->format('Y-m-d'),
                ], [
                    'status' => $correction->requested_status,
                    'late_reason' => $correction->late_reason,
                    'updated_by_role' => 'admin',
                ]);
            } else {
                $attendance->update([
                    'status' => $correction->requested_status,
                    'late_reason' => $correction->requested_status === 'terlambat'
                        ? $correction->late_reason
                        : null,
                    'updated_by_role' => 'admin',
                ]);
            }

            $correction->attendance_id = $attendance->id;
        }

        $correction->update([
            'status' => $validated['status'],
            'reviewed_by' => $validated['reviewed_by'] ?? 'admin',
            'rejection_reason' => $validated['status'] === 'rejected'
                ? trim((string) $validated['rejection_reason'])
                : null,
            'reviewed_at' => Carbon::now('Asia/Jakarta')->format('Y-m-d H:i:s'),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => $validated['status'] === 'approved'
                ? 'Permohonan koreksi disetujui dan data kehadiran diperbarui.'
                : 'Permohonan koreksi ditolak.',
            'data' => $correction->fresh(),
        ]);
    }
}
