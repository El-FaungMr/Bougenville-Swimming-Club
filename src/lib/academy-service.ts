import crypto from "crypto";
import type { DocumentReference, Firestore, Query, Transaction } from "firebase-admin/firestore";
import { getAdminFirestore } from "./firebase-admin";
import { REGISTRATION_ACCEPTED_STATUS } from "./constants";
import type { RegistrationRecord } from "./types";
import {
  normalizeAcademyEntity,
  normalizeProgressReport,
  normalizeTrainingSession,
  safeDateString,
  safeString,
} from "./academy-normalize";
import {
  ACADEMY_COLLECTIONS,
  GENDERS,
  STUDENT_LEVELS,
  STUDENT_PROGRAMS,
  STUDENT_STATUSES,
  type AcademyEntity,
  type AcademyEntityMap,
  type ConvertRegistrationResult,
  type Guardian,
  type Student,
  type Coach,
  type StudentLevel,
  type StudentProgram,
  type ProgressReport,
  type ParentPortalActiveInvoice,
  type ParentPortalOverview,
  ATTENDANCE_STATUSES,
  SESSION_COLLECTIONS,
  SESSION_PROGRAMS,
  SESSION_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type SaveAttendanceResult,
  type SessionBalanceChange,
  type TrainingSession,
  getAgeCategory,
} from "@/types/academy"; import type { Location as AcademyLocation, ScheduleRequest, ScheduleRequestSlot, ScheduleRequestStatus } from "@/types/academy";

/**
 * Service layer server-side BSC Academy (Fase 2) - Firebase Admin SDK.
 * Hanya dipanggil dari API route admin yang sudah lolos `verifyAdminRequest`.
 */

export class AcademyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function requireDb(): Firestore {
  const db = getAdminFirestore();
  if (!db) {
    throw new AcademyError(
      503,
      "Server belum terhubung ke Firestore (Service Account Firebase Admin tidak tersedia)."
    );
  }
  return db;
}

function nowIso(): string {
  return new Date().toISOString();
}

// ---------------------------------------------------------------
// Normalisasi & validasi
// ---------------------------------------------------------------

/**
 * Menstandarkan nomor WhatsApp Indonesia ke format digit berawalan 62.
 * Contoh: "0812-3456-7890" -> "6281234567890", "+62 812..." -> "62812...".
 */
export function normalizePhone(raw: string): string {
  let digits = (raw || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits;
}

type FieldSpec =
  | {
      type: "string";
      required?: boolean;
      min?: number;
      max: number;
      enum?: readonly string[];
      pattern?: RegExp;
      patternMessage?: string;
      phone?: boolean;
      default?: string;
    }
  | { type: "int"; required?: boolean; min: number; max: number; default?: number }
  | { type: "bool"; required?: boolean; default?: boolean };

type Schema = Record<string, FieldSpec & { label: string; immutable?: boolean }>;

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SCHEMAS: Record<AcademyEntity, Schema> = {
  guardians: {
    fullName: { type: "string", label: "Nama wali", required: true, min: 2, max: 100 },
    phone: { type: "string", label: "Nomor WhatsApp", required: true, max: 20, phone: true },
    email: {
      type: "string",
      label: "Email",
      max: 120,
      pattern: EMAIL_RE,
      patternMessage: "Format email tidak valid.",
      default: "",
    },
    address: { type: "string", label: "Alamat", max: 300, default: "" },
    notes: { type: "string", label: "Catatan", max: 1000, default: "" },
  },
  students: {
    fullName: { type: "string", label: "Nama murid", required: true, min: 2, max: 100 },
    nickname: { type: "string", label: "Nama panggilan", max: 50, default: "" },
    birthDate: {
      type: "string",
      label: "Tanggal lahir",
      max: 10,
      pattern: DATE_RE,
      patternMessage: "Tanggal lahir harus berformat YYYY-MM-DD.",
      default: "",
    },
    age: { type: "int", label: "Usia", min: 1, max: 100 },
    gender: { type: "string", label: "Jenis kelamin", max: 20, enum: GENDERS, default: "unspecified" },
    guardianId: { type: "string", label: "ID wali", required: true, min: 1, max: 128 },
    program: { type: "string", label: "Program", max: 40, enum: [...STUDENT_PROGRAMS, ""] },
    level: { type: "string", label: "Jalur Kelas", required: true, max: 60, enum: [...STUDENT_LEVELS, "Belum Ditentukan", ""] },
    status: { type: "string", label: "Status murid", max: 20, enum: STUDENT_STATUSES, default: "active" },
    remainingSessions: { type: "int", label: "Sisa pertemuan", min: 0, max: 500, default: 0 },
    medicalNotes: { type: "string", label: "Catatan medis", max: 1000, default: "" },
    coachId: { type: "string", label: "Pelatih utama", max: 128, default: "" },
    estimatedPrice: { type: "int", label: "Estimasi biaya paket", min: 0, max: 100000000 },
    priceDisplay: { type: "string", label: "Tampilan harga paket", max: 120 },
    sourceRegistrationId: {
      type: "string",
      label: "ID pendaftaran asal",
      max: 64,
      immutable: true,
      default: "",
    },
  },
  coaches: {
    fullName: { type: "string", label: "Nama pelatih", required: true, min: 2, max: 100 },
    phone: { type: "string", label: "Nomor WhatsApp", required: true, max: 20, phone: true },
    specialization: { type: "string", label: "Spesialisasi", max: 200, default: "" },
    isActive: { type: "bool", label: "Status aktif", default: true },
  },
  locations: {
    name: { type: "string", label: "Nama lokasi", required: true, min: 2, max: 150 },
    city: { type: "string", label: "Kota", required: true, min: 2, max: 100 },
    address: { type: "string", label: "Alamat", max: 300, default: "" },
    isActive: { type: "bool", label: "Status aktif", default: true },
  },
};

/**
 * Memvalidasi input body terhadap skema entitas.
 * - mode "create": field wajib harus ada; field kosong diisi default.
 * - mode "update": hanya field yang dikirim yang divalidasi; field immutable ditolak.
 * Field tak dikenal (termasuk id/createdAt/updatedAt) ditolak dengan 400.
 */
function validateInput(
  entity: AcademyEntity,
  body: unknown,
  mode: "create" | "update"
): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AcademyError(400, "Body permintaan harus berupa objek JSON.");
  }
  const schema = SCHEMAS[entity];
  const input = body as Record<string, unknown>;

  const unknownKeys = Object.keys(input).filter((k) => !(k in schema));
  if (unknownKeys.length > 0) {
    throw new AcademyError(400, `Field tidak dikenal atau tidak dapat diubah: ${unknownKeys.join(", ")}.`);
  }

  const out: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(schema)) {
    const present = key in input && input[key] !== undefined && input[key] !== null;

    if (!present) {
      if (mode === "create") {
        if (spec.required) throw new AcademyError(400, `${spec.label} wajib diisi.`);
        if (spec.default !== undefined) out[key] = spec.default;
      }
      continue;
    }

    if (mode === "update" && spec.immutable) {
      throw new AcademyError(400, `${spec.label} tidak dapat diubah.`);
    }

    const value = input[key];
    if (spec.type === "string") {
      if (typeof value !== "string") throw new AcademyError(400, `${spec.label} harus berupa teks.`);
      let v = value.trim();
      if (spec.phone) {
        v = normalizePhone(v);
        if (v.length < 10 || v.length > 15) {
          throw new AcademyError(400, `${spec.label} tidak valid (gunakan nomor aktif, contoh 0812xxxxxxx).`);
        }
      }
      if (spec.required && v.length === 0) throw new AcademyError(400, `${spec.label} wajib diisi.`);
      if (spec.min !== undefined && v.length > 0 && v.length < spec.min) {
        throw new AcademyError(400, `${spec.label} minimal ${spec.min} karakter.`);
      }
      if (v.length > spec.max) throw new AcademyError(400, `${spec.label} maksimal ${spec.max} karakter.`);
      if (spec.enum && !spec.enum.includes(v)) {
        throw new AcademyError(400, `${spec.label} harus salah satu dari: ${spec.enum.join(", ")}.`);
      }
      if (spec.pattern && v.length > 0 && !spec.pattern.test(v)) {
        throw new AcademyError(400, spec.patternMessage || `${spec.label} tidak valid.`);
      }
      out[key] = v;
    } else if (spec.type === "int") {
      const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (typeof n !== "number" || !Number.isInteger(n)) {
        throw new AcademyError(400, `${spec.label} harus berupa bilangan bulat.`);
      }
      if (n < spec.min || n > spec.max) {
        throw new AcademyError(400, `${spec.label} harus antara ${spec.min} dan ${spec.max}.`);
      }
      out[key] = n;
    } else {
      if (typeof value !== "boolean") throw new AcademyError(400, `${spec.label} harus true/false.`);
      out[key] = value;
    }
  }

  if (mode === "update" && Object.keys(out).length === 0) {
    throw new AcademyError(400, "Tidak ada field yang diperbarui.");
  }
  return out;
}

