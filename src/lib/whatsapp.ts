import { CLUB_INFO, SWIMMING_LEVELS, formatReferralSummary } from "./constants";
import { RegistrationRecord } from "./types";

export function buildRegistrationWhatsAppUrl(record: {
  id: string;
  fullName: string;
  age: number;
  gender?: string;
  parentName: string;
  programTitle: string;
  priceDisplay: string;
  swimmingLevel: string;
  preferredSchedule: string;
  gentleAdaptation?: boolean;
  intensiveSupport?: boolean;
  notes?: string;
  referralSource?: string;
  referralDetail?: string;
}): string {
  const levelObj = SWIMMING_LEVELS.find((l) => l.id === record.swimmingLevel);
  const levelText = levelObj ? levelObj.label : record.swimmingLevel;
  const genderText = record.gender === "male" ? "Laki-laki" : record.gender === "female" ? "Perempuan" : "-";

  const lines = [
    `*PENDAFTARAN ATLET BARU - ${CLUB_INFO.name.toUpperCase()}*`,
    "Halo Admin, saya telah mengisi formulir pendaftaran di website resmi. Berikut adalah ringkasan data pendaftaran:",
    "",
    `*No. Registrasi:* ${record.id}`,
    `*Nama Atlet:* ${record.fullName}`,
    `*Usia:* ${record.age} Tahun`,
    `*Jenis Kelamin:* ${genderText}`,
    `*Nama Orang Tua / Wali:* ${record.parentName}`,
    `*Pilihan Program:* ${record.programTitle}`,
    `*Estimasi Biaya:* ${record.priceDisplay}`,
    `*Tingkat Kemampuan:* ${levelText}`,
    `*Preferensi Jadwal:* ${record.preferredSchedule}`,
  ];

  const supportList: string[] = [];
  if (record.gentleAdaptation) supportList.push("Adaptasi Kenyamanan & Perhatian Medis Ringan");
  if (record.intensiveSupport) supportList.push("Pendampingan Individual Intensif");
  if (supportList.length > 0) {
    lines.push(`*Kebutuhan Pendampingan:* ${supportList.join(" + ")}`);
  }

  if (record.notes && record.notes.trim()) {
    lines.push(`*Catatan Pelatih:* ${record.notes.trim()}`);
  }

  const referralSummary = formatReferralSummary(record.referralSource, record.referralDetail);
  if (referralSummary) {
    lines.push(`*Sumber Info:* ${referralSummary}`);
  }

  lines.push("");
  lines.push("Mohon informasi konfirmasi jadwal latihan dan arahan pembayaran (di luar tiket masuk kolam). Terima kasih!");

  return `${CLUB_INFO.whatsappUrl}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildAdminContactParentWhatsAppUrl(record: RegistrationRecord): string {
  let cleanPhone = record.parentWhatsapp.replace(/[^0-9]/g, "");
  if (cleanPhone.startsWith("0")) {
    cleanPhone = "62" + cleanPhone.slice(1);
  } else if (!cleanPhone.startsWith("62")) {
    cleanPhone = "62" + cleanPhone;
  }

  const message = [
    `Halo Bapak/Ibu *${record.parentName}*, salam kenal dari *Admin ${CLUB_INFO.name}*.`,
    "",
    "Kami telah menerima formulir pendaftaran untuk atlet:",
    `- Nama Atlet: *${record.fullName}* (${record.age} thn)`,
    `- Program: *${record.programTitle}*`,
    `- Estimasi Paket: *${record.priceDisplay}*`,
    `- Status: *${record.status}*`,
    "",
    record.agreedSchedule
      ? `Jadwal latihan yang disepakati: *${record.agreedSchedule}*`
      : "Kami ingin mendiskusikan dan mengonfirmasi jadwal latihan ananda yang paling nyaman.",
    "",
    "Apakah ada yang ingin ditanyakan mengenai persiapan latihan renang?",
  ].join("\n");

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
