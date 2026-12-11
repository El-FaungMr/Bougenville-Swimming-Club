import { getAdminFirestore } from "./firebase-admin";

/**
 * Audit Log (Fase 1) â€” pencatatan aksi admin ke koleksi Firestore `auditLogs`.
 *
 * Prinsip:
 * - Server-side only (Firebase Admin SDK). Koleksi `auditLogs` tidak dibuka ke client
 *   (firestore.rules default-deny), sehingga hanya backend yang dapat menulis.
 * - Fail-safe: kegagalan menulis log TIDAK PERNAH menggagalkan respons utama.
 *   Fungsi ini tidak melempar error; hasilnya hanya dilaporkan lewat nilai kembalian.
 * - Data minimal: `changes` hanya memuat field yang benar-benar berubah
 *   (nilai sebelum/sesudah) atau ringkasan non-sensitif untuk penghapusan.
 */

export const AUDIT_LOG_COLLECTION = "auditLogs";

export type AuditAction =
  | "payment_settings.update" | "student.package.renew"
  | "schedule_request.approve"
  | "schedule_request.reject"
  | "registration.update"
  | "registration.delete"
  | "registration.convert"
  | `${"guardian" | "student" | "coach" | "location" | "session"}.${"create" | "update" | "delete"}`
  | "attendance.record"
  | "student.sessions_adjust"
  | "progress_report.save"
  | "progress_report.update"
  | "progress_report.delete"
  | "guardian.portal_token.ensure";

export interface AuditFieldChange {
  from: unknown;
  to: unknown;
}

export interface AuditLogInput {
  actorEmail: string;
  action: AuditAction;
  targetCollection: string;
  targetId: string;
  changes: Record<string, unknown>;
}

export interface AuditLogEntry extends AuditLogInput {
  timestamp: string; // ISO string (konsisten dengan createdAt/updatedAt registrasi)
}

/**
 * Membandingkan data sebelum dan sesudah, mengembalikan hanya field yang berubah.
 * Jika data sebelumnya tidak tersedia, `from` bernilai null.
 */
export function diffChanges(
  before: Record<string, unknown> | null,
  updates: Record<string, unknown>
): Record<string, AuditFieldChange> {
  const result: Record<string, AuditFieldChange> = {};
  for (const [key, to] of Object.entries(updates)) {
    const from = before ? before[key] ?? null : null;
    if (from !== to) {
      result[key] = { from, to };
    }
  }
  return result;
}

/**
 * Menulis satu entri audit log. Tidak pernah melempar error.
 */
export async function writeAuditLog(
  input: AuditLogInput
): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const db = getAdminFirestore();
    if (!db) {
      console.warn(
        `[Audit Log] Firebase Admin SDK tidak tersedia; log aksi "${input.action}" untuk ${input.targetCollection}/${input.targetId} tidak tersimpan.`
      );
      return { success: false, error: "Firebase Admin SDK tidak tersedia." };
    }

    const entry: AuditLogEntry = {
      actorEmail: (input.actorEmail || "unknown").trim().toLowerCase(),
      action: input.action,
      targetCollection: input.targetCollection,
      targetId: input.targetId,
      changes: input.changes || {},
      timestamp: new Date().toISOString(),
    };

    const ref = await db.collection(AUDIT_LOG_COLLECTION).add(entry);
    return { success: true, id: ref.id };
  } catch (error: any) {
    console.error(
      `[Audit Log] Gagal menulis log aksi "${input.action}" untuk ${input.targetCollection}/${input.targetId}:`,
      error?.message || error
    );
    return { success: false, error: error?.message || "Gagal menulis audit log." };
  }
}

/** Alias Fase 2: nama yang dipakai API admin Academy. Perilaku identik (fail-safe). */
export const logAdminAudit = writeAuditLog;
