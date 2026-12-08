<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Attendance extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'attendance_date',
        'clock_in',
        'clock_out',
        'barcode_code',
        'scanner_location',
        'status',
        'late_reason',
        'updated_by_role',
    ];

    protected $casts = [
        'attendance_date' => 'date:Y-m-d',
        'clock_in' => 'datetime:Y-m-d H:i:s',
        'clock_out' => 'datetime:Y-m-d H:i:s',
    ];
}
