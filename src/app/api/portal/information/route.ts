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
  target?: string;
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

    const items = snap.docs
      .map((doc: FirebaseFirestore.QueryDocumentSnapshot): InfoDoc => ({ id: doc.id, ...doc.data() }))
      .filter((item: InfoDoc) => item.target === "guardian" || item.target === "both")
      .sort((a: InfoDoc, b: InfoDoc) =>
        String(b.publishDate ?? "").localeCompare(String(a.publishDate ?? ""))
      );

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET route error:", error);
    return NextResponse.json({ error: "Gagal memuat informasi" }, { status: 500 });
  }
}