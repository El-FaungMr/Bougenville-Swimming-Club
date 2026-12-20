import { REGISTRATION_STATUSES } from "./constants";

export type RegistrationStatus = typeof REGISTRATION_STATUSES[number];

export interface RegistrationInput {
  fullName: string;
  birthDate: string; // YYYY-MM-DD
  age: number;
  ageCategory?: string;
  gender?: "male" | "female";
  parentName: string;
  parentWhatsapp: string;
  program: "reguler-4" | "private";
  swimmingLevel: "pemula" | "menengah" | "mahir";
  preferredSchedule: string;
  gentleAdaptation?: boolean;
  intensiveSupport?: boolean;
  notes?: string;
  agreePrivacy: boolean;
  serviceType?: "regular" | "private";
  skillLevelChoice?: "Preschool (Adaptasi Air)" | "Beginner" | "Intermediate" | "Advanced / Achievement Program" | "unsure";
  jalurKelas?: string;
  previousSwimmingExperience?: string;
  parentNotes?: string;
  paymentMethod?: "qris" | "bank_transfer" | "cash";
  selectedBankName?: string;
  paymentProofUrl?: string;
  referralSource?: string;
  referralDetail?: string;
}

export interface RegistrationRecord extends RegistrationInput {
  id: string;
  programTitle: string;
  priceDisplay: string;
  estimatedPrice?: number;
  status: RegistrationStatus;
  adminNotes?: string;
  agreedSchedule?: string;
  createdAt: string; // ISO string
  updatedAt?: string;
  // Diisi saat pendaftar dikonversi menjadi murid (Fase 2)
  convertedStudentId?: string;
  convertedGuardianId?: string;
  convertedAt?: string;
  studentId?: string;
  guardianId?: string;
  isRenewal?: boolean;
  renewalQuotaPreallocated?: boolean;
  pendingRenewalSessions?: number;
  renewalSessionsAdded?: number;
  renewalActivatedAt?: string;
  paymentStatus?: "pending_verification" | "cash_pending" | "verified" | "rejected";
  paymentVerifiedAt?: string;
  paymentAdminNote?: string;
}

export interface AdminUser {
  email: string;
  role: "admin";
  displayName?: string;
  createdAt?: string;
}
