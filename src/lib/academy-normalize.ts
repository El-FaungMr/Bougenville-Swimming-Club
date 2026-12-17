import type {
  AcademyEntity,
  AcademyEntityMap,
  Guardian,
  ProgressReport,
  Student,
  TrainingSession,
} from "@/types/academy";
import type { RegistrationRecord } from "@/lib/types";

type DataRecord = Record<string, unknown>;

function asRecord(value: unknown): DataRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as DataRecord
    : {};
}

export function safeString(value: unknown): string {
  return String(value ?? "");
}

export function safeDateString(value: unknown, dateOnly = false): string {
  if (typeof value === "string") {
    if (!dateOnly) return value;
    return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ""
      : dateOnly
      ? value.toISOString().slice(0, 10)
      : value.toISOString();
  }
  if (value !== null && typeof value === "object") {
    const record = asRecord(value);
    const seconds = record.seconds ?? record._seconds;
    if (typeof seconds === "number" && Number.isFinite(seconds)) {
      const date = new Date(seconds * 1000);
      if (!Number.isNaN(date.getTime())) {
        return dateOnly ? date.toISOString().slice(0, 10) : date.toISOString();
      }
    }
    const timestamp = value as { toDate?: () => Date };
    if (typeof timestamp.toDate === "function") {
      const date = timestamp.toDate();
      if (!Number.isNaN(date.getTime())) {
        return dateOnly ? date.toISOString().slice(0, 10) : date.toISOString();
      }
    }
  }
  return "";
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function normalizeAcademyEntity<E extends AcademyEntity>(
  entity: E,
  value: unknown
): (AcademyEntityMap & Record<string, unknown>)[E] {
  const record = asRecord(value);
  const base = {
    ...record,
    id: safeString(record.id),
    createdAt: safeDateString(record.createdAt),
    updatedAt: safeDateString(record.updatedAt),
  };

  if (entity === "guardians") {
    const cycles = asRecord(record.portalTokenCycles);
    return {
      ...base,
      fullName: safeString(record.fullName),
      phone: safeString(record.phone),
      address: safeString(record.address),
      notes: safeString(record.notes),
      portalToken: safeString(record.portalToken),
      portalTokens: stringArray(record.portalTokens),
      portalTokenCycles: cycles,
    } as (AcademyEntityMap & Record<string, unknown>)[E];
  }

  if (entity === "students") {
    return {
      ...base,
      fullName: safeString(record.fullName),
      nickname: safeString(record.nickname),
      birthDate: safeDateString(record.birthDate, true),
      guardianId: safeString(record.guardianId),
      program: safeString(record.program) || "Reguler 4 Pertemuan",
      level: safeString(record.level) || "Belum Ditentukan",
      status: safeString(record.status) || "inactive",
      remainingSessions: Number.isFinite(Number(record.remainingSessions))
        ? Number(record.remainingSessions)
        : 0,
      cycleStartedAt: safeDateString(record.cycleStartedAt),
      activeRegistrationId: safeString(record.activeRegistrationId),
      sourceRegistrationId: safeString(record.sourceRegistrationId),
    } as (AcademyEntityMap & Record<string, unknown>)[E];
  }

  if (entity === "coaches") {
    return {
      ...base,
      fullName: safeString(record.fullName),
      phone: safeString(record.phone),
      specialization: safeString(record.specialization),
      isActive: record.isActive === true,
    } as (AcademyEntityMap & Record<string, unknown>)[E];
  }

  return {
    ...base,
    name: safeString(record.name),
    city: safeString(record.city),
    address: safeString(record.address),
    isActive: record.isActive === true,
  } as (AcademyEntityMap & Record<string, unknown>)[E];
}

export function normalizeTrainingSession(value: unknown): TrainingSession {
  const record = asRecord(value);
  const status = safeString(record.status);
  return {
    ...record,
    id: safeString(record.id),
    title: safeString(record.title),
    date: safeDateString(record.date, true),
    startTime: safeString(record.startTime),
    endTime: safeString(record.endTime),
    locationId: safeString(record.locationId),
    coachId: safeString(record.coachId),
    program: safeString(record.program) || "Reguler 4 Pertemuan",
    studentIds: stringArray(record.studentIds),
    status: ["scheduled", "pending_guardian", "completed", "cancelled"].includes(status)
      ? status
      : "cancelled",
    registrationId: safeString(record.registrationId),
    notes: safeString(record.notes),
    createdAt: safeDateString(record.createdAt),
    updatedAt: safeDateString(record.updatedAt),
  } as TrainingSession;
}

export function normalizeProgressReport(value: unknown): ProgressReport {
  const record = asRecord(value);
  return {
    ...record,
    id: safeString(record.id),
    sessionId: safeString(record.sessionId),
    studentId: safeString(record.studentId),
    coachId: safeString(record.coachId),
    sessionDate: safeDateString(record.sessionDate, true),
    createdAt: safeDateString(record.createdAt),
    updatedAt: safeDateString(record.updatedAt),
    focusSkill: safeString(record.focusSkill),
    levelNote: safeString(record.levelNote),
    coachFeedback: safeString(record.coachFeedback),
    parentSummary: safeString(record.parentSummary),
    reportPdfUrl: safeString(record.reportPdfUrl),
    sessionsIncluded: Array.isArray(record.sessionsIncluded)
      ? record.sessionsIncluded.filter((item) => item !== null && typeof item === "object")
      : [],
  } as ProgressReport;
}

export function normalizeRegistration(value: unknown): RegistrationRecord {
  const record = asRecord(value);
  const program = safeString(record.program);
  const status = safeString(record.status);
  const statuses = ["Baru", "Dihubungi", "Terjadwal", "Diterima", "Selesai", "Dibatalkan"];
  return {
    ...record,
    id: safeString(record.id),
    fullName: safeString(record.fullName),
    birthDate: safeDateString(record.birthDate, true),
    age: Number.isFinite(Number(record.age)) ? Number(record.age) : 0,
    parentName: safeString(record.parentName),
    parentWhatsapp: safeString(record.parentWhatsapp),
    program: program === "reguler-4" ? "reguler-4" : "private",
    swimmingLevel: safeString(record.swimmingLevel) || "pemula",
    preferredSchedule: safeString(record.preferredSchedule),
    agreePrivacy: record.agreePrivacy === true,
    programTitle: safeString(record.programTitle),
    priceDisplay: safeString(record.priceDisplay),
    status: statuses.includes(status) ? status : "Baru",
    createdAt: safeDateString(record.createdAt),
    updatedAt: safeDateString(record.updatedAt),
    jalurKelas: safeString(record.jalurKelas),
    skillLevelChoice: safeString(record.skillLevelChoice),
    referralSource: safeString(record.referralSource),
    referralDetail: safeString(record.referralDetail),
    paymentMethod: safeString(record.paymentMethod),
    paymentStatus: safeString(record.paymentStatus),
    paymentVerifiedAt: safeDateString(record.paymentVerifiedAt),
    paymentAdminNote: safeString(record.paymentAdminNote),
    selectedBankName: safeString(record.selectedBankName),
    adminNotes: safeString(record.adminNotes),
    agreedSchedule: safeString(record.agreedSchedule),
  } as RegistrationRecord;
}

export function normalizeStudent(value: unknown): Student {
  return normalizeAcademyEntity("students", value);
}

export function normalizeGuardian(value: unknown): Guardian {
  return normalizeAcademyEntity("guardians", value);
}
