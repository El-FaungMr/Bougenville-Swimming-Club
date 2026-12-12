import { NextRequest, NextResponse } from "next/server";
import { PROGRAMS, getAgeCategoryFromAge, calculatePrivatePricing } from "@/lib/constants";
import { getAgeGroupFromAge, normalizeServiceType } from "@/types/academy";
import { RegistrationRecord } from "@/lib/types";
import { saveRegistration, findRecentDuplicateRegistration } from "@/lib/server-db";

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

// ---- Rate limit sederhana (in-memory, per instance serverless) ----
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 menit

const globalForRate = globalThis as unknown as {
  _regRateStore?: Map<string, { count: number; windowStart: number }>;
};
const rateStore = globalForRate._regRateStore || new Map();
globalForRate._regRateStore = rateStore;

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = rateStore.get(ip);

  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateStore.set(ip, { count: 1, windowStart: now });
    return { allowed: true };
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    const retryAfterSeconds = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - entry.windowStart)) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  entry.count += 1;
  return { allowed: true };
}

// ---- Anti-double-submission (Fase 1) ----
// Kombinasi nomor WhatsApp + nama calon murid + program yang sama dalam 10 menit
// dianggap pengiriman ganda: tidak membuat dokumen baru, mengembalikan ID yang sudah ada.
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 menit

type DuplicateOutcome = { record: RegistrationRecord | null; duplicate: boolean; error?: string };

const globalForDup = globalThis as unknown as {
  _regRecentStore?: Map<string, { record: RegistrationRecord; ts: number }>;
  _regInflight?: Map<string, Promise<DuplicateOutcome>>;
};
// Cache in-memory per instance: melindungi klik ganda bersamaan (race) dan
// menjadi lapisan tambahan bila Admin SDK tidak tersedia untuk query Firestore.
const recentStore = globalForDup._regRecentStore || new Map();
globalForDup._regRecentStore = recentStore;
const inflightStore = globalForDup._regInflight || new Map();
globalForDup._regInflight = inflightStore;

function buildDuplicateKey(phone: string, fullName: string, program: string): string {
  return `${phone}|${fullName.trim().replace(/\s+/g, " ").toLowerCase()}|${program}`;
}

function getRecentFromMemory(key: string): RegistrationRecord | null {
  const now = Date.now();
  recentStore.forEach((v, k) => {
    if (now - v.ts >= DUPLICATE_WINDOW_MS) recentStore.delete(k);
  });
  return recentStore.get(key)?.record || null;
}