function ageFromBirthDate(birthDate: string): number | null {
  if (!DATE_RE.test(birthDate)) return null;
  const birth = new Date(`${birthDate}T00:00:00Z`);
  if (isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age >= 0 ? age : null;
}

/** Pada pembuatan murid: usia wajib, dihitung otomatis dari tanggal lahir bila tidak dikirim. */
function finalizeStudentCreate(data: Record<string, unknown>) {
  if (data.age === undefined) {
    const computed = ageFromBirthDate(String(data.birthDate || ""));
    if (computed === null || computed < 0) {
      throw new AcademyError(400, "Usia atau tanggal lahir murid wajib diisi.");
    }
    data.age = computed;
  }
  const ageNum = Number(data.age) || 0;
  data.ageCategory = (data.ageCategory as string) || getAgeCategory(ageNum);
}

// ---------------------------------------------------------------
// CRUD generik
// ---------------------------------------------------------------

export interface ListFilters {
  /** Filter kesetaraan, mis. { status: "active" }. */
  [field: string]: string | boolean | undefined;
}

/** Field yang boleh dipakai sebagai filter daftar per entitas (selaras firestore.indexes.json). */
const LIST_FILTERS: Record<AcademyEntity, string[]> = {
  guardians: ["phone"],
  students: ["guardianId", "status", "program"],
  coaches: ["isActive"],
  locations: ["isActive"],
};

export function parseListFilters(entity: AcademyEntity, params: URLSearchParams): ListFilters {
  const filters: ListFilters = {};
  for (const field of LIST_FILTERS[entity]) {
    const raw = params.get(field);
    if (raw === null || raw === "") continue;
    if (field === "isActive") {
      if (raw !== "true" && raw !== "false") throw new AcademyError(400, "Filter isActive harus true/false.");
      filters[field] = raw === "true";
    } else if (field === "phone") {
      filters[field] = normalizePhone(raw);
    } else {
      filters[field] = raw;
    }
  }
  return filters;
}

/**
 * Daftar dokumen, terbaru lebih dulu. Satu filter kesetaraan diterapkan di Firestore
 * (memakai indeks komposit `field + createdAt desc`), filter tambahan diterapkan di server.
 */
export async function listEntities<E extends AcademyEntity>(
  entity: E,
  filters: ListFilters = {},
  limit = 500
): Promise<AcademyEntityMap[E][]> {
  const db = requireDb();
  const entries = Object.entries(filters).filter(([, v]) => v !== undefined);
  let query: Query = db.collection(ACADEMY_COLLECTIONS[entity]);
  const [primary, ...rest] = entries;
  if (primary) query = query.where(primary[0], "==", primary[1]);
  const snap = await query.orderBy("createdAt", "desc").limit(limit).get();
  return snap.docs
    .map((d) => normalizeAcademyEntity(entity, { ...d.data(), id: d.id }))
    .filter((doc) =>
      rest.every(([k, v]) => (doc as unknown as Record<string, unknown>)[k] === v)
    );
}

export async function getEntity<E extends AcademyEntity>(
  entity: E,
  id: string
): Promise<AcademyEntityMap[E] | null> {
  const db = requireDb();
  const snap = await db.collection(ACADEMY_COLLECTIONS[entity]).doc(id).get();
  return snap.exists
    ? normalizeAcademyEntity(entity, { ...snap.data(), id: snap.id })
    : null;
}

async function assertGuardianExists(db: Firestore, guardianId: string) {
  const g = await db.collection(ACADEMY_COLLECTIONS.guardians).doc(guardianId).get();
  if (!g.exists) throw new AcademyError(400, "Wali (guardianId) tidak ditemukan.");
}

export async function createEntity<E extends AcademyEntity>(
  entity: E,
  body: unknown
): Promise<AcademyEntityMap[E]> {
  const db = requireDb();
  const data = validateInput(entity, body, "create");

  if (entity === "students") {
    finalizeStudentCreate(data);
    await assertGuardianExists(db, String(data.guardianId));
  }
  if (entity === "guardians") {
    const dup = await db
      .collection(ACADEMY_COLLECTIONS.guardians)
      .where("phone", "==", data.phone)
      .limit(1)
      .get();
    if (!dup.empty) {
      throw new AcademyError(409, `Wali dengan nomor WhatsApp ini sudah terdaftar (ID: ${dup.docs[0].id}).`);
    }
  }

  if (entity === "guardians") {
    (data as any).portalToken = crypto.randomBytes(16).toString("hex");
    (data as any).portalEnabled = true;
  }
  const ref = db.collection(ACADEMY_COLLECTIONS[entity]).doc();
  const ts = nowIso();
  const record = { ...data, id: ref.id, createdAt: ts, updatedAt: ts } as AcademyEntityMap[E];
  await ref.set(record);
  return record;
}

/**
 * Tambah murid, opsional sekaligus membuat wali baru (`newGuardian`) dalam satu batch atomik.
 * Murid & wali divalidasi lebih dulu sehingga tidak ada wali "yatim" bila data murid tidak valid;
 * kedua dokumen ditulis bersamaan (berhasil semua atau gagal semua).
 */
export async function createStudentWithOptionalGuardian(
  body: unknown
): Promise<{ student: Student; guardian?: Guardian }> {
  if (!body || typeof body !== "object" || Array.isArray(body) || !("newGuardian" in body)) {
    return { student: await createEntity("students", body) };
  }

  const db = requireDb();
  const { newGuardian, ...studentBody } = body as Record<string, unknown>;
  if (studentBody.guardianId) {
    throw new AcademyError(400, "Pilih wali yang sudah ada ATAU isi data wali baru, tidak keduanya.");
  }

  const guardianData = validateInput("guardians", newGuardian, "create");
  const dup = await db
    .collection(ACADEMY_COLLECTIONS.guardians)
    .where("phone", "==", guardianData.phone)
    .limit(1)
    .get();
  if (!dup.empty) {
    const existing = dup.docs[0].data() as Guardian;
    throw new AcademyError(
      409,
      `Nomor WhatsApp ini sudah terdaftar atas nama wali "${existing.fullName}". Pilih wali tersebut dari daftar.`
    );
  }

  const gRef = db.collection(ACADEMY_COLLECTIONS.guardians).doc();
  const studentData = validateInput("students", { ...studentBody, guardianId: gRef.id }, "create");
  finalizeStudentCreate(studentData);

  const sRef = db.collection(ACADEMY_COLLECTIONS.students).doc();
  const ts = nowIso();
  const guardian = { ...guardianData, id: gRef.id, createdAt: ts, updatedAt: ts } as Guardian;
  const student = { ...studentData, id: sRef.id, createdAt: ts, updatedAt: ts } as Student;

  const batch = db.batch();
  batch.set(gRef, guardian);
  batch.set(sRef, student);
  await batch.commit();
  return { student, guardian };
}

export async function updateEntity<E extends AcademyEntity>(
  entity: E,
  id: string,
  body: unknown
): Promise<{ before: AcademyEntityMap[E]; after: AcademyEntityMap[E]; updates: Record<string, unknown> }> {
  const db = requireDb();
  const updates = validateInput(entity, body, "update");
  const ref = db.collection(ACADEMY_COLLECTIONS[entity]).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new AcademyError(404, "Data tidak ditemukan.");

  if (entity === "students" && typeof updates.guardianId === "string") {
    await assertGuardianExists(db, updates.guardianId);
  }
  if (entity === "students" && typeof updates.birthDate === "string" && updates.age === undefined) {
    const computed = ageFromBirthDate(updates.birthDate);
    if (computed !== null && computed >= 0) updates.age = computed;
  }
  if (entity === "students") {
    const ageVal = updates.age !== undefined ? Number(updates.age) : null;
    if (ageVal !== null && !isNaN(ageVal)) {
      updates.ageCategory = getAgeCategory(ageVal);
    } else if (typeof updates.birthDate === "string" && updates.birthDate) {
      const computed = ageFromBirthDate(updates.birthDate);
      if (computed !== null) updates.ageCategory = getAgeCategory(computed);
    }
  }
  if (entity === "guardians" && typeof updates.phone === "string") {
    const dup = await db
      .collection(ACADEMY_COLLECTIONS.guardians)
      .where("phone", "==", updates.phone)
      .limit(2)
      .get();
    if (dup.docs.some((d) => d.id !== id)) {
      throw new AcademyError(409, "Nomor WhatsApp ini sudah dipakai wali lain.");
    }
  }

  const payload = { ...updates, updatedAt: nowIso() };
  await ref.update(payload);
  const before = snap.data() as AcademyEntityMap[E];
  return { before, after: { ...before, ...payload } as AcademyEntityMap[E], updates };
}

/**
 * Hapus permanen. Wali yang masih terhubung ke murid ditolak (409).
 */
export async function deleteEntity<E extends AcademyEntity>(
  entity: E,
  id: string
): Promise<AcademyEntityMap[E]> {
  const db = requireDb();
  const ref = db.collection(ACADEMY_COLLECTIONS[entity]).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new AcademyError(404, "Data tidak ditemukan.");

  if (entity === "guardians") {
    const linked = await db
      .collection(ACADEMY_COLLECTIONS.students)
      .where("guardianId", "==", id)
      .limit(1)
      .get();
    if (!linked.empty) {
      throw new AcademyError(
        409,
        "Wali tidak dapat dihapus karena masih terhubung dengan data murid. Pindahkan atau hapus murid terlebih dahulu."
      );
    }
  }

  if (entity === "students") {
    const [sessionsSnap, studentAttendanceSnap] = await Promise.all([
      sessionsCol(db).where("studentIds", "array-contains", id).get(),
      attendanceCol(db).where("studentId", "==", id).get(),
    ]);
    const orphanSessionIds = sessionsSnap.docs
      .filter((sessionDoc) => {
        const session = sessionDoc.data() as TrainingSession;
        const studentIds = Array.isArray(session.studentIds) ? session.studentIds : [];
        return studentIds.filter((studentId) => studentId !== id).length === 0;
      })
      .map((sessionDoc) => sessionDoc.id);
    const orphanAttendanceSnaps = await Promise.all(
      orphanSessionIds.map((sessionId) => attendanceCol(db).where("sessionId", "==", sessionId).get())
    );

    type StudentDeleteWrite =
      | { type: "delete"; ref: DocumentReference }
      | { type: "update"; ref: DocumentReference; studentIds: string[]; updatedAt: string };
    const writes: StudentDeleteWrite[] = [];
    for (const sessionDoc of sessionsSnap.docs) {
      const session = sessionDoc.data() as TrainingSession;
      const studentIds = Array.isArray(session.studentIds) ? session.studentIds : [];
      const remainingStudentIds = studentIds.filter((studentId) => studentId !== id);
      if (remainingStudentIds.length === 0) {
        writes.push({ type: "delete", ref: sessionDoc.ref });
      } else {
        writes.push({
          type: "update",
          ref: sessionDoc.ref,
          studentIds: remainingStudentIds,
          updatedAt: nowIso(),
        });
      }
    }

    const attendanceRefs = new Map<string, DocumentReference>();
    studentAttendanceSnap.docs.forEach((attendanceDoc) => attendanceRefs.set(attendanceDoc.id, attendanceDoc.ref));
    orphanAttendanceSnaps.forEach((attendanceSnap) =>
      attendanceSnap.docs.forEach((attendanceDoc) => attendanceRefs.set(attendanceDoc.id, attendanceDoc.ref))
    );
    attendanceRefs.forEach((attendanceRef) => writes.push({ type: "delete", ref: attendanceRef }));
    writes.push({ type: "delete", ref });

    for (let offset = 0; offset < writes.length; offset += 450) {
      const batch = db.batch();
      writes.slice(offset, offset + 450).forEach((write) => {
        if (write.type === "delete") batch.delete(write.ref);
        else batch.update(write.ref, { studentIds: write.studentIds, updatedAt: write.updatedAt });
      });
      await batch.commit();
    }
    return snap.data() as AcademyEntityMap[E];
  }

  await ref.delete();
  return snap.data() as AcademyEntityMap[E];
}

// ---------------------------------------------------------------
// Konversi pendaftar -> murid
// ---------------------------------------------------------------

/** Memetakan paket pendaftaran ke paket resmi akademi (usia dicatat terpisah di ageCategory). */
export function programFromRegistration(regProgram: string, _age?: number): StudentProgram {
  const norm = (regProgram || "").trim().toLowerCase();
  if (norm.includes("private")) return "Private (1-on-1)";
  return "Reguler 4 Pertemuan";
}

const LEVEL_MAP: Record<string, StudentLevel> = {
  pemula: "Beginner",
  menengah: "Intermediate",
  mahir: "Advanced / Achievement Program",
};

const SESSIONS_BY_PACKAGE: Record<string, number> = { "reguler-4": 4, private: 4 };

export interface ConvertOptions {
  nickname?: string;
}

function parseConvertOptions(body: unknown): ConvertOptions {
  if (body === null || body === undefined) return {};
  if (typeof body !== "object" || Array.isArray(body)) {
    throw new AcademyError(400, "Body permintaan harus berupa objek JSON.");
  }
  const b = body as Record<string, unknown>;
  const unknownKeys = Object.keys(b).filter((k) => k !== "nickname");
  if (unknownKeys.length) throw new AcademyError(400, `Field tidak dikenal: ${unknownKeys.join(", ")}.`);
  const opts: ConvertOptions = {};
  if (b.nickname !== undefined) {
    if (typeof b.nickname !== "string" || b.nickname.trim().length > 50) {
      throw new AcademyError(400, "Nama panggilan maksimal 50 karakter.");
    }
    opts.nickname = b.nickname.trim();
  }
  return opts;
}

/**
 * Konversi satu langkah (transaksi Firestore):
 * 1. Baca pendaftaran; tolak bila tidak ada (404) atau sudah dikonversi (409).
 * 2. Cari wali dengan nomor WhatsApp terstandar yang sama; buat baru bila belum ada.
 * 3. Buat murid (status active) yang terhubung ke wali.
 * 4. Ubah status pendaftaran menjadi "Diterima" + simpan tautan murid/wali.
 */
export async function convertRegistrationToStudent(
  registrationId: string,
  body: unknown
): Promise<ConvertRegistrationResult> {
  const db = requireDb();
  const opts = parseConvertOptions(body);
  const regRef = db.collection("registrations").doc(registrationId);

  return db.runTransaction(async (tx) => {
    const regSnap = await tx.get(regRef);
    if (!regSnap.exists) throw new AcademyError(404, "Data pendaftaran tidak ditemukan.");
    const reg = regSnap.data() as RegistrationRecord & {
      convertedStudentId?: string;
    };
    if (reg.convertedStudentId) {
      throw new AcademyError(
        409,
        `Pendaftaran ini sudah dikonversi menjadi murid (ID murid: ${reg.convertedStudentId}).`
      );
    }
    if (reg.paymentStatus !== "verified") {
      throw new AcademyError(
        400,
        "Pembayaran pendaftar belum diverifikasi Lunas. Silakan verifikasi pembayaran terlebih dahulu di menu Keuangan & Bayar."
      );
    }

    const phone = normalizePhone(reg.parentWhatsapp);
    if (phone.length < 10 || phone.length > 15) {
      throw new AcademyError(400, "Nomor WhatsApp pada pendaftaran tidak valid untuk dibuatkan data wali.");
    }

    const guardianQuery = db
      .collection(ACADEMY_COLLECTIONS.guardians)
      .where("phone", "==", phone)
      .limit(1);
    const guardianSnap = await tx.get(guardianQuery);

    const ts = nowIso();
    let guardian: Guardian;
    let guardianCreated = false;
    const regAny = reg as any;
    const gRelationship = (regAny.guardianRelationship || regAny.relationship || "").trim();
    const gEmail = (regAny.guardianEmail || regAny.email || "").trim();
    const gAddress = (regAny.guardianAddress || regAny.address || "").trim();
    const gEmergency = (regAny.emergencyContact || "").trim();

    if (!guardianSnap.empty) {
      const gDocRef = guardianSnap.docs[0].ref;
      const existingG = guardianSnap.docs[0].data() as Guardian;
      guardian = {
        ...existingG,
        relationship: gRelationship || existingG.relationship || "",
        email: gEmail || existingG.email || "",
        address: gAddress || existingG.address || "",
        emergencyContact: gEmergency || existingG.emergencyContact || "",
        updatedAt: ts,
      };
      tx.update(gDocRef, {
        relationship: guardian.relationship,
        email: guardian.email,
        address: guardian.address,
        emergencyContact: guardian.emergencyContact,
        updatedAt: ts,
      });
    } else {
      const gRef = db.collection(ACADEMY_COLLECTIONS.guardians).doc();
      guardian = {
        id: gRef.id,
        fullName: (reg.parentName || "").trim(),
        phone,
        relationship: gRelationship,
        email: gEmail,
        address: gAddress,
        emergencyContact: gEmergency,
        portalToken: crypto.randomBytes(16).toString("hex"),
        portalEnabled: true,
        notes: `Dibuat otomatis dari pendaftaran ${registrationId}.`,
        createdAt: ts,
        updatedAt: ts,
      };
      tx.set(gRef, guardian);
      guardianCreated = true;
    }

    const age = Number(reg.age) || 0;
    const ageCategory = getAgeCategory(age);
    const sRef = db.collection(ACADEMY_COLLECTIONS.students).doc();
    const sNickname = (opts.nickname || regAny.nickname || "").trim();
    const sGender = reg.gender === "male" || reg.gender === "female" ? reg.gender : "unspecified";
    const sAddress = (regAny.address || gAddress || "").trim();
    const sPreferredPool = (regAny.preferredPool || reg.preferredSchedule || "").trim();

    const student: Student = {
      id: sRef.id,
      fullName: (reg.fullName || "").trim(),
      nickname: sNickname,
      birthDate: reg.birthDate || "",
      age,
      ageCategory,
      gender: sGender,
      address: sAddress,
      preferredPool: sPreferredPool,
      guardianId: guardian.id,
      program: programFromRegistration(reg.program, age),
      level: (() => {
        const regAny = reg as unknown as { skillLevelChoice?: string; jalurKelas?: string };
        const raw = (regAny.jalurKelas || regAny.skillLevelChoice || "").trim().toLowerCase();
        if (!raw || raw === "unsure" || raw.includes("belum")) return "Belum Ditentukan" as any;
        if (raw.includes("advanced") || raw.includes("achievement") || raw === "mahir") return "Advanced / Achievement Program";
        if (raw.includes("intermediate") || raw === "menengah") return "Intermediate";
        if (raw.includes("beginner") || raw === "pemula") return "Beginner";
        return (LEVEL_MAP[reg.swimmingLevel] || "Belum Ditentukan") as any;
      })(),
      status: "active",
      remainingSessions: SESSIONS_BY_PACKAGE[reg.program] ?? 0,
      medicalNotes: (reg.notes || "").trim(),
      sourceRegistrationId: registrationId,
      ...(typeof reg.estimatedPrice === "number" && reg.estimatedPrice > 0 ? { estimatedPrice: reg.estimatedPrice } : {}),
      ...(reg.priceDisplay ? { priceDisplay: String(reg.priceDisplay) } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    tx.set(sRef, student);

    tx.update(regRef, {
      status: REGISTRATION_ACCEPTED_STATUS,
      convertedStudentId: student.id,
      convertedGuardianId: guardian.id,
      convertedAt: ts,
      updatedAt: ts,
    });

    return { registrationId, student, guardian, guardianCreated };
  });
}

// ---------------------------------------------------------------
// Fase 4: Jadwal latihan (trainingSessions) & absensi (attendance)
// ---------------------------------------------------------------

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_PARTICIPANTS = 100;

const sessionsCol = (db: Firestore) => db.collection(SESSION_COLLECTIONS.trainingSessions);
const attendanceCol = (db: Firestore) => db.collection(SESSION_COLLECTIONS.attendance);
const studentsCol = (db: Firestore) => db.collection(ACADEMY_COLLECTIONS.students);

/** ID absensi deterministik: satu dokumen per (sesi, murid) -> idempoten. */
export const attendanceId = (sessionId: string, studentId: string) => `${sessionId}_${studentId}`;

const SESSION_FIELDS = ["title", "date", "startTime", "endTime", "locationId", "coachId", "program", "studentIds", "status", "notes"];

function str(v: unknown, label: string, min: number, max: number): string {
  if (typeof v !== "string") throw new AcademyError(400, `${label} harus berupa teks.`);
  const t = v.trim();
  if (t.length < min) throw new AcademyError(400, min > 0 && t.length === 0 ? `${label} wajib diisi.` : `${label} minimal ${min} karakter.`);
  if (t.length > max) throw new AcademyError(400, `${label} maksimal ${max} karakter.`);
  return t;
}

/** Validasi penuh dokumen jadwal (dipakai saat create & setelah merge pada update). */
function validateSessionDoc(input: Record<string, unknown>): Omit<TrainingSession, "id" | "createdAt" | "updatedAt"> {
  const title = str(input.title, "Judul sesi", 2, 100);
  const date = str(input.date, "Tanggal", 10, 10);
  if (!DATE_RE.test(date) || isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new AcademyError(400, "Tanggal harus berformat YYYY-MM-DD.");
  }
  const startTime = str(input.startTime, "Jam mulai", 5, 5);
  const endTime = str(input.endTime, "Jam selesai", 5, 5);
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) throw new AcademyError(400, "Jam harus berformat HH:mm.");
  if (endTime <= startTime) throw new AcademyError(400, "Jam selesai harus setelah jam mulai.");
  const locationId = str(input.locationId, "Lokasi kolam", 1, 128);
  const coachId = str(input.coachId, "Pelatih", 1, 128);
  const program = str(input.program, "Program", 1, 20);
  if (!(SESSION_PROGRAMS as readonly string[]).includes(program)) {
    throw new AcademyError(400, `Program harus salah satu dari: ${SESSION_PROGRAMS.join(", ")}.`);
  }
  const status = input.status === undefined ? "pending_guardian" : str(input.status, "Status sesi", 1, 20);
  if (!(SESSION_STATUSES as readonly string[]).includes(status)) {
    throw new AcademyError(400, `Status sesi harus salah satu dari: ${SESSION_STATUSES.join(", ")}.`);
  }
  const notes = input.notes === undefined || input.notes === null ? "" : str(input.notes, "Catatan", 0, 1000);
  const rawIds = input.studentIds === undefined ? [] : input.studentIds;
  if (!Array.isArray(rawIds) || rawIds.some((x) => typeof x !== "string" || !x.trim() || x.length > 128)) {
    throw new AcademyError(400, "Daftar peserta (studentIds) harus berupa array ID murid.");
  }
  const studentIds = Array.from(new Set(rawIds.map((x: string) => x.trim())));
  const maxAllowed = program.toLowerCase().includes("private") ? 1 : program.toLowerCase().includes("reguler") ? 4 : MAX_PARTICIPANTS;
  if (studentIds.length > maxAllowed) throw new AcademyError(400, `Peserta maksimal ${maxAllowed} murid untuk program ${program}.`);
  return {
    title, date, startTime, endTime, locationId, coachId,
    program: program as TrainingSession["program"],
    studentIds,
    status: status as TrainingSession["status"],
    notes,
  };
}

async function assertRefsExist(db: Firestore, data: { locationId?: string; coachId?: string; studentIds?: string[] }) {
  if (data.locationId) {
    const l = await db.collection(ACADEMY_COLLECTIONS.locations).doc(data.locationId).get();
    if (!l.exists) throw new AcademyError(400, "Lokasi kolam tidak ditemukan.");
  }
  if (data.coachId) {
    const c = await db.collection(ACADEMY_COLLECTIONS.coaches).doc(data.coachId).get();
    if (!c.exists) throw new AcademyError(400, "Pelatih tidak ditemukan.");
  }
  if (data.studentIds && data.studentIds.length) {
    const snaps = await db.getAll(...data.studentIds.map((id) => studentsCol(db).doc(id)));
    const missing = snaps.filter((x) => !x.exists).map((x) => x.id);
    if (missing.length) throw new AcademyError(400, `Murid tidak ditemukan: ${missing.join(", ")}.`);
  }
}

const UNPAID_SCHEDULE_ERROR =
  "Pembayaran paket murid belum diverifikasi Lunas. Silakan lunasi terlebih dahulu di menu Keuangan & Bayar sebelum membuat jadwal latihan.";

async function getActiveRegistrationForStudent(
  db: Firestore,
  student: Student
): Promise<Record<string, unknown> | null> {
  const activeRegistrationId = student.activeRegistrationId;
  if (activeRegistrationId) {
    const activeRegistration = await db.collection("registrations").doc(activeRegistrationId).get();
    if (activeRegistration.exists) return activeRegistration.data() as Record<string, unknown>;
  }

  const registrations = await db
    .collection("registrations")
    .where("studentId", "==", student.id)
    .get();
  const latest = registrations.docs
    .map((doc) => doc.data() as Record<string, unknown>)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))[0];
  if (latest) return latest;

  if (student.sourceRegistrationId) {
    const sourceRegistration = await db.collection("registrations").doc(student.sourceRegistrationId).get();
    if (sourceRegistration.exists) return sourceRegistration.data() as Record<string, unknown>;
  }
  return null;
}

