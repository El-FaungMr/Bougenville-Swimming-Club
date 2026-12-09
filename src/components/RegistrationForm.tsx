"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  PROGRAMS,
  SWIMMING_LEVELS,
  CLUB_INFO,
  calculatePrivatePricing,
  formatRupiah,
} from "@/lib/constants";
import { RegistrationInput, RegistrationRecord } from "@/lib/types";
import { buildRegistrationWhatsAppUrl } from "@/lib/whatsapp";

function calculateExactAgeYears(dateStr: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [year, month, day] = parts;
  const birth = new Date(year, month - 1, day);
  if (
    Number.isNaN(birth.getTime()) ||
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day
  ) {
    return null;
  }
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}

function getAgeGroupLabel(age?: number | null, birthDate?: string | null): string {
  let resolved: number | null =
    typeof age === "number" && Number.isFinite(age) && age > 0 ? Math.round(age) : null;
  if (resolved === null && birthDate) {
    const dt = new Date(birthDate);
    if (!Number.isNaN(dt.getTime())) {
      const now = new Date();
      let a = now.getFullYear() - dt.getFullYear();
      const m = now.getMonth() - dt.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < dt.getDate())) a--;
      if (a >= 0) resolved = a;
    }
  }
  if (resolved === null || resolved <= 0) return "Usia Belum Tersedia";
  if (resolved <= 5) return "Usia Dini (3–5)";
  if (resolved <= 12) return "Anak (6–12)";
  if (resolved <= 17) return "Remaja (13–17)";
  return "Dewasa (18+)";
}
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Shield,
  MessageSquare,
  Sparkles,
  Info,
} from "lucide-react";

