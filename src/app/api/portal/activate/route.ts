import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { ACADEMY_COLLECTIONS, type Guardian, type Student } from "@/types/academy";
import { normalizePhone } from "@/lib/academy-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const db = getAdminFirestore();
    if (!db) {
      return NextResponse.json(
        { success: false, error: "Server belum terhubung ke Firestore." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Body permintaan harus berupa objek JSON." },
        { status: 400 }
      );
    }

    const { guardianName, whatsapp, email, students } = body as {
      guardianName?: string;
      whatsapp?: string;
      email?: string;
      students?: Array<{
        fullName?: string;
        nickname?: string;
        age?: number;
        program?: string;
        level?: string;
        remainingSessions?: number;
      }>;
    };

    const nameClean = (guardianName || "").trim();
    const phoneClean = normalizePhone(whatsapp || "");
    const emailClean = (email || "").trim();

    if (!nameClean || nameClean.length < 2) {
      return NextResponse.json(
        { success: false, error: "Nama lengkap orang tua / wali wajib diisi (minimal 2 karakter)." },
        { status: 400 }
      );
    }
    if (phoneClean.length < 10 || phoneClean.length > 15) {
      return NextResponse.json(
        { success: false, error: "Nomor WhatsApp wali tidak valid (gunakan nomor aktif, misal 0812xxxx)." },
        { status: 400 }
      );
    }
    if (!Array.isArray(students) || students.length === 0) {
      return NextResponse.json(
        { success: false, error: "Minimal 1 data anak wajib diisi." },
        { status: 400 }
      );
    }

    for (let idx = 0; idx < students.length; idx++) {
      const s = students[idx];
      if (!s || typeof s !== "object" || !s.fullName || s.fullName.trim().length < 2) {
        return NextResponse.json(
          { success: false, error: `Nama lengkap anak ke-${idx + 1} wajib diisi.` },
          { status: 400 }
        );
      }
    }

    const ts = new Date().toISOString();

    const guardianQuery = await db
      .collection(ACADEMY_COLLECTIONS.guardians)
      .where("phone", "==", phoneClean)
      .limit(1)
      .get();

    let guardianId = "";
    let portalToken = "";

    const batch = db.batch();

    if (!guardianQuery.empty) {
      const gDoc = guardianQuery.docs[0];
      const existingGuardian = gDoc.data() as Guardian;
      guardianId = existingGuardian.id || gDoc.id;
      portalToken = existingGuardian.portalToken || "";

      if (!portalToken) {
        portalToken = crypto.randomBytes(16).toString("hex");
      }

      batch.update(gDoc.ref, {
        fullName: nameClean,
        email: emailClean || existingGuardian.email || "",
        portalToken,
        portalEnabled: true,
        updatedAt: ts,
      });
    } else {
      const gRef = db.collection(ACADEMY_COLLECTIONS.guardians).doc();
      guardianId = gRef.id;
      portalToken = crypto.randomBytes(16).toString("hex");

      const newGuardian: Guardian = {
        id: guardianId,
        fullName: nameClean,
        phone: phoneClean,
        email: emailClean,
        address: "",
        notes: "Dibuat via Self-Service Aktivasi Wali Lama (/aktivasi-wali)",
        portalToken,
        portalEnabled: true,
        createdAt: ts,
        updatedAt: ts,
      };
      batch.set(gRef, newGuardian);
    }

    const existingStudentsSnap = await db
      .collection(ACADEMY_COLLECTIONS.students)
      .where("guardianId", "==", guardianId)
      .get();

    const existingStudentNames = new Set(
      existingStudentsSnap.docs.map((d) => (d.data() as Student).fullName.toLowerCase().trim())
    );

    for (const s of students) {
      const sName = (s.fullName || "").trim();
      if (existingStudentNames.has(sName.toLowerCase())) {
        continue;
      }

      const sRef = db.collection(ACADEMY_COLLECTIONS.students).doc();
      const studentData: Student = {
        id: sRef.id,
        fullName: sName,
        nickname: (s.nickname || "").trim(),
        birthDate: "",
        age: Number(s.age) || 7,
        gender: "unspecified",
        guardianId,
        program: (s.program as any) || "Kids",
        level: (s.level as any) || "Dasar",
        status: "active",
        remainingSessions: Number(s.remainingSessions) || 0,
        medicalNotes: "",
        createdAt: ts,
        updatedAt: ts,
      };
      batch.set(sRef, studentData);
    }

    await batch.commit();

    return NextResponse.json({
      success: true,
      portalToken,
      guardianId,
      redirectUrl: `/wali/${portalToken}`,
    });
  } catch (err: any) {
    console.error("Portal activation error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Gagal mengaktifkan portal wali." },
      { status: 500 }
    );
  }
}
