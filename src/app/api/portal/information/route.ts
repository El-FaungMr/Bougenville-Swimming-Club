export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import * as fbAdmin from "@/lib/firebase-admin";

const COLLECTION_NAME = "informationItems";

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

function isExpired(expiresAt: unknown, nowMs: number): boolean {
  if (!expiresAt) return false;
  const str = String(expiresAt).trim();
  if (!str) return false;
  const parsed = new Date(str).getTime();
  if (Number.isNaN(parsed)) return false;
  return parsed <= nowMs;
}

interface InfoDoc {
  id: string;
  publishDate?: string;
  expiresAt?: string | null;
  status?: string;
  target?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export async function GET() {
  try {
    const rawDb = await resolveDb();
    if (!isValidFirestore(rawDb)) {
      return NextResponse.json({ items: [] });
    }
    const db = rawDb;
    const snap = await db.collection(COLLECTION_NAME).where("status", "==", "published").get();
    const nowMs = Date.now();

    const items = snap.docs
      .map((doc: FirebaseFirestore.QueryDocumentSnapshot): InfoDoc => ({ id: doc.id, ...doc.data() }))
      .filter((item: InfoDoc) => {
        const targetOk = item.target === "guardian" || item.target === "both";
        if (!targetOk) return false;
        if (isExpired(item.expiresAt, nowMs)) return false;
        return true;
      })
      .sort((a: InfoDoc, b: InfoDoc) => {
        const aKey = String(a.createdAt || a.publishDate || "");
        const bKey = String(b.createdAt || b.publishDate || "");
        return bKey.localeCompare(aKey);
      });

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/portal/information error:", error);
    return NextResponse.json({ error: "Gagal memuat informasi" }, { status: 500 });
  }
}