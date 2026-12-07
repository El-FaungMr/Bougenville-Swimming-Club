import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { listScheduleRequests, updateScheduleRequestStatus, AcademyError } from "@/lib/academy-service";
import { errorResponse } from "@/lib/academy-api";
import { logAdminAudit } from "@/lib/audit-log";
import { SESSION_COLLECTIONS } from "@/types/academy";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const list = await listScheduleRequests();
    return NextResponse.json({ success: true, data: list });
  } catch (error) {
    return errorResponse(error, "GET /api/admin/schedule-requests");
  }
}

type Ctx = { params: { id: string } };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const body = await request.json();
    const action = body.action as "approve" | "reject";
    const adminNote = body.adminNote as string | undefined;

    if (!action || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "Aksi wajib 'approve' atau 'reject'." }, { status: 400 });
    }

    const slotIndex = typeof body?.slotIndex === "number" ? body.slotIndex : undefined;
    const { scheduleRequest, createdSessions } = await updateScheduleRequestStatus(params.id, action, adminNote, slotIndex);

    await logAdminAudit({
      actorEmail: auth.email || "admin",
      action: action === "approve" ? "schedule_request.approve" : "schedule_request.reject",
      targetCollection: SESSION_COLLECTIONS.scheduleRequests,
      targetId: params.id,
      changes: { action, status: scheduleRequest.status, sessionsCreated: createdSessions?.length || 0 },
    });

    return NextResponse.json({ success: true, data: scheduleRequest, createdSessions });
  } catch (error) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return errorResponse(error, "PATCH /api/admin/schedule-requests/[id]");
  }
}
