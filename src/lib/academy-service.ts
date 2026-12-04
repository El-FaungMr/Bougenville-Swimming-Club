import type { Firestore, Query } from "firebase-admin/firestore";
import { getAdminFirestore } from "./firebase-admin";
import { REGISTRATION_ACCEPTED_STATUS } from "./constants";
import type { RegistrationRecord } from "./types";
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
  type StudentLevel,
  type StudentProgram,
} from "@/types/academy";

/**
 * Service layer server-side BSC Academy (Fase 2) — Firebase Admin SDK.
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
    program: { type: "string", label: "Program", required: true, max: 20, enum: STUDENT_PROGRAMS },
    level: { type: "string", label: "Level", required: true, max: 20, enum: STUDENT_LEVELS },
    status: { type: "string", label: "Status murid", max: 20, enum: STUDENT_STATUSES, default: "active" },
    remainingSessions: { type: "int", label: "Sisa pertemuan", min: 0, max: 500, default: 0 },
    medicalNotes: { type: "string", label: "Catatan medis", max: 1000, default: "" },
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
    if (computed === null || computed < 1) {
      throw new AcademyError(400, "Usia atau tanggal lahir murid wajib diisi.");
    }
    data.age = computed;
  }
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
    .map((d) => d.data() as AcademyEntityMap[E])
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
  return snap.exists ? (snap.data() as AcademyEntityMap[E]) : null;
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
    if (computed !== null && computed >= 1) updates.age = computed;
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

  await ref.delete();
  return snap.data() as AcademyEntityMap[E];
}

// ---------------------------------------------------------------
// Konversi pendaftar -> murid
// ---------------------------------------------------------------

/** Program murid otomatis dari usia; paket Private tetap Private. */
export function programFromRegistration(regProgram: string, age: number): StudentProgram {
  if (regProgram === "private") return "Private";
  if (age <= 4) return "Baby";
  if (age <= 12) return "Kids";
  if (age <= 17) return "Youth";
  return "Adult";
}

const LEVEL_MAP: Record<string, StudentLevel> = {
  pemula: "Dasar",
  menengah: "Menengah",
  mahir: "Lanjutan",
};

const SESSIONS_BY_PACKAGE: Record<string, number> = {
  "reguler-3": 3,
  "reguler-4": 4,
  private: 0, // diisi admin setelah harga final Private disepakati
};

export interface ConvertOptions {
  gender?: string;
  nickname?: string;
}

function parseConvertOptions(body: unknown): ConvertOptions {
  if (body === null || body === undefined) return {};
  if (typeof body !== "object" || Array.isArray(body)) {
    throw new AcademyError(400, "Body permintaan harus berupa objek JSON.");
  }
  const b = body as Record<string, unknown>;
  const unknownKeys = Object.keys(b).filter((k) => k !== "gender" && k !== "nickname");
  if (unknownKeys.length) throw new AcademyError(400, `Field tidak dikenal: ${unknownKeys.join(", ")}.`);
  const opts: ConvertOptions = {};
  if (b.gender !== undefined) {
    if (typeof b.gender !== "string" || !(GENDERS as readonly string[]).includes(b.gender)) {
      throw new AcademyError(400, `Jenis kelamin harus salah satu dari: ${GENDERS.join(", ")}.`);
    }
    opts.gender = b.gender;
  }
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
    if (!guardianSnap.empty) {
      guardian = guardianSnap.docs[0].data() as Guardian;
    } else {
      const gRef = db.collection(ACADEMY_COLLECTIONS.guardians).doc();
      guardian = {
        id: gRef.id,
        fullName: (reg.parentName || "").trim(),
        phone,
        email: "",
        address: "",
        notes: `Dibuat otomatis dari pendaftaran ${registrationId}.`,
        createdAt: ts,
        updatedAt: ts,
      };
      tx.set(gRef, guardian);
      guardianCreated = true;
    }

    const age = Number(reg.age) || 0;
    const sRef = db.collection(ACADEMY_COLLECTIONS.students).doc();
    const student: Student = {
      id: sRef.id,
      fullName: (reg.fullName || "").trim(),
      nickname: opts.nickname || "",
      birthDate: reg.birthDate || "",
      age,
      gender: (opts.gender as Student["gender"]) || "unspecified",
      guardianId: guardian.id,
      program: programFromRegistration(reg.program, age),
      level: LEVEL_MAP[reg.swimmingLevel] || "Dasar",
      status: "active",
      remainingSessions: SESSIONS_BY_PACKAGE[reg.program] ?? 0,
      medicalNotes: (reg.notes || "").trim(),
      sourceRegistrationId: registrationId,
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
