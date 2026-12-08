📅 ERP PT Anaheim Nimbus Universal — Modul F-3 (Kehadiran dan Kalender Kerja)Repositori backend untuk Modul F-3 (Kehadiran dan Kalender Kerja) pada sistem ERP PT Anaheim Nimbus Universal, dikembangkan oleh Kelompok F3 Kelas F (PPL 2026).Layanan ini bertanggung jawab mengelola pencatatan kehadiran pegawai/tenaga ahli, kalender kerja, hari libur, serta riwayat kehadiran, integrasi data identitas dan SDM lintas modul (F-1 dan F-2), serta pencatatan jejak audit transaksi.🛠️ Teknologi dan DependensiRuntime: Node.js (v20+)Framework: Express.js + TypeScriptDatabase: PostgreSQL (erp_f3_kehadiran)Development Runner: tsx (TypeScript Execution Engine)ID Generator: uuidv7 (Universally Unique Identifier Version 7)Keamanan & Otorisasi: Bearer Token (JWT) terintegrasi dengan Layanan Identitas (F-1) & Referensi SDM (F-2)🔐 Spesifikasi API & Autentikasi (OpenAPI v1.2.0)Kontrak API resmi layanan Kehadiran dan Kalender Kerja (Kelompok F3) mengacu pada spesifikasi OpenAPI v1.2.0. Seluruh permintaan ke endpoint terproteksi wajib menggunakan Bearer JWT asli yang diterbitkan oleh layanan Identitas & Hak Akses (Kelompok F-1).Cara Mendapatkan Token Uji (F-1)Kirim permintaan login ke layanan F-1 (POST [http://127.0.0.1:4100/auth/login](http://127.0.0.1:4100/auth/login)):JSON{
  "username": "yuril.salsabila",
  "password": "Password123!"
}
Sertakan accessToken yang diperoleh pada setiap request ke F-3:HTTPAuthorization: Bearer <accessToken>
x-correlation-id: <id-pelacakan-opsional>
📑 Kesepakatan Integrasi & Standar DataModul ini mengacu pada Kontrak API F-1, Referensi Data F-2, dan Spesifikasi OpenAPI F-3 v1.2.0:Format Identifier (ID):Primary Key teknis (kehadiranId, kalenderId, riwayatKehadiranId, logAuditId) menggunakan format string (UUID v7) yang dihasilkan otomatis oleh sistem.Referensi lintas layanan (employeeId, akunId) diselaraskan dengan identitas dari F-1 dan data master F-2.Format Waktu: Menggunakan standar ISO 8601 UTC (YYYY-MM-DDTHH:mm:ssZ) untuk timestamp transaksi dan audit (waktuMasuk, waktuPulang, dibuatPada, diubahPada), serta format YYYY-MM-DD untuk tanggal bisnis (tanggalKerja, tanggalEfektif).Format Status Enum: Ditulis menggunakan huruf kecil (lowercase), contoh: hadir, terlambat, izin, sakit, cuti, alpha, hari_kerja, libur_nasional, libur_perusahaan.Perlindungan Atribut Sensitif: Data sensitif atau metadata privat (jika ada) disamarkan atau dibatasi sesuai kebijakan privasi pada respons API dan rekaman audit.Otorisasi Lintas Layanan: Menggunakan Header Authorization (Bearer <accessToken>) yang divalidasi berdasarkan roleCode dari layanan F-1.🚀 Panduan Memulai (Quick Start)1. PrasyaratPastikan komputer Anda telah terinstal:Node.js (v20.0.0 atau lebih baru) dan npmPostgreSQL (pastikan layanan aktif dan port 5432 dapat diakses)Git2. Kloning RepositoriBashgit clone https://github.com/<org-atau-username>/PPL2026_F3.git
cd PPL2026_F3
3. Instalasi DependensiBashnpm install
4. Konfigurasi Environment (.env)Salin contoh konfigurasi (jika tersedia) atau buat berkas .env di akar direktori proyek, lalu sesuaikan konfigurasi port, koneksi PostgreSQL, JWT_SECRET (harus sama persis dengan layanan F-1), dan URL layanan terkait:Фрагмент кодаPORT=8081
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password@localhost:5432/erp_f3_kehadiran
JWT_SECRET=isi_sama_persis_dengan_JWT_SECRET_F1
APP_COMMIT_SHA=v1.1.0-minggu9
F1_BASE_URL=http://127.0.0.1:4100
F2_BASE_URL=http://127.0.0.1:8080
⚠️ Catatan: Jika layanan F-3 memanggil endpoint verifikasi/introspection ke layanan F-1, pastikan layanan F-1 sudah berjalan terlebih dahulu sebelum menguji endpoint terproteksi.5. Inisialisasi Database & Data Awal (database/schema.sql)Jalankan skrip inisialisasi otomatis untuk membuat database erp_f3_kehadiran, struktur tabel, serta data awal (seed) yang diselaraskan dengan dataset F-1 dan F-2:Bashnode database/setup.js
(Alternatif: buat database erp_f3_kehadiran secara manual di pgAdmin 4 atau psql, lalu eksekusi isi berkas database/schema.sql.)Bashcreatedb -U postgres erp_f3_kehadiran
psql -U postgres -d erp_f3_kehadiran -f database/schema.sql
6. Menjalankan Server LokalBash# Menjalankan server pengembangan dengan hot-reload
npm run dev
Server akan aktif dan siap menerima permintaan HTTP di http://localhost:8081 (sesuaikan dengan nilai PORT pada .env).🔌 Rangkuman API Endpoints (v1)Base URL: http://localhost:8081/api/v1MetodeEndpointDeskripsiAkses PeranGET/kehadiranMencari dan menampilkan daftar catatan kehadiranHR / COO / ADMINPOST/kehadiran/check-inMencatat waktu masuk (check-in) pegawaiSemua Peran Aktif (Self-Service)PATCH/kehadiran/:kehadiranId/check-outMencatat waktu pulang (check-out) pegawaiPemilik Catatan / HR / ADMINPUT/kehadiran/:kehadiranIdMemperbarui atau koreksi data kehadiran secara penuhHR / COO / ADMINGET/kalender-kerjaMenampilkan daftar hari kerja, shift, dan hari liburSemua Peran AktifPOST/kalender-kerjaMenambahkan agenda atau hari libur pada kalender kerjaHR / COO / ADMINPATCH/kalender-kerja/:kalenderIdMemperbarui detail agenda atau status hari kalender kerjaHR / COO / ADMINGET/referensi/kehadiran/:employeeIdMenyediakan data referensi kehadiran untuk layanan internalLayanan Internal TerotorisasiGET/audit-logsMembaca rekaman jejak audit transaksi (immutable)COO / ADMIN📝 Contoh Pengujian Endpoint API1. Ambil Daftar Kalender Kerja (Semua Peran Aktif)Request: GET http://localhost:8081/api/v1/kalender-kerjaHeaders:Authorization: Bearer <accessToken>x-correlation-id: req-kalender-list-001Response (200 OK):JSON{
  "items": [
    {
      "kalenderId": "01929b4a-5f10-7a22-9d44-3c8f1b2e7a01",
      "tanggalKerja": "2026-11-02",
      "namaAgenda": "Hari Kerja Operasional",
      "jenisHari": "hari_kerja",
      "jamMulai": "08:00:00",
      "jamSelesai": "17:00:00",
      "dibuatPada": "2026-10-20T10:00:00Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
2. Catat Check-In Kehadiran (Kasus Berhasil)Request: POST http://localhost:8081/api/v1/kehadiran/check-inHeaders:Authorization: Bearer <accessToken>Content-Type: application/jsonx-correlation-id: req-checkin-001Body (JSON):JSON{
  "employeeId": "01929b4a-5f10-7a22-9d44-3c8f1b2e7a01",
  "tanggalKerja": "2026-11-02",
  "catatan": "Masuk tepat waktu via WFO"
}
Response (201 Created):JSON{
  "kehadiranId": "01a1598a-6356-7933-8239-589944b35d30",
  "employeeId": "01929b4a-5f10-7a22-9d44-3c8f1b2e7a01",
  "tanggalKerja": "2026-11-02",
  "waktuMasuk": "2026-11-02T01:02:15.000Z",
  "waktuPulang": null,
  "statusKehadiran": "hadir",
  "catatan": "Masuk tepat waktu via WFO",
  "dibuatPada": "2026-11-02T01:02:15.000Z"
}
3. Catat Check-In Kehadiran (Kasus Ditolak Duplikat Hari Sama)Request: POST http://localhost:8081/api/v1/kehadiran/check-in (mengirim employeeId dan tanggalKerja yang sudah tercatat check-in)Response (409 Conflict):JSON{
  "code": 409,
  "message": "Kehadiran pada tanggal tersebut sudah tercatat."
}
🛠️ Troubleshooting CepatKendalaPenyebab UmumSolusiECONNREFUSED ke PostgresService PostgreSQL belum aktif atau konfigurasi DATABASE_URL keliruJalankan service PostgreSQL dan periksa user, password, nama database, serta port 5432401 Unauthorized / Invalid tokenJWT_SECRET tidak sama dengan layanan F-1 atau token sudah kedaluwarsaSamakan JWT_SECRET dengan F-1 dan ambil accessToken baruEADDRINUSE (:8081 terpakai)Port sudah dipakai proses lainUbah PORT di .env (misalnya ke 8082) atau hentikan proses yang memakai port tersebutSkrip npm run dev gagalDependensi belum terpasang atau nama skrip di package.json berbedaJalankan npm install dan periksa bagian "scripts" pada package.json👥 Tim Penyusun (Kelompok F3 / Kelas F)Muhammad Dhiaulhaq Triyudhistira Laturua<br>Najran Al-Faresy<br>Nadhil Ikhwan Ashshiba Waluya<br>Ilona Aqila Zahra<br>Dea Wardini