async function assertStudentsEligibleForSchedule(db: Firestore, studentIds: string[]) {
  for (const studentId of studentIds) {
    const studentSnap = await studentsCol(db).doc(studentId).get();
    if (!studentSnap.exists) {
      throw new AcademyError(400, `Murid tidak ditemukan: ${studentId}.`);
    }

    const student = studentSnap.data() as Student;
    const registration = await getActiveRegistrationForStudent(db, student);
    if (
      Number(student.remainingSessions || 0) <= 0 ||
      registration?.paymentStatus !== "verified"
    ) {
      throw new AcademyError(400, UNPAID_SCHEDULE_ERROR);
    }
  }
}

function rejectUnknownSessionFields(body: Record<string, unknown>) {
  const unknown = Object.keys(body).filter((k) => !SESSION_FIELDS.includes(k));
  if (unknown.length) throw new AcademyError(400, `Field tidak dikenal atau tidak dapat diubah: ${unknown.join(", ")}.`);
}

function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AcademyError(400, "Body permintaan harus berupa objek JSON.");
  }
  return body as Record<string, unknown>;
}

export function parseSessionFilters(params: URLSearchParams) {
  const status = params.get("status") || undefined;
  if (status && !(SESSION_STATUSES as readonly string[]).includes(status)) throw new AcademyError(400, "Filter status tidak valid.");
  const out: { status?: string; date?: string; from?: string; to?: string } = { status };
  for (const k of ["date", "from", "to"] as const) {
    const v = params.get(k);
    if (v) {
      if (!DATE_RE.test(v)) throw new AcademyError(400, `Filter ${k} harus berformat YYYY-MM-DD.`);
      out[k] = v;
    }
  }
  return out;
}

/**
 * Daftar jadwal, urut tanggal terbaru. Filter Firestore: `status` (indeks status+date) ATAU
 * `date`; rentang `from`/`to` diterapkan di server.
 */
export async function listSessions(filters: ReturnType<typeof parseSessionFilters>, limit = 500): Promise<TrainingSession[]> {
  const db = requireDb();
  let q: Query = sessionsCol(db);
  if (filters.date) q = q.where("date", "==", filters.date);
  else if (filters.status) q = q.where("status", "==", filters.status);
  const snap = await q.orderBy("date", "desc").limit(limit).get();
  return snap.docs
    .map((d) => normalizeTrainingSession({ ...d.data(), id: d.id }))
    .filter((s) =>
      (!filters.status || s.status === filters.status) &&
      (!filters.from || s.date >= filters.from) &&
      (!filters.to || s.date <= filters.to)
    )
    .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : b.date.localeCompare(a.date)));
}

export async function createSession(body: unknown): Promise<TrainingSession> {
  const db = requireDb();
  const input = asObject(body);
  rejectUnknownSessionFields(input);
  const data = validateSessionDoc(input);
  await assertRefsExist(db, data);
  await assertStudentsEligibleForSchedule(db, data.studentIds);
  if (data.coachId) {
    const sameDateSnap = await sessionsCol(db).where("date", "==", data.date).get();
    const hasCoachConflict = sameDateSnap.docs.some((d) => {
      const s = normalizeTrainingSession({ ...d.data(), id: d.id });
      return (s.status === "scheduled" || s.status === "pending_guardian") && s.coachId === data.coachId && data.startTime < s.endTime && data.endTime > s.startTime;
    });
    if (hasCoachConflict) throw new AcademyError(409, "Jadwal bentrok! Pelatih tersebut sudah memiliki sesi latihan pada tanggal dan jam yang dipilih.");
  }
  const ref = sessionsCol(db).doc();
  const isRegulerSession = String(data.program || "").toLowerCase().includes("reguler");
  const finalStatus = isRegulerSession && data.status === "pending_guardian" ? "scheduled" : data.status;
  const ts = nowIso();
  const sessionStudents = await Promise.all(
    data.studentIds.map((studentId) => studentsCol(db).doc(studentId).get())
  );
  const studentRegistrationIds = sessionStudents.map((studentSnap) => {
    const student = studentSnap.exists
      ? normalizeAcademyEntity("students", { ...studentSnap.data(), id: studentSnap.id })
      : null;
    return student?.activeCycleRegistrationId || student?.activeRegistrationId || "";
  });
  const sharedRegistrationId =
    studentRegistrationIds.length > 0 &&
    Boolean(studentRegistrationIds[0]) &&
    studentRegistrationIds.every((registrationId) => registrationId === studentRegistrationIds[0])
      ? studentRegistrationIds[0]
      : "";
  const session: TrainingSession = {
    ...data,
    status: finalStatus,
    registrationId: sharedRegistrationId,
    id: ref.id,
    createdAt: ts,
    updatedAt: ts,
  };
  if (finalStatus === "scheduled" && data.studentIds.length > 0) {
    const stuRefs = data.studentIds.map((sid) => studentsCol(db).doc(sid));
    await db.runTransaction(async (tx) => {
      const stuSnaps = await tx.getAll(...stuRefs);
      stuSnaps.forEach((stuSnap, idx) => {
        if (!stuSnap.exists) throw new AcademyError(400, "Data murid tidak ditemukan.");
        const sObj = normalizeAcademyEntity("students", { ...stuSnap.data(), id: stuSnap.id });
        const rem = Number(sObj.remainingSessions) || 0;
        if (rem <= 0) throw new AcademyError(400, `Kuota sesi latihan ${sObj.fullName} sudah habis (0 sesi tersisa).`);
        tx.update(stuRefs[idx], { remainingSessions: Math.max(0, rem - 1), updatedAt: ts });
      });
      tx.set(ref, session);
    });
    return session;
  }
  await ref.set(session);
  return session;
}

/** Refund kuota untuk absensi yang sudah memotong, lalu hapus dokumen absensinya (dalam transaksi). */
async function refundAndDeleteAttendance(
  tx: Transaction,
  db: Firestore,
  sessionId: string,
  studentIds: string[],
  reason: SessionBalanceChange["reason"]
): Promise<SessionBalanceChange[]> {
  if (!studentIds.length) return [];
  const attRefs = studentIds.map((id) => attendanceCol(db).doc(attendanceId(sessionId, id)));
  const stuRefs = studentIds.map((id) => studentsCol(db).doc(id));
  const snaps = await tx.getAll(...attRefs, ...stuRefs);
  const attSnaps = snaps.slice(0, studentIds.length);
  const stuSnaps = snaps.slice(studentIds.length);
  const changes: SessionBalanceChange[] = [];
  const ts = nowIso();
  attSnaps.forEach((a, i) => {
    if (!a.exists) return;
    const att = a.data() as AttendanceRecord;
    const stu = stuSnaps[i];
    if (att.sessionDeducted && stu.exists) {
      const from = Number((stu.data() as Student).remainingSessions) || 0;
      const to = Math.min(500, from + 1);
      tx.update(stuRefs[i], { remainingSessions: to, updatedAt: ts });
      changes.push({ studentId: studentIds[i], from, to, reason });
    }
    tx.delete(attRefs[i]);
  });
  return changes;
}

export async function updateSession(
  id: string,
  body: unknown
): Promise<{ before: TrainingSession; after: TrainingSession; balanceChanges: SessionBalanceChange[] }> {
  const db = requireDb();
  const input = asObject(body);
  rejectUnknownSessionFields(input);
  if (Object.keys(input).length === 0) throw new AcademyError(400, "Tidak ada field yang diperbarui.");
  const ref = sessionsCol(db).doc(id);
  const first = await ref.get();
  if (!first.exists) throw new AcademyError(404, "Jadwal tidak ditemukan.");
  const current = normalizeTrainingSession({ ...first.data(), id: first.id });
  const merged = validateSessionDoc({ ...current, ...input });

  // Validasi referensi hanya untuk nilai yang berubah / peserta yang baru ditambahkan
  const added = merged.studentIds.filter((x) => !current.studentIds.includes(x));
  await assertRefsExist(db, {
    locationId: merged.locationId !== current.locationId ? merged.locationId : undefined,
    coachId: merged.coachId !== current.coachId ? merged.coachId : undefined,
    studentIds: added,
  });

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new AcademyError(404, "Jadwal tidak ditemukan.");
    const before = normalizeTrainingSession({ ...snap.data(), id: snap.id });
    const removed = before.studentIds.filter((x) => !merged.studentIds.includes(x));
    const sessionAttendance = merged.status === "cancelled" && before.status !== "cancelled"
      ? await tx.get(attendanceCol(db).where("sessionId", "==", id))
      : null;

    if (merged.status === "cancelled" && before.status !== "cancelled") {
      if (sessionAttendance?.docs.some((attendanceDoc) => (attendanceDoc.data() as AttendanceRecord).sessionDeducted)) {
        throw new AcademyError(
          409,
          "Sesi tidak dapat dibatalkan karena absensinya sudah memotong kuota murid. Koreksi absensi ke Izin/Alpha terlebih dahulu."
        );
      }
    }

    if (merged.coachId && (merged.status === "scheduled" || merged.status === "pending_guardian")) {
      const sameDateSnap = await tx.get(sessionsCol(db).where("date", "==", merged.date));
      const hasCoachConflict = sameDateSnap.docs.some((d) => {
        if (d.id === id) return false;
        const s = normalizeTrainingSession({ ...d.data(), id: d.id });
        return (s.status === "scheduled" || s.status === "pending_guardian") && s.coachId === merged.coachId && merged.startTime < s.endTime && merged.endTime > s.startTime;
      });
      if (hasCoachConflict) throw new AcademyError(409, "Jadwal bentrok! Pelatih tersebut sudah memiliki sesi latihan pada tanggal dan jam yang dipilih.");
    }
    const isCancelling = merged.status === "cancelled" && before.status !== "cancelled";
    const balanceChanges = await refundAndDeleteAttendance(
      tx,
      db,
      id,
      isCancelling ? before.studentIds : removed,
      isCancelling ? "session.deleted" : "session.participant_removed"
    );
    if (sessionAttendance) {
      const trackedIds = new Set(before.studentIds.map((studentId) => attendanceId(id, studentId)));
      sessionAttendance.docs.forEach((attendanceDoc) => {
        if (!trackedIds.has(attendanceDoc.id)) tx.delete(attendanceDoc.ref);
      });
    }
    const alreadyRefunded = new Set(balanceChanges.map((b) => b.studentId));
    const scheduledToRefund = before.status === "scheduled" ? (isCancelling ? before.studentIds : removed).filter((sid) => !alreadyRefunded.has(sid)) : [];
    if (scheduledToRefund.length > 0) {
      const refStus = scheduledToRefund.map((sid) => studentsCol(db).doc(sid));
      const refSnaps = await tx.getAll(...refStus);
      refSnaps.forEach((stSnap, idx) => {
        if (!stSnap.exists) return;
        const from = Number((stSnap.data() as Student).remainingSessions) || 0;
        const to = Math.min(4, from + 1);
        tx.update(refStus[idx], { remainingSessions: to, updatedAt: nowIso() });
        balanceChanges.push({ studentId: scheduledToRefund[idx], from, to, reason: isCancelling ? "session.deleted" : "session.participant_removed" });
      });
    }
    if (merged.status === "scheduled" && added.length > 0) {
      const addStus = added.map((sid) => studentsCol(db).doc(sid));
      const addSnaps = await tx.getAll(...addStus);
      addSnaps.forEach((stSnap, idx) => {
        if (!stSnap.exists) throw new AcademyError(400, "Murid tidak ditemukan.");
        const from = Number((stSnap.data() as Student).remainingSessions) || 0;
        if (from <= 0) throw new AcademyError(400, "Kuota sesi latihan murid sudah habis (0 sesi tersisa).");
        const to = Math.max(0, from - 1);
        tx.update(addStus[idx], { remainingSessions: to, updatedAt: nowIso() });
        balanceChanges.push({ studentId: added[idx], from, to, reason: "session.participant_added" });
      });
    }
    const after: TrainingSession = { ...before, ...merged, id, createdAt: before.createdAt, updatedAt: nowIso() };
    tx.set(ref, after);
    return { before, after, balanceChanges };
  });
}

