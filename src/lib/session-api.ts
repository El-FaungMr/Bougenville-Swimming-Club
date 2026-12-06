import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest, type AdminAuthResult } from "./admin-auth";
import { logAdminAudit, diffChanges } from "./audit-log";
import { errorResponse } from "./academy-api";
import {
  createSession,
  deleteSession,
  deleteProgressReport,
  listAttendance,
  listProgressReports,
  listSessions,
  parseSessionFilters,
  saveAttendance,
  saveProgressReport,
  updateProgressReport,
  updateSession,
} from "./academy-service";
import { ACADEMY_COLLECTIONS, SESSION_COLLECTIONS, type SessionBalanceChange, type TrainingSession } from "@/types/academy";

/**
 * Handler API admin Jadwal & Absensi (Fase 4).
 * Setiap handler: verifyAdminRequest → service (transaksi Firestore) → audit log (fail-safe).
 */

type Ctx = { params: { id: string } };

async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  return text.trim() ? JSON.parse(text) : {};
}

async function guard(request: NextRequest): Promise<AdminAuthResult | NextResponse> {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  return auth;
}

/** Setiap perubahan saldo sesi murid dicatat sebagai entri audit tersendiri. */
async function logBalanceChanges(actorEmail: string, sessionId: string, changes: SessionBalanceChange[]) {
  await Promise.all(
    changes.map((c) =>
      logAdminAudit({
        actorEmail,
        action: "student.sessions_adjust",
        targetCollection: ACADEMY_COLLECTIONS.students,
        targetId: c.studentId,
        changes: { remainingSessions: { from: c.from, to: c.to }, reason: c.reason, sessionId },
      })
    )
  );
}

/** Ringkasan jadwal non-pribadi untuk audit log (tanpa nama murid). */
function sessionSummary(s: TrainingSession) {
  return {
    title: s.title,
    date: s.date,
    startTime: s.startTime,
    endTime: s.endTime,
    locationId: s.locationId,
    coachId: s.coachId,
    program: s.program,
    status: s.status,
    participantCount: s.studentIds.length,
  };
}

export async function sessionsGET(request: NextRequest) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const data = await listSessions(parseSessionFilters(new URL(request.url).searchParams));
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return errorResponse(error, "GET /api/admin/sessions");
  }
}

export async function sessionsPOST(request: NextRequest) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const session = await createSession(await readJson(request));
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "session.create",
      targetCollection: SESSION_COLLECTIONS.trainingSessions,
      targetId: session.id,
      changes: { created: true, ...sessionSummary(session) },
    });
    return NextResponse.json({ success: true, data: session }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "POST /api/admin/sessions");
  }
}

export async function sessionPATCH(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const { before, after, balanceChanges } = await updateSession(params.id, await readJson(request));
    const diff = diffChanges(sessionSummary(before), sessionSummary(after));
    const addedIds = after.studentIds.filter((x) => !before.studentIds.includes(x));
    const removedIds = before.studentIds.filter((x) => !after.studentIds.includes(x));
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "session.update",
      targetCollection: SESSION_COLLECTIONS.trainingSessions,
      targetId: params.id,
      changes: {
        ...diff,
        ...(after.notes !== before.notes ? { notes: { changed: true } } : {}),
        ...(addedIds.length ? { participantsAdded: addedIds } : {}),
        ...(removedIds.length ? { participantsRemoved: removedIds } : {}),
      },
    });
    await logBalanceChanges(auth.email || "unknown", params.id, balanceChanges);
    return NextResponse.json({ success: true, data: after, balanceChanges });
  } catch (error) {
    return errorResponse(error, "PATCH /api/admin/sessions/[id]");
  }
}

export async function sessionDELETE(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const { session, balanceChanges } = await deleteSession(params.id);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "session.delete",
      targetCollection: SESSION_COLLECTIONS.trainingSessions,
      targetId: params.id,
      changes: { deleted: true, snapshot: sessionSummary(session), refundedStudents: balanceChanges.length },
    });
    await logBalanceChanges(auth.email || "unknown", params.id, balanceChanges);
    return NextResponse.json({
      success: true,
      message: "Jadwal dihapus.",
      balanceChanges,
    });
  } catch (error) {
    return errorResponse(error, "DELETE /api/admin/sessions/[id]");
  }
}

export async function attendanceGET(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const data = await listAttendance(params.id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return errorResponse(error, "GET /api/admin/sessions/[id]/attendance");
  }
}

export async function attendancePOST(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const result = await saveAttendance(params.id, await readJson(request), auth.email || "unknown");
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "attendance.record",
      targetCollection: SESSION_COLLECTIONS.trainingSessions,
      targetId: params.id,
      changes: {
        sessionStatus: result.sessionStatus,
        records: result.attendance.map((a) => ({
          studentId: a.studentId,
          status: a.status,
          sessionDeducted: a.sessionDeducted,
        })),
        balanceChanges: result.balanceChanges.length,
        quotaExhausted: result.quotaExhausted,
      },
    });
    await logBalanceChanges(auth.email || "unknown", params.id, result.balanceChanges);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return errorResponse(error, "POST /api/admin/sessions/[id]/attendance");
  }
}

export async function progressReportsGET(request: NextRequest) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const url = new URL(request.url);
    const studentId = url.searchParams.get("studentId") || undefined;
    const sessionId = url.searchParams.get("sessionId") || undefined;
    const data = await listProgressReports({ studentId, sessionId });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return errorResponse(error, "GET /api/admin/progress-reports");
  }
}

export async function progressReportsPOST(request: NextRequest) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await readJson(request);
    const data = await saveProgressReport(body);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "progress_report.save",
      targetCollection: SESSION_COLLECTIONS.progressReports,
      targetId: data.id,
      changes: { saved: true, studentId: data.studentId, sessionId: data.sessionId, focusSkill: data.focusSkill },
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "POST /api/admin/progress-reports");
  }
}


export async function progressReportsPUT(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await readJson(request);
    const data = await updateProgressReport(params.id, body);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "progress_report.update",
      targetCollection: SESSION_COLLECTIONS.progressReports,
      targetId: params.id,
      changes: { updated: true, studentId: data.studentId, focusSkill: data.focusSkill },
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return errorResponse(error, "PUT /api/admin/progress-reports/[id]");
  }
}

export async function progressReportsDELETE(request: NextRequest, { params }: Ctx) {
  const auth = await guard(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const data = await deleteProgressReport(params.id);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "progress_report.delete",
      targetCollection: SESSION_COLLECTIONS.progressReports,
      targetId: params.id,
      changes: { deleted: true, studentId: data.studentId },
    });
    return NextResponse.json({ success: true, message: "Laporan perkembangan berhasil dihapus." });
  } catch (error) {
    return errorResponse(error, "DELETE /api/admin/progress-reports/[id]");
  }
}

