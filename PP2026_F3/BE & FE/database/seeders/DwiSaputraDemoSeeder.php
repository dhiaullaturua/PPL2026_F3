<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DwiSaputraDemoSeeder extends Seeder
{
    public function run(): void
    {
        $employeeId = '01929b4a-5f10-7a22-9d44-3c8f1b2e7a92';
        $tz = 'Asia/Jakarta';

        $start = Carbon::create(2026, 11, 1, 0, 0, 0, $tz);
        $end   = Carbon::create(2026, 11, 30, 0, 0, 0, $tz);
        $nowUtc = now();

        for ($d = $start->copy(); $d->lte($end); $d->addDay()) {
            if ($d->isWeekend()) {
                continue;
            }

            $dateStr = $d->toDateString();
            $isLate  = in_array($d->day, [5, 19], true);

            $clockIn  = $d->copy()->setTime($isLate ? 8 : 7, $isLate ? 25 : 50, 0)->timezone('UTC')->toDateTimeString();
            $clockOut = $d->copy()->setTime(17, 5, 0)->timezone('UTC')->toDateTimeString();

            DB::table('attendances')->updateOrInsert(
                [
                    'employee_id'     => $employeeId,
                    'attendance_date' => $dateStr,
                ],
                [
                    'clock_in'         => $clockIn,
                    'clock_out'        => $clockOut,
                    'barcode_code'     => 'EMP-DWI-2026',
                    'scanner_location' => 'Lobby Utama',
                    'status'           => $isLate ? 'terlambat' : 'hadir',
                    'late_reason'      => $isLate ? 'Kepadatan lalu lintas (data uji)' : null,
                    'updated_by_role'  => 'karyawan',
                    'created_at'       => $nowUtc,
                    'updated_at'       => $nowUtc,
                ]
            );
        }
    }
}
