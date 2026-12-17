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
    const snap = await db.collection(COLLECTION_NAME).get();
    const now = Date.now();

    const items = snap.docs
      .map((doc: FirebaseFirestore.QueryDocumentSnapshot): InfoDoc => ({ id: doc.id, ...doc.data() }))
      .filter((item: InfoDoc) => {
        const st = String(item.status ?? "published").toLowerCase();
        const tg = String(item.target ?? "public").toLowerCase();
        if (st !== "published" || (tg !== "public" && tg !== "both")) return false;
        if (item.expiresAt) {
          const expMs = new Date(item.expiresAt).getTime();
          if (!Number.isNaN(expMs) && expMs <= now) return false;
        }
        return true;
      })
      .sort((a: InfoDoc, b: InfoDoc) => {
        const aKey = String(a.createdAt || a.publishDate || "");
        const bKey = String(b.createdAt || b.publishDate || "");
        return bKey.localeCompare(aKey);
      });

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/information/public error:", error);
    return NextResponse.json({ error: "Gagal memuat informasi" }, { status: 500 });
  }
}