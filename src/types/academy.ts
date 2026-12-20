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

export type AgeCategory = "Baby" | "Kids" | "Youth" | "Adult";

export function getAgeCategory(age: number): AgeCategory {
  if (age < 4) return "Baby";
  if (age <= 11) return "Kids";
  if (age <= 17) return "Youth";
  return "Adult";
}

export function calculateAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split("-");
  if (parts.length !== 3) {
    const b = new Date(birthDate);
    if (isNaN(b.getTime())) return null;
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    const m = t.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
    return age >= 0 ? age : null;
  }
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const b = new Date(year, month, day);
  if (isNaN(b.getTime())) return null;
  const t = new Date();
  let age = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
  return age >= 0 ? age : null;
}

export const ACADEMY_COLLECTIONS = {
  guardians: "guardians",
  students: "students",
  coaches: "coaches",
  locations: "locations",
  informationItems: "informationItems",
} as const;

export type AcademyEntity = keyof typeof ACADEMY_COLLECTIONS;

export const STUDENT_PROGRAMS = ["Private (1-on-1)", "Reguler 4 Pertemuan"] as const;
export type StudentProgram = (typeof STUDENT_PROGRAMS)[number];

export const STUDENT_LEVELS = ["Preschool (Adaptasi Air)", "Beginner", "Intermediate", "Advanced / Achievement Program", "Belum Ditentukan"] as const;
export type StudentLevel = (typeof STUDENT_LEVELS)[number] | "Dasar" | "Menengah" | "Lanjutan";

