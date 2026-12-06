import { progressReportsPUT, progressReportsDELETE } from "@/lib/session-api";

export const dynamic = "force-dynamic";

export async function PUT(request: Request, ctx: { params: { id: string } }) {
  return progressReportsPUT(request as any, ctx);
}

export async function DELETE(request: Request, ctx: { params: { id: string } }) {
  return progressReportsDELETE(request as any, ctx);
}