// Data yang dikembalikan ke publik: tanpa catatan/jadwal internal admin
function toPublicRecord(record: RegistrationRecord): RegistrationRecord {
  const { adminNotes: _a, agreedSchedule: _s, updatedAt: _u, ...rest } = record;
  return { ...rest, adminNotes: "", agreedSchedule: "" };
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function duplicateResponse(existing: RegistrationRecord) {
  return NextResponse.json({
    success: true,
    duplicate: true,
    registrationId: existing.id,
    data: toPublicRecord(existing),
    storage: "firestore",
    message:
      "Pendaftaran dengan data yang sama sudah kami terima dalam 10 menit terakhir. Silakan lanjutkan konfirmasi via WhatsApp.",
  });
}

export async function POST(request: NextRequest) {
  try {
    // 0. Rate limit per IP untuk memperlambat spam bot
    const ip = getClientIp(request);
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak permintaan pendaftaran. Silakan coba lagi dalam ${Math.ceil((rl.retryAfterSeconds || 0) / 60)} menit.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds || 600) } }
      );
    }

    const body = await request.json();

    // 1. Honeypot check untuk mencegah bot spam
    if (body.website_hp && body.website_hp.trim() !== "") {
      return NextResponse.json(
        { error: "Permintaan tidak dapat diproses." },
        { status: 400 }
      );
    }

    const {
      fullName,
      birthDate,
      age,
      parentName,
      parentWhatsapp,
      program,
      swimmingLevel,
      serviceType,
      skillLevelChoice,
      previousSwimmingExperience,
      parentNotes,
      preferredSchedule,
      gender,
      gentleAdaptation,
      intensiveSupport,
      notes,
      agreePrivacy,
      paymentMethod,
      selectedBankName,
      paymentProofUrl,
      referralSource,
      referralDetail,
    } = body;

    // 2. Validasi Input Server-Side
    if (!fullName || typeof fullName !== "string" || fullName.trim().length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap atlet wajib diisi minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (gender !== "male" && gender !== "female") {
      return NextResponse.json(
        { error: "Silakan pilih jenis kelamin atlet." },
        { status: 400 }
      );
    }
    const parsedAge = parseInt(age, 10);
    if (isNaN(parsedAge) || parsedAge < 3 || parsedAge > 80) {
      return NextResponse.json(
        { error: "Program latihan dimulai dari usia minimal 3 tahun. Untuk usia di bawah 3 tahun, silahkan hubungi admin." },
        { status: 400 }
      );
    }

    if (!parentName || typeof parentName !== "string" || parentName.trim().length < 2) {
      return NextResponse.json(
        { error: "Nama orang tua / wali wajib diisi minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (!parentWhatsapp || typeof parentWhatsapp !== "string") {
      return NextResponse.json(
        { error: "Nomor WhatsApp orang tua / wali wajib diisi." },
        { status: 400 }
      );
    }

    const cleanPhone = parentWhatsapp.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 9 || cleanPhone.length > 16) {
      return NextResponse.json(
        { error: "Nomor WhatsApp tidak valid. Masukkan nomor telepon yang aktif (minimal 9 digit)." },
        { status: 400 }
      );
    }

    const selectedProgram = PROGRAMS.find((p) => p.id === program);
    if (!selectedProgram) {
      return NextResponse.json(
        { error: "Program yang dipilih tidak valid." },
        { status: 400 }
      );
    }

    const validLevels = ["pemula", "menengah", "mahir"];
    const resolvedSwimmingLevel: "pemula" | "menengah" | "mahir" = validLevels.includes(swimmingLevel)
      ? swimmingLevel
      : "pemula";

    if (!preferredSchedule || typeof preferredSchedule !== "string" || preferredSchedule.trim().length < 3) {
      return NextResponse.json(
        { error: "Preferensi hari/jam latihan wajib diisi." },
        { status: 400 }
      );
    }

    if (agreePrivacy !== true) {
      return NextResponse.json(
        { error: "Persetujuan kebijakan privasi dan pemrosesan data atlet wajib dicentang." },
        { status: 400 }
      );
    }

    const validPaymentMethods = ["qris", "bank_transfer", "cash"] as const;
    if (typeof paymentMethod !== "string" || !(validPaymentMethods as readonly string[]).includes(paymentMethod)) {
      return NextResponse.json(
        { error: "Silakan pilih metode pembayaran terlebih dahulu." },
        { status: 400 }
      );
    }
    const resolvedPaymentMethod = paymentMethod as "qris" | "bank_transfer" | "cash";
    const resolvedProof =
      typeof paymentProofUrl === "string" && paymentProofUrl.startsWith("data:image/") && paymentProofUrl.length <= 750_000
        ? paymentProofUrl
        : "";
    if ((resolvedPaymentMethod === "qris" || resolvedPaymentMethod === "bank_transfer") && !resolvedProof) {
      return NextResponse.json(
        { error: "Silakan unggah foto bukti pembayaran untuk metode QRIS atau Transfer Bank." },
        { status: 400 }
      );
    }
    const resolvedPaymentStatus =
      resolvedPaymentMethod === "cash" ? "cash_pending" : "pending_verification";

    const dupKey = buildDuplicateKey(cleanPhone, fullName, selectedProgram.id);

    // 3. Cek pengiriman yang sedang diproses dengan kombinasi yang sama (klik ganda bersamaan)
    const inflight = inflightStore.get(dupKey);
    if (inflight) {
      const prev = await inflight;
      if (prev.record) {
        return duplicateResponse(prev.record);
      }
    }

    const processing = (async (): Promise<DuplicateOutcome> => {
      // 3a. Cek duplikat 10 menit terakhir (cache instance, lalu Firestore)
      const memoryMatch = getRecentFromMemory(dupKey);
      if (memoryMatch) return { record: memoryMatch, duplicate: true };

      const dbCheck = await findRecentDuplicateRegistration({
        parentWhatsapp: cleanPhone,
        fullName,
        program: selectedProgram.id,
        windowMs: DUPLICATE_WINDOW_MS,
      });
      if (dbCheck.record) return { record: dbCheck.record, duplicate: true };

      // 4. Susun Record Pendaftaran
      const registrationId = generateRegistrationId();
      const serverTimestamp = new Date().toISOString();

      const computedPrivatePricing = selectedProgram.id === "private"
      ? calculatePrivatePricing(Number(body.age) || 0, {
          gentleAdaptation: gentleAdaptation === true,
          intensiveSupport: intensiveSupport === true,
        })
      : null;
    const resolvedEstimatedPrice =
      typeof body.estimatedPrice === "number" && Number.isFinite(body.estimatedPrice) && body.estimatedPrice > 0
        ? body.estimatedPrice
        : computedPrivatePricing
          ? computedPrivatePricing.totalPrice
          : Number((selectedProgram.priceDisplay || "").replace(/[^0-9]/g, "")) || undefined;
    const resolvedPriceDisplay =
      resolvedEstimatedPrice && resolvedEstimatedPrice > 0
        ? `Rp ${resolvedEstimatedPrice.toLocaleString("id-ID")} (4 Pertemuan)`
        : selectedProgram.priceDisplay;

    const validSkillChoices = ["Beginner", "Intermediate", "Advanced / Achievement Program", "unsure"] as const;
    const resolvedSkillChoice: "Beginner" | "Intermediate" | "Advanced / Achievement Program" | "unsure" =
      typeof skillLevelChoice === "string" && (validSkillChoices as readonly string[]).includes(skillLevelChoice.trim())
        ? (skillLevelChoice.trim() as "Beginner" | "Intermediate" | "Advanced / Achievement Program" | "unsure")
        : "unsure";

    const newRecord: RegistrationRecord = {
        id: registrationId,
        fullName: fullName.trim(),
        birthDate: birthDate ? birthDate.trim() : "",
        age: parsedAge,
        ageCategory: getAgeCategoryFromAge(parsedAge),
        gender: gender as "male" | "female",
        parentName: parentName.trim(),
        parentWhatsapp: cleanPhone,
        program: selectedProgram.id,
        programTitle: selectedProgram.title,
        priceDisplay: resolvedPriceDisplay,
        estimatedPrice: resolvedEstimatedPrice,
        swimmingLevel: resolvedSwimmingLevel,
        skillLevelChoice: resolvedSkillChoice,
        jalurKelas: typeof body.jalurKelas === "string" && body.jalurKelas.trim() ? body.jalurKelas.trim() : "Belum Ditentukan",
        preferredSchedule: preferredSchedule.trim(),
        gentleAdaptation: gentleAdaptation === true,
        intensiveSupport: intensiveSupport === true,
        notes: notes && typeof notes === "string" ? notes.trim() : "",
        agreePrivacy: true,
        status: "Baru",
        adminNotes: "",
        agreedSchedule: "",
        createdAt: serverTimestamp,
        paymentMethod: resolvedPaymentMethod,
        selectedBankName: typeof selectedBankName === "string" ? selectedBankName.trim() : "",
        paymentProofUrl: resolvedProof,
        paymentStatus: resolvedPaymentStatus,
        referralSource: typeof referralSource === "string" ? referralSource.trim().slice(0, 120) : "",
        referralDetail: typeof referralDetail === "string" ? referralDetail.trim().slice(0, 200) : "",
      };

      // 5. Simpan ke Database
      const saveResult = await saveRegistration(newRecord);
      if (!saveResult.success) {
        return { record: null, duplicate: false, error: saveResult.error };
      }
      recentStore.set(dupKey, { record: newRecord, ts: Date.now() });
      return { record: newRecord, duplicate: false };
    })();

    inflightStore.set(dupKey, processing);
    let outcome: DuplicateOutcome;
    try {
      outcome = await processing;
    } finally {
      inflightStore.delete(dupKey);
    }

    if (!outcome.record) {
      return NextResponse.json(
        {
          error:
            outcome.error ||
            "Penyimpanan pendaftaran gagal. Silakan coba kembali atau hubungi admin langsung via WhatsApp.",
        },
        { status: 500 }
      );
    }

    if (outcome.duplicate) {
      return duplicateResponse(outcome.record);
    }

    // 6. Kembalikan Response Sukses
    return NextResponse.json({
      success: true,
      duplicate: false,
      registrationId: outcome.record.id,
      data: outcome.record,
      storage: "firestore",
      message: "Pendaftaran berhasil disimpan ke sistem.",
    });
  } catch (err: any) {
    console.error("API Error in POST /api/registrations:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal server saat memproses pendaftaran." },
      { status: 500 }
    );
  }
}
