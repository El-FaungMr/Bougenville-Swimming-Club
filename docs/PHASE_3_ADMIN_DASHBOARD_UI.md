# Fase 3 — Admin Academy Dashboard UI

Tanggal: 2026-12-04
Branch: `development`
Status: IMPLEMENTASI SELESAI — diuji di browser (desktop & HP) terhadap Firestore Emulator lokal; menunggu uji manual pengelola.

## 1. Ringkasan
Halaman `/admin` kini memiliki 4 tab yang terhubung ke seluruh API Fase 2. Alur login Fase 0
(Firebase Auth + `Authorization: Bearer <Firebase ID Token>` + allowlist `ADMIN_EMAILS`), header,
tombol Keluar, dan seluruh fitur pengelolaan pendaftaran tetap ada dan tidak berubah perilakunya.

| Tab | Isi |
|---|---|
| **Pendaftaran Masuk** | Daftar, statistik (kini termasuk kartu *Diterima*), pencarian & filter, modal detail/edit, hapus — seperti sebelumnya. **Baru:** tombol **"Terima & Jadi Murid"** pada pendaftar yang belum `Diterima` → modal konfirmasi (jenis kelamin & nama panggilan opsional) → `POST /api/admin/registrations/[id]/convert` → notifikasi berisi program, level, kuota sesi awal, dan wali (baru/sudah ada) → daftar pendaftaran, murid, dan wali diperbarui. |
| **Data Murid** | Daftar murid + nama & WA wali, program, level, status, sisa sesi. Filter status & program + pencarian. Tombol cepat **−1 / +1 sesi** langsung di daftar (kuota ≤ 1 disorot kuning). Modal tambah/edit; tombol hapus dengan konfirmasi. |
| **Orang Tua / Wali** | Kartu wali + nomor WA (tautan chat cepat), alamat/catatan, jumlah murid terhubung. Modal tambah/edit, hapus dengan konfirmasi; bila masih punya murid (409) tampil peringatan ramah, tidak ada data yang terhapus. |
| **Pelatih & Lokasi** | Dua panel: pelatih (nama, WA, spesialisasi, aktif) dan lokasi kolam (nama, kota, alamat, aktif). Tambah/edit, toggle aktif/nonaktif, hapus. |

### Tambah murid + wali baru (tanpa data yatim)
Di form tambah murid, admin memilih wali dari daftar atau **"+ Tambah wali baru"**. Data wali baru dikirim
bersama murid (`newGuardian`) dalam satu `POST /api/admin/students`. Server memvalidasi murid & wali lebih
dulu, lalu menulis keduanya dalam **satu batch atomik** — bila salah satu gagal, keduanya batal, sehingga tidak ada
wali yatim. Nomor WA wali yang sudah terdaftar ditolak (409) dengan saran memilih wali tersebut dari daftar.
Audit log mencatat `guardian.create` (`viaStudentForm: true`) dan `student.create`.

## 2. Kualitas Antarmuka
- Palet biru laut (`brand-*`) + teal untuk aksi "Terima", kontras tinggi, tombol sentuh minimal 40–44 px.
- Tab menempel (sticky) di bawah navbar situs dan dapat digeser horizontal di HP; modal tampil sebagai *bottom sheet* di HP.
- Loading, empty state, dan error API (dengan tombol "Coba Lagi") di setiap daftar; error form ditampilkan di dalam modal.
- Notifikasi (toast) muncul di kanan atas agar tidak tertutup tombol WhatsApp melayang.
- Filter murid diterapkan di sisi klien, sehingga tab tetap berjalan walau indeks Firestore belum dideploy.
- Sesi kedaluwarsa (401/403) dari endpoint mana pun → otomatis keluar ke halaman login (sama seperti Fase 0).

## 3. File
| File | Perubahan |
|---|---|
| `src/app/admin/page.tsx` | Navigasi 4 tab, tombol & modal "Terima & Jadi Murid", status/kartu *Diterima*, toast. Logika auth dipindah ke hook (perilaku sama). |
| `src/components/admin/useAdminSession.ts` | BARU — hook sesi admin (onAuthStateChanged, getIdToken, signOut) dari kode Fase 0. |
| `src/components/admin/academy-client.ts` | BARU — `useAdminRequest` (fetch + Bearer + penanganan 401/403), `useAcademyData`, `waLink`. |
| `src/components/admin/ui.tsx` | BARU — Modal, ConfirmDialog, Field, StateBlock, Toast, Badge, kelas tombol/input. |
| `src/components/admin/StudentsTab.tsx` | BARU — Tab Data Murid. |
| `src/components/admin/GuardiansTab.tsx` | BARU — Tab Orang Tua / Wali. |
| `src/components/admin/CoachesLocationsTab.tsx` | BARU — Tab Pelatih & Lokasi. |
| `src/lib/academy-service.ts` | `createStudentWithOptionalGuardian()` — batch atomik murid + wali baru. |
| `src/lib/academy-api.ts` | POST students memakai fungsi di atas + audit log wali baru. |

Tidak diubah: halaman publik, Navbar/Footer, formulir pendaftaran, OTP/SMTP, WhatsApp CTA, env vars, rules/indexes, branch `main`.

## 4. Verifikasi
- `npx tsc --noEmit`: 0 error. `npm run build`: sukses.
- Uji browser (Playwright) terhadap build produksi + Firestore Emulator lokal (`demo-bsc`), login admin
  DISIMULASIKAN sementara khusus pengujian (file simulasi sudah dikembalikan dan tidak di-commit):
  - Desktop 1280 px: konversi pendaftar (toast "Program Baby, Level Dasar, kuota awal 3 sesi", kartu *Diterima* = 1),
    +1/−1 sesi (3 → 4 → 3), tambah murid + wali baru (validasi usia gagal → tidak ada wali tersimpan; lalu sukses),
    filter status+program, hapus wali yang masih punya murid → peringatan, tambah/toggle/hapus pelatih & lokasi.
  - HP 390 px: tombol "Terima & Jadi Murid" penuh lebar, konversi Private (kuota 0), tab tetap terlihat saat scroll, form tambah murid.
  - Tidak ada error konsol / respons gagal selain uji validasi yang disengaja.

## 5. Langkah Uji Manual Pengelola
1. Login `/admin/login` dengan akun admin resmi → pastikan 4 tab tampil dan tab Pendaftaran berfungsi seperti biasa.
2. Pada satu pendaftar uji, klik **Terima & Jadi Murid** → cek notifikasi, status menjadi *Diterima*, murid muncul di tab Data Murid, wali di tab Wali.
3. Coba −1 / +1 sesi, edit murid, dan tambah murid dengan **+ Tambah wali baru**.
4. Coba hapus wali yang masih punya murid → harus muncul peringatan, data tetap ada.
5. Tambah pelatih & lokasi kolam, toggle aktif/nonaktif, lalu hapus data uji.

## 6. Batasan yang Diketahui
- Navbar situs publik (dari layout bersama) juga tampil di `/admin` dan menutupi bar admin saat di-scroll — perilaku
  lama; tidak diubah karena Navbar termasuk komponen halaman publik. Tab Fase 3 sudah diposisikan di bawah navbar.
- Belum ada pagination (API membatasi 500 data terbaru per koleksi).
- Penugasan pelatih/lokasi ke murid & jadwal latihan belum ada (fase berikutnya).