export const STUDENT_STATUSES = ["active", "paused", "graduated", "inactive"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const GENDERS = ["male", "female", "unspecified"] as const;

// ---- Fase 4: Jadwal latihan & absensi ----
export const SESSION_COLLECTIONS = {
  trainingSessions: "trainingSessions",
  attendance: "attendance",
  progressReports: "progressReports",
  scheduleRequests: "scheduleRequests",
} as const;

export const SESSION_PROGRAMS = ["Reguler 4 Pertemuan", "Private (1-on-1)", "Kids", "Baby", "Youth", "Adult", "Private"] as const;
export type SessionProgram = (typeof SESSION_PROGRAMS)[number];

export const SESSION_STATUSES = ["pending_guardian", "scheduled", "completed", "cancelled"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ATTENDANCE_STATUSES = ["hadir", "izin", "alpha", "present", "excused", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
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
  relationship?: string;
  address: string;
  emergencyContact?: string;
  notes: string;
  /** Token akses unik untuk Parent Portal. */
  portalToken?: string;
  /** Daftar seluruh token aktif (termasuk token periode sebelumnya agar link lama tetap bisa diakses). */
  portalTokens?: string[];
  /** Siklus siswa yang ditampilkan saat tautan portal tertentu dibuka. */
  portalTokenCycles?: Record<string, {
    studentCycles: Record<string, {
      cycleStartedAt: string;
      registrationId: string;
      remainingSessions: number;
      program: string;
    }>;
  }>;
  /** Status aktif akses Parent Portal. */
  portalEnabled?: boolean;
  /** Timestamp terakhir akses Parent Portal (ISO string). */
  portalLastAccessedAt?: string;
}


export type ServiceType = "regular" | "private";
export type SkillLevel = "Beginner" | "Intermediate" | "Advanced" | "Belum Ditentukan";
export type AgeGroupLabel =
  | "Usia Dini (3–5)"
  | "Anak (6–12)"
  | "Remaja (13–17)"
  | "Dewasa (18+)"
  | "Usia Belum Tersedia";
export type AssessmentStatus = "Menunggu Asesmen Pelatih" | "Sudah Dinilai Pelatih";

export interface AssessmentHistoryEntry {
  date: string;
  assessedBy: string;
  assessmentStatus: AssessmentStatus;
  skillLevel: SkillLevel;
  previousSkillLevel?: SkillLevel | string;
  masteredSkills?: string;
  skillsToImprove?: string;
  trainingFocus?: string;
  nextTrainingTarget?: string;
  notes?: string;
}

export function getAgeGroupFromAge(age?: number | null, birthDate?: string | null): AgeGroupLabel {
  let resolvedAge: number | null =
    typeof age === "number" && Number.isFinite(age) && age > 0 ? Math.round(age) : null;
  if (resolvedAge === null && birthDate) {
    const calc = calculateAge(birthDate);
    if (calc !== null && calc >= 0) resolvedAge = calc;
  }
  if (resolvedAge === null || resolvedAge <= 0) return "Usia Belum Tersedia";
  if (resolvedAge <= 5) return "Usia Dini (3–5)";
  if (resolvedAge <= 12) return "Anak (6–12)";
  if (resolvedAge <= 17) return "Remaja (13–17)";
  return "Dewasa (18+)";
}

export function normalizeServiceType(program?: string, serviceType?: string): ServiceType {
  if (serviceType === "private" || serviceType === "regular") return serviceType;
  const p = (program || "").toLowerCase();
  return p.includes("private") ? "private" : "regular";
}

export function normalizeSkillLevel(level?: string, skillLevel?: string): SkillLevel {
  const raw = (skillLevel || "").trim();
  if (raw === "Beginner" || raw === "Intermediate" || raw === "Advanced" || raw === "Belum Ditentukan") {
    return raw;
  }
  const l = (level || "").trim().toLowerCase();
  if (l.includes("preschool") || l.includes("adaptasi air")) return "Beginner";
  if (l === "beginner" || l === "dasar" || l === "pemula") return "Beginner";
  if (l === "intermediate" || l === "menengah") return "Intermediate";
  if (l === "advanced" || l === "lanjutan" || l === "mahir") return "Advanced";
  return "Belum Ditentukan";
}

export interface Student extends Timestamps {
  id: string;
  fullName: string;
  nickname?: string;
  /** YYYY-MM-DD; boleh kosong bila hanya usia yang diketahui. */
  birthDate: string;
  age: number;
  ageCategory?: AgeCategory | string;
  gender: Gender | string;
  address?: string;
  preferredPool?: string;
  guardianId: string;
  program: StudentProgram;
  level: StudentLevel;
  status: StudentStatus;
  /** Kuota sisa pertemuan paket. */
  remainingSessions: number;
  totalSessions?: number;
  pendingRenewalSessions?: number;
  activePaymentStatus?: "pending_verification" | "cash_pending" | "verified" | "rejected";
  activeRegistrationId?: string;
  activeCycleRegistrationId?: string;
  cycleStartedAt?: string;
  packagePrice?: number;
  coachId?: string;
  medicalNotes?: string;
  /** ID dokumen `registrations` asal bila murid dibuat lewat konversi. */
  sourceRegistrationId?: string;
  estimatedPrice?: number;
  priceDisplay?: string;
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

/** Jadwal sesi latihan (koleksi `trainingSessions`). */
export interface TrainingSession extends Timestamps {
  id: string;
  registrationId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  locationId: string;
  coachId: string;
  program: SessionProgram;
  studentIds: string[];
  status: SessionStatus;
  notes: string;
}

export type TrainingSessionInput = Omit<TrainingSession, ServerManaged>;

/**
 * Absensi satu murid pada satu sesi (koleksi `attendance`).
 * ID dokumen deterministik `${sessionId}_${studentId}` sehingga penyimpanan ulang bersifat idempoten.
 */
export interface AttendanceRecord {
  id: string;
  createdAt?: string;
  registrationId?: string;
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  /** true bila kuota murid sudah dipotong 1 untuk sesi ini (mencegah potong ganda). */
  sessionDeducted: boolean;
  notes: string;
  recordedBy: string; // email admin
  updatedAt: string;
}

export interface SessionBalanceChange {
  studentId: string;
  from: number;
  to: number;
  reason: "attendance.present" | "attendance.corrected" | "session.deleted" | "session.participant_removed" | "session.participant_added";
}

export interface SaveAttendanceResult {
  sessionId: string;
  sessionStatus: SessionStatus;
  attendance: AttendanceRecord[];
  balanceChanges: SessionBalanceChange[];
  /** Murid yang hadir tetapi kuotanya sudah 0 (tidak dipotong). */
  quotaExhausted: string[];
  hadirCount: number;
  izinCount: number;
  alphaCount: number;
  deductedCount: number;
  refundedCount: number;
  lowOrZeroQuotaStudents: string[];
}

// ---- Fase 5: Laporan Perkembangan Anak (Progress Reports) ----
export const PROGRESS_SKILLS = [
  "Water Confidence (Pengenalan Air)",
  "Bobbing & Breathing (Pernapasan)",
  "Kicking Mechanics (Gerakan Kaki)",
  "Freestyle Arm Entry & Pull (Gaya Bebas)",
  "Backstroke Technique (Gaya Punggung)",
  "Breaststroke Timing (Gaya Dada)",
  "Butterfly Coordination (Gaya Kupu-kupu)",
  "Endurance & Stamina (Daya Tahan)",
] as const;

export type ProgressSkill = (typeof PROGRESS_SKILLS)[number];

export interface IncludedSessionItem {
  sessionNumber: number; // 1..N
  sessionId: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  locationName: string;
  coachName: string;
}

export interface ProgressReport extends Timestamps {
  id: string;
  sessionId: string;
  studentId: string;
  registrationId?: string;
  coachId: string;
  sessionDate: string; // YYYY-MM-DD
  focusSkill: string;
  levelNote: string;
  coachFeedback: string;
  parentSummary: string;
  reportPdfUrl?: string;
  sessionsIncluded?: IncludedSessionItem[];
  coveredSessionCount?: number;
}

export type ProgressReportInput = Omit<ProgressReport, "id" | "createdAt" | "updatedAt">;

export type ScheduleRequestStatus = "pending" | "approved" | "rejected";

export interface ScheduleRequestSlot {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  locationId: string;
  locationName: string;
  coachId?: string;
  coachName?: string;
  status?: ScheduleRequestStatus;
  adminNote?: string;
}

export interface ScheduleRequest extends Timestamps {
  id: string;
  guardianId: string;
  guardianName: string;
  guardianPhone: string;
  studentId: string;
  registrationId?: string;
  studentName: string;
  coachId?: string;
  coachName?: string;
  slots: ScheduleRequestSlot[];
  status: ScheduleRequestStatus;
  adminNote?: string;
}

export interface ParentPortalActiveInvoice {
  id: string;
  invoiceNumber: string;
  isPaid: boolean;
  paymentStatus: string;
  fullName: string;
  parentName: string;
  whatsapp: string;
  program: string;
  programLabel: string;
  amount: number;
  paymentMethod: string;
  selectedBankName: string;
  paidAt: string;
  createdAt: string;
}
export type InformationTarget = "public" | "guardian" | "both";
export type InformationStatus = "draft" | "published";

export interface InformationItem extends Timestamps {
  id: string;
  title: string;
  category: string;
  publishDate: string; // YYYY-MM-DD
  content: string;
  status: InformationStatus;
  target: InformationTarget;
  photoUrl?: string | null;
  pdfUrl?: string | null;
  pdfLabel?: string | null;
}


export interface ParentPortalOverview {
  coaches?: Array<{ id: string; name: string; role?: string }>;
  guardian: {
    id: string;
    fullName: string;
    phoneMasked: string;
    portalToken?: string;
  };
  locations: Array<{
    id: string;
    name: string;
    city: string;
    address: string;
  }>;
  scheduleRequests: ScheduleRequest[];
  clubCalendarSlots: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    isOwnStudent: boolean;
    studentNames: string[];
    title?: string;
    program?: string;
    locationName?: string;
    coachId?: string;
    coachName?: string;
  }>;
  students: Array<{
    id: string;
    fullName: string;
    birthDate?: string;
    age?: number;
    program: string;
    level: string;
    status: StudentStatus;
    remainingSessions: number;
    cycleStartedAt?: string;
    activeRegistrationId?: string;
    isArchivedCycle?: boolean;
    activeInvoice?: ParentPortalActiveInvoice | null;
    coachId?: string;
    preferredPool?: string;
    ageCategory?: string;
    upcomingSessions: Array<{
      id: string;
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      locationName: string;
      coachName: string;
    }>;
    recentAttendance: Array<{
      sessionId: string;
      date: string;
      title: string;
      startTime: string;
      endTime: string;
      locationName: string;
      status: AttendanceStatus;
      sessionDeducted: boolean;
    }>;
    progressReports: ProgressReport[];
    pendingGuardianSessions?: { id: string; title: string; date: string; startTime: string; endTime: string; locationName: string; coachName: string; }[];
  }>;
  informationItems: InformationItem[];
}


