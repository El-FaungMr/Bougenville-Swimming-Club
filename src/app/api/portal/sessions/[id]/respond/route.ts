import { NextResponse } from "next/server";
import { respondToAdminSessionFromPortal, AcademyError } from "@/lib/academy-service";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const token = typeof body?.token === "string" ? body.token : "";
    const action = body?.action === "accept" || body?.action === "reject" ? body.action : null;
    const reason = typeof body?.reason === "string" ? body.reason : "";
    const proposedSchedule = body?.proposedSchedule && typeof body.proposedSchedule === "object" ? body.proposedSchedule : undefined;

    if (!action) {
      return NextResponse.json(
        { success: false, error: "Aksi persetujuan tidak valid (harus accept atau reject)." },
        { status: 400 }
      );
    }

    const updated = await respondToAdminSessionFromPortal(token, params.id, action, reason, proposedSchedule);
    return NextResponse.json({ success: true, data: updated });
  } catch (err: any) {
    if (err instanceof AcademyError) {
      return NextResponse.json({ success: false, error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { success: false, error: err?.message || "Gagal memproses persetujuan jadwal." },
      { status: 500 }
    );
  }
}