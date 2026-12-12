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
    if (!["Reguler 4 Pertemuan", "Private (1-on-1)"].includes(body.program)) {
      return NextResponse.json({ error: "Paket perpanjangan tidak valid." }, { status: 400 });
    }
    if (!["qris", "bank_transfer", "cash"].includes(body.paymentMethod)) {
      return NextResponse.json({ error: "Metode pembayaran tidak valid." }, { status: 400 });
    }
    if (typeof body.amount !== "number" || !Number.isFinite(body.amount) || body.amount < 1) {
      return NextResponse.json({ error: "Nominal tagihan harus lebih besar dari Rp 0." }, { status: 400 });
    }

    const result = await renewStudentPackage({
      studentId: params.id,
      program: body.program,
      amount: body.amount,
      paymentMethod: body.paymentMethod,
      selectedBankName: typeof body.selectedBankName === "string" ? body.selectedBankName : "",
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
