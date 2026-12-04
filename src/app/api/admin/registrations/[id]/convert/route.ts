import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { logAdminAudit } from "@/lib/audit-log";
import { convertRegistrationToStudent } from "@/lib/academy-service";
import { errorResponse } from "@/lib/academy-api";
import { REGISTRATION_ACCEPTED_STATUS } from "@/lib/constants";

export const dynamic = "force-dynamic";

// POST: konversi pendaftar menjadi murid aktif (admin only).
// Body opsional: { gender?: "male" | "female" | "unspecified", nickname?: string }
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const text = await request.text();
    const body = text.trim() ? JSON.parse(text) : {};
    const result = await convertRegistrationToStudent(params.id, body);

    await logAdminAudit({
      actorEmail: auth.email || "unknown",
      action: "registration.convert",
      targetCollection: "registrations",
      targetId: params.id,
      changes: {
        status: { to: REGISTRATION_ACCEPTED_STATUS },
        studentId: result.student.id,
        guardianId: result.guardian.id,
        guardianCreated: result.guardianCreated,
        program: result.student.program,
        level: result.student.level,
        remainingSessions: result.student.remainingSessions,
      },
    });

    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "POST /api/admin/registrations/[id]/convert");
  }
}
