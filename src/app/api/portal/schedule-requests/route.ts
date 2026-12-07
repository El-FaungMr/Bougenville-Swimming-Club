import { NextRequest, NextResponse } from "next/server";
import { createScheduleRequestFromPortal, AcademyError } from "@/lib/academy-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const result = await createScheduleRequestFromPortal(token, body);
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/portal/schedule-requests error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
  }
}
