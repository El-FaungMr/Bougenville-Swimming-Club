# Fase 4 — Jadwal Latihan, Absensi & Auto-Potong Kuota Sesi

Tanggal: 2026-12-04
Branch: `development`
Status: IMPLEMENTASI SELESAI — diuji otomatis di Firestore Emulator lokal + browser (HP & desktop); menunggu uji manual pengelola.

## 1. Skema Baru (`src/types/academy.ts`)

### `trainingSessions` — `TrainingSession`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string | auto |
| `title` | string | 2–100, contoh "Sesi Pagi Kids & Baby" |
| `date` | string | `YYYY-MM-DD` |
| `startTime`, `endTime` | string | `HH:mm`, `endTime` > `startTime` |
| `locationId` | string | harus ada di `locations` |
| `coachId` | string | harus ada di `coaches` |
| `program` | `Baby`\|`Kids`\|`Youth`\|`Adult`\|`Private`\|`Mixed` | |
| `studentIds` | string[] | ID murid peserta (unik, maks. 100, harus ada) |
| `status` | `scheduled`\|`completed`\|`cancelled` | default `scheduled` |
| `notes` | string | 0–1000 |
| `createdAt`, `updatedAt` | string | dikelola server |

### `attendance` — `AttendanceRecord`
ID dokumen deterministik **`${sessionId}_${studentId}`** → satu dokumen per murid per sesi (idempoten).
Field: `id`, `sessionId`, `studentId`, `status` (`present`\|`excused`\|`absent`), `sessionDeducted` (boolean),
`notes` (0–300), `recordedBy` (email admin dari token), `updatedAt`.

## 2. Aturan Kuota (transaksi Firestore)
| Kejadian | Efek pada `remainingSessions` | `sessionDeducted` |
|---|---|---|
| Status berubah → `present` & belum dipotong | −1 (minimum 0) | `true` |
| `present` saat kuota sudah 0 | tidak dipotong, dilaporkan di `quotaExhausted` | `false` |
| `present` → `excused`/`absent` & sudah dipotong | +1 | `false` |
| Simpan ulang status yang sama | tidak berubah (aman diklik berkali-kali / bersamaan) | tetap |
| Peserta dihapus dari jadwal | +1 bila sudah dipotong; absensinya dihapus | — |
| Jadwal dihapus | +1 untuk semua yang sudah dipotong; seluruh absensi sesi dihapus | — |
| Jadwal diubah ke `cancelled` | ditolak 409 bila masih ada absensi yang memotong kuota | — |
| Absensi pada sesi `cancelled` | ditolak 409 | — |

Setelah absensi disimpan, jadwal `scheduled` otomatis menjadi **`completed`** (absensi tetap bisa dikoreksi).
Catatan: bila murid hadir saat kuota 0 lalu kuotanya diisi ulang, potongan tidak terjadi surut — gunakan tombol −1 di tab Data Murid bila perlu.

