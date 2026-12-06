import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { updateProgressReport, deleteProgressReport } from "@/lib/academy-service";
import { logAdminAudit } from "@/lib/audit-log";
import { SESSION_COLLECTIONS } from "@/types/academy";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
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
    const data = await updateProgressReport(params.id, body);
    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "progress_report.update",
      targetCollection: SESSION_COLLECTIONS.progressReports,
      targetId: params.id,
      changes: { updated: true, studentId: data.studentId, focusSkill: data.focusSkill },
    });
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    console.error("PUT /api/admin/progress-reports/[id] error:", err);
    return NextResponse.json({ error: err?.message || "Terjadi kesalahan internal server." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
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
  } catch (err: any) {
    console.error("DELETE /api/admin/progress-reports/[id] error:", err);
    return NextResponse.json({ error: err?.message || "Terjadi kesalahan internal server." }, { status: 500 });
  }
}