export async function deleteSession(id: string): Promise<{ session: TrainingSession; balanceChanges: SessionBalanceChange[] }> {
  const db = requireDb();
  const ref = sessionsCol(db).doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new AcademyError(404, "Jadwal tidak ditemukan.");
    const session = normalizeTrainingSession({ ...snap.data(), id: snap.id });
    const sessionAttendance = await tx.get(attendanceCol(db).where("sessionId", "==", id));
    const balanceChanges = await refundAndDeleteAttendance(tx, db, id, session.studentIds, "session.deleted");
    if (session.status === "scheduled") {
      const alreadyRefunded = new Set(balanceChanges.map((b) => b.studentId));
      const toRestore = session.studentIds.filter((sid) => !alreadyRefunded.has(sid));
      if (toRestore.length > 0) {
        const stRefs = toRestore.map((sid) => studentsCol(db).doc(sid));
        const stSnaps = await tx.getAll(...stRefs);
        stSnaps.forEach((stSnap, idx) => {
          if (!stSnap.exists) return;
          const from = Number((stSnap.data() as Student).remainingSessions) || 0;
          const to = Math.min(4, from + 1);
          tx.update(stRefs[idx], { remainingSessions: to, updatedAt: nowIso() });
          balanceChanges.push({ studentId: toRestore[idx], from, to, reason: "session.deleted" });
        });
      }
    }
    const trackedIds = new Set(session.studentIds.map((studentId) => attendanceId(id, studentId)));
    sessionAttendance.docs.forEach((attendanceDoc) => {
      if (!trackedIds.has(attendanceDoc.id)) tx.delete(attendanceDoc.ref);
    });
    tx.delete(ref);
    return { session, balanceChanges };
  });
}

export async function listAttendance(sessionId: string): Promise<{ session: TrainingSession; attendance: AttendanceRecord[] }> {
  const db = requireDb();
  const snap = await sessionsCol(db).doc(sessionId).get();
  if (!snap.exists) throw new AcademyError(404, "Jadwal tidak ditemukan.");
  const att = await attendanceCol(db).where("sessionId", "==", sessionId).get();
  return {
    session: normalizeTrainingSession({ ...snap.data(), id: snap.id }),
    attendance: att.docs.map((d) => ({ ...d.data(), id: d.id }) as AttendanceRecord),
  };
}

/**
 * Simpan absensi seluruh/sebagian peserta satu sesi dalam satu transaksi (idempoten):
 * - berubah menjadi `present` & belum dipotong -> kuota âˆ’1 (min 0), `sessionDeducted = true`
 *   (bila kuota sudah 0 tidak dipotong; dilaporkan di `quotaExhausted`)
 * - dikoreksi dari hadir ke `excused`/`absent` & sudah dipotong -> kuota +1, `sessionDeducted = false`
 * - status sama dengan sebelumnya -> kuota tidak berubah (simpan ulang aman)
 * Jadwal `scheduled` otomatis menjadi `completed`.
 */
export async function saveAttendance(sessionId: string, body: unknown, actorEmail: string): Promise<SaveAttendanceResult> {
  const db = requireDb();
  const input = asObject(body);
  const records = input.records;
  if (!Array.isArray(records) || records.length === 0) {
    throw new AcademyError(400, "Isi `records` berupa array { studentId, status, notes? } minimal 1 murid.");
  }
  if (records.length > MAX_PARTICIPANTS) throw new AcademyError(400, "Terlalu banyak data absensi.");
  const parsed = records.map((r: unknown) => {
    const o = asObject(r);
    const studentId = str(o.studentId, "ID murid", 1, 128);
    const status = str(o.status, "Status absensi", 1, 20);
    if (!(ATTENDANCE_STATUSES as readonly string[]).includes(status)) {
      throw new AcademyError(400, `Status absensi harus salah satu dari: ${ATTENDANCE_STATUSES.join(", ")}.`);
    }
    const notes = o.notes === undefined || o.notes === null ? "" : str(o.notes, "Catatan absensi", 0, 300);
    return { studentId, status: status as AttendanceStatus, notes };
  });
  const ids = parsed.map((p) => p.studentId);
  if (new Set(ids).size !== ids.length) throw new AcademyError(400, "Data absensi berisi murid ganda.");

  const sessionRef = sessionsCol(db).doc(sessionId);
  return db.runTransaction(async (tx) => {
    const sSnap = await tx.get(sessionRef);
    if (!sSnap.exists) throw new AcademyError(404, "Jadwal tidak ditemukan.");
    const session = normalizeTrainingSession({ ...sSnap.data(), id: sSnap.id });
    if (session.status === "cancelled") throw new AcademyError(409, "Sesi ini dibatalkan; absensi tidak dapat diisi.");
    const notParticipant = ids.filter((x) => !session.studentIds.includes(x));
    if (notParticipant.length) throw new AcademyError(400, `Murid bukan peserta sesi ini: ${notParticipant.join(", ")}.`);

    const attRefs: DocumentReference[] = ids.map((x) => attendanceCol(db).doc(attendanceId(sessionId, x)));
    const stuRefs: DocumentReference[] = ids.map((x) => studentsCol(db).doc(x));
    const snaps = await tx.getAll(...attRefs, ...stuRefs);
    const attSnaps = snaps.slice(0, ids.length);
    const stuSnaps = snaps.slice(ids.length);

    const ts = nowIso();
    const attendance: AttendanceRecord[] = [];
    const balanceChanges: SessionBalanceChange[] = [];
    const quotaExhausted: string[] = [];

    let hadirCount = 0;
    let izinCount = 0;
    let alphaCount = 0;
    let deductedCount = 0;
    let refundedCount = 0;
    const lowOrZeroQuotaStudents: string[] = [];

    parsed.forEach((p, i) => {
      const prev = attSnaps[i].exists ? (attSnaps[i].data() as AttendanceRecord) : null;
      const stu = stuSnaps[i];
      let wasDeducted = prev?.sessionDeducted === true;
      const currentRemaining = stu.exists ? Number((stu.data() as Student).remainingSessions) || 0 : 0;

      const isHadir = p.status === "hadir" || p.status === "present";
      const isAlpha = p.status === "alpha" || p.status === "absent";
      const isIzin = p.status === "izin" || p.status === "excused";

      if (isHadir) hadirCount++;
      else if (isIzin) izinCount++;
      else if (isAlpha) alphaCount++;

      const shouldDeductNow = false;
      let deducted = wasDeducted;

      // Kasus A: !wasDeducted && shouldDeductNow
      if (!wasDeducted && shouldDeductNow) {
        if (!stu.exists) throw new AcademyError(400, `Murid ${p.studentId} sudah tidak ada.`);
        if (currentRemaining > 0) {
          const to = Math.max(0, currentRemaining - 1);
          tx.update(stuRefs[i], { remainingSessions: to, updatedAt: ts });
          balanceChanges.push({ studentId: p.studentId, from: currentRemaining, to, reason: "attendance.present" });
          deducted = true;
          deductedCount++;
          if (to <= 1) lowOrZeroQuotaStudents.push(p.studentId);
        } else {
          quotaExhausted.push(p.studentId);
          lowOrZeroQuotaStudents.push(p.studentId);
          deducted = false;
        }
      } 
      // Kasus B: wasDeducted && !shouldDeductNow (e.g. changed to "izin" / "excused")
      else if (wasDeducted && !shouldDeductNow) {
        if (stu.exists) {
          const to = Math.min(500, currentRemaining + 1);
          tx.update(stuRefs[i], { remainingSessions: to, updatedAt: ts });
          balanceChanges.push({ studentId: p.studentId, from: currentRemaining, to, reason: "attendance.corrected" });
          refundedCount++;
          if (to <= 1) lowOrZeroQuotaStudents.push(p.studentId);
        }
        deducted = false;
      } 
      // Kasus C: wasDeducted === shouldDeductNow
      else {
        if (stu.exists && currentRemaining <= 1) {
          lowOrZeroQuotaStudents.push(p.studentId);
        }
      }

      const rec: AttendanceRecord = {
        id: attRefs[i].id,
        createdAt: prev?.createdAt || ts,
        registrationId: prev?.registrationId || (
          stu.exists
            ? String(
                (stu.data() as Student).activeCycleRegistrationId ||
                (stu.data() as Student).activeRegistrationId ||
                ""
              )
            : ""
        ),
        sessionId,
        studentId: p.studentId,
        status: p.status,
        sessionDeducted: deducted,
        notes: p.notes,
        recordedBy: (actorEmail || "unknown").toLowerCase(),
        updatedAt: ts,
      };
      tx.set(attRefs[i], rec);
      attendance.push(rec);
    });

    const sessionStatus = session.status === "scheduled" ? "completed" : session.status;
    tx.update(sessionRef, { status: sessionStatus, updatedAt: ts });
    return {
      sessionId,
      sessionStatus,
      attendance,
      balanceChanges,
      quotaExhausted,
      hadirCount,
      izinCount,
      alphaCount,
      deductedCount,
      refundedCount,
      lowOrZeroQuotaStudents: Array.from(new Set(lowOrZeroQuotaStudents)),
    };
  });
}

export const recordSessionAttendance = saveAttendance;

// ---------------------------------------------------------------
// Fase 5: Laporan Perkembangan Anak (Progress Reports)
// ---------------------------------------------------------------

export interface ProgressReportFilters {
  studentId?: string;
  sessionId?: string;
}

export async function listProgressReports(filters: ProgressReportFilters): Promise<ProgressReport[]> {
  const db = requireDb();
  let q: Query = db.collection(SESSION_COLLECTIONS.progressReports);
  if (filters.studentId) {
    q = q.where("studentId", "==", filters.studentId);
  } else if (filters.sessionId) {
    q = q.where("sessionId", "==", filters.sessionId);
  }
  const snap = await q.get();
  const list = snap.docs.map((d) => normalizeProgressReport({ id: d.id, ...d.data() }));
  return list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

async function buildStudentCompletedSessions(db: Firestore, studentId: string) {
  const studentSnap = await db.collection(ACADEMY_COLLECTIONS.students).doc(studentId).get();
  const student = studentSnap.exists ? (studentSnap.data() as Student) : null;

  const sessionsSnap = await db.collection(SESSION_COLLECTIONS.trainingSessions)
    .where("studentIds", "array-contains", studentId)
    .get();
  const allSessions = sessionsSnap.docs.map(d => ({ id: d.id, ...d.data() } as TrainingSession));
  const completedSessions = allSessions
    .filter(s => s.status === "completed")
    .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));

  const coachIds = Array.from(new Set(completedSessions.map(s => s.coachId).filter(Boolean)));
  const locationIds = Array.from(new Set(completedSessions.map(s => s.locationId).filter(Boolean)));

  const coachMap = new Map<string, string>();
  if (coachIds.length > 0) {
    const coachSnaps = await db.getAll(...coachIds.map(id => db.collection(ACADEMY_COLLECTIONS.coaches).doc(id)));
    coachSnaps.forEach(cs => {
      if (cs.exists) coachMap.set(cs.id, (cs.data() as Coach).fullName);
    });
  }

  const locationMap = new Map<string, string>();
  if (locationIds.length > 0) {
    const locSnaps = await db.getAll(...locationIds.map(id => db.collection(ACADEMY_COLLECTIONS.locations).doc(id)));
    locSnaps.forEach(ls => {
      if (ls.exists) locationMap.set(ls.id, (ls.data() as AcademyLocation).name);
    });
  }

  const sessionsIncluded = completedSessions.map((s, idx) => ({
    sessionNumber: idx + 1,
    sessionId: s.id,
    date: s.date,
    startTime: s.startTime,
    endTime: s.endTime,
    locationName: locationMap.get(s.locationId) || "Kolam Renang",
    coachName: coachMap.get(s.coachId) || "Fahd Maulana Malik Akbar",
  }));

  return { student, allSessions, completedSessions, sessionsIncluded, coveredSessionCount: completedSessions.length };
}

