import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { ACADEMY_COLLECTIONS } from "@/types/academy";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getAdminFirestore();
    if (!db) {
      return NextResponse.json({ coaches: [] }, { status: 200 });
    }
    const snap = await db.collection(ACADEMY_COLLECTIONS.coaches).get();
    const coaches = snap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          fullName: typeof d.fullName === "string" ? d.fullName : "",
          role: typeof d.role === "string" ? d.role : "",
          bio: typeof d.bio === "string" ? d.bio : "",
          specialization: typeof d.specialization === "string" ? d.specialization : "",
          photoUrl: typeof d.photoUrl === "string" ? d.photoUrl : "",
          isActive: d.isActive !== false,
        };
      })
      .filter((c) => c.isActive);

    return NextResponse.json({ coaches });
  } catch (err) {
    console.error("GET /api/coaches/public error:", err);
    return NextResponse.json({ coaches: [] }, { status: 200 });
  }
}