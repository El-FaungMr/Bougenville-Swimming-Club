import { attendanceGET, attendancePOST } from "@/lib/session-api";

export const dynamic = "force-dynamic";

// GET: absensi sesi | POST: simpan absensi (transaksi idempoten + auto potong/kembalikan kuota) — admin only
export const GET = attendanceGET;
export const POST = attendancePOST;
