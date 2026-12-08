<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OvertimeRequest;
use App\Services\F1F2Client;
use Carbon\Carbon;
use Illuminate\Http\Request;

class OvertimeController extends Controller
{
    public function index(Request $request)
    {
        $query = OvertimeRequest::query()->orderByDesc('overtime_date')->orderByDesc('id');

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
            'overtime_date' => ['required', 'date'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'duration_hours' => ['required', 'numeric', 'min:0.25', 'max:24'],
            'reason' => ['required', 'string'],
        ], [
            'reason.required' => 'Alasan lembur wajib diisi.',
        ]);

        $context = $request->attributes->get('f1_context');
        if (is_array($context) && app(F1F2Client::class)->isUuidV7((string) ($context['employeeId'] ?? ''))) {
            $validated['employee_id'] = $context['employeeId'];
        }

        if (trim($validated['reason']) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Alasan lembur wajib diisi.',
            ], 422);
        }

        if (isset($validated['start_time'], $validated['end_time'])) {
            $startMinutes = (int) substr($validated['start_time'], 0, 2) * 60 + (int) substr($validated['start_time'], 3, 2);
            $endMinutes = (int) substr($validated['end_time'], 0, 2) * 60 + (int) substr($validated['end_time'], 3, 2);
            $calculatedMinutes = $endMinutes >= $startMinutes
                ? $endMinutes - $startMinutes
                : (24 * 60 - $startMinutes) + $endMinutes;

            if ($calculatedMinutes < 15) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Durasi lembur minimal 15 menit.',
                ], 422);
            }

            $calculatedHours = round($calculatedMinutes / 60, 2);
            if ((float) $validated['duration_hours'] !== (float) $calculatedHours) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Durasi lembur tidak sesuai dengan jam mulai dan jam selesai.',
                ], 422);
            }
        }

        $overtime = OvertimeRequest::create([
            'employee_id' => $validated['employee_id'],
            'overtime_date' => Carbon::parse($validated['overtime_date'], 'Asia/Jakarta')->format('Y-m-d'),
            'start_time' => $validated['start_time'] ?? null,
            'end_time' => $validated['end_time'] ?? null,
            'duration_hours' => $validated['duration_hours'],
            'reason' => trim($validated['reason']),
            'status' => 'pending',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Pengajuan lembur berhasil dikirim.',
            'data' => $overtime,
        ], 201);
    }

    public function updateStatus(Request $request, int $id)
    {
        $validated = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'approved_by' => ['nullable', 'string', 'max:100'],
            'rejection_reason' => ['nullable', 'string', 'required_if:status,rejected'],
        ]);

        if ($validated['status'] === 'rejected' && blank(trim((string) ($validated['rejection_reason'] ?? '')))) {
            return response()->json([
                'status' => 'error',
                'message' => 'Alasan penolakan wajib diisi.',
            ], 422);
        }

        $overtime = OvertimeRequest::findOrFail($id);

        $overtime->update([
            'status' => $validated['status'],
            'approved_by' => $validated['approved_by'] ?? 'admin',
            'approved_at' => Carbon::now('Asia/Jakarta')->format('Y-m-d H:i:s'),
            'rejection_reason' => $validated['status'] === 'rejected'
                ? trim((string) ($validated['rejection_reason'] ?? ''))
                : null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status pengajuan lembur berhasil diperbarui.',
            'data' => $overtime->fresh(),
        ]);
    }
}