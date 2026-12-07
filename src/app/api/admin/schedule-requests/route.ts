import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { listScheduleRequests } from "@/lib/academy-service";
import { errorResponse } from "@/lib/academy-api";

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
