import { sessionDELETE, sessionPATCH } from "@/lib/session-api";

export const dynamic = "force-dynamic";

// PATCH: ubah jadwal (peserta yang dihapus → kuota dikembalikan) | DELETE: hapus + refund kuota — admin only
export const PATCH = sessionPATCH;
export const DELETE = sessionDELETE;
