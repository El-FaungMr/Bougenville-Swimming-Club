# Fase 2 — Academy Core Schema, Rules, Services & CRUD API

Tanggal: 2026-12-04
Branch: `development`
Status: IMPLEMENTASI SELESAI — diuji otomatis pada Firestore Emulator lokal; menunggu uji manual pengelola.

## 1. Skema Koleksi (`src/types/academy.ts`)

Semua timestamp berupa ISO string. ID dokumen = Firestore auto-ID, disalin ke field `id`.

### `guardians` (Orang Tua / Wali)
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string | auto |
| `fullName` | string | wajib, 2–100 |
| `phone` | string | wajib, distandarkan ke `62xxxxxxxxxx` (unik antar wali) |
| `email` | string? | opsional, format email |
| `address` | string | 0–300 |
| `notes` | string | 0–1000 |
| `createdAt`, `updatedAt` | string | dikelola server |

### `students` (Murid / Atlet)
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string | auto |
| `fullName` | string | wajib, 2–100 |
| `nickname` | string? | 0–50 |
| `birthDate` | string | `YYYY-MM-DD` atau kosong |
| `age` | int | wajib; dihitung otomatis dari `birthDate` bila tidak dikirim |
| `gender` | `male` \| `female` \| `unspecified` | default `unspecified` |
| `guardianId` | string | wajib, harus menunjuk wali yang ada |
| `program` | `Baby` \| `Kids` \| `Youth` \| `Adult` \| `Private` | wajib |
| `level` | `Dasar` \| `Menengah` \| `Lanjutan` | wajib |
| `status` | `active` \| `paused` \| `graduated` \| `inactive` | default `active` |
| `remainingSessions` | int | 0–500, default 0 |
| `medicalNotes` | string? | 0–1000 |
| `sourceRegistrationId` | string? | ID pendaftaran asal (tidak dapat diubah) |
| `createdAt`, `updatedAt` | string | dikelola server |

### `coaches` (Pelatih)
`id`, `fullName` (wajib), `phone` (wajib, distandarkan), `specialization` (0–200), `isActive` (default `true`), `createdAt`, `updatedAt`.

### `locations` (Lokasi Kolam)
`id`, `name` (wajib, contoh: *Kolam Renang Wonderland Galuh Mas Karawang*), `city` (wajib), `address` (0–300), `isActive` (default `true`), `createdAt`, `updatedAt`.

### Tambahan pada `registrations`
- Status baru: **`Diterima`** (ditambahkan ke `REGISTRATION_STATUSES`).
- Field opsional diisi server saat konversi: `convertedStudentId`, `convertedGuardianId`, `convertedAt`.

