<?php

namespace Database\Seeders;

// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        \App\Models\WorkSchedule::query()->delete();
        \App\Models\WorkSchedule::create([
            'work_start' => '07:00',
            'work_end' => '17:00',
            'break_start' => '12:00',
            'break_end' => '13:00',
        ]);

        \App\Models\Holiday::updateOrCreate(['holiday_date' => '2026-12-25'], [
            'name' => 'Hari Raya Natal',
            'category' => 'holiday',
            'description' => 'Hari libur nasional',
        ]);
        \App\Models\Holiday::updateOrCreate(['holiday_date' => '2027-01-01'], [
            'name' => 'Tahun Baru Masehi',
            'category' => 'holiday',
            'description' => 'Hari libur nasional',
        ]);

        $employees = [
            '01929b4a-5f10-7a22-9d44-3c8f1b2e7a90',
            '01a1598a-6356-7933-8239-589944b35d30',
            '01a1598a-7777-7933-8239-589944b35d31',
        ];

        foreach ($employees as $employeeIndex => $employeeId) {
            foreach (range(1, 8) as $day) {
                $status = $day === 3 && $employeeIndex === 0 ? 'terlambat' : 'hadir';
                \App\Models\Attendance::updateOrCreate([
                    'employee_id' => $employeeId,
                    'attendance_date' => sprintf('2026-12-%02d', $day),
                ], [
                    'clock_in' => sprintf('2026-12-%02d %s', $day, $status === 'terlambat' ? '08:44:05' : '08:24:12'),
                    'clock_out' => sprintf('2026-12-%02d %s', $day, '17:35:00'),
                    'barcode_code' => 'QR-DEMO-'.$day,
                    'scanner_location' => 'Scanner Lobi HQ',
                    'status' => $status,
                    'late_reason' => $status === 'terlambat' ? 'Macet di jalan menuju kantor' : null,
                    'updated_by_role' => 'karyawan',
                ]);
            }
        }

        \App\Models\OvertimeRequest::updateOrCreate([
            'employee_id' => $employees[0],
            'overtime_date' => '2026-12-04',
        ], [
            'start_time' => '17:30',
            'end_time' => '21:00',
            'duration_hours' => 3.5,
            'reason' => 'Penyelesaian migrasi server presensi',
            'status' => 'approved',
            'approved_by' => 'Staf Admin',
        ]);
        \App\Models\OvertimeRequest::updateOrCreate([
            'employee_id' => $employees[1],
            'overtime_date' => '2026-12-05',
        ], [
            'start_time' => '18:00',
            'end_time' => '22:00',
            'duration_hours' => 4,
            'reason' => 'Urgent maintenance database',
            'status' => 'pending',
        ]);

        \App\Models\AttendanceCorrection::updateOrCreate([
            'employee_id' => $employees[0],
            'correction_date' => '2026-12-03',
        ], [
            'requested_status' => 'terlambat',
            'description' => 'Macet lalu lintas menuju kantor',
            'late_reason' => 'Kemacetan parah di Jl. Setiabudi',
            'status' => 'pending',
        ]);
    }
}
