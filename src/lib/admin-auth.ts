import { NextRequest } from "next/server";
import { getAdminAuth } from "./firebase-admin";

export interface AdminAuthResult {
  ok: boolean;
  status: 200 | 401 | 403;
  error: string;
  email?: string;
  uid?: string;
}

/**
 * Memverifikasi Firebase ID Token dari header Authorization: Bearer <token>,
 * lalu memeriksa email pengguna terhadap allowlist ADMIN_EMAILS.
 *
 * Aturan keamanan:
 * - Token wajib ada dan valid (dicentang revoked via checkRevoked=true).
 * - ADMIN_EMAILS kosong / tidak dikonfigurasi => akses ditolak (deny by default).
 * - Login Firebase saja tidak cukup; email harus tercantum di allowlist.
 */
export async function verifyAdminRequest(request: NextRequest): Promise<AdminAuthResult> {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Akses ditolak. Token autentikasi admin tidak ditemukan.",
    };
  }

  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return {
      ok: false,
      status: 401,
      error:
        "Server belum terhubung ke Firebase Authentication (Service Account tidak tersedia). Hubungi pengelola sistem.",
    };
  }

  let decoded: { email?: string; uid: string };
  try {
    // checkRevoked=true: token yang sudah log out / di-revoke ditolak
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch (err: any) {
    const code = err?.code || "";
    if (code === "auth/id-token-revoked") {
      return { ok: false, status: 401, error: "Sesi telah berakhir. Silakan masuk kembali." };
    }
    if (code === "auth/id-token-expired") {
      return { ok: false, status: 401, error: "Sesi kedaluwarsa. Silakan masuk kembali." };
    }
    return { ok: false, status: 401, error: "Token autentikasi tidak valid." };
  }

  const email = (decoded.email || "").trim().toLowerCase();
  if (!email) {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak. Akun tidak memiliki email terverifikasi.",
    };
  }

  const envAdmins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (envAdmins.length === 0) {
    // Deny by default: tanpa konfigurasi allowlist, tidak ada yang boleh masuk
    return {
      ok: false,
      status: 403,
      error:
        "Akses ditolak. Daftar pengelola resmi (ADMIN_EMAILS) belum dikonfigurasi di server.",
    };
  }

  if (!envAdmins.includes(email)) {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak. Akun ini bukan pengelola resmi Bougenville Swimming Club.",
    };
  }

  return { ok: true, status: 200, error: "", email, uid: decoded.uid };
}
