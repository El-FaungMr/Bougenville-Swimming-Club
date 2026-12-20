export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import * as fbAdmin from "@/lib/firebase-admin";
import * as adminAuth from "@/lib/admin-auth";
import { getFirestore } from "firebase-admin/firestore";

const COLLECTION_NAME = "informationItems";


function normalizeExpiresAt(raw: unknown): string | null {
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;
  const ms = new Date(str).getTime();
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}
function isValidFirestore(db: unknown): db is FirebaseFirestore.Firestore {
  return Boolean(db && typeof (db as { collection?: unknown }).collection === "function");
}

async function resolveDb() {
  const mod = fbAdmin as Record<string, unknown>;
  if (typeof mod.getAdminDb === "function") return await (mod.getAdminDb as () => unknown)();
  if (typeof mod.getDb === "function") return await (mod.getDb as () => unknown)();
  if (mod.adminDb) return mod.adminDb;
  if (mod.db) return mod.db;
  if (typeof mod.getAdminApp === "function") {
    const { getFirestore } = await import("firebase-admin/firestore");
    return getFirestore(await (mod.getAdminApp as () => Promise<import("firebase-admin/app").App>)());
  }
  throw new Error("Firestore admin instance tidak ditemukan di @/lib/firebase-admin");
}

async function checkAuth(req: NextRequest): Promise<boolean> {
  const authMod = adminAuth as Record<string, unknown>;
  for (const fnName of ["isAdminAuthorized", "verifyAdminRequest", "requireAdmin", "checkAdminAuth", "verifyAdminSession"]) {
    const fn = authMod[fnName];
    if (typeof fn === "function") {
      const res = await (fn as (r?: NextRequest) => unknown)(req);
      if (typeof res === "boolean") return res;
      if (res && typeof res === "object") {
        const obj = res as { ok?: boolean; authorized?: boolean; authenticated?: boolean };
        if (typeof obj.ok === "boolean") return obj.ok;
        if (typeof obj.authorized === "boolean") return obj.authorized;
        if (typeof obj.authenticated === "boolean") return obj.authenticated;
      }
      return Boolean(res);
    }
  }
  return true;
}

export async function GET(req: NextRequest) {
  try {
    const allowed = await checkAuth(req);
    if (!allowed) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rawDb = await resolveDb();
    if (!isValidFirestore(rawDb)) {
      return NextResponse.json({ items: [] });
    }
    const db = rawDb;
    const snap = await db.collection(COLLECTION_NAME).orderBy("publishDate", "desc").get();
    const items = snap.docs.map((doc: FirebaseFirestore.QueryDocumentSnapshot) => ({
      id: doc.id,
      ...doc.data(),
    }));
    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/admin/information error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar informasi" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const allowed = await checkAuth(req);
    if (!allowed) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const photoStr = body?.photoUrl ? String(body.photoUrl) : null;
    if (photoStr && photoStr.length > 950000) {
      return NextResponse.json(
        { error: "Ukuran foto terlalu besar untuk disimpan langsung. Kompres/perkecil foto terlebih dahulu." },
        { status: 413 }
      );
    }
    const title = String(body?.title ?? "").trim();
    const content = String(body?.content ?? "").trim();

    if (!title || !content) {
      return NextResponse.json(
        { error: "Judul dan isi informasi wajib diisi" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const docData = {
      title,
      category: String(body?.category ?? "Pengumuman").trim() || "Pengumuman",
      publishDate: String(body?.publishDate ?? now.slice(0, 10)),
      expiresAt: normalizeExpiresAt(body?.expiresAt),
      content,
      status: body?.status === "draft" ? "draft" : "published",
      target:
        body?.target === "guardian" || body?.target === "both" ? body.target : "public",
      photoUrl: body?.photoUrl ? String(body.photoUrl) : null,
      pdfUrl: body?.pdfUrl ? String(body.pdfUrl) : null,
      pdfLabel: body?.pdfUrl
        ? String(body?.pdfLabel ?? "Unduh PDF").trim() || "Unduh PDF"
        : null,
      createdAt: now,
      updatedAt: now,
    };

    const rawDb = await resolveDb();
    if (!isValidFirestore(rawDb)) {
      return NextResponse.json({ items: [] });
    }
    const db = rawDb;
    const ref = await db.collection(COLLECTION_NAME).add(docData);
    return NextResponse.json({ id: ref.id, item: { id: ref.id, ...docData } }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/information error:", error);
    const errMsg = error instanceof Error ? error.message : String(error); return NextResponse.json({ error: "Gagal menyimpan informasi", detail: errMsg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const allowed = await checkAuth(req);
    if (!allowed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json();
    const photoStr = body?.photoUrl ? String(body.photoUrl) : null;
    if (photoStr && photoStr.length > 950000) {
      return NextResponse.json(
        { error: "Ukuran foto terlalu besar untuk disimpan langsung. Kompres/perkecil foto terlebih dahulu." },
        { status: 413 }
      );
    }
    const id = String(body?.id ?? "").trim();
    const title = String(body?.title ?? "").trim();
    const content = String(body?.content ?? "").trim();
    if (!id || !title || !content) {
      return NextResponse.json({ error: "ID, judul, dan isi informasi wajib diisi" }, { status: 400 });
    }
    const now = new Date().toISOString();
    const updateData = {
      title,
      category: String(body?.category ?? "Pengumuman").trim() || "Pengumuman",
      publishDate: String(body?.publishDate ?? now.slice(0, 10)),
      expiresAt: normalizeExpiresAt(body?.expiresAt),
      content,
      status: body?.status === "draft" ? "draft" : "published",
      target: body?.target === "guardian" || body?.target === "both" ? body.target : "public",
      photoUrl: body?.photoUrl ? String(body.photoUrl) : null,
      pdfUrl: body?.pdfUrl ? String(body.pdfUrl) : null,
      pdfLabel: body?.pdfUrl ? String(body?.pdfLabel ?? "Unduh PDF").trim() || "Unduh PDF" : null,
      updatedAt: now,
    };
    const rawDb = await resolveDb();
    if (!isValidFirestore(rawDb)) {
      return NextResponse.json({ items: [] });
    }
    const db = rawDb;
    await db.collection(COLLECTION_NAME).doc(id).set(updateData, { merge: true });
    return NextResponse.json({ item: { id, ...updateData } });
  } catch (error) {
    console.error("PATCH /api/admin/information error:", error);
    const errMsg = error instanceof Error ? error.message : String(error); return NextResponse.json({ error: "Gagal memperbarui informasi", detail: errMsg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const allowed = await checkAuth(req);
    if (!allowed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") ?? "").trim();
    if (!id) return NextResponse.json({ error: "Parameter id wajib diisi" }, { status: 400 });
    const rawDb = await resolveDb();
    if (!isValidFirestore(rawDb)) {
      return NextResponse.json({ items: [] });
    }
    const db = rawDb;
    await db.collection(COLLECTION_NAME).doc(id).delete();
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/admin/information error:", error);
    return NextResponse.json({ error: "Gagal menghapus informasi" }, { status: 500 });
  }
}