import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { listProgressReports, saveProgressReport } from "@/lib/academy-service";
import { logAdminAudit } from "@/lib/audit-log";
import { SESSION_COLLECTIONS } from "@/types/academy";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const url = new URL(request.url);
    const studentId = url.searchParams.get("studentId") || undefined;
    const sessionId = url.searchParams.get("sessionId") || undefined;
    const data = await listProgressReports({ studentId, sessionId });
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    console.error("GET /api/admin/progress-reports error:", err);
    return NextResponse.json({ error: err?.message || "Terjadi kesalahan internal server." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const text = await request.text();
    const body = text.trim() ? JSON.parse(text) : {};
    if (body && typeof body === "object") {
      if ("reportPdfUrl" in body) {
        const val = body.reportPdfUrl;
        body.reportPdfUrl = val && typeof val === "string" && val.trim() ? val.trim() : null;
      }
    }
    const data = await saveProgressReport(body);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "progress_report.save",
      targetCollection: SESSION_COLLECTIONS.progressReports,
      targetId: data.id,
      changes: { saved: true, studentId: data.studentId, sessionId: data.sessionId, focusSkill: data.focusSkill },
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/admin/progress-reports error:", err);
    return NextResponse.json({ error: err?.message || "Terjadi kesalahan internal server." }, { status: 500 });
  }
}

