import { NextResponse, type NextRequest } from "next/server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { normalizePhone } from "@/lib/academy-service";
import { RegistrationRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

function generateRegistrationId(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const randomChars = Array.from(bytes)
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .substring(0, 3)
    .toUpperCase();
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `BSC-${year}${month}${day}-${randomChars}`;
}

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
    if (phoneClean.length < 9 || phoneClean.length > 16) {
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
          { success: false, error: "Nama lengkap anak ke-" + (idx + 1) + " wajib diisi." },
          { status: 400 }
        );
      }
    }

    const ts = new Date().toISOString();
    const batch = db.batch();
    const createdRegistrations: Array<{ id: string; studentName: string; createdAt: string }> = [];

    for (const s of students) {
      const regId = generateRegistrationId();
      const sName = (s.fullName || "").trim();
      const nickname = (s.nickname || "").trim();
      const gender = (s.gender || "Laki-laki").trim();
      const birthDate = (s.birthDate || "").trim();
      const age = Number(s.age) || 7;
      const ageCategory = (s.ageCategory || "").trim();
      const sAddress = (s.address || "").trim();
      const preferredPool = (s.preferredPool || "").trim();
      const program = (s.program || "Private (1-on-1)").trim();
      const level = (s.level || "Belum Ditentukan").trim();
      const isUnsureLevel = !level || level.toLowerCase().includes("belum");
      const medicalNotes = (s.medicalNotes || "").trim();

      const regRecord: any = {
        id: regId,
        fullName: sName,
        birthDate: birthDate,
        age: age,
        parentName: nameClean,
        parentWhatsapp: phoneClean,
        program: program,
        programTitle: program,
        priceDisplay: "Pendataan Wali Lama",
        swimmingLevel: level.toLowerCase().includes("menengah") || level.toLowerCase().includes("intermediate") ? "menengah" : level.toLowerCase().includes("mahir") || level.toLowerCase().includes("lanjutan") || level.toLowerCase().includes("advanced") ? "mahir" : "pemula",
        skillLevelChoice: isUnsureLevel ? "unsure" : level,
        jalurKelas: isUnsureLevel ? "Belum Ditentukan" : level,
        preferredSchedule: preferredPool,
        notes: medicalNotes,
        agreePrivacy: true,
        status: "Baru",
        adminNotes: "Pendataan Wali / Murid Lama (Aktivasi Wali)",
        agreedSchedule: "",
        createdAt: ts,
        source: "aktivasi-wali-lama",
        guardianRelationship: relClean,
        guardianEmail: emailClean,
        guardianAddress: addressClean,
        emergencyContact: emergencyClean,
        nickname: nickname,
        gender: gender,
        preferredPool: preferredPool,
      };

      const regRef = db.collection("registrations").doc(regId);
      batch.set(regRef, regRecord);
      createdRegistrations.push({
        id: regId,
        studentName: sName,
        createdAt: ts,
      });
    }

    await batch.commit();

    return NextResponse.json({
      success: true,
      registrations: createdRegistrations,
      guardianName: nameClean,
      whatsapp: phoneClean,
    });
  } catch (err: any) {
    console.error("Portal activation error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Gagal memproses pendataan wali lama." },
      { status: 500 }
    );
  }
}