export async function saveProgressReport(body: unknown): Promise<ProgressReport> {
  const db = requireDb();
  const input = asObject(body);
  const sessionId = str(input.sessionId, "ID sesi", 1, 128);
  const studentId = str(input.studentId, "ID murid", 1, 128);
  const coachId = str(input.coachId, "ID pelatih", 1, 128);
  const sessionDate = str(input.sessionDate || "", "Tanggal sesi", 0, 10);
  const focusSkill = str(input.focusSkill, "Fokus latihan", 2, 200);
  const levelNote = str(input.levelNote || "Beginner", "Catatan level", 0, 100);
  const coachFeedback = str(input.coachFeedback || "", "Feedback pelatih", 0, 1000);
  const parentSummary = str(input.parentSummary || "", "Catatan untuk orang tua", 0, 1000);
  
  let reportPdfUrl = "";
  if (input.reportPdfUrl !== undefined && input.reportPdfUrl !== null) {
    const trimmed = String(input.reportPdfUrl).trim();
    if (trimmed) {
      reportPdfUrl = str(trimmed, "Link PDF Rapor", 0, 500);
    }
  }

  const id = `${sessionId}_${studentId}`;
  const ref = db.collection(SESSION_COLLECTIONS.progressReports).doc(id);
  const snap = await ref.get();
  const ts = nowIso();

  const { student, allSessions, sessionsIncluded, coveredSessionCount } = await buildStudentCompletedSessions(db, studentId);

  if (!snap.exists) {
    if (student) {
      const remaining = Number(student.remainingSessions) || 0;
      if (remaining > 0) {
        throw new AcademyError(409, `Laporan belum dapat dibuat karena murid masih memiliki sisa kuota (${remaining} sesi).`);
      }
    }
    const hasOpenSessions = allSessions.some(
      s => s.status === "scheduled" || s.status === "pending_guardian"
    );
    if (hasOpenSessions) {
      throw new AcademyError(409, "Laporan belum dapat dibuat karena masih ada sesi latihan yang terjadwal atau menunggu konfirmasi wali.");
    }

    const existingReportsSnap = await db.collection(SESSION_COLLECTIONS.progressReports)
      .where("studentId", "==", studentId)
      .get();
    const existingReports = existingReportsSnap.docs.map(d => d.data() as ProgressReport);
    if (existingReports.length > 0) {
      const maxCovered = Math.max(...existingReports.map(r => r.coveredSessionCount || (r.sessionsIncluded ? r.sessionsIncluded.length : 1)));
      if (coveredSessionCount <= maxCovered) {
        throw new AcademyError(409, `Laporan untuk paket sesi ini sudah dibuat sebelumnya. Belum ada penambahan sesi baru yang selesai dijalankan (Completed: ${coveredSessionCount}, Covered sebelumnya: ${maxCovered}).`);
      }
    }
  }

  const reportRegistrationId = snap.exists
    ? (snap.data() as ProgressReport).registrationId
    : student?.activeCycleRegistrationId || student?.activeRegistrationId;
  const data: ProgressReport = {
    id,
    sessionId,
    studentId,
    registrationId: reportRegistrationId || "",
    coachId,
    sessionDate: sessionDate || ts.slice(0, 10),
    focusSkill,
    levelNote,
    coachFeedback,
    parentSummary,
    ...(reportPdfUrl ? { reportPdfUrl } : {}),
    sessionsIncluded,
    coveredSessionCount,
    createdAt: snap.exists ? (snap.data() as ProgressReport).createdAt || ts : ts,
    updatedAt: ts,
  } as ProgressReport;

  await ref.set(data, { merge: true });
  return data;
}

export async function updateProgressReport(id: string, body: unknown): Promise<ProgressReport> {
  const db = requireDb();
  const ref = db.collection(SESSION_COLLECTIONS.progressReports).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AcademyError(404, "Laporan perkembangan tidak ditemukan.");
  }
  const existing = snap.data() as ProgressReport;
  const input = asObject(body);
  const sessionId = str(input.sessionId !== undefined ? input.sessionId : existing.sessionId, "ID sesi", 1, 128);
  const studentId = str(input.studentId !== undefined ? input.studentId : existing.studentId, "ID murid", 1, 128);
  const coachId = str(input.coachId !== undefined ? input.coachId : existing.coachId, "ID pelatih", 1, 128);
  const sessionDate = str(input.sessionDate !== undefined ? input.sessionDate : existing.sessionDate, "Tanggal sesi", 0, 10);
  const focusSkill = str(input.focusSkill !== undefined ? input.focusSkill : existing.focusSkill, "Fokus latihan", 2, 200);
  const levelNote = str(input.levelNote !== undefined ? input.levelNote : existing.levelNote, "Catatan level", 0, 100);
  const coachFeedback = str(input.coachFeedback !== undefined ? input.coachFeedback : existing.coachFeedback, "Feedback pelatih", 0, 1000);
  const parentSummary = str(input.parentSummary !== undefined ? input.parentSummary : existing.parentSummary, "Catatan untuk orang tua", 0, 1000);

  let reportPdfUrl = existing.reportPdfUrl || "";
  if (input.reportPdfUrl !== undefined) {
    if (input.reportPdfUrl === null || String(input.reportPdfUrl).trim() === "") {
      reportPdfUrl = "";
    } else {
      reportPdfUrl = str(input.reportPdfUrl, "Link PDF Rapor", 0, 500);
    }
  }

  const built = await buildStudentCompletedSessions(db, studentId);
  const ts = nowIso();
  const updated: ProgressReport = {
    ...existing,
    sessionId,
    studentId,
    coachId,
    sessionDate: sessionDate || existing.sessionDate || ts.slice(0, 10),
    focusSkill,
    levelNote,
    coachFeedback,
    parentSummary,
    ...(reportPdfUrl ? { reportPdfUrl } : {}),
    sessionsIncluded: built.sessionsIncluded,
    coveredSessionCount: built.coveredSessionCount,
    updatedAt: ts,
  } as ProgressReport;

  await ref.set(updated, { merge: true });
  return updated;
}

export async function getProgressReportDetail(reportId: string): Promise<{
  report: ProgressReport;
  student: Student | null;
  guardian: Guardian | null;
  coach: Coach | null;
} | null> {
  const db = requireDb();
  const repSnap = await db.collection(SESSION_COLLECTIONS.progressReports).doc(reportId).get();
  if (!repSnap.exists) return null;
  const report = { id: repSnap.id, ...repSnap.data() } as ProgressReport;

  let student: Student | null = null;
  let guardian: Guardian | null = null;
  let coach: Coach | null = null;

  if (report.studentId) {
    const sSnap = await db.collection(ACADEMY_COLLECTIONS.students).doc(report.studentId).get();
    if (sSnap.exists) student = { id: sSnap.id, ...sSnap.data() } as Student;
  }
  if (student && student.guardianId) {
    const gSnap = await db.collection(ACADEMY_COLLECTIONS.guardians).doc(student.guardianId).get();
    if (gSnap.exists) guardian = { id: gSnap.id, ...gSnap.data() } as Guardian;
  }
  if (report.coachId) {
    const cSnap = await db.collection(ACADEMY_COLLECTIONS.coaches).doc(report.coachId).get();
    if (cSnap.exists) coach = { id: cSnap.id, ...cSnap.data() } as Coach;
  }

  if (report.studentId && (!report.sessionsIncluded || !report.coveredSessionCount)) {
    const built = await buildStudentCompletedSessions(db, report.studentId);
    report.sessionsIncluded = built.sessionsIncluded;
    report.coveredSessionCount = built.coveredSessionCount;
  }

  return { report, student, guardian, coach };
}

export async function deleteProgressReport(id: string): Promise<ProgressReport> {
  const db = requireDb();
  const ref = db.collection(SESSION_COLLECTIONS.progressReports).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AcademyError(404, "Laporan perkembangan tidak ditemukan.");
  }
  const data = snap.data() as ProgressReport;
  await ref.delete();
  return data;
}


// ---------------------------------------------------------------
// Fase 6: Parent Portal (Dasbor Orang Tua)
// ---------------------------------------------------------------

export function maskPhone(phone: string): string {
  const digits = (phone || "").replace(/[^0-9]/g, "");
  let national = digits;
  if (national.startsWith("62")) national = "0" + national.slice(2);
  if (national.length <= 6) return national;
  const start = national.slice(0, 4);
  const end = national.slice(-4);
  return `${start}****${end}`;
}
async function findGuardianDocByPortalToken(db: Firestore, portalToken: string) {
  const trimmed = portalToken.trim();
  const primarySnap = await db
    .collection(ACADEMY_COLLECTIONS.guardians)
    .where("portalToken", "==", trimmed)
    .limit(1)
    .get();
  if (!primarySnap.empty) {
    return primarySnap.docs[0];
  }

  const preservedSnap = await db
    .collection(ACADEMY_COLLECTIONS.guardians)
    .where("portalTokens", "array-contains", trimmed)
    .limit(1)
    .get();
  if (!preservedSnap.empty) {
    return preservedSnap.docs[0];
  }

  return null;
}

export async function issueNewGuardianPortalTokenPreservingOld(
  guardianId: string,
  nextCycle?: {
    studentId: string;
    registrationId: string;
    cycleStartedAt: string;
    remainingSessions: number;
    program: string;
  }
): Promise<{ portalToken: string; portalTokens: string[]; portalEnabled: boolean }> {
  const db = requireDb();
  const ref = db.collection(ACADEMY_COLLECTIONS.guardians).doc(guardianId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AcademyError(404, "Data wali tidak ditemukan.");
  }
  const data = normalizeAcademyEntity("guardians", { ...snap.data(), id: snap.id });
  const existingList = Array.isArray(data.portalTokens)
    ? data.portalTokens.filter((t) => typeof t === "string" && t.trim().length > 0)
    : [];
  if (data.portalToken && data.portalToken.trim() && !existingList.includes(data.portalToken.trim())) {
    existingList.push(data.portalToken.trim());
  }

  const ts = nowIso();
  const studentsSnap = await db
    .collection(ACADEMY_COLLECTIONS.students)
    .where("guardianId", "==", guardianId)
    .get();
  const currentStudentCycles: NonNullable<Guardian["portalTokenCycles"]>[string]["studentCycles"] = {};
  for (const studentDoc of studentsSnap.docs) {
    const student = normalizeAcademyEntity("students", { ...studentDoc.data(), id: studentDoc.id });
    const registrationId =
      student.activeCycleRegistrationId ||
      student.activeRegistrationId ||
      student.sourceRegistrationId ||
      "";
    let cycleStartedAt = student.cycleStartedAt || "";
    if (!cycleStartedAt && registrationId) {
      const registrationDoc = await db.collection("registrations").doc(registrationId).get();
      cycleStartedAt = String(registrationDoc.data()?.createdAt || "");
    }
    currentStudentCycles[studentDoc.id] = {
      cycleStartedAt: cycleStartedAt || student.createdAt || ts,
      registrationId,
      remainingSessions: Number(student.remainingSessions || 0),
      program: student.program || "",
    };
  }

  const newToken = crypto.randomBytes(16).toString("hex");
  const updatedTokens = [...existingList, newToken];
  const existingCycles =
    data.portalTokenCycles && typeof data.portalTokenCycles === "object" && !Array.isArray(data.portalTokenCycles)
      ? data.portalTokenCycles
      : {};
  const updatedCycles: NonNullable<Guardian["portalTokenCycles"]> = { ...existingCycles };
  existingList.forEach((token) => {
    updatedCycles[token] = {
      studentCycles: {
        ...currentStudentCycles,
        ...(existingCycles[token]?.studentCycles || {}),
      },
    };
  });
  const newStudentCycles = { ...currentStudentCycles };
  if (nextCycle) {
    newStudentCycles[nextCycle.studentId] = {
      cycleStartedAt: nextCycle.cycleStartedAt,
      registrationId: nextCycle.registrationId,
      remainingSessions: nextCycle.remainingSessions,
      program: nextCycle.program,
    };
  }
  updatedCycles[newToken] = { studentCycles: newStudentCycles };

  await ref.update({
    portalToken: newToken,
    portalTokens: updatedTokens,
    portalTokenCycles: updatedCycles,
    portalEnabled: true,
    updatedAt: ts,
  });

  return {
    portalToken: newToken,
    portalTokens: updatedTokens,
    portalEnabled: true,
  };
}

export function calculateLatestPackagePrice(program: string, age: number): number {
  if (program === "Reguler 4 Pertemuan" || program === "reguler-4") {
    return 150000;
  }
  const safeAge = Number.isFinite(age) && age >= 0 ? age : 6;
  if (safeAge < 4) return 300000;
  if (safeAge <= 11) return 250000;
  if (safeAge <= 17) return 350000;
  return 450000;
}

export async function renewStudentPackage(input: {
  studentId: string;
  program: "Private (1-on-1)" | "Reguler 4 Pertemuan";
  amount: number;
  paymentMethod: "qris" | "bank_transfer" | "cash";
  selectedBankName?: string;
  adminNotes?: string;
}): Promise<{
  studentId: string;
  studentName: string;
  guardianId: string;
  guardianName: string;
  guardianPhone: string;
  newPortalToken: string;
  program: "Private (1-on-1)" | "Reguler 4 Pertemuan";
  estimatedPrice: number;
  remainingSessions: number;
  registrationId: string;
}> {
  const db = requireDb();
  const studentRef = db.collection(ACADEMY_COLLECTIONS.students).doc(input.studentId);
  const studentSnap = await studentRef.get();
  if (!studentSnap.exists) {
    throw new AcademyError(404, "Data murid tidak ditemukan.");
  }
  const student = studentSnap.data() as Student;
  const currentRem = Number(student.remainingSessions || 0);
  if (currentRem > 0) {
    throw new AcademyError(
      400,
      `Sisa sesi murid masih ${currentRem} pertemuan. Tombol perpanjang paket hanya dapat digunakan setelah sesi habis (0).`
    );
  }

  if (!Number.isFinite(input.amount) || input.amount < 1) {
    throw new AcademyError(400, "Nominal tagihan harus lebih besar dari Rp 0.");
  }
  if (student.activeRegistrationId) {
    const activeRegistration = await db
      .collection("registrations")
      .doc(student.activeRegistrationId)
      .get();
    if (
      activeRegistration.exists &&
      activeRegistration.data()?.paymentStatus !== "verified"
    ) {
      throw new AcademyError(
        409,
        "Tagihan perpanjangan sebelumnya belum diverifikasi Lunas. Silakan lunasi terlebih dahulu di menu Keuangan & Bayar."
      );
    }
  }

  const guardianSnap = await db.collection(ACADEMY_COLLECTIONS.guardians).doc(student.guardianId).get();
  if (!guardianSnap.exists) {
    throw new AcademyError(404, "Data orang tua / wali murid tidak ditemukan.");
  }
  const guardian = guardianSnap.data() as Guardian;

  const estimatedPrice = Math.round(input.amount);
  const addedSessions = 4;
  const ts = nowIso();

  const datePart = ts.slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(2).toString("hex").toUpperCase();
  const regCode = `BSC-${datePart}-${randPart}`;
  const tokenResult = await issueNewGuardianPortalTokenPreservingOld(guardian.id, {
    studentId: student.id,
    registrationId: regCode,
    cycleStartedAt: ts,
    remainingSessions: addedSessions,
    program: input.program,
  });
  const programSlug = input.program === "Reguler 4 Pertemuan" ? "reguler-4" : "private";
  const defaultPayStatus = input.paymentMethod === "cash" ? "cash_pending" : "pending_verification";

  const regPayload: Record<string, any> = {
    id: regCode,
    fullName: student.fullName,
    nickname: student.nickname || "",
    birthDate: student.birthDate || "",
    age: Number(student.age || 0),
    gender: student.gender || "unspecified",
    parentName: guardian.fullName,
    whatsapp: guardian.phone,
    email: guardian.email || "",
    address: guardian.address || "",
    program: programSlug,
    programTitle: input.program,
    programLabel: input.program,
    estimatedPrice,
    priceDisplay: `Rp ${estimatedPrice.toLocaleString("id-ID")} (4 Pertemuan)`,
    paymentMethod: input.paymentMethod,
    selectedBankName: input.selectedBankName || "",
    paymentStatus: defaultPayStatus,
    status: "approved",
    source: "renewal",
    isRenewal: true,
    renewalQuotaPreallocated: true,
    studentId: student.id,
    guardianId: guardian.id,
    adminNotes:
      (input.adminNotes || "").trim() ||
      `Perpanjangan Paket 4 Pertemuan (${input.program}) via Admin - Token wali baru diterbitkan`,
    createdAt: ts,
    updatedAt: ts,
  };

  await db.runTransaction(async (tx) => {
    const currentStudentSnap = await tx.get(studentRef);
    if (!currentStudentSnap.exists) {
      throw new AcademyError(404, "Data murid tidak ditemukan.");
    }
    const currentStudent = currentStudentSnap.data() as Student;
    if (Number(currentStudent.remainingSessions || 0) > 0) {
      throw new AcademyError(409, "Sisa sesi murid berubah. Muat ulang data sebelum memperpanjang paket.");
    }

    tx.update(studentRef, {
      program: input.program,
      status: "active",
      remainingSessions: addedSessions,
      totalSessions: Number(currentStudent.totalSessions || 0) + addedSessions,
      pendingRenewalSessions: 0,
      activePaymentStatus: defaultPayStatus,
      activeRegistrationId: regCode,
      activeCycleRegistrationId: regCode,
      cycleStartedAt: ts,
      estimatedPrice,
      packagePrice: estimatedPrice,
      updatedAt: ts,
    });
    tx.create(db.collection("registrations").doc(regCode), regPayload);
  });

  return {
    studentId: student.id,
    studentName: student.fullName,
    guardianId: guardian.id,
    guardianName: guardian.fullName,
    guardianPhone: guardian.phone,
    newPortalToken: tokenResult.portalToken,
    program: input.program,
    estimatedPrice,
    remainingSessions: addedSessions,
    registrationId: regCode,
  };
}

