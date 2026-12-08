# Checklist Implementasi Backend F3

## Status sumber tugas

- Semua dokumen tugas utama kini tersedia pada folder `Folder Tugas` dan telah diekstrak untuk audit backend.
- Dua PDF pendukung belum diekstrak karena utilitas `pdftotext` belum tersedia; dokumen DOCX utama sudah dianalisis.

## Checklist per dokumen

### Asesmen 1 Kelompok F3

- [x] Penuhi fitur backend minimum F3 yang dapat diverifikasi.
- [x] Endpoint presensi tersedia.
- [x] Endpoint lembur tersedia.
- [x] Endpoint kalender dan hari libur tersedia.
- [x] Middleware Bearer dan role dasar ditambahkan pada endpoint mutasi.
- [x] Koreksi presensi dan persetujuannya tersedia.
- [x] Rekap bulanan presensi tersedia sebagai JSON.

### Laporan Integrasi API F3

- [x] Route API berprefiks `api/v1` tersedia.
- [x] Response JSON konsisten menggunakan `status` dan `data`.
- [x] Jadwal kerja kini memiliki endpoint terpisah.
- [ ] Hubungkan seluruh frontend langsung ke database melalui API.
- [x] Dokumentasi kontrak OpenAPI tersedia pada `docs/openapi/openapi.yaml`.

### Laporan Operasi dan Validasi F3

- [x] Validasi clock-in ganda tersedia.
- [x] Validasi alasan keterlambatan tersedia.
- [x] Validasi duplikasi hari libur tersedia.
- [x] Validasi urutan jadwal kerja tersedia.
- [x] Validasi alasan penolakan lembur tersedia.
- [ ] Jalankan test integrasi penuh dengan database MySQL proyek.
- [ ] Tambahkan test untuk semua status HTTP error.

### Pertanyaan Mitra F3

- [x] Lembur diproses melalui pengajuan, bukan otomatis dari clock-out.
- [x] Hari libur dapat diinput oleh Admin/COO melalui API.
- [ ] Implemenasikan toleransi keterlambatan sebagai aturan yang diputuskan mitra.
- [ ] Implemenasikan pengingat presensi masuk/pulang.
- [ ] Pertahankan aturan presensi online; jangan menyediakan penyimpanan offline.
- [ ] Jadwal kerja tidak berubah berdasarkan penugasan luar kota.

### Tugas Demo Alur Lokal Pertama F3

- [x] Migrasi tabel presensi, lembur, hari libur tersedia.
- [x] API dasarnya dapat dipanggil dari aplikasi lokal.
- [ ] Sinkronkan UI karyawan/admin sepenuhnya ke endpoint API.
- [ ] Hapus ketergantungan fitur utama pada `localStorage`.

### Tugas Pertemuan 3 OpenAPI

- [x] Route API inti tersedia.
- [x] Jadwal kerja dan CRUD hari libur ditambahkan.
- [x] File OpenAPI/Swagger tersedia beserta path dan status respons inti.
- [x] HTTP method, path, UUID v7, dan schema telah diselaraskan dengan koordinasi F-1/F-2 pada OpenAPI v0.3.0.

## Implementasi yang baru selesai

- Migration dan model jadwal kerja.
- API GET dan PUT jadwal kerja.
- API UPDATE dan DELETE hari libur.
- Kolom jam lembur dan alasan penolakan.
- Migration, model, dan controller koreksi presensi.
- Endpoint rekap bulanan presensi.
- Middleware Bearer F-1 dan pembatasan role dasar.
- Konfigurasi PHPUnit dan test API F3.
- Kontrak OpenAPI F3 pada `docs/openapi/openapi.yaml` versi 0.3.0.
- HTTP client dan service konteks F-1/F-2.
- Fixture akun F-1, pegawai F-2, dan login F-1.
- Verifikasi JWT HS256 menggunakan secret F-1 bila dikonfigurasi.

## Jalankan migration

```bash
php artisan migrate --force
php artisan test
```
