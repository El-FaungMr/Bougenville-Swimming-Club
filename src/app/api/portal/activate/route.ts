import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { ACADEMY_COLLECTIONS, type Guardian, type Student, calculateAge, getAgeCategory } from "@/types/academy";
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

    const { guardianName, relationship, whatsapp, email, address, emergencyContact, students } = body as {
      guardianName?: string;
      relationship?: string;
      whatsapp?: string;
      email?: string;
      address?: string;
      emergencyContact?: string;
      students?: Array<{
        fullName?: string;
        nickname?: string;
        gender?: string;
        birthDate?: string;
        age?: number;
        ageCategory?: string;
        address?: string;
        preferredPool?: string;
        program?: string;
        level?: string;
        remainingSessions?: number;
        medicalNotes?: string;
      }>;
    };

    const nameClean = (guardianName || "").trim();
    const relClean = (relationship || "").trim();
    const phoneClean = normalizePhone(whatsapp || "");
    const emailClean = (email || "").trim();
    const addressClean = (address || "").trim();
    const emergencyClean = (emergencyContact || "").trim();

    if (!nameClean || nameClean.length < 2) {
      return NextResponse.json(
        { success: false, error: "Nama lengkap orang tua / wali wajib diisi." },
        { status: 400 }
      );
    }
    if (phoneClean.length < 10 || phoneClean.length > 15) {
      return NextResponse.json(
        { success: false, error: "Nomor WhatsApp wali tidak valid." },
        { status: 400 }
      );
    }
    if (!addressClean) {
      return NextResponse.json(
        { success: false, error: "Alamat domisili lengkap orang tua / wali wajib diisi." },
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
        relationship: relClean || existingGuardian.relationship || "",
        email: emailClean || existingGuardian.email || "",
        address: addressClean || existingGuardian.address || "",
        emergencyContact: emergencyClean || existingGuardian.emergencyContact || "",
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
        relationship: relClean,
        email: emailClean,
        address: addressClean,
        emergencyContact: emergencyClean,
        notes: "Dibuat via Formulir Pendataan Lengkap (/aktivasi-wali)",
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

    const existingStudentsMap = new Map(
      existingStudentsSnap.docs.map((d) => [
        (d.data() as Student).fullName.toLowerCase().trim(),
        d,
      ])
    );

    for (const s of students) {
      const sName = (s.fullName || "").trim();
      const sKey = sName.toLowerCase();
      const nickname = (s.nickname || "").trim();
      const gender = (s.gender || "Laki-laki").trim();
      const birthDate = (s.birthDate || "").trim();
      let age = Number(s.age);
      if (isNaN(age) || age < 0) {
        age = birthDate ? (calculateAge(birthDate) ?? 7) : 7;
      }
      const ageCategory = (s.ageCategory || "").trim() || getAgeCategory(age);
      const sAddress = (s.address || "").trim();
      const preferredPool = (s.preferredPool || "").trim();
      const program = (s.program || "Kids").trim();
      const level = (s.level || "Dasar").trim();
      const remainingSessions = Number(s.remainingSessions) || 0;
      const medicalNotes = (s.medicalNotes || "").trim();

      if (existingStudentsMap.has(sKey)) {
        const existingDoc = existingStudentsMap.get(sKey)!;
        batch.update(existingDoc.ref, {
          nickname,
          gender,
          birthDate,
          age,
          ageCategory,
          address: sAddress,
          preferredPool,
          program,
          level,
          remainingSessions,
          medicalNotes,
          updatedAt: ts,
        });
      } else {
        const sRef = db.collection(ACADEMY_COLLECTIONS.students).doc();
        const studentData: Student = {
          id: sRef.id,
          fullName: sName,
          nickname,
          birthDate,
          age,
          ageCategory,
          gender,
          address: sAddress,
          preferredPool,
          guardianId,
          program: program as any,
          level: level as any,
          status: "active",
          remainingSessions,
          medicalNotes,
          createdAt: ts,
          updatedAt: ts,
        };
        batch.set(sRef, studentData);
      }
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
