import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { ensureGuardianPortalToken, AcademyError } from "@/lib/academy-service";
import { logAdminAudit } from "@/lib/audit-log";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await ensureGuardianPortalToken(params.id);
    await logAdminAudit({
      actorEmail: auth.email || "admin@bougenville.sc",
      action: "guardian.portal_token.ensure",
      targetCollection: "guardians",
      targetId: params.id,
      changes: { portalEnabled: result.portalEnabled },
    });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/admin/guardians/[id]/portal-token error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
  }
}