export default function RegistrationForm() {
  const searchParams = useSearchParams();
  const initialProgram = searchParams.get("program") || "reguler-4";

  const [formData, setFormData] = useState<RegistrationInput>({
    fullName: "",
    birthDate: "",
    age: 0,
    gender: undefined,
    parentName: "",
    parentWhatsapp: "",
    program: (["reguler-3", "reguler-4", "private"].includes(initialProgram)
      ? initialProgram
      : "reguler-4") as "reguler-3" | "reguler-4" | "private",
    swimmingLevel: "pemula",
    preferredSchedule: "",
    notes: "",
    agreePrivacy: false,
  });

  const [gentleAdaptation, setGentleAdaptation] = useState(false);
  const [intensiveSupport, setIntensiveSupport] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successRecord, setSuccessRecord] = useState<RegistrationRecord | null>(null);

  useEffect(() => {
    const p = searchParams.get("program");
    if (p && ["reguler-3", "reguler-4", "private"].includes(p)) {
      setFormData((prev) => ({
        ...prev,
        program: p as "reguler-3" | "reguler-4" | "private",
      }));
    }
  }, [searchParams]);

  const handleBirthDateChange = (dateStr: string) => {
    setFormData((prev) => {
      if (!dateStr) {
        return { ...prev, birthDate: "", age: 0 };
      }
      const exactAge = calculateExactAgeYears(dateStr);
      return {
        ...prev,
        birthDate: dateStr,
        age: exactAge !== null ? Math.max(0, exactAge) : 0,
      };
    });
  };

  const selectedProgramObj = PROGRAMS.find((p) => p.id === formData.program) || PROGRAMS[1];
  const computedExactAge = formData.birthDate ? calculateExactAgeYears(formData.birthDate) : null;
  const isUnderMinimumAge = Boolean(
    (formData.birthDate && computedExactAge !== null && computedExactAge < 3) ||
    (!formData.birthDate && formData.age > 0 && formData.age < 3)
  );
  const adminInquiryWaUrl = `https://wa.me/${CLUB_INFO.whatsappNumber}?text=${encodeURIComponent(
    `Halo Admin Bougenville Swimming Club, saya ingin konsultasi pendaftaran renang untuk anak usia di bawah 3 tahun${formData.fullName.trim() ? ` (ananda ${formData.fullName.trim()})` : ""}.`
  )}`;
  const isPrivateProgram = formData.program === "private" || formData.serviceType === "private";
  const autoAgeGroup = getAgeGroupLabel(Number(formData.age) || null, formData.birthDate);
  const initialAssessmentStatus = "Menunggu Asesmen Pelatih";
  const privatePricing = calculatePrivatePricing(Number(formData.age) || 7, {
    gentleAdaptation,
    intensiveSupport,
  });

  const activePriceDisplay = isPrivateProgram
    ? `${privatePricing.formattedTotal} (4 pertemuan - di luar tiket kolam)`
    : selectedProgramObj.priceDisplay;

  const buildCombinedCoachNotes = (rawNotes: string): string => {
    const trimmed = rawNotes.trim();
    if (!isPrivateProgram) return trimmed;

    const parts: string[] = [`Kategori Usia Otomatis: ${privatePricing.ageGroupLabel}`];
    parts.push(
      privatePricing.selectedSupportLabels.length > 0
        ? `Dukungan: ${privatePricing.selectedSupportLabels.join(" + ")}`
        : "Dukungan: Reguler"
    );
    parts.push(`Estimasi Paket 4 Pertemuan: ${privatePricing.formattedTotal} (belum termasuk tiket kolam)`);
    if (trimmed) {
      parts.push(`Catatan untuk Pelatih: ${trimmed}`);
    }
    return parts.join(" | ");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMessage(null);

    if (!formData.birthDate.trim()) {
      setErrorMessage("Tanggal lahir wajib diisi untuk menentukan kategori usia dan tarif program.");
      return;
    }
    if (!formData.fullName.trim()) {
      setErrorMessage("Silakan masukkan nama lengkap atlet.");
      return;
    }
    if (isUnderMinimumAge || (computedExactAge !== null && computedExactAge < 3) || formData.age < 3) {
      setErrorMessage("Program latihan BSC dimulai dari usia minimal 3 tahun. Untuk usia di bawah 3 tahun, silahkan hubungi admin terlebih dahulu.");
      return;
    }
    if (!formData.age || formData.age > 80) {
      setErrorMessage("Usia atlet harus valid (3 hingga 80 tahun).");
      return;
    }
    if (formData.gender !== "male" && formData.gender !== "female") {
      setErrorMessage("Silakan pilih jenis kelamin atlet.");
      return;
    }
    if (!formData.parentName.trim()) {
      setErrorMessage("Silakan masukkan nama orang tua atau wali.");
      return;
    }
    const cleanPhone = formData.parentWhatsapp.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 9 || cleanPhone.length > 16) {
      setErrorMessage("Nomor WhatsApp orang tua tidak valid (minimal 9 digit angka).");
      return;
    }
    if (!formData.preferredSchedule.trim()) {
      setErrorMessage("Silakan isi preferensi hari/jam latihan yang diinginkan.");
      return;
    }
    if (!formData.agreePrivacy) {
      setErrorMessage("Anda harus menyetujui kebijakan privasi dan pemrosesan data atlet.");
      return;
    }

    setLoading(true);
    const combinedNotes = buildCombinedCoachNotes(formData.notes || "");

    try {
      const newRecord: RegistrationRecord = {
        id: "",
        fullName: formData.fullName.trim(),
        birthDate: formData.birthDate ? formData.birthDate.trim() : "",
        age: Number(formData.age),
        gender: formData.gender,
        parentName: formData.parentName.trim(),
        parentWhatsapp: cleanPhone,
        program: selectedProgramObj.id,
        programTitle: isPrivateProgram ? "Private 1-on-1 (4 Pertemuan)" : selectedProgramObj.title,
        priceDisplay: activePriceDisplay,
          estimatedPrice: isPrivateProgram ? privatePricing.totalPrice : Number((selectedProgramObj.priceDisplay || "").replace(/[^0-9]/g, "")) || undefined,
        swimmingLevel: formData.swimmingLevel,
        preferredSchedule: formData.preferredSchedule.trim(),
        gentleAdaptation,
        intensiveSupport,
        notes: combinedNotes,
        agreePrivacy: true,
        status: "Baru",
        adminNotes: "",
        agreedSchedule: "",
        createdAt: new Date().toISOString(),
      };

      let isSaved = false;
      let lastError = "";

      try {
        const response = await fetch("/api/registrations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            gentleAdaptation,
            intensiveSupport,
            notes: combinedNotes,
            website_hp: honeypot,
          }),
        });

        const result = await response.json();
        if (response.ok && result.success && (result.registrationId || result.data?.id)) {
          isSaved = true;
          newRecord.id = result.registrationId || result.data.id;
          if (result.data?.createdAt) {
            newRecord.createdAt = result.data.createdAt;
          }
        } else {
          lastError = result.error || "Gagal menyimpan pendaftaran ke server.";
        }
      } catch (apiErr: any) {
        lastError = apiErr.message || "";
      }

      if (isSaved) {
        setSuccessRecord(newRecord);
      } else {
        throw new Error(
          lastError ||
            "Gagal menghubungkan ke database cloud. Data formulir Anda tetap aman di bawah ini."
        );
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Terjadi kendala saat menyimpan pendaftaran.");
    } finally {
      setLoading(false);
    }
  };

  if (successRecord) {
    const waUrl = buildRegistrationWhatsAppUrl(successRecord);

    return (
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-emerald-100">
        <div className="text-center max-w-xl mx-auto space-y-4">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
            Pendaftaran Tersimpan di Sistem
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Pendaftaran Berhasil Dikirim!
          </h2>
          <p className="text-sm text-slate-600">
            Data pendaftaran atlet atas nama <strong>{successRecord.fullName}</strong> telah berhasil dicatat.
          </p>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2 text-xs sm:text-sm text-slate-700">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-medium">ID Registrasi:</span>
              <span className="font-mono font-extrabold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-md border border-brand-200">
                {successRecord.id}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Program:</span>
              <span className="font-bold text-slate-900">{successRecord.programTitle}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 shrink-0">Estimasi Biaya:</span>
              <span className="font-bold text-slate-900 text-right">{successRecord.priceDisplay}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 shrink-0">Jadwal Diminati:</span>
              <span className="font-medium text-slate-900 text-right">{successRecord.preferredSchedule}</span>
            </div>
            {successRecord.notes && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-slate-500 block text-xs mb-0.5">Catatan & Pendampingan Pelatih:</span>
                <span className="font-medium text-slate-800 text-xs">{successRecord.notes}</span>
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-left flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Langkah Terakhir:</strong> Klik tombol di bawah ini untuk mengirim pesan konfirmasi otomatis ke WhatsApp Admin.
            </span>
          </div>

          <div className="pt-2 space-y-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-base shadow-lg flex items-center justify-center gap-3"
            >
              <MessageSquare className="w-5 h-5" />
              <span>Buka WhatsApp & Konfirmasi ke Admin</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={() => {
                setSuccessRecord(null);
                setGentleAdaptation(false);
                setIntensiveSupport(false);
                setFormData({
                  fullName: "",
                  birthDate: "",
                  age: 0,
                  gender: undefined,
                  parentName: "",
                  parentWhatsapp: "",
                  program: "reguler-4",
                  swimmingLevel: "pemula",
                  preferredSchedule: "",
                  notes: "",
                  agreePrivacy: false,
                });
              }}
              className="text-xs text-slate-500 hover:text-slate-800 underline pt-2"
            >
              Daftarkan atlet lain
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-slate-200">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="website_hp">Leave this empty</label>
          <input
            type="text"
            id="website_hp"
            name="website_hp"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {errorMessage && (
          <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-rose-950">Pendaftaran Belum Tersimpan ke Database Cloud</p>
                <p className="text-xs text-rose-800">{errorMessage}</p>
              </div>
            </div>
            {formData.fullName.trim() && (
              <div className="pt-3 border-t border-rose-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white/80 p-3.5 rounded-xl">
                <div className="space-y-0.5">
                  <p className="font-bold text-xs text-slate-900">Data Anda Aman & Tidak Hilang!</p>
                  <p className="text-[11px] text-slate-600">
                    Kirim langsung ke WhatsApp Admin ({CLUB_INFO.whatsappDisplay}):
                  </p>
                </div>
                <a
                  href={buildRegistrationWhatsAppUrl({
                    id: "PENDING-" + Date.now().toString().slice(-6),
                    fullName: formData.fullName,
                    age: formData.age,
                    parentName: formData.parentName,
                    programTitle: isPrivateProgram ? "Private 1-on-1 (4 Pertemuan)" : selectedProgramObj.title,
                    priceDisplay: activePriceDisplay,
                    swimmingLevel: formData.swimmingLevel,
                    preferredSchedule: formData.preferredSchedule,
                    notes: buildCombinedCoachNotes(formData.notes || ""),
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Kirim via WhatsApp Admin</span>
                </a>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-extrabold flex items-center justify-center">
                1
              </span>
              Data Calon Atlet
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="fullName"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Nama Lengkap Atlet <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                id="fullName"
                required
                placeholder="Contoh: Muhammad Kevin Pratama"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="birthDate"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Tanggal Lahir *
              </label>
              <input
                type="date"
                id="birthDate"
                required
                value={formData.birthDate}
                onChange={(e) => handleBirthDateChange(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="age"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Usia Atlet (Tahun) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                id="age"
                required
                min="3"
                max="80"
                placeholder="Otomatis setelah isi tanggal lahir"
                value={formData.birthDate ? String(formData.age) : (formData.age > 0 ? String(formData.age) : "")}
                onChange={(e) =>
                  setFormData({ ...formData, age: parseInt(e.target.value, 10) || 0 })
                }
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
              {isUnderMinimumAge && (
                <div className="mt-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
                  <p className="font-semibold">
                    Program latihan dimulai dari usia minimal 3 tahun.
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    Untuk peserta berusia di bawah 3 tahun, formulir tidak dapat dikirim.{" "}
                    <a
                      href={adminInquiryWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline text-amber-950 hover:text-brand-700"
                    >
                      Silahkan hubungi admin via WhatsApp
                    </a>{" "}
                    untuk konsultasi kesiapan program.
                  </p>
                </div>
              )}
              {isPrivateProgram && !isUnderMinimumAge && (
                <p className="text-[11px] text-brand-700 font-medium mt-1">
                  Kategori usia otomatis: <strong>{privatePricing.ageGroupLabel}</strong> (
                  {privatePricing.ageAdjustment > 0
                    ? `+${formatRupiah(privatePricing.ageAdjustment)}`
                    : "Tarif dasar +Rp0"}
                  )
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="gender"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Jenis Kelamin <span className="text-rose-500">*</span>
              </label>
              <select
                id="gender"
                required
                value={formData.gender || ""}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value as "male" | "female" })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm bg-white"
              >
                <option value="">Pilih jenis kelamin</option>
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              Data Orang Tua / Wali
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="parentName"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Nama Orang Tua / Wali <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                id="parentName"
                required
                placeholder="Contoh: Bapak Hendra Wijaya"
                value={formData.parentName}
                onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="parentWhatsapp"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Nomor WhatsApp Orang Tua <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                id="parentWhatsapp"
                required
                placeholder="Contoh: 081234567890"
                value={formData.parentWhatsapp}
                onChange={(e) => setFormData({ ...formData, parentWhatsapp: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Digunakan untuk konfirmasi jadwal latihan dan laporan evaluasi anak.
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              Pilihan Program & Tingkat Kemampuan
            </h3>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Pilihan Paket Latihan <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PROGRAMS.map((prog) => {
                const isSelected = formData.program === prog.id;
                const cardPrice =
                  prog.id === "private" ? privatePricing.formattedTotal : prog.priceDisplay;
                const cardSubtitle =
                  prog.id === "private" ? "4 Pertemuan - Otomatis" : prog.sessions;
                return (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, program: prog.id })}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? "border-brand-600 bg-brand-50/70 shadow-sm ring-2 ring-brand-500/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <span className="font-bold text-sm text-slate-900 block mb-1">
                      {prog.title}
                    </span>
                    <p className="text-base font-extrabold text-brand-700">{cardPrice}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{cardSubtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {isPrivateProgram ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-brand-50/60 border border-brand-200 space-y-4 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 flex-shrink-0 mt-0.5 text-brand-600" />
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    Kalkulator Otomatis Private 1-on-1 (4 Pertemuan - Di Luar Tiket Kolam)
                  </p>
                  <p className="text-xs text-slate-600">
                    Tarif dasar mulai <strong>Rp300.000</strong>. Penyesuaian usia dihitung otomatis (usia lebih kecil mendapat pendampingan keselamatan air lebih intensif), dan pilihan pendampingan dapat dipilih sesuai kenyamanan belajar anak.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-800">
                  Kebutuhan Pendampingan & Kenyamanan Belajar (Opsional):
                </p>
                <label className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gentleAdaptation}
                    onChange={(e) => setGentleAdaptation(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-brand-600"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-xs sm:text-sm">
                        Adaptasi Kenyamanan & Perhatian Medis Ringan
                      </span>
                      <span className="font-extrabold text-brand-700 text-xs bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200">
                        +Rp50.000
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Untuk membantu adaptasi bertahap (misalnya cemas di air) atau kondisi medis ringan seperti asma ringan maupun sinus.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={intensiveSupport}
                    onChange={(e) => setIntensiveSupport(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-brand-600"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-xs sm:text-sm">
                        Pendampingan Individual Intensif (Fokus & Ritme Khusus)
                      </span>
                      <span className="font-extrabold text-brand-700 text-xs bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200">
                        +Rp100.000
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pendekatan sabar 1-on-1 dengan instruksi bertahap dan penjagaan penuh untuk anak dengan kebutuhan fokus/ritme khusus (seperti ADHD atau pendampingan khusus lainnya).
                    </p>
                  </div>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-brand-200 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Tarif Dasar Paket Private (4 Pertemuan)</span>
                  <span className="font-semibold text-slate-800">
                    {formatRupiah(privatePricing.basePrice)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Kategori Usia ({privatePricing.ageGroupLabel})</span>
                  <span className="font-semibold text-slate-800">
                    {privatePricing.ageAdjustment > 0
                      ? `+${formatRupiah(privatePricing.ageAdjustment)}`
                      : "+Rp0"}
                  </span>
                </div>
                {gentleAdaptation && (
                  <div className="flex justify-between text-slate-600">
                    <span>Adaptasi Kenyamanan & Perhatian Medis Ringan</span>
                    <span className="font-semibold text-slate-800">+Rp50.000</span>
                  </div>
                )}
                {intensiveSupport && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pendampingan Individual Intensif (Fokus & Ritme Khusus)</span>
                    <span className="font-semibold text-slate-800">+Rp100.000</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-extrabold text-brand-800">
                  <span>Total Estimasi Paket (4 Pertemuan)</span>
                  <span>{privatePricing.formattedTotal}</span>
                </div>
                <p className="text-[11px] text-slate-500 pt-0.5">
                  Di luar tiket masuk kolam (bayar mandiri sesuai lokasi). Rincian otomatis tersimpan ke Portal Admin dan ikut terkirim ke WhatsApp.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl border bg-brand-50/60 border-brand-200 text-brand-900 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 flex-shrink-0 mt-0.5 text-brand-600" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Ringkasan Program: {selectedProgramObj.title} ({selectedProgramObj.priceDisplay})
                  </p>
                  <p className="text-xs opacity-90">{selectedProgramObj.description}</p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="skillLevelChoice"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Jalur Kelas <span className="text-rose-500">*</span>
            </label>
            <select
              id="skillLevelChoice"
              value={formData.skillLevelChoice || "unsure"}
              onChange={(e) => {
                const val = e.target.value as
                  | "Beginner"
                  | "Intermediate"
                  | "Advanced / Achievement Program"
                  | "unsure";
                const mappedLegacy =
                  val === "Intermediate"
                    ? "menengah"
                    : val === "Advanced / Achievement Program"
                      ? "mahir"
                      : "pemula";
                setFormData({
                  ...formData,
                  skillLevelChoice: val,
                  swimmingLevel: mappedLegacy,
                });
              }}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced / Achievement Program">Advanced / Achievement Program</option>
              <option value="unsure">Belum tahu (perlu asesmen / rekomendasi pelatih)</option>
            </select>
            <p className="text-[11px] text-slate-600 mt-1">
              Status awal: <strong>{initialAssessmentStatus}</strong>. Pilihan jalur kelas bukan hasil asesmen resmi—level resmi ditetapkan setelah asesmen pelatih.
            </p>
          </div>

          <div>
            <label
              htmlFor="previousSwimmingExperience"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Pengalaman Renang Sebelumnya (Opsional)
            </label>
            <input
              type="text"
              id="previousSwimmingExperience"
              placeholder="Contoh: Pernah ikut les dasar / belum pernah masuk kolam dalam"
              value={formData.previousSwimmingExperience || ""}
              onChange={(e) =>
                setFormData({ ...formData, previousSwimmingExperience: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="parentNotes"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Catatan Orang Tua (Opsional)
            </label>
            <textarea
              id="parentNotes"
              rows={2}
              placeholder="Catatan tambahan dari orang tua/wali mengenai kenyamanan atau kebiasaan peserta"
              value={formData.parentNotes || ""}
              onChange={(e) => setFormData({ ...formData, parentNotes: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="preferredSchedule"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Preferensi Hari & Jam Latihan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              id="preferredSchedule"
              required
              placeholder="Contoh: Sabtu & Minggu Pagi, atau Selasa Sore jam 16.00"
              value={formData.preferredSchedule}
              onChange={(e) => setFormData({ ...formData, preferredSchedule: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">
              Jadwal fleksibel dan disepakati bersama admin klub.
            </span>
          </div>

          <div>
            <label
              htmlFor="notes"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Catatan untuk Pelatih (Opsional)
            </label>
            <textarea
              id="notes"
              rows={3}
              placeholder="Contoh: Butuh arahan pelan di awal masuk air, mudah teralihkan fokusnya saat ramai, atau hal lain yang perlu diketahui pelatih."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">
              Catatan ini langsung tampil di Portal Admin dan ikut terkirim ke WhatsApp admin.
            </span>
          </div>
        </div>

        <div className="pt-2">
          <label className="flex items-start gap-3 cursor-pointer p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <input
              type="checkbox"
              id="agreePrivacy"
              required
              checked={formData.agreePrivacy}
              onChange={(e) => setFormData({ ...formData, agreePrivacy: e.target.checked })}
              className="mt-1 w-4 h-4 rounded border-slate-300 text-brand-600"
            />
            <span className="text-xs text-slate-600">
              Saya selaku orang tua / wali menyetujui pemrosesan data sesuai{" "}
              <Link
                href="/kebijakan-privasi"
                target="_blank"
                className="text-brand-600 hover:underline font-semibold"
              >
                Kebijakan Privasi
              </Link>{" "}
              Bougenville Swimming Club.
            </span>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={loading || isUnderMinimumAge}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-brand-600 to-cyan-600 text-white font-extrabold text-base shadow-lg flex items-center justify-center gap-3 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Menyimpan Pendaftaran ke Sistem...</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-5 h-5" />
                <span>Kirim Pendaftaran & Lanjut ke WhatsApp</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
          <p className="text-center text-xs text-slate-400 mt-3 flex items-center justify-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-600" />
            <span>Data pendaftaran tersimpan secara aman.</span>
          </p>
        </div>
      </form>
    </div>
  );
}
