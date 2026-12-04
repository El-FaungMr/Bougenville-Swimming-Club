import { sessionsGET, sessionsPOST } from "@/lib/session-api";

export const dynamic = "force-dynamic";

// GET: daftar jadwal (?status=, ?date=, ?from=, ?to=) | POST: buat jadwal — admin only
export const GET = sessionsGET;
export const POST = sessionsPOST;