export async function verifyRenewalPayment(
  registrationId: string,
  updates: Record<string, unknown>
): Promise<void> {
  const db = requireDb();
  const registrationRef = db.collection("registrations").doc(registrationId);
  const now = nowIso();

  await db.runTransaction(async (tx) => {
    const registrationSnap = await tx.get(registrationRef);
    if (!registrationSnap.exists) {
      throw new AcademyError(404, "Data pendaftaran tidak ditemukan.");
    }
    const registration = registrationSnap.data() as Record<string, unknown>;
    if (registration.isRenewal !== true || typeof registration.studentId !== "string") {
      throw new AcademyError(400, "Transaksi ini bukan tagihan perpanjangan paket.");
    }

    const studentRef = studentsCol(db).doc(registration.studentId);
    const studentSnap = await tx.get(studentRef);
    if (!studentSnap.exists) {
      throw new AcademyError(404, "Data murid untuk tagihan perpanjangan tidak ditemukan.");
    }

    const student = studentSnap.data() as Student;
    const shouldCreditSessions =
      registration.paymentStatus !== "verified" &&
      !registration.renewalActivatedAt &&
      registration.renewalQuotaPreallocated !== true;
    if (
      shouldCreditSessions &&
      student.activeRegistrationId &&
      student.activeRegistrationId !== registrationId
    ) {
      throw new AcademyError(
        409,
        "Tagihan ini bukan lagi siklus paket aktif murid dan kuota tidak dapat diaktifkan."
      );
    }

    tx.update(registrationRef, {
      ...updates,
      paymentStatus: "verified",
      renewalActivatedAt: registration.renewalActivatedAt || now,
      renewalSessionsAdded: registration.renewalSessionsAdded || 4,
      updatedAt: now,
    });

    if (shouldCreditSessions) {
      const sessionsToAdd =
        Number(registration.pendingRenewalSessions) ||
        Number(student.pendingRenewalSessions) ||
        4;
      tx.update(studentRef, {
        remainingSessions: Number(student.remainingSessions || 0) + sessionsToAdd,
        totalSessions: Number(student.totalSessions || 0) + sessionsToAdd,
        pendingRenewalSessions: 0,
        activePaymentStatus: "verified",
        updatedAt: now,
      });
    } else if (student.activeRegistrationId === registrationId) {
      tx.update(studentRef, {
        pendingRenewalSessions: 0,
        activePaymentStatus: "verified",
        updatedAt: now,
      });
    }
  });
}

export async function ensureGuardianPortalToken(guardianId: string): Promise<{ portalToken: string; portalEnabled: boolean }> {
  const db = requireDb();
  const ref = db.collection(ACADEMY_COLLECTIONS.guardians).doc(guardianId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AcademyError(404, "Data wali tidak ditemukan.");
  }
  const data = snap.data() as Guardian;
  if (data.portalToken && typeof data.portalToken === "string" && data.portalToken.trim().length > 0) {
    if (data.portalEnabled === undefined) {
      await ref.update({ portalEnabled: true, updatedAt: nowIso() });
      return { portalToken: data.portalToken, portalEnabled: true };
    }
    return { portalToken: data.portalToken, portalEnabled: data.portalEnabled ?? true };
  }

  const portalToken = crypto.randomBytes(16).toString("hex");
  const ts = nowIso();
  await ref.update({
    portalToken,
    portalEnabled: true,
    updatedAt: ts,
  });
  return { portalToken, portalEnabled: true };
}

function objectRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function fullIsoMillis(value: unknown): number | null {
  const raw = typeof value === "string" ? value : "";
  if (!raw.includes("T")) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function isInCurrentCycle(
  value: unknown,
  effectiveCycleStartedAt: string,
  effectiveRegistrationId: string,
  relatedSession?: TrainingSession
): boolean {
  const record = objectRecord(value);
  const cycleStart = safeDateString(effectiveCycleStartedAt);
  const cycleStartDate = safeDateString(cycleStart, true);
  const cycleStartMillis = fullIsoMillis(cycleStart) ?? Date.parse(cycleStart);
  const recordRegistrationId = String(
    record.registrationId ?? record.cycleRegistrationId ?? ""
  );

  if (relatedSession) {
    const sessionRegistrationId = String(relatedSession.registrationId ?? "");
    if (effectiveRegistrationId && sessionRegistrationId) {
      return sessionRegistrationId === effectiveRegistrationId;
    }
    const sessionCreatedAt = fullIsoMillis(relatedSession.createdAt);
    if (sessionCreatedAt !== null && Number.isFinite(cycleStartMillis)) {
      return sessionCreatedAt >= cycleStartMillis;
    }
    const sessionDate = safeDateString(relatedSession.date, true);
    if (sessionDate && cycleStartDate) {
      if (sessionDate !== cycleStartDate) return sessionDate > cycleStartDate;
      return false;
    }
  }

  if (effectiveRegistrationId && recordRegistrationId) {
    return recordRegistrationId === effectiveRegistrationId;
  }

  if (Number.isFinite(cycleStartMillis)) {
    for (const field of ["createdAt", "updatedAt", "submittedAt"]) {
      const recordMillis = fullIsoMillis(record[field]);
      if (recordMillis !== null) return recordMillis >= cycleStartMillis;
    }
  }

  const dateOnlyFields = ["sessionDate", "requestedDate", "date"];
  for (const field of dateOnlyFields) {
    const date = safeDateString(record[field], true);
    if (date) return !cycleStartDate || date >= cycleStartDate;
  }

  if (Array.isArray(record.slots)) {
    const dates = record.slots
      .map((slot) => safeDateString(objectRecord(slot).date, true))
      .filter(Boolean)
      .sort();
    if (dates.length > 0) return !cycleStartDate || dates[0] >= cycleStartDate;
  }

  return !cycleStart && !effectiveRegistrationId;
}

export async function getParentPortalOverview(portalToken: string): Promise<ParentPortalOverview> {
  const db = requireDb();
  if (!portalToken || typeof portalToken !== "string" || !portalToken.trim()) {
    throw new AcademyError(401, "Token portal orang tua tidak valid.");
  }

  const gDoc = await findGuardianDocByPortalToken(db, portalToken);

  if (!gDoc) {
    throw new AcademyError(404, "Akses portal tidak ditemukan atau token kedaluwarsa.");
  }

  const guardian = normalizeAcademyEntity("guardians", { ...gDoc.data(), id: gDoc.id });
  const resolvedToken = portalToken.trim();
  const portalTokenCycles =
    guardian.portalTokenCycles && typeof guardian.portalTokenCycles === "object" && !Array.isArray(guardian.portalTokenCycles)
      ? guardian.portalTokenCycles
      : {};
  const cycleEntry = portalTokenCycles[resolvedToken];
  const tokenStudentCycles =
    cycleEntry?.studentCycles && typeof cycleEntry.studentCycles === "object" && !Array.isArray(cycleEntry.studentCycles)
      ? cycleEntry.studentCycles
      : {};
  const isArchivedPortal = resolvedToken !== guardian.portalToken;

  if (guardian.portalEnabled === false) {
    throw new AcademyError(403, "Akses Portal Orang Tua telah dinonaktifkan oleh administrator.");
  }

  const ts = nowIso();
  await gDoc.ref.update({ portalLastAccessedAt: ts });

  const studentsSnap = await db
    .collection(ACADEMY_COLLECTIONS.students)
    .where("guardianId", "==", guardian.id)
    .get();

  const studentsData = studentsSnap.docs.map((d) =>
    normalizeAcademyEntity("students", { ...d.data(), id: d.id })
  );
  const studentIds = studentsData.map((s) => s.id);
  const activeStudentsSnap = await db.collection(ACADEMY_COLLECTIONS.students).where("status", "==", "active").get();
  const activeStudents = new Map(activeStudentsSnap.docs.map((d) => [
    d.id,
    normalizeAcademyEntity("students", { ...d.data(), id: d.id }),
  ]));
  const ownActiveStudentIds = new Set(
    studentsData.filter((student) => student.status === "active").map((student) => student.id)
  );

  const registrationSnapsByStudent = await Promise.all(
    studentIds.map((studentId) => Promise.all([
      db.collection("registrations").where("studentId", "==", studentId).get(),
      db.collection("registrations").where("convertedStudentId", "==", studentId).get(),
    ]))
  );
  const registrationsByStudentId = new Map<string, Array<Record<string, unknown>>>();
  registrationSnapsByStudent.forEach((snaps, index) => {
    const recordsById = new Map<string, Record<string, unknown>>();
    for (const snap of snaps) {
      snap.docs.forEach((doc) => recordsById.set(doc.id, {
      ...doc.data(),
      id: doc.id,
      createdAt: safeDateString(doc.data().createdAt),
      }));
    }
    registrationsByStudentId.set(studentIds[index], Array.from(recordsById.values()));
  });

  const cycleBoundaryByStudentId = new Map<string, {
    cycleStartedAt: string;
    registrationId: string;
  }>();
  for (const student of studentsData) {
    const snapshot = objectRecord(tokenStudentCycles[student.id]);
    const hasSnapshot = Object.keys(snapshot).length > 0;
    let cycleStartedAt = safeDateString(
      snapshot.cycleStartedAt || student.cycleStartedAt || student.createdAt
    );
    let registrationId = String(
      snapshot.registrationId ||
      student.activeCycleRegistrationId ||
      student.activeRegistrationId ||
      student.sourceRegistrationId ||
      ""
    );
    const studentRegistrations = registrationsByStudentId.get(student.id) || [];
    if (!isArchivedPortal && !hasSnapshot && studentRegistrations.length > 1) {
      studentRegistrations.sort((a, b) =>
        safeDateString(b.createdAt).localeCompare(safeDateString(a.createdAt))
      );
      const latestRegistration = studentRegistrations[0];
      cycleStartedAt = safeDateString(latestRegistration.createdAt) || cycleStartedAt;
      registrationId = String(latestRegistration.id ?? registrationId);
    }
    cycleBoundaryByStudentId.set(student.id, { cycleStartedAt, registrationId });
  }

  const todayStr = ts.slice(0, 10);

  const locationsSnap = await db.collection(ACADEMY_COLLECTIONS.locations).get();
  const locationMap = new Map<string, string>();
  locationsSnap.docs.forEach((d) => locationMap.set(d.id, (d.data() as any).name || "Kolam"));

  const coachesSnap = await db.collection(ACADEMY_COLLECTIONS.coaches).get();
  const coachMap = new Map<string, string>();
  coachesSnap.docs.forEach((d) => coachMap.set(d.id, (d.data() as any).fullName || "Pelatih"));

  const sessionsMap = new Map<string, TrainingSession>();
  const allSessionsSnap = await db.collection(SESSION_COLLECTIONS.trainingSessions).get();
  allSessionsSnap.docs.forEach((d) =>
    sessionsMap.set(d.id, normalizeTrainingSession({ ...d.data(), id: d.id }))
  );

  const allScheduledSessions = Array.from(sessionsMap.values())
    .filter(
      (s) =>
        (s.status === "scheduled" || s.status === "pending_guardian") &&
        s.studentIds.some((studentId) => activeStudents.has(studentId))
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const monthStart = `${todayStr.slice(0, 7)}-01`;
  const clubCalendarSlots: ParentPortalOverview["clubCalendarSlots"] = allScheduledSessions
    .filter((session) => session.date >= monthStart)
    .map((session) => {
      const ownStudentIds = session.studentIds.filter((studentId) => ownActiveStudentIds.has(studentId));
      const currentCycleOwnStudentIds = ownStudentIds.filter((studentId) => {
        const boundary = cycleBoundaryByStudentId.get(studentId);
        return Boolean(boundary) && isInCurrentCycle(
          session,
          boundary!.cycleStartedAt,
          boundary!.registrationId,
          session
        );
      });
      const isOwnStudent = currentCycleOwnStudentIds.length > 0;
      if (!isOwnStudent) {
        return {
          id: session.id,
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          status: session.status,
          isOwnStudent: false,
          studentNames: [],
          title: "Slot Terisi",
          coachId: session.coachId || "",
          coachName: coachMap.get(session.coachId) || "Tim Pelatih",
        };
      }
      return {
        id: session.id,
        date: session.date,
        startTime: session.startTime,
        endTime: session.endTime,
        status: session.status,
        isOwnStudent: true,
        studentNames: currentCycleOwnStudentIds.map((studentId) => activeStudents.get(studentId)!.fullName),
        title: session.title,
        program: Array.from(
          new Set(currentCycleOwnStudentIds.map((studentId) => activeStudents.get(studentId)!.program))
        ).join(", "),
        locationName: locationMap.get(session.locationId) || "Kolam Renang",
        coachId: session.coachId || "",
        coachName: coachMap.get(session.coachId) || "Tim Pelatih",
      };
    });

  const attendanceSnaps = await Promise.all(
    studentIds.map((studentId) =>
      db.collection(SESSION_COLLECTIONS.attendance).where("studentId", "==", studentId).get()
    )
  );
  const allAttendance = attendanceSnaps.flatMap((snap) =>
    snap.docs.map((doc) => {
      const record = doc.data();
      return {
        ...record,
        id: doc.id,
        sessionId: String(record.sessionId ?? ""),
        studentId: String(record.studentId ?? ""),
        createdAt: safeDateString(record.createdAt),
        registrationId: String(record.registrationId ?? ""),
        updatedAt: safeDateString(record.updatedAt),
      } as AttendanceRecord;
    })
  );

  const activeLocations = locationsSnap.docs
    .map((d) => d.data() as AcademyLocation)
    .filter((l) => l.isActive !== false)
    .map((l) => ({ id: l.id, name: l.name, city: l.city || "", address: l.address || "" }));

  const scheduleReqsSnap = await db
    .collection(SESSION_COLLECTIONS.scheduleRequests)
    .where("guardianId", "==", guardian.id)
    .get();

  const allScheduleRequests = scheduleReqsSnap.docs
    .map((d) => {
      const record = d.data();
      return {
        ...record,
        id: d.id,
        createdAt: safeDateString(record.createdAt),
        registrationId: String(record.registrationId ?? ""),
        slots: Array.isArray(record.slots) ? record.slots : [],
      } as ScheduleRequest;
    })
    .sort((a, b) => safeDateString(b.createdAt).localeCompare(safeDateString(a.createdAt)));
  const scheduleRequests = allScheduleRequests.filter((request) => {
    const boundary = cycleBoundaryByStudentId.get(request.studentId);
    return Boolean(boundary) && isInCurrentCycle(
      request,
      boundary!.cycleStartedAt,
      boundary!.registrationId
    );
  });

  const studentsOverview = await Promise.all(
    studentsData.map(async (student) => {
      const cycleSnapshot = objectRecord(tokenStudentCycles[student.id]);
      const hasCycleSnapshot = Object.keys(cycleSnapshot).length > 0;
      const boundary = cycleBoundaryByStudentId.get(student.id) || {
        cycleStartedAt: "",
        registrationId: "",
      };
      const cycleStartedAt = boundary.cycleStartedAt;
      const cycleRegistrationId = boundary.registrationId;
      const cycleProgram = safeString(cycleSnapshot.program) || student.program;
      const cycleRemainingSessions =
        typeof cycleSnapshot?.remainingSessions === "number"
          ? cycleSnapshot.remainingSessions
          : student.remainingSessions;
      const sessionIsInCycle = (session: TrainingSession) =>
        isInCurrentCycle(session, cycleStartedAt, cycleRegistrationId, session);

      const studentPendingGuardian = allScheduledSessions
        .filter((s) => s.status === "pending_guardian" && s.studentIds.includes(student.id) && sessionIsInCycle(s))
        .map((s) => ({
          id: s.id,
          title: s.title,
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          locationName: locationMap.get(s.locationId) || "Kolam Renang",
          coachName: coachMap.get(s.coachId) || "Tim Pelatih",
        }));

      const studentUpcoming = allScheduledSessions
        .filter((s) => s.status === "scheduled" && s.studentIds.includes(student.id) && safeDateString(s.date, true) >= todayStr && sessionIsInCycle(s))
        .slice(0, 5)
        .map((s) => ({
          id: s.id,
          title: s.title,
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          locationName: locationMap.get(s.locationId) || "Kolam Renang",
          coachName: coachMap.get(s.coachId) || "Tim Pelatih",
        }));

      const studentAttendance = allAttendance
        .filter((a) => a.studentId === student.id)
        .filter((attendance) => {
          const session = sessionsMap.get(attendance.sessionId);
          return isInCurrentCycle(attendance, cycleStartedAt, cycleRegistrationId, session);
        })
        .map((a) => {
          const sess = sessionsMap.get(a.sessionId);
          return {
            sessionId: a.sessionId,
            date: sess?.date || "",
            title: sess?.title || "Sesi Latihan",
            startTime: sess?.startTime || "",
            endTime: sess?.endTime || "",
            locationName: sess ? (locationMap.get(sess.locationId) || "Kolam Renang") : "Kolam Renang",
            coachName: sess ? (coachMap.get(sess.coachId) || "Pelatih") : "Pelatih",
            status: a.status,
            sessionDeducted: a.sessionDeducted,
          };
        })
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 10);

      const progressReports = (await listProgressReports({ studentId: student.id })).filter((report) =>
        isInCurrentCycle(
          report,
          cycleStartedAt,
          cycleRegistrationId,
          sessionsMap.get(report.sessionId)
        )
      );

      // Ambil hanya 1 invoice terbaru yang sesuai dengan paket aktif murid saat ini
      let activeInvoice: ParentPortalActiveInvoice | null = null;

      try {
        const activeRegId = cycleRegistrationId;
        let matchedReg: any = null;

        if (activeRegId) {
          const regDoc = await db.collection("registrations").doc(String(activeRegId)).get();
          if (regDoc.exists) {
            matchedReg = { id: regDoc.id, ...regDoc.data() };
          }
        }

        if (!matchedReg && (!isArchivedPortal || !hasCycleSnapshot)) {
          const byStudentList = registrationsByStudentId.get(student.id) || [];
          byStudentList.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          if (byStudentList.length > 0) {
            matchedReg = byStudentList[0];
          }
        }

        if (!matchedReg && (!isArchivedPortal || !hasCycleSnapshot) && guardian.phone) {
          const byWaSnap = await db
            .collection("registrations")
            .where("whatsapp", "==", guardian.phone)
            .get();
          const byWaList = (byWaSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as any[]).filter(
            (r) => String(r.fullName || "").trim().toLowerCase() === String(student.fullName || "").trim().toLowerCase()
          );
          byWaList.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          if (byWaList.length > 0) {
            matchedReg = byWaList[0];
          }
        }

        if (matchedReg) {
          const pStatus =
            matchedReg.paymentStatus ||
            (matchedReg.paymentMethod === "cash" ? "cash_pending" : "pending_verification");
          const isPaid = pStatus === "verified";
          const ym = String(matchedReg.createdAt || ts).slice(0, 7).replace("-", "");
          const suffix = String(matchedReg.id || "").split("-").pop() || "001";
          const amount =
            typeof matchedReg.estimatedPrice === "number" && matchedReg.estimatedPrice > 0
              ? matchedReg.estimatedPrice
              : matchedReg.program === "reguler-4"
              ? 150000
              : 250000;
          activeInvoice = {
            id: matchedReg.id,
            invoiceNumber: matchedReg.invoiceNumber || `INV/BSC/${ym}/${suffix}`,
            isPaid,
            paymentStatus: pStatus,
            fullName: matchedReg.fullName || student.fullName,
            parentName: matchedReg.parentName || guardian.fullName,
            whatsapp: matchedReg.whatsapp || guardian.phone || "",
            program: matchedReg.program || (String(student.program || "").toLowerCase().includes("reguler") ? "reguler-4" : "private"),
            programLabel: matchedReg.programLabel || student.program,
            amount,
            paymentMethod: matchedReg.paymentMethod || "cash",
            selectedBankName: matchedReg.selectedBankName || "",
            paidAt: matchedReg.paymentVerifiedAt || matchedReg.updatedAt || matchedReg.createdAt || ts,
            createdAt: matchedReg.createdAt || ts,
          };
        }
      } catch (e) {
        console.error("Failed resolving active invoice for student:", student.id, e);
      }

      return {
        id: student.id,
        fullName: student.fullName,
        birthDate: student.birthDate,
        age: (() => {
          if (typeof student.age === "number" && student.age > 0) return student.age;
          if (student.birthDate) {
            const dob = new Date(student.birthDate);
            if (!Number.isNaN(dob.getTime())) {
              const now = new Date();
              let y = now.getFullYear() - dob.getFullYear();
              const m = now.getMonth() - dob.getMonth();
              if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) y--;
              if (y >= 0) return y;
            }
          }
          return undefined;
        })(),
        ageCategory: (() => {
          if (student.ageCategory) return student.ageCategory;
          let y = typeof student.age === "number" && student.age > 0 ? student.age : undefined;
          if (y === undefined && student.birthDate) {
            const dob = new Date(student.birthDate);
            if (!Number.isNaN(dob.getTime())) {
              const now = new Date();
              y = now.getFullYear() - dob.getFullYear();
              const m = now.getMonth() - dob.getMonth();
              if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) y--;
            }
          }
          if (typeof y === "number" && y >= 0) {
            return y <= 5 ? "Baby" : y <= 12 ? "Kids" : y <= 17 ? "Youth" : "Adult";
          }
          return undefined;
        })(),
        program: cycleProgram,
        level: student.level,
        status: student.status,
        remainingSessions: cycleRemainingSessions,
        cycleStartedAt,
        activeRegistrationId: cycleRegistrationId,
        isArchivedCycle: isArchivedPortal,
        activeInvoice,
        preferredPool: student.preferredPool,
        upcomingSessions: studentUpcoming,
          pendingGuardianSessions: studentPendingGuardian,
        recentAttendance: studentAttendance,
        progressReports,
      };
    })
  );

  const activeCoachesList = Array.from(coachMap.entries()).map(([id, name]) => ({ id, name }));
  return {
    coaches: activeCoachesList,
    guardian: {
      id: guardian.id,
      fullName: guardian.fullName,
      phoneMasked: maskPhone(guardian.phone),
      portalToken: guardian.portalToken,
    },
    locations: activeLocations,
    scheduleRequests,
    clubCalendarSlots,
    students: studentsOverview,
  };
}

