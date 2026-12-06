import { NextRequest, NextResponse } from "next/server";
import { getParentPortalOverview, AcademyError } from "@/lib/academy-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    let token = url.searchParams.get("token");

    if (!token) {
      const authHeader = request.headers.get("Authorization") || "";
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      return NextResponse.json({ error: "Token akses portal orang tua wajib disertakan." }, { status: 401 });
    }

    const overview = await getParentPortalOverview(token);
    return NextResponse.json({ success: true, data: overview });
  } catch (error) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/portal/overview error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
  }
}
