# Fase 0 — BSC Security Recovery (Dokumentasi Implementasi)

Tanggal: 2026-12-04
Status: SELESAI — diuji manual di lingkungan berjalan oleh pengelola.

## 1. Tujuan

Menutup seluruh celah autentikasi dan otorisasi yang ditemukan pada audit repository
BSC Academy Management System, tanpa merusak website produksi yang sedang berjalan
(halaman publik, formulir pendaftaran, integrasi WhatsApp, dan data `registrations`).

## 2. Latar Belakang: Celah yang Ditemukan Audit

1. **[Kritis]** API admin (`/api/admin/registrations`) hanya memeriksa header
   `x-admin-email` yang bisa diisi siapa pun. Jika env `ADMIN_EMAILS` kosong,
   semua orang diizinkan. Akibatnya data pribadi anak-anak dan kontak orang tua
   dapat dibaca/diubah/dihapus oleh publik.
2. **[Tinggi]** Halaman login memiliki jalur simulasi: jika konfigurasi Firebase
   client tidak terbaca, email/password apa pun diterima dan disimpan ke
   localStorage sebagai "login".
3. **[Tinggi]** Dashboard admin memercayai sesi apa pun (hanya cek "ada user login")
   dan memercayai localStorage sebagai bukti autentikasi.
4. **[Sedang]** Endpoint `/api/admin/forgot-password/audit-status` bocor informasi
   (status env, status SMTP, keberadaan akun admin) tanpa autentikasi memadai.
5. **[Sedang]** Dashboard menyembunyikan kegagalan tulis (double-write client + API
   dengan error yang dibungkam) lalu selalu menampilkan notifikasi sukses.
6. **[Rendah]** ID pendaftaran dibuat dengan `Math.random()` (bukan CSPRNG) dan
   API pendaftaran publik tidak memiliki rate limit.

## 3. Metode Autentikasi Baru

Alur tunggal untuk seluruh API admin:

1. Client mengirim header `Authorization: Bearer <Firebase ID Token>`.
   Token diambil dari `auth.currentUser.getIdToken()` di dashboard.
2. Server memverifikasi token dengan Firebase Admin SDK:
   `verifyIdToken(token, true)` — `checkRevoked = true` sehingga token yang sudah
   log out / di-revoke ditolak.
3. Email dari token dicocokkan dengan allowlist `ADMIN_EMAILS`.
4. **Deny by default**: jika `ADMIN_EMAILS` kosong/tidak dikonfigurasi, akses ditolak.
5. Login Firebase saja tidak memberikan hak admin.

Header `x-admin-email` tidak lagi dipercaya sebagai bukti autentikasi dan sudah
dihapus dari seluruh kode.

## 4. Daftar File yang Berubah

| File | Perubahan |
|---|---|
| `src/lib/admin-auth.ts` | BARU. Helper `verifyAdminRequest()`: verifikasi Bearer token + allowlist. |
| `src/app/api/admin/registrations/route.ts` | GET/PATCH/DELETE wajib Bearer token; header `x-admin-email` dihapus. |
| `src/app/api/admin/forgot-password/audit-status/route.ts` | Terkunci token admin di semua lingkungan (sebelumnya terbuka di non-produksi). |
| `src/app/api/registrations/route.ts` | Rate limit per IP 5 permintaan/10 menit; ID memakai `crypto.getRandomValues`. |
| `src/app/admin/login/page.tsx` | Jalur login simulasi dihapus; tanpa localStorage. |
| `src/app/admin/page.tsx` | Auth wajib Firebase; semua panggilan API memakai Bearer token; double-write dihapus; error tulis ditampilkan; penanganan token kedaluwarsa/401/403. |

Tidak diubah (sengaja): `firestore.rules`, `src/lib/server-db.ts`, `src/lib/otp-service.ts`,
`src/lib/mail-service.ts`, fitur WhatsApp, halaman publik, data `registrations`,
konfigurasi Firebase produksi, environment variables.

## 5. Hasil Pengujian

### Pengujian manual oleh pengelola (lingkungan berjalan) — SEMUA LULUS

1. Login dengan akun admin resmi: **BERHASIL**.
2. Login dengan email di luar allowlist: **DITOLAK**.
3. Admin dashboard terbuka: **BERHASIL**.
4. Data pendaftaran tampil: **BERHASIL**.
5. Pengelolaan pendaftaran (ubah status/jadwal/catatan): **BERHASIL**.

### Pengujian statis (verifikasi kode)

- API admin tanpa token → 401 (diverifikasi di kode, `verifyAdminRequest`).
- API admin dengan token palsu → 401.
- API admin dengan token valid tapi email non-admin → 403.
- `ADMIN_EMAILS` kosong → 403 untuk semua (deny by default).
- Login gagal tidak lagi berubah menjadi login simulasi — menampilkan pesan error.
- Formulir pendaftaran publik: validasi server-side dan honeypot tidak berubah.
- Redirect WhatsApp dan alur OTP lupa password: tidak tersentuh.

## 6. Verifikasi Teknis

- TypeScript check (`tsc --noEmit`): **bersih, 0 error**.
- Production build (`npm run build`): **sukses**, 12 route ter-generate.

## 7. Batasan yang Diketahui (Ditunda ke Fase Berikutnya)

- Rate limit pendaftaran dan penyimpanan OTP masih in-memory per instance
  serverless (butuh penyimpanan bersih seperti Redis di fase lanjut).
- Audit logs, RBAC berbasis custom claims, dan modul Academy belum ada (Fase 1+).
- `firestore.rules` masih memuat hardcode email admin (utang teknis yang diketahui,
  tidak diubah demi keamanan form pendaftaran).

## 8. Langkah Manual Pengelola

1. Pastikan `ADMIN_EMAILS="admin1@bougenville.sc,admin2@bougenville.sc"` terisi di
   environment produksi (Vercel) — tanpa ini dashboard menolak semua akses (by design).
2. Pastikan kredensial Firebase Admin SDK (Service Account) aktif di Vercel.
3. Setelah deploy, uji ulang kelima skenario manual di atas.

## 9. Status Checkpoint

- Repository belum menggunakan Git, sehingga checkpoint dicatat sebagai versi
  dokumen ini dan melalui Version History (fitur Bolt). Tidak ada commit yang
  bisa dibuat di lingkungan ini.
- Fase 0 dianggap selesai dan teruji. Fase 1 menunggu persetujuan eksplisit.
