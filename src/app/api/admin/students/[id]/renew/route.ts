import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { renewStudentPackage, AcademyError } from "@/lib/academy-service";
import { logAdminAudit } from "@/lib/audit-log";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const program =
      body.program === "Reguler 4 Pertemuan" ? "Reguler 4 Pertemuan" : "Private (1-on-1)";
    const paymentMethod = ["qris", "bank_transfer", "cash"].includes(body.paymentMethod)
      ? body.paymentMethod
      : "cash";
    const paymentStatus = ["pending_verification", "cash_pending", "verified"].includes(body.paymentStatus)
      ? body.paymentStatus
      : undefined;

    const result = await renewStudentPackage({
      studentId: params.id,
      program,
      paymentMethod,
      selectedBankName: typeof body.selectedBankName === "string" ? body.selectedBankName : "",
      paymentStatus,
      adminNotes: typeof body.adminNotes === "string" ? body.adminNotes : "",
    });

    await logAdminAudit({
      actorEmail: auth.email || "admin@bougenville.sc",
      action: "student.package.renew",
      targetCollection: "students",
      targetId: params.id,
      changes: {
        program: result.program,
        estimatedPrice: result.estimatedPrice,
        remainingSessions: result.remainingSessions,
        registrationId: result.registrationId,
      },
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/admin/students/[id]/renew error:", error);
    return NextResponse.json({ error: "Gagal memproses perpanjangan paket." }, { status: 500 });
  }
}
