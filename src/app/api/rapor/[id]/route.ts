import { NextResponse } from "next/server";
import { getProgressReportDetail } from "@/lib/academy-service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const reportId = decodeURIComponent(params.id);
    if (!reportId) {
      return NextResponse.json(
        { success: false, error: "ID rapor tidak valid" },
        { status: 400 }
      );
    }

    const data = await getProgressReportDetail(reportId);
    if (!data || !data.report || !data.student) {
      return NextResponse.json(
        { success: false, error: "Rapor tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("API Error fetching rapor detail:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Terjadi kesalahan server" },
      { status: 500 }
    );
  }
}