export async function createScheduleRequestFromPortal(
  portalToken: string,
  input: {
    studentId: string;
    coachId?: string;
    coachName?: string;
    slots: Array<{
      date: string;
      startTime: string;
      locationId: string;
      coachId?: string;
      coachName?: string;
    }>;
  }
): Promise<ScheduleRequest> {
  const db = requireDb();
  if (!portalToken || !portalToken.trim()) {
    throw new AcademyError(401, "Token portal orang tua wajib.");
  }
  const gDoc = await findGuardianDocByPortalToken(db, portalToken);

  if (!gDoc) {
    throw new AcademyError(404, "Akses portal tidak ditemukan.");
  }

  const guardian = normalizeAcademyEntity("guardians", { ...gDoc.data(), id: gDoc.id });
  if (guardian.portalEnabled === false) {
    throw new AcademyError(403, "Akses portal nonaktif.");
  }
  if (portalToken.trim() !== guardian.portalToken) {
    throw new AcademyError(403, "Link Portal Wali ini adalah arsip siklus sebelumnya dan tidak dapat digunakan untuk mengajukan jadwal baru.");
  }

  if (!input.studentId) {
    throw new AcademyError(400, "Pilih murid yang ingin diajukan jadwalnya.");
  }

  const sDoc = await db.collection(ACADEMY_COLLECTIONS.students).doc(input.studentId).get();
  if (!sDoc.exists) {
    throw new AcademyError(404, "Data murid tidak ditemukan.");
  }
  const student = normalizeAcademyEntity("students", { ...sDoc.data(), id: sDoc.id });
  if (student.guardianId !== guardian.id) {
    throw new AcademyError(403, "Anda tidak berhak mengajukan jadwal untuk murid ini.");
  }
  await assertStudentsEligibleForSchedule(db, [student.id]);
  if (String(student.program || "").toLowerCase().includes("reguler")) {
    throw new AcademyError(
      400,
      "Pengajuan jadwal mandiri hanya tersedia untuk paket Private (1-on-1). Jadwal kelas Reguler ditetapkan langsung oleh Admin / Pelatih."
    );
  }

  if (!Array.isArray(input.slots) || input.slots.length === 0) {
    throw new AcademyError(400, "Minimal 1 slot sesi latihan harus diajukan.");
  }

  // Hitung slot yang masih pending & jadwal upcoming yang belum selesai agar tidak melebihi kuota
  const existingReqsSnap = await db
    .collection(SESSION_COLLECTIONS.scheduleRequests)
    .where("studentId", "==", student.id)
    .get();
  let pendingSlotsCount = 0;
  existingReqsSnap.docs.forEach((d) => {
    const requestData = d.data();
    const slots = Array.isArray(requestData.slots) ? requestData.slots : [];
    slots.forEach((sl: ScheduleRequestSlot) => {
      const st = sl.status || requestData.status;
      if (st === "pending") pendingSlotsCount++;
    });
  });

  const upcomingSessSnap = await db
    .collection(SESSION_COLLECTIONS.trainingSessions)
    .where("studentIds", "array-contains", student.id)
    .get();
  let scheduledUncompletedCount = 0;
  upcomingSessSnap.docs.forEach((d) => {
    const sess = normalizeTrainingSession({ ...d.data(), id: d.id });
    if (sess.status === "scheduled") scheduledUncompletedCount++;
  });

  const availableToBook = Math.max(0, student.remainingSessions - pendingSlotsCount);

  if (availableToBook <= 0) {
    throw new AcademyError(
      400,
      `Seluruh sisa kuota (${student.remainingSessions} sesi) sudah dijadwalkan atau sedang menunggu persetujuan admin.`
    );
  }

  if (input.slots.length > availableToBook) {
    throw new AcademyError(400, `Pengajuan maksimal ${availableToBook} sesi sesuai sisa kuota yang belum dijadwalkan.`);
  }

  const activeStudentsSnap = await studentsCol(db).where("status", "==", "active").get();
  const activeStudentIds = new Set(activeStudentsSnap.docs.map((studentDoc) => studentDoc.id));
  const overlapMessage =
    "Jadwal bentrok! Pelatih tersebut sudah memiliki sesi latihan pada tanggal dan jam yang dipilih. Silakan pilih jam lain atau pilih pelatih berbeda.";
  const activeCoachesSnap = await db.collection(ACADEMY_COLLECTIONS.coaches).where("isActive", "==", true).get();
  const coachNameById = new Map<string, string>();
  activeCoachesSnap.docs.forEach((d) => coachNameById.set(d.id, String((d.data() as { fullName?: string }).fullName || "Pelatih")));

  const dates = new Set<string>();
  const activeLocationsSnap = await db.collection(ACADEMY_COLLECTIONS.locations).get();
  const locationMap = new Map<string, string>();
  activeLocationsSnap.docs.forEach((d) => {
    const loc = d.data() as AcademyLocation;
    locationMap.set(d.id, loc.name);
  });

  const formattedSlots: ScheduleRequestSlot[] = [];

  for (let i = 0; i < input.slots.length; i++) {
    const slot = input.slots[i];
    if (!slot.date || !/^\d{4}-\d{2}-\d{2}$/.test(slot.date)) {
      throw new AcademyError(400, `Tanggal sesi ${i + 1} tidak valid.`);
    }
    if (dates.has(slot.date)) {
      throw new AcademyError(400, `Setiap sesi wajib berada pada tanggal yang berbeda (${slot.date} dipilih lebih dari satu kali).`);
    }
    dates.add(slot.date);

    if (!slot.startTime || !TIME_RE.test(slot.startTime)) {
      throw new AcademyError(400, `Jam mulai sesi ${i + 1} wajib diisi (format HH:mm).`);
    }

    const [h, m] = slot.startTime.split(":").map(Number);
    const endTotal = h * 60 + m + 60;
    if (endTotal >= 24 * 60) {
      throw new AcademyError(400, `Jam mulai sesi ${i + 1} harus sebelum pukul 23:00.`);
    }
    const endH = Math.floor(endTotal / 60);
    const endM = endTotal % 60;
    const endTime = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;

    const targetCoachId = (slot.coachId || input.coachId || student.coachId || "").trim();
    const dateSessionsSnap = await sessionsCol(db).where("date", "==", slot.date).get();
    const hasOverlap = dateSessionsSnap.docs.some((sessionDoc) => {
      const session = normalizeTrainingSession({ ...sessionDoc.data(), id: sessionDoc.id });
      const sameCoach = !targetCoachId || !session.coachId || session.coachId === targetCoachId;
      return (
        (session.status === "scheduled" || session.status === "pending_guardian") &&
        session.studentIds.some((studentId) => activeStudentIds.has(studentId)) &&
        sameCoach &&
        slot.startTime < session.endTime &&
        endTime > session.startTime
      );
    });
    if (hasOverlap) throw new AcademyError(409, overlapMessage);

    if (!slot.locationId || !locationMap.has(slot.locationId)) {
      throw new AcademyError(400, `Pilih lokasi kolam renang yang valid untuk sesi ${i + 1}.`);
    }

    formattedSlots.push({
      date: slot.date,
      startTime: slot.startTime,
      endTime,
      locationId: slot.locationId,
      locationName: locationMap.get(slot.locationId) || "Kolam Renang",
      coachId: (slot.coachId || input.coachId || student.coachId || "").trim(),
      coachName: coachNameById.get((slot.coachId || input.coachId || student.coachId || "").trim()) || slot.coachName || input.coachName || "",
      status: "pending",
    });
  }

  const ts = nowIso();
  const ref = db.collection(SESSION_COLLECTIONS.scheduleRequests).doc();
  const reqDoc: ScheduleRequest = {
    id: ref.id,
    guardianId: guardian.id,
    guardianName: guardian.fullName,
    guardianPhone: guardian.phone,
    studentId: student.id,
    registrationId: student.activeCycleRegistrationId || student.activeRegistrationId,
    studentName: student.fullName,
    slots: formattedSlots,
    status: "pending",
    createdAt: ts,
    updatedAt: ts,
  };

  await ref.set(reqDoc);
  return reqDoc;
}

