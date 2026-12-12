import { NextResponse } from "next/server";
import {
  getAllRegistrations,
  updateRegistrationById,
  deleteRegistrationById,
  getRegistrationById,
} from "@/lib/server-db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = decodeURIComponent(params.id || "").trim();
    if (!id) {
      return NextResponse.json({ success: false, error: "ID invoice tidak valid." }, { status: 400 });
    }

    const reg = await getRegistrationById(id);
    if (!reg) {
      return NextResponse.json({ success: false, error: "Data invoice tidak ditemukan." }, { status: 404 });
    }

    const r = reg as any;
    const isPaid = r.paymentStatus === "verified";
    const createdDate = (r.paymentVerifiedAt || r.createdAt || new Date().toISOString()).slice(0, 10);
    const ym = createdDate.replace(/-/g, "").slice(0, 6) || "202612";
    const suffix = String(r.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0001";
    const invoiceNumber = r.invoiceNumber || `INV/BSC/${ym}/${suffix}`;

    const amount =
      typeof r.estimatedPrice === "number" && r.estimatedPrice > 0
        ? r.estimatedPrice
        : r.program === "reguler-4"
        ? 150000
        : 250000;

    return NextResponse.json({
      success: true,
      data: {
        id: r.id,
        invoiceNumber,
        isPaid,
        paymentStatus: r.paymentStatus || (r.paymentMethod === "cash" ? "cash_pending" : "pending_verification"),
        fullName: r.fullName || "Murid BSC",
        parentName: r.parentName || "Orang Tua / Wali",
        whatsapp: r.whatsapp || "",
        program: r.program || "private",
        programLabel:
          r.programLabel ||
          (r.program === "reguler-4" ? "Reguler 4 Pertemuan (90 Menit)" : "Private (1-on-1) - 4 Pertemuan (60 Menit)"),
        amount,
        paymentMethod: r.paymentMethod || "cash",
        selectedBankName: r.selectedBankName || "",
        paidAt: r.paymentVerifiedAt || r.updatedAt || r.createdAt || new Date().toISOString(),
        createdAt: r.createdAt || new Date().toISOString(),
        isRenewal: Boolean(r.isRenewal),
        notes: r.paymentAdminNote || r.adminNotes || "",
      },
    });
  } catch (error: any) {
    console.error("GET /api/invoice/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