## 2. Endpoint API (semua wajib `Authorization: Bearer <Firebase ID Token>` + allowlist `ADMIN_EMAILS`)

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/admin/students` | Daftar murid. Filter opsional: `?guardianId=`, `?status=`, `?program=` |
| POST | `/api/admin/students` | Buat murid (201) |
| PATCH | `/api/admin/students/[id]` | Perbarui sebagian field |
| DELETE | `/api/admin/students/[id]` | Hapus permanen |
| GET | `/api/admin/guardians` | Daftar wali. Filter opsional: `?phone=` (dinormalisasi) |
| POST | `/api/admin/guardians` | Buat wali (409 bila nomor WhatsApp sudah dipakai) |
| PATCH | `/api/admin/guardians/[id]` | Perbarui wali |
| DELETE | `/api/admin/guardians/[id]` | Hapus permanen; **409 bila masih terhubung ke murid** |
| GET/POST | `/api/admin/coaches` | Daftar (`?isActive=true/false`) / buat pelatih |
| PATCH/DELETE | `/api/admin/coaches/[id]` | Perbarui / hapus pelatih |
| GET/POST | `/api/admin/locations` | Daftar (`?isActive=true/false`) / buat lokasi |
| PATCH/DELETE | `/api/admin/locations/[id]` | Perbarui / hapus lokasi |
| POST | `/api/admin/registrations/[id]/convert` | Konversi pendaftar menjadi murid aktif (201) |

Format respons: sukses `{ success: true, data }`; gagal `{ error }` dengan status 400 (validasi),
401/403 (auth), 404 (tidak ditemukan), 409 (konflik), 503 (Admin SDK tidak tersedia).
Field tak dikenal / dikelola server (`id`, `createdAt`, `updatedAt`) di body ditolak 400.

### Konversi `POST /api/admin/registrations/[id]/convert`
Body opsional: `{ "gender": "male" | "female" | "unspecified", "nickname": "..." }`.
Dalam satu transaksi Firestore:
1. Pendaftaran tidak ada → 404; sudah punya `convertedStudentId` → 409.
2. Wali dicari berdasarkan nomor WhatsApp terstandar; dibuat baru bila belum ada (kakak-adik otomatis terhubung ke wali yang sama).
3. Murid dibuat `status: active` dengan aturan:
   - Program: paket `private` → `Private`; selain itu dari usia: ≤4 `Baby`, 5–12 `Kids`, 13–17 `Youth`, ≥18 `Adult`.
   - Level: `pemula` → `Dasar`, `menengah` → `Menengah`, `mahir` → `Lanjutan`.
   - `remainingSessions`: Reguler 3 → 3, Reguler 4 → 4, Private → 0 (diisi admin setelah harga final).
   - `notes` pendaftaran → `medicalNotes`; `sourceRegistrationId` = ID pendaftaran.
4. Pendaftaran diubah ke status `Diterima` + `convertedStudentId`, `convertedGuardianId`, `convertedAt`.

## 3. Audit Log
Setiap POST/PATCH/DELETE dan konversi dicatat via `logAdminAudit` (alias `writeAuditLog` Fase 1, fail-safe).
Aksi: `{guardian|student|coach|location}.{create|update|delete}`, `registration.convert`.
Demi privasi anak, nama/kontak/catatan **tidak** disalin ke log: perubahan field pribadi dicatat sebagai
`{ changed: true }`; hanya field non-pribadi (program, level, status, sisa sesi, isActive, dll.) yang dicatat nilainya.

## 4. Firestore Rules & Indexes
- `firestore.rules`:
  - Aturan `registrations` dipertahankan; create publik tetap wajib `status: 'Baru'` dan kini **dilarang** mengisi field konversi.
    `Diterima` + field konversi diizinkan pada update admin.
  - Koleksi baru `guardians`, `students`, `coaches`, `locations`: read/write hanya `isAdmin()`, dengan validasi skema
    (field yang diizinkan, tipe, enum, `id` & `createdAt` immutable, murid wajib menunjuk wali yang ada).
  - `auditLogs`: read hanya admin; write/delete dari client **ditolak** (hanya backend Admin SDK).
  - Default deny tetap berlaku.
- `firestore.indexes.json` (dirujuk dari `firebase.json`): indeks komposit `field + createdAt desc` untuk
  `students` (guardianId, status, program), `guardians` (phone), `coaches` (isActive), `locations` (isActive),
  `registrations` (parentWhatsapp — untuk optimasi cek duplikat di masa depan), `auditLogs` (targetId + timestamp).
  Catatan: query cek duplikat Fase 1 saat ini tetap tidak bergantung pada indeks ini.

## 5. File
| File | Perubahan |
|---|---|
| `src/types/academy.ts` | BARU — interface & enum koleksi Academy |
| `src/lib/academy-service.ts` | BARU — CRUD Admin SDK, validasi, normalisasi WhatsApp, `convertRegistrationToStudent` |
| `src/lib/academy-api.ts` | BARU — factory handler API (auth + service + audit) |
| `src/app/api/admin/{students,guardians,coaches,locations}/route.ts` | BARU — GET/POST |
| `src/app/api/admin/{students,guardians,coaches,locations}/[id]/route.ts` | BARU — PATCH/DELETE |
| `src/app/api/admin/registrations/[id]/convert/route.ts` | BARU — konversi |
| `src/lib/audit-log.ts` | Aksi audit baru + alias `logAdminAudit` |
| `src/lib/constants.ts` | Status `Diterima` + `REGISTRATION_ACCEPTED_STATUS` |
| `src/lib/types.ts` | Field konversi opsional pada `RegistrationRecord` |
| `firestore.rules` | Aturan koleksi Academy & `auditLogs` |
| `firestore.indexes.json` | BARU |
| `firebase.json` | Merujuk `firestore.indexes.json` |

Tidak diubah: halaman publik, formulir pendaftaran, OTP/SMTP, WhatsApp CTA, environment variables, branch `main`.

## 6. Hasil Verifikasi
- `npx tsc --noEmit`: 0 error. `npm run build`: sukses (route API baru ter-generate).
- **Firestore Emulator (lokal, project `demo-bsc`, tanpa data produksi):**
  - Uji rules: 26/26 lulus (formulir publik tetap bisa create; publik tidak bisa set field konversi/`Diterima`;
    non-admin ditolak di semua koleksi Academy; admin CRUD valid; `auditLogs` tidak bisa ditulis/dihapus client; default deny).
  - Uji API end-to-end terhadap emulator (token admin di-mock; verifikasi token asli adalah kode Fase 0 yang tidak berubah):
    55/55 lulus — CRUD 4 koleksi, validasi 400, 404, 409 (wali duplikat, wali masih punya murid, konversi ganda),
    403/401, konversi (Kids/Private/Adult, sesi 4/0/3, wali kakak-adik dipakai ulang, status `Diterima`),
    cek duplikat Fase 1 dengan query Firestore nyata, audit log lengkap tanpa data pribadi.

## 7. Langkah Manual Pengelola
1. Deploy rules & indexes ke Firebase (setelah review): `firebase deploy --only firestore:rules,firestore:indexes`.
   Tanpa indeks, GET dengan filter akan mengembalikan pesan "Indeks Firestore belum tersedia" (GET tanpa filter tetap jalan).
2. Uji ulang formulir publik `/daftar` setelah rules dideploy (harus tetap sukses + redirect WhatsApp).
3. Dengan token admin (`await auth.currentUser.getIdToken()` di console dashboard), uji endpoint di atas,
   termasuk konversi satu pendaftar uji, lalu cek koleksi `students`, `guardians`, dan `auditLogs`.

## 8. Batasan
- Belum ada UI dashboard untuk data Academy (Fase berikutnya).
- Status `Diterima` dapat dipilih manual dari dashboard; konversi tetap diizinkan selama `convertedStudentId` belum ada.
- Daftar dibatasi 500 dokumen terbaru per permintaan (belum ada pagination).
