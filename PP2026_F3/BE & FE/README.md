# Modul F-3 - Kehadiran dan Kalender Kerja

## Versi demo

- Kontrak F-3: `v0.3.0`
- Tanggal bukti: `2026-12-08`
- SHA saat audit: `5c8c454-dirty`
- Status artefak: belum dibekukan sebagai tag/commit bersih; commit dan tag demo harus dibuat sebelum pengumpulan
- Mode integrasi F-1: `mock`
- Mode integrasi F-2: `mock`
- Base URL F-3: `http://127.0.0.1:8084/api/v1`

## Jalankan aplikasi

```powershell
cd "d:/S7/PPL/PPL2026_F3/PP2026_F3/BE & FE"
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan test
php -S 127.0.0.1:8084 -t public public/.router.php
```

Kemudian buka:

- Beranda karyawan: `http://127.0.0.1:8084/`
- Lembur karyawan: `http://127.0.0.1:8084/lembur`
- Riwayat presensi: `http://127.0.0.1:8084/riwayat-presensi`
- Monitor admin: `http://127.0.0.1:8084/admin/monitor`
- Rekap admin: `http://127.0.0.1:8084/admin/rekap`
- Keterlambatan admin: `http://127.0.0.1:8084/admin/keterlambatan`
- Log admin: `http://127.0.0.1:8084/admin/log-kedatangan`
- Approval lembur: `http://127.0.0.1:8084/admin/approval-lembur`
- Kalender libur: `http://127.0.0.1:8084/admin/kalender-libur`

## API utama

- `GET /api/v1/integration/status`
- `GET /api/v1/attendance`
- `POST /api/v1/attendance/clock-in`
- `POST /api/v1/attendance/clock-out`
- `GET /api/v1/attendance/recap`
- `GET /api/v1/attendance/corrections`
- `POST /api/v1/attendance/corrections`
- `PATCH /api/v1/attendance/corrections/{id}/status`
- `GET /api/v1/overtime`
- `POST /api/v1/overtime/request`
- `PATCH /api/v1/overtime/{id}/status`
- `GET /api/v1/calendar/schedule`
- `PUT /api/v1/calendar/schedule`
- `GET /api/v1/calendar/holidays`
- `POST /api/v1/calendar/holidays`
- `PATCH /api/v1/calendar/holidays/{id}`
- `DELETE /api/v1/calendar/holidays/{id}`

Kontrak lengkap: `docs/openapi/openapi.yaml`

## Mode integrasi F-1 dan F-2

Demo UTS saat ini memakai `mock` untuk F-1 dan F-2. Fixture tersedia di:

- `tests/fixtures/f1_account.json`
- `tests/fixtures/f1_login_success.json`
- `tests/fixtures/f2_employee.json`

Konfigurasi berada pada `.env`:

```env
F1_SERVICE_URL=http://127.0.0.1:4100
F2_SERVICE_URL=http://127.0.0.1:8080
F1_API_MODE=mock
F2_API_MODE=mock
F1_JWT_SECRET=
```

Untuk live integration, ubah mode menjadi `live` dan isi URL serta JWT secret F-1 dari tim F-1. Jika URL atau layanan tidak tersedia, aplikasi mencatat status integrasi sebagai `unreachable/not_configured` dan tidak mengubah data parsial secara diam-diam.

## Skenario demo berhasil

1. Jalankan `php artisan migrate:fresh --seed`.
2. Buka kalender admin dan simpan jadwal kerja.
3. Tambah satu hari libur.
4. Ajukan lembur dari halaman karyawan.
5. Setujui atau tolak pengajuan melalui admin.
6. Buka rekap dan log untuk melihat data yang tersimpan.

## Skenario gagal

1. Ajukan lembur tanpa alasan atau durasi yang tidak sesuai jam.
2. Ajukan koreksi terlambat tanpa alasan.
3. Jalankan clock-in dua kali pada hari dan karyawan yang sama.

API harus mengembalikan status `422` atau `400`, dan data tidak boleh berubah menjadi parsial.

## Reset demo

```powershell
php artisan migrate:fresh --seed
php artisan test
```
