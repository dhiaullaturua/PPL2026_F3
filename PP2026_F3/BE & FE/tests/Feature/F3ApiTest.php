<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class F3ApiTest extends TestCase
{
    public function test_integration_status_reports_contract_and_mock_modes(): void
    {
        $this->getJson('/api/v1/integration/status')
            ->assertOk()
            ->assertJsonPath('data.contract_version', 'v0.3.0')
            ->assertJsonPath('data.f1.mode', 'mock')
            ->assertJsonPath('data.f2.mode', 'mock');
    }

    use RefreshDatabase;

    public function test_work_schedule_can_be_saved_and_read(): void
    {
        $this->putJson('/api/v1/calendar/schedule', [
            'work_start' => '07:00',
            'work_end' => '17:00',
            'break_start' => '12:00',
            'break_end' => '13:00',
        ])->assertCreated()->assertJsonPath('data.work_start', '07:00');

        $this->getJson('/api/v1/calendar/schedule')
            ->assertOk()
            ->assertJsonPath('data.break_end', '13:00');
    }

    public function test_invalid_work_schedule_is_rejected(): void
    {
        $this->putJson('/api/v1/calendar/schedule', [
            'work_start' => '12:00',
            'work_end' => '17:00',
            'break_start' => '13:00',
            'break_end' => '12:30',
        ])->assertStatus(422);
    }

    public function test_holiday_can_be_created_updated_and_deleted(): void
    {
        $create = $this->postJson('/api/v1/calendar/holidays', [
            'holiday_date' => '2026-12-25',
            'name' => 'Hari Raya',
        ])->assertCreated();

        $id = $create->json('data.id');

        $this->patchJson("/api/v1/calendar/holidays/$id", [
            'name' => 'Cuti Bersama',
        ])->assertOk()->assertJsonPath('data.name', 'Cuti Bersama');

        $this->deleteJson("/api/v1/calendar/holidays/$id")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->getJson('/api/v1/calendar/holidays')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_overtime_request_and_rejection_flow(): void
    {
        $create = $this->postJson('/api/v1/overtime/request', [
            'employee_id' => 'employee-001',
            'overtime_date' => '2026-12-09',
            'start_time' => '18:00',
            'end_time' => '21:00',
            'duration_hours' => 3,
            'reason' => 'Migrasi server',
        ])->assertCreated();

        $id = $create->json('data.id');

        $this->patchJson("/api/v1/overtime/$id/status", [
            'status' => 'rejected',
            'rejection_reason' => 'Diluar jadwal operasional',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');
    }

    public function test_clock_in_and_duplicate_clock_in_validation(): void
    {
        $payload = [
            'employee_id' => 'employee-001',
            'timestamp' => '2026-12-08 07:30:00',
            'status' => 'hadir',
            'barcode_code' => 'QR-001',
        ];

        $this->postJson('/api/v1/attendance/clock-in', $payload)
            ->assertCreated()
            ->assertJsonPath('status', 'success');

        $this->postJson('/api/v1/attendance/clock-in', $payload)
            ->assertStatus(400)
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/attendance/clock-out', [
            'employee_id' => 'employee-001',
            'timestamp' => '2026-12-08 17:00:00',
        ])->assertOk();

        $this->postJson('/api/v1/attendance/clock-out', [
            'employee_id' => 'employee-001',
            'timestamp' => '2026-12-08 17:05:00',
        ])->assertStatus(400);
    }

    public function test_attendance_correction_approval_updates_attendance(): void
    {
        $create = $this->postJson('/api/v1/attendance/corrections', [
            'employee_id' => 'employee-001',
            'correction_date' => '2026-12-07',
            'requested_status' => 'terlambat',
            'description' => 'Scanner tidak sinkron',
            'late_reason' => 'Macet lalu lintas',
        ])->assertCreated();

        $id = $create->json('data.id');

        $this->patchJson("/api/v1/attendance/corrections/$id/status", [
            'status' => 'approved',
            'reviewed_by' => 'Staf Admin',
        ])->assertOk()->assertJsonPath('data.status', 'approved');

        $this->getJson('/api/v1/attendance/recap?month=2026-12&employee_id=employee-001')
            ->assertOk()
            ->assertJsonPath('data.month', '2026-12');
    }
}
