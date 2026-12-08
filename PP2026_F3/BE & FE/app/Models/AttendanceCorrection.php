<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AttendanceCorrection extends Model
{
    use HasFactory;

    protected $fillable = [
        'attendance_id',
        'employee_id',
        'correction_date',
        'requested_status',
        'description',
        'late_reason',
        'status',
        'reviewed_by',
        'rejection_reason',
        'reviewed_at',
    ];

    protected $casts = [
        'correction_date' => 'date:Y-m-d',
        'reviewed_at' => 'datetime:Y-m-d H:i:s',
    ];

    public function attendance()
    {
        return $this->belongsTo(Attendance::class);
    }
}
