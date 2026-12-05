import { progressReportsGET, progressReportsPOST } from "@/lib/session-api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return progressReportsGET(request as any);
}

export async function POST(request: Request) {
  return progressReportsPOST(request as any);
}

