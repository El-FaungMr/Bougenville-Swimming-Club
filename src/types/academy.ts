/**
 * BSC Academy Management System — Skema inti Firestore (Fase 2).
 *
 * Koleksi:
 * - guardians  : Orang tua / wali
 * - students   : Murid / atlet aktif
 * - coaches    : Pelatih
 * - locations  : Lokasi kolam renang
 *
 * Semua timestamp disimpan sebagai ISO string (konsisten dengan `registrations`).
 * ID dokumen = Firestore auto-ID dan disalin ke field `id`.
 */

export const ACADEMY_COLLECTIONS = {
  guardians: "guardians",
  students: "students",
  coaches: "coaches",
  locations: "locations",
} as const;

export type AcademyEntity = keyof typeof ACADEMY_COLLECTIONS;

export const STUDENT_PROGRAMS = ["Baby", "Kids", "Youth", "Adult", "Private"] as const;
export type StudentProgram = (typeof STUDENT_PROGRAMS)[number];

export const STUDENT_LEVELS = ["Dasar", "Menengah", "Lanjutan"] as const;
export type StudentLevel = (typeof STUDENT_LEVELS)[number];

export const STUDENT_STATUSES = ["active", "paused", "graduated", "inactive"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const GENDERS = ["male", "female", "unspecified"] as const;
export type Gender = (typeof GENDERS)[number];

interface Timestamps {
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Guardian extends Timestamps {
  id: string;
  fullName: string;
  /** Format WhatsApp terstandar: hanya digit, diawali kode negara 62 (contoh: 6281234567890). */
  phone: string;
  email?: string;
  address: string;
  notes: string;
}

export interface Student extends Timestamps {
  id: string;
  fullName: string;
  nickname?: string;
  /** YYYY-MM-DD; boleh kosong bila hanya usia yang diketahui. */
  birthDate: string;
  age: number;
  gender: Gender;
  guardianId: string;
  program: StudentProgram;
  level: StudentLevel;
  status: StudentStatus;
  /** Kuota sisa pertemuan paket. */
  remainingSessions: number;
  medicalNotes?: string;
  /** ID dokumen `registrations` asal bila murid dibuat lewat konversi. */
  sourceRegistrationId?: string;
}

export interface Coach extends Timestamps {
  id: string;
  fullName: string;
  phone: string;
  specialization: string;
  isActive: boolean;
}

export interface Location extends Timestamps {
  id: string;
  name: string;
  city: string;
  address: string;
  isActive: boolean;
}

export interface AcademyEntityMap {
  guardians: Guardian;
  students: Student;
  coaches: Coach;
  locations: Location;
}

/** Field yang dikelola server dan tidak dapat diisi lewat API. */
type ServerManaged = "id" | "createdAt" | "updatedAt";

export type GuardianInput = Omit<Guardian, ServerManaged>;
export type StudentInput = Omit<Student, ServerManaged>;
export type CoachInput = Omit<Coach, ServerManaged>;
export type LocationInput = Omit<Location, ServerManaged>;

/** Hasil konversi pendaftar (`registrations`) menjadi murid. */
export interface ConvertRegistrationResult {
  registrationId: string;
  student: Student;
  guardian: Guardian;
  guardianCreated: boolean;
}
