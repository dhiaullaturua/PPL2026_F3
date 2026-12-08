# Indeks Bukti Integrasi F-3

## Versi demo

- Kontrak F-3: `v0.3.0`
- Versi aplikasi saat audit: `5c8c454-dirty`
- Artefak belum dibekukan: commit/tag demo harus dibuat sebelum pengumpulan
- Data: fixture F-1/F-2 dan seed database F-3
- Mode F-1: `mock`
- Mode F-2: `mock`
- Alasan: server F-1/F-2 lintas laptop belum terhubung; bukti tetap dapat diuji ulang secara lokal

## Bukti integrasi

| ID        | Skenario                 | Pemanggil          | Endpoint                                    | Hasil                      | Bukti                                 |
| --------- | ------------------------ | ------------------ | ------------------------------------------- | -------------------------- | ------------------------------------- |
| INT-F3-01 | Status dependensi        | F-3                | `GET /api/v1/integration/status`            | `200 OK`                   | JSON mode mock F-1/F-2                |
| INT-F3-02 | Clock-in                 | Konsumen F-3       | `POST /api/v1/attendance/clock-in`          | `201 Created`              | Data tersimpan pada tabel attendances |
| INT-F3-03 | Double clock-in          | Konsumen F-3       | `POST /api/v1/attendance/clock-in`          | `400 Bad Request`          | Request kedua ditolak                 |
| INT-F3-04 | Clock-out tanpa clock-in | Konsumen F-3       | `POST /api/v1/attendance/clock-out`         | `404 Not Found`            | Tidak ada record parsial              |
| INT-F3-05 | Pengajuan lembur sah     | Konsumen F-3       | `POST /api/v1/overtime/request`             | `201 Created`              | Status awal pending                   |
| INT-F3-06 | Pengajuan lembur gagal   | Konsumen F-3       | `POST /api/v1/overtime/request`             | `422 Unprocessable Entity` | Data tidak tersimpan                  |
| INT-F3-07 | Persetujuan lembur       | Admin F-3          | `PATCH /api/v1/overtime/{id}/status`        | `200 OK`                   | Status approved                       |
| INT-F3-08 | Tambah hari libur        | Admin F-3          | `POST /api/v1/calendar/holidays`            | `201 Created`              | Data kalender tersimpan               |
| INT-F3-09 | Duplikasi hari libur     | Admin F-3          | `POST /api/v1/calendar/holidays`            | `409 Conflict`             | Data lama tidak berubah               |
| INT-F3-10 | Jadwal kerja             | Admin F-3          | `PUT /api/v1/calendar/schedule`             | `200/201`                  | Jadwal tersimpan dan dibaca karyawan  |
| INT-F3-11 | Koreksi keterlambatan    | Karyawan/Admin F-3 | `POST/PATCH /api/v1/attendance/corrections` | `201/200`                  | Presensi diperbarui setelah approved  |

## Matriks kepatuhan materi UTS

| Kriteria                    | Status        | Bukti                                                         |
| --------------------------- | ------------- | ------------------------------------------------------------- |
| Produk dapat dijalankan     | Lulus         | README dan server Laravel/route Blade                         |
| Kondisi seed dapat diulang  | Lulus         | `php artisan migrate:fresh --seed`                            |
| Kontrak F-3 tersedia        | Lulus         | `docs/openapi/openapi.yaml` v0.3.0                            |
| API nyata/mock dilabeli     | Lulus         | `/api/v1/integration/status`                                  |
| Kasus berhasil              | Lulus         | Clock-in, lembur, kalender, dan rekap                         |
| Kasus gagal                 | Lulus         | Double clock-in, 404, 422, 409 pada test                      |
| Live integrasi F-1/F-2      | Belum lulus   | Butuh URL server, secret/verifikasi JWT, dan token nyata      |
| Bukti lintas aplikasi       | Sebagian      | Mock teruji, tetapi UI belum menggunakan server F-1/F-2 nyata |
| SHA/tag demo dibekukan      | Belum lulus   | Versi saat audit masih `5c8c454-dirty`                        |
| Kontribusi anggota terbukti | Belum lengkap | Perlu tiket/commit/artefak per anggota                        |

## Cara mengulang

```powershell
php artisan migrate:fresh --seed
php artisan test
curl.exe -s http://127.0.0.1:8084/api/v1/integration/status
curl.exe -s http://127.0.0.1:8084/api/v1/admin/overview?month=2026-12
```

## Bukti mock F-1/F-2

- F-1 fixture: `tests/fixtures/f1_account.json`
- F-1 login fixture: `tests/fixtures/f1_login_success.json`
- F-2 fixture: `tests/fixtures/f2_employee.json`
- Kontrak F-1: `../Folder Tugas/Daftar_Kontrak_API_F1_v1.0_Final.docx`
- Kontrak F-2: `../Folder Tugas/Daftar_Kontrak_API_F2_v.10_Final.pdf`

## Catatan keterbatasan

- Live service-to-service F-1/F-2 belum dapat dipanggil pada satu laptop demo sampai server lintas laptop tersedia.
- Nama dan nomor pegawai saat ini berasal dari fixture mock dan bukan server F-2 nyata.
- Data presensi, lembur, koreksi, jadwal, dan hari libur adalah data nyata pada database F-3.
