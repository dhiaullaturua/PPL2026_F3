# 📅 ERP PT Anaheim Nimbus Universal — Modul F-3 (Kehadiran dan Kalender Kerja)

Repositori backend untuk **Modul F-3 (Kehadiran dan Kalender Kerja)** pada sistem ERP PT Anaheim Nimbus Universal, dikembangkan oleh **Kelompok F3 Kelas F (PPL 2026)**.

Layanan ini bertanggung jawab mengelola pencatatan kehadiran pegawai/tenaga ahli, kalender kerja, hari libur, serta riwayat kehadiran, integrasi data identitas dan SDM lintas modul (`F-1` dan `F-2`), serta pencatatan jejak audit transaksi.

---

## 🛠️ Teknologi dan Dependensi

* **Runtime:** Node.js (v20+)
* **Framework:** Express.js + TypeScript
* **Database:** PostgreSQL (`erp_f3_kehadiran`)
* **Development Runner:** `tsx` (TypeScript Execution Engine)
* **ID Generator:** `uuidv7` (Universally Unique Identifier Version 7)
* **Keamanan & Otorisasi:** Bearer Token (JWT) terintegrasi dengan Layanan Identitas (`F-1`) & Referensi SDM (`F-2`)

---

## 🔐 Spesifikasi API & Autentikasi (OpenAPI v1.2.0)

Kontrak API resmi layanan **Kehadiran dan Kalender Kerja (Kelompok F3)** mengacu pada spesifikasi OpenAPI v1.2.0. Seluruh permintaan ke endpoint terproteksi wajib menggunakan Bearer JWT asli yang diterbitkan oleh layanan Identitas & Hak Akses (**Kelompok F-1**).

### Cara Mendapatkan Token Uji (F-1)

Kirim permintaan login ke layanan F-1 (`POST http://127.0.0.1:4100/auth/login`):

```json
{
  "username": "yuril.salsabila",
  "password": "Password123!"
}
```

Sertakan `accessToken` yang diperoleh pada setiap request ke F-3:

```http
Authorization: Bearer <accessToken>
x-correlation-id: <id-pelacakan-opsional>
```

---

## 📑 Kesepakatan Integrasi & Standar Data

Modul ini mengacu pada Kontrak API **F-1**, Referensi Data **F-2**, dan Spesifikasi OpenAPI **F-3 v1.2.0**:

1. **Format Identifier (ID):**
   * Primary Key teknis (`kehadiranId`, `kalenderId`, `riwayatKehadiranId`, `logAuditId`)
