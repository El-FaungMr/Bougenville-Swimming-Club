# Fase 1 — Backend Foundation (Dokumentasi Implementasi)

Tanggal: 2026-12-04
Branch: `development` (commit lokal, belum di-push)
Status: IMPLEMENTASI SELESAI — menunggu pengujian manual pengelola dengan kredensial Firebase nyata.

## 1. Ruang Lingkup

1. Audit log untuk aksi admin (PATCH/DELETE `/api/admin/registrations`) ke koleksi Firestore `auditLogs`.
2. Anti-double-submission server-side pada `POST /api/registrations` (jendela 10 menit).
3. Jalur tulis tunggal: formulir pendaftaran selalu melalui API (tidak lagi menulis langsung ke Firestore dari browser).
4. Pembersihan file lama: `indexnew.html` dan `legacy_backup/` dihapus.

## 2. Audit Logs (`src/lib/audit-log.ts`)

- `writeAuditLog()` menulis dokumen ke `auditLogs` lewat Firebase Admin SDK, berisi:
  `actorEmail`, `action`, `targetCollection`, `targetId`, `changes`, `timestamp` (ISO string).
- **Fail-safe**: fungsi tidak pernah melempar error. Jika Admin SDK tidak tersedia atau penulisan gagal,
  error hanya dicatat ke log server (`[Audit Log] ...`) dan respons API utama tetap berhasil.
- Aksi yang dicatat:
  - `registration.update` — `changes` berisi hanya field yang berubah, format `{ field: { from, to } }`
    (data sebelum dibaca dengan `getRegistrationById`).
  - `registration.delete` — `changes` = `{ deleted: true, snapshot: { program, status, createdAt } }`.
    Nama atlet & kontak orang tua **tidak** disimpan di log demi hak penghapusan data.
- `actorEmail` diambil dari token terverifikasi (`verifyAdminRequest`), bukan dari input client.
- Koleksi `auditLogs` tidak memiliki aturan khusus di `firestore.rules`, sehingga tertutup bagi client
  (default-deny); hanya backend (Admin SDK) yang dapat menulis. `firestore.rules` tidak diubah.

## 3. Anti-Double-Submission (`POST /api/registrations`)

- Kunci duplikasi: nomor WhatsApp (digit saja) + nama calon murid (trim, spasi dirapikan, huruf kecil) + program.
- Jendela waktu: **10 menit**.
- Urutan pemeriksaan (setelah rate limit, honeypot, dan validasi input):
  1. Permintaan identik yang masih diproses (klik ganda bersamaan) → menunggu hasilnya, lalu memakai ID yang sama.
  2. Cache in-memory per instance (pendaftaran sukses 10 menit terakhir).
  3. Firestore: query `where("parentWhatsapp", "==", nomor)` lalu filter nama, program, dan rentang waktu
     di kode server — **tidak membutuhkan composite index baru**.
- Jika duplikat: respons **200** `{ success: true, duplicate: true, registrationId: <ID lama>, data, message }`
  tanpa membuat dokumen baru; orang tua tetap diarahkan ke WhatsApp seperti biasa.
  `adminNotes`/`agreedSchedule` tidak dikembalikan ke publik.
- Fail-open: jika Admin SDK tidak tersedia / query gagal, pendaftaran tetap diproses (sumber pendaftaran
  tidak boleh terputus); cache in-memory tetap menjadi lapisan perlindungan.
- Tetap dipertahankan: validasi input, honeypot, rate limit 5/10 menit per IP, ID `crypto.getRandomValues`.
- Tambahan kecil di `saveRegistration` (jalur Client SDK di server): langsung gagal dengan pesan jelas bila
  konfigurasi Firebase kosong, dan batas waktu 15 detik agar permintaan tidak menggantung.

## 4. Jalur Tulis Tunggal Formulir (`src/components/RegistrationForm.tsx`)

- Penulisan langsung `setDoc` dari browser dihapus; formulir selalu `POST /api/registrations`.
- ID pendaftaran kini selalu dari server (generator `Math.random()` di client dihapus).
- Tampilan formulir, halaman sukses, dan pesan/redirect WhatsApp **tidak berubah**.
- Konsekuensi: rate limit 5 permintaan/10 menit per IP kini berlaku untuk semua pengiriman formulir.

## 5. Daftar File

| File | Perubahan |
|---|---|
| `src/lib/audit-log.ts` | BARU. `writeAuditLog()`, `diffChanges()`. |
| `src/lib/server-db.ts` | Tambah `getRegistrationById()`, `findRecentDuplicateRegistration()`; guard konfigurasi + timeout di `saveRegistration`. |
| `src/app/api/admin/registrations/route.ts` | PATCH/DELETE menulis audit log (fail-safe). |
| `src/app/api/registrations/route.ts` | Anti-double-submission 10 menit + respons idempotent. |
| `src/components/RegistrationForm.tsx` | Selalu melalui API; tulis Firestore langsung dihapus. |
| `tsconfig.json` | `legacy_backup` dihapus dari `exclude`. |
| `README.md` | Entri `legacy_backup/` dihapus dari struktur folder. |
| `indexnew.html`, `legacy_backup/` | DIHAPUS. |

Tidak diubah: `firestore.rules`, environment variables, konfigurasi Firebase, OTP/SMTP, halaman publik, WhatsApp CTA.

## 6. Hasil Verifikasi (lingkungan tanpa kredensial Firebase)

- `npx tsc --noEmit`: 0 error.
- `npm run build`: sukses, 12 halaman ter-generate.
- API: admin tanpa token → 401; token palsu → 401; honeypot → 400; input tidak valid → 400;
  rate limit → 429 pada permintaan ke-6; tanpa konfigurasi Firebase → 500 cepat dengan pesan jelas (tidak menggantung).
- Uji unit sementara (Firestore & auth di-mock): dua kirim bersamaan → 1 dokumen, ID sama, `duplicate: true`;
  nama beda huruf besar/kecil/spasi → duplikat; program beda / nama beda → dokumen baru;
  lebih dari 10 menit → dokumen baru; audit log PATCH hanya mencatat field yang berubah;
  kegagalan tulis audit log → PATCH tetap 200; DELETE mencatat snapshot non-sensitif.

## 7. Langkah Uji Manual Pengelola (dengan kredensial nyata)

1. `/daftar`: kirim formulir → ID `BSC-...` muncul → tombol WhatsApp berisi pesan rapi.
2. Kirim ulang data yang sama (nama + WA + program) dalam 10 menit → ID yang sama muncul; di Firestore
   hanya ada 1 dokumen.
3. Ubah program atau nama → dokumen baru dibuat.
4. Dashboard `/admin`: ubah status/jadwal/catatan → cek koleksi `auditLogs` (action `registration.update`,
   `actorEmail` = email admin, `changes` berisi from/to).
5. Hapus satu pendaftaran uji → cek `auditLogs` (action `registration.delete`, tanpa nama/kontak).
6. Pastikan login admin, filter, dan tombol Chat WA tetap berfungsi seperti Fase 0.

## 8. Batasan yang Diketahui

- Cache in-memory & rate limit per instance serverless (belum memakai penyimpanan bersama).
- Audit log belum memiliki tampilan di dashboard (bisa dilihat lewat Firebase Console).
- Cek duplikasi Firestore membutuhkan Admin SDK (Service Account) aktif di server.