export async function listScheduleRequests(): Promise<ScheduleRequest[]> {
  const db = requireDb();
  const snap = await db.collection(SESSION_COLLECTIONS.scheduleRequests).get();
  const list = snap.docs.map((d) => {
    const record = d.data();
    return {
      ...record,
      id: d.id,
      createdAt: safeDateString(record.createdAt),
      updatedAt: safeDateString(record.updatedAt),
      slots: Array.isArray(record.slots) ? record.slots : [],
    } as ScheduleRequest;
  });
  return list.sort((a, b) => safeDateString(b.createdAt).localeCompare(safeDateString(a.createdAt)));
}

export async function updateScheduleRequestStatus(
  id: string,
  action: "approve" | "reject",
  adminNote?: string,
  slotIndex?: number
): Promise<{ scheduleRequest: ScheduleRequest; createdSessions?: TrainingSession[] }> {
  const db = requireDb();
  const ref = db.collection(SESSION_COLLECTIONS.scheduleRequests).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AcademyError(404, "Pengajuan jadwal tidak ditemukan.");
  }
  const rawRequest = snap.data() || {};
  const reqData = {
    ...rawRequest,
    id: snap.id,
    slots: Array.isArray(rawRequest.slots) ? rawRequest.slots : [],
    createdAt: safeDateString(rawRequest.createdAt),
  } as ScheduleRequest;
  const ts = nowIso();

  const targetIndices =
    typeof slotIndex === "number" && slotIndex >= 0 && slotIndex < reqData.slots.length
      ? [slotIndex]
      : reqData.slots
          .map((sl, idx) => ((sl.status || reqData.status) === "pending" ? idx : -1))
          .filter((idx) => idx !== -1);

  if (targetIndices.length === 0) {
    throw new AcademyError(400, "Slot jadwal tersebut sudah diproses sebelumnya.");
  }

  const sDoc = await db.collection(ACADEMY_COLLECTIONS.students).doc(reqData.studentId).get();
  const student = sDoc.exists
    ? normalizeAcademyEntity("students", { ...sDoc.data(), id: sDoc.id })
    : null;
  const program = student?.program || "Kids";
  const coachesSnap = await db.collection(ACADEMY_COLLECTIONS.coaches).where("isActive", "==", true).limit(1).get();
  const defaultCoachId = coachesSnap.empty ? "" : coachesSnap.docs[0].id;

  const updatedSlots: ScheduleRequestSlot[] = reqData.slots.map((sl) => ({
    ...sl,
    status: sl.status || reqData.status,
  }));

  const createdSessions: TrainingSession[] = [];

  for (const idx of targetIndices) {
    const slot = updatedSlots[idx];
    if (action === "reject") {
      updatedSlots[idx] = {
        ...slot,
        status: "rejected",
        adminNote: adminNote || "",
      };
    } else {
      updatedSlots[idx] = {
        ...slot,
        status: "approved",
      };
      const sessRef = db.collection(SESSION_COLLECTIONS.trainingSessions).doc();
      const chosenCoachId = (slot.coachId || reqData.coachId || student?.coachId || defaultCoachId || "").trim();
      if (chosenCoachId) {
        const conflictSnap = await sessionsCol(db).where("date", "==", slot.date).get();
        const hasConflict = conflictSnap.docs.some((d) => {
          const s = normalizeTrainingSession({ ...d.data(), id: d.id });
          return (s.status === "scheduled" || s.status === "pending_guardian") && s.coachId === chosenCoachId && slot.startTime < s.endTime && slot.endTime > s.startTime;
        });
        if (hasConflict) throw new AcademyError(409, "Jadwal bentrok! Pelatih yang dipilih sudah memiliki sesi latihan pada tanggal dan jam tersebut.");
      }
      if (sDoc.exists) {
        const latestStu = await db.collection(ACADEMY_COLLECTIONS.students).doc(reqData.studentId).get();
        const curRem = Number((latestStu.data() as Student | undefined)?.remainingSessions) || 0;
        if (curRem <= 0) throw new AcademyError(400, "Kuota sesi latihan murid sudah habis (0 sesi tersisa).");
        await db.collection(ACADEMY_COLLECTIONS.students).doc(reqData.studentId).update({ remainingSessions: Math.max(0, curRem - 1), updatedAt: ts });
      }
      const newSession: TrainingSession = {
        id: sessRef.id,
        title: `Latihan ${reqData.studentName}`,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        locationId: slot.locationId,
        coachId: chosenCoachId,
        program: program as any,
        studentIds: [reqData.studentId],
        status: "scheduled",
        notes: "Jadwal mandiri disetujui admin",
        registrationId: reqData.registrationId || student?.activeCycleRegistrationId || student?.activeRegistrationId || "",
        createdAt: ts,
        updatedAt: ts,
      };
      await sessRef.set(newSession);
      createdSessions.push(newSession);
    }
  }

  const stillPending = updatedSlots.some((sl) => sl.status === "pending");
  const anyApproved = updatedSlots.some((sl) => sl.status === "approved");
  const overallStatus: ScheduleRequestStatus = stillPending
    ? "pending"
    : anyApproved
    ? "approved"
    : "rejected";

  const updated: ScheduleRequest = {
    ...reqData,
    slots: updatedSlots,
    status: overallStatus,
    adminNote: action === "reject" && adminNote ? adminNote : reqData.adminNote || "",
    updatedAt: ts,
  };

  await ref.update({
    slots: updatedSlots,
    status: overallStatus,
    adminNote: updated.adminNote,
    updatedAt: ts,
  });

  return { scheduleRequest: updated, createdSessions };
}

export async function respondToAdminSessionFromPortal(
  portalToken: string,
  sessionId: string,
  action: "accept" | "reject",
  reason?: string,
  proposedSchedule?: {
    dayDateLabel?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }
): Promise<TrainingSession> {
  const db = requireDb();
  if (!portalToken || !portalToken.trim()) {
    throw new AcademyError(400, "Token portal wali tidak valid.");
  }
  const gDoc = await findGuardianDocByPortalToken(db, portalToken);
  if (!gDoc) {
    throw new AcademyError(404, "Portal wali tidak ditemukan atau tautan sudah tidak aktif.");
  }
  const guardian = normalizeAcademyEntity("guardians", { ...gDoc.data(), id: gDoc.id });

  const sRef = sessionsCol(db).doc(sessionId);
  const sSnap = await sRef.get();
  if (!sSnap.exists) {
    throw new AcademyError(404, "Jadwal latihan tidak ditemukan.");
  }
  const session = normalizeTrainingSession({ ...sSnap.data(), id: sSnap.id });
  if (session.status !== "pending_guardian" && session.status !== "scheduled") {
    throw new AcademyError(409, "Jadwal ini sudah diproses atau dibatalkan sebelumnya.");
  }

  const studentIds = Array.isArray(session.studentIds) ? session.studentIds : [];
  const stuSnaps = await Promise.all(studentIds.map((id) => studentsCol(db).doc(id).get()));
  const belongsToGuardian = stuSnaps.some(
    (st) => st.exists && normalizeAcademyEntity("students", { ...st.data(), id: st.id }).guardianId === guardian.id
  );
  if (!belongsToGuardian) {
    throw new AcademyError(403, "Anda tidak memiliki akses ke jadwal latihan ini.");
  }

  const nextStatus: TrainingSession["status"] = action === "accept" ? "scheduled" : "cancelled";
  const proposalText =
    proposedSchedule?.date && proposedSchedule?.startTime
      ? ` | Usulan Pengganti Wali: ${proposedSchedule.dayDateLabel || proposedSchedule.date} Pukul ${proposedSchedule.startTime}${proposedSchedule.endTime ? `-${proposedSchedule.endTime}` : ""} WIB`
      : "";
  const responseTag =
    action === "accept"
      ? `[DITERIMA WALI: Bapak/Ibu ${guardian.fullName} menyetujui jadwal ini]`
      : `[RESCHEDULE WALI: Bapak/Ibu ${guardian.fullName} - ${(reason || "").trim()}${proposalText}]`;

  const updated = await db.runTransaction(async (tx) => {
    const currentSnap = await tx.get(sRef);
    if (!currentSnap.exists) throw new AcademyError(404, "Jadwal latihan tidak ditemukan.");
    const current = normalizeTrainingSession({ ...currentSnap.data(), id: currentSnap.id });
    if (current.status !== "pending_guardian" && current.status !== "scheduled") {
      throw new AcademyError(409, "Jadwal ini sudah diproses atau dibatalkan sebelumnya.");
    }

    if (action === "accept" && current.status === "pending_guardian" && current.studentIds.length > 0) {
      const stuRefs = current.studentIds.map((sid) => studentsCol(db).doc(sid));
      const stuSnaps = await tx.getAll(...stuRefs);
      const tsAccept = nowIso();
      stuSnaps.forEach((stuSnap, idx) => {
        if (!stuSnap.exists) throw new AcademyError(400, "Data murid tidak ditemukan.");
        const sObj = normalizeAcademyEntity("students", { ...stuSnap.data(), id: stuSnap.id });
        const rem = Number(sObj.remainingSessions) || 0;
        if (rem <= 0) throw new AcademyError(400, `Kuota sesi latihan ${sObj.fullName} sudah habis (0 sesi tersisa).`);
        tx.update(stuRefs[idx], { remainingSessions: Math.max(0, rem - 1), updatedAt: tsAccept });
      });
    }
    if (action === "reject") {
      const sessionAttendance = await tx.get(attendanceCol(db).where("sessionId", "==", sessionId));
      const refunded = await refundAndDeleteAttendance(tx, db, sessionId, current.studentIds, "session.deleted");
      const refundedSet = new Set(refunded.map((r) => r.studentId));
      if (current.status === "scheduled") {
        const toRefund = current.studentIds.filter((sid) => !refundedSet.has(sid));
        if (toRefund.length > 0) {
          const refStus = toRefund.map((sid) => studentsCol(db).doc(sid));
          const refSnaps = await tx.getAll(...refStus);
          const tsReject = nowIso();
          refSnaps.forEach((stSnap, idx) => {
            if (!stSnap.exists) return;
            const from = Number((stSnap.data() as Student).remainingSessions) || 0;
            tx.update(refStus[idx], { remainingSessions: Math.min(4, from + 1), updatedAt: tsReject });
          });
        }
      }
      const trackedIds = new Set(current.studentIds.map((studentId) => attendanceId(sessionId, studentId)));
      sessionAttendance.docs.forEach((attendanceDoc) => {
        if (!trackedIds.has(attendanceDoc.id)) tx.delete(attendanceDoc.ref);
      });
    }

    const nextNotes = current.notes ? `${current.notes} | ${responseTag}` : responseTag;
    const updatedAt = nowIso();
    tx.update(sRef, { status: nextStatus, notes: nextNotes, updatedAt });
    return { ...current, status: nextStatus, notes: nextNotes, updatedAt };
  });

  // Bila wali menolak jadwal admin sambil mengusulkan tanggal & jam pengganti,
  // otomatis buat pengajuan jadwal baru (status: pending / Menunggu Persetujuan Admin)
  if (
    action === "reject" &&
    proposedSchedule?.date &&
    /^\d{4}-\d{2}-\d{2}$/.test(proposedSchedule.date) &&
    proposedSchedule?.startTime &&
    /^\d{2}:\d{2}$/.test(proposedSchedule.startTime)
  ) {
    const targetStuSnap = stuSnaps.find(
      (st) => st.exists && normalizeAcademyEntity("students", { ...st.data(), id: st.id }).guardianId === guardian.id
    );
    if (targetStuSnap) {
      const targetStu = normalizeAcademyEntity("students", { ...targetStuSnap.data(), id: targetStuSnap.id });
      const [h, m] = proposedSchedule.startTime.split(":").map(Number);
      const endTotal = h * 60 + m + 60;
      const computedEnd =
        proposedSchedule.endTime && /^\d{2}:\d{2}$/.test(proposedSchedule.endTime)
          ? proposedSchedule.endTime
          : `${String(Math.floor(endTotal / 60) % 24).padStart(2, "0")}:${String(endTotal % 60).padStart(2, "0")}`;

      let locName = "Kolam Renang";
      if (session.locationId) {
        const locSnap = await db.collection(ACADEMY_COLLECTIONS.locations).doc(session.locationId).get();
        if (locSnap.exists) {
          locName = (locSnap.data() as AcademyLocation).name || locName;
        }
      }

      const ts = nowIso();
      const reqRef = db.collection(SESSION_COLLECTIONS.scheduleRequests).doc();
      const newReqDoc: ScheduleRequest = {
        id: reqRef.id,
        guardianId: guardian.id,
        guardianName: guardian.fullName,
        guardianPhone: guardian.phone,
        studentId: targetStu.id,
        studentName: targetStu.fullName,
        registrationId: targetStu.activeCycleRegistrationId || targetStu.activeRegistrationId || "",
        slots: [
          {
            date: proposedSchedule.date,
            startTime: proposedSchedule.startTime,
            endTime: computedEnd,
            locationId: session.locationId || "",
            locationName: locName,
            status: "pending",
          },
        ],
        status: "pending",
        createdAt: ts,
        updatedAt: ts,
      };
      await reqRef.set(newReqDoc);
    }
  }

  return updated;
}