## 3. Endpoint API (wajib `Authorization: Bearer <Firebase ID Token>` + allowlist admin)
| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/admin/sessions` | Daftar jadwal. Filter opsional: `?status=`, `?date=`, `?from=`, `?to=` (YYYY-MM-DD) |
| POST | `/api/admin/sessions` | Buat jadwal (201) |
| PATCH | `/api/admin/sessions/[id]` | Ubah sebagian field; respons berisi `balanceChanges` bila ada refund peserta |
| DELETE | `/api/admin/sessions/[id]` | Hapus jadwal + refund kuota + hapus absensi; respons berisi `balanceChanges` |
| GET | `/api/admin/sessions/[id]/attendance` | `{ session, attendance[] }` |
| POST | `/api/admin/sessions/[id]/attendance` | Body `{ records: [{ studentId, status, notes? }] }` → `{ sessionStatus, attendance, balanceChanges, quotaExhausted }` |

Error: 400 validasi, 401/403 auth, 404 tidak ditemukan, 409 konflik, 503 Admin SDK tidak tersedia.

## 4. Audit Log
- `session.create` / `session.update` / `session.delete` — ringkasan non-pribadi (judul, tanggal, jam, lokasi, pelatih, program, status, jumlah peserta; ID peserta yang ditambah/dihapus).
- `attendance.record` — per sesi: status tiap murid (ID), `sessionDeducted`, jumlah perubahan saldo, `quotaExhausted`.
- `student.sessions_adjust` — **satu entri per perubahan saldo murid** (`remainingSessions.from/to`, `reason`, `sessionId`) untuk potong, koreksi, peserta dihapus, dan jadwal dihapus.
- Tanpa nama/kontak murid & wali.

## 5. Rules & Indexes
- `firestore.rules`: `trainingSessions` & `attendance` read/write hanya `isAdmin()` dengan validasi skema
  (format tanggal/jam, `endTime > startTime`, enum, ID absensi = `sessionId_studentId`). Aturan `registrations`
  tidak berubah; `auditLogs` tetap tidak bisa ditulis client; default deny tetap.
- `firestore.indexes.json`: + `trainingSessions` (status+date desc, coachId+date desc, locationId+date desc),
  `attendance` (sessionId+updatedAt desc, studentId+updatedAt desc).

## 6. UI — Tab 5 "Jadwal & Absensi"
- Kartu jadwal dikelompokkan "Hari ini & mendatang" dan "Sebelumnya", filter status, lencana jumlah peserta dengan kuota ≤ 1.
- Form buat/edit: tanggal, jam mulai/selesai, lokasi (aktif), pelatih (aktif), program, status (edit), catatan,
  checklist peserta dengan pencarian, filter program, dan "Pilih semua yang tampil".
- Panel **Isi Absensi** (ramah HP, tombol 44 px): sisa sesi tiap murid, lencana "Kuota hampir habis" (≤ 1),
  tombol **Kirim Pengingat Perpanjangan WA** ke nomor wali (pesan siap kirim), pilihan Hadir / Izin/Sakit / Alpha,
  "Tandai semua Hadir", status tersimpan sebelumnya. Notifikasi merangkum kuota yang dipotong/dikembalikan.
- **Offset header:** header admin kini `sticky top-20` (tepat di bawah Navbar publik 80 px) dan tab `sticky top-36`,
  sehingga keduanya tetap terlihat saat scroll di HP & desktop. Navbar publik tidak diubah.

## 7. File
| File | Perubahan |
|---|---|
| `src/types/academy.ts` | `TrainingSession`, `AttendanceRecord`, enum & tipe hasil |
| `src/lib/academy-service.ts` | `listSessions`, `createSession`, `updateSession`, `deleteSession`, `listAttendance`, `saveAttendance` (transaksi) |
| `src/lib/session-api.ts` | BARU — handler API + audit log |
| `src/app/api/admin/sessions/route.ts`, `[id]/route.ts`, `[id]/attendance/route.ts` | BARU |
| `src/lib/audit-log.ts` | aksi audit baru |
| `src/components/admin/SessionsTab.tsx` | BARU — Tab 5 + panel absensi |
| `src/app/admin/page.tsx` | Tab 5, offset header/tab |
| `src/components/admin/ui.tsx` | posisi & lapisan toast |
| `firestore.rules`, `firestore.indexes.json` | aturan & indeks Fase 4 |

## 8. Verifikasi
- `npx tsc --noEmit`: 0 error. `npm run build`: sukses.
- Firestore Emulator (lokal, `demo-bsc`): rules Fase 2 26/26 + rules Fase 4 15/15; API Fase 4 36/36
  (potong 4→3 & 1→0, kuota 0 tidak dipotong, simpan ulang & simpan bersamaan tidak memotong ganda, koreksi +1,
  peserta dihapus refund, batal ditolak 409, absensi sesi batal 409, hapus jadwal refund + absensi terhapus,
  6 entri `student.sessions_adjust`, tanpa nama di audit log); regresi API Fase 2 55/55.
- Browser (login admin DISIMULASIKAN sementara khusus pengujian, file simulasi dikembalikan & tidak di-commit):
  HP 390 px & desktop 1280 px — buat jadwal, isi absensi, koreksi Hadir → Izin (+1), status jadi Selesai,
  hapus jadwal (refund), header & tab tetap terlihat saat scroll; tanpa error konsol.

## 9. Langkah Manual Pengelola
1. Deploy rules & indexes terbaru: `firebase deploy --only firestore:rules,firestore:indexes`.
2. Di `/admin` → tab Pelatih & Lokasi pastikan ada minimal 1 pelatih & 1 lokasi aktif.
3. Tab Jadwal & Absensi → Buat Jadwal (centang 2–3 murid uji) → Isi Absensi → Hadir → cek sisa sesi berkurang 1 di tab Data Murid.
4. Simpan ulang absensi yang sama → kuota tidak berubah. Koreksi ke Izin/Sakit → kuota kembali +1.
5. Untuk murid dengan kuota ≤ 1, klik "Kirim Pengingat Perpanjangan WA" → WhatsApp terbuka dengan pesan siap kirim.
6. Hapus jadwal uji → kuota yang sudah terpotong kembali; cek koleksi `auditLogs`.
