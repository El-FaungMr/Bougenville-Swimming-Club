"use client";

import Link from "next/link";
import InformationSwipeBanner from "@/components/public/InformationSwipeBanner";
import { PROGRAMS, CLUB_INFO } from "@/lib/constants";
import Logo from "@/components/Logo";
import CoachProfile from "@/components/CoachProfile";
import CurriculumStages from "@/components/CurriculumStages";
import TestimonialsSection from "@/components/TestimonialsSection";
import FaqAccordion from "@/components/FaqAccordion";
import {
  Waves,
  ShieldCheck,
  Users,
  CalendarCheck,
  ArrowRight,
  Sparkles,
  PhoneCall,
  CheckCircle2,
  MapPin,
  Instagram,
  Camera,
  LayoutGrid,
  Award,
  Layers,
} from "lucide-react";

const GALLERY_SLOTS = [
  {
    title: "Sesi Adaptasi & Keselamatan Air",
    category: "Water Safety & Beginner",
    status: "Dokumentasi Asli Menunggu Unggahan Galeri",
    description:
      "Ruang dokumentasi untuk foto aktivitas pengenalan air, kontrol napas, dan latihan mengapung bertahan bersama pelatih.",
  },
  {
    title: "Pendampingan Teknik & Koordinasi Gerak",
    category: "Coaching & Technique",
    status: "Dokumentasi Asli Menunggu Unggahan Galeri",
    description:
      "Ruang dokumentasi untuk foto bimbingan langsung pelatih pada luncuran, kayuhan, dan pengembangan gaya renang peserta.",
  },
  {
    title: "Suasana Latihan Akademi di Karawang",
    category: "Karawang Pool Sessions",
    status: "Dokumentasi Asli Menunggu Unggahan Galeri",
    description:
      "Ruang dokumentasi untuk foto suasana latihan terarah peserta di area layanan Karawang sesuai jadwal appointment.",
  },
];

const PARENT_SYSTEM_PILLARS = [
  {
    title: "Informasi Peserta & Program",
    description:
      "Data pendaftaran, pilihan program, serta penyesuaian kebutuhan pendampingan tersimpan rapi sejak awal dalam satu sistem.",
  },
  {
    title: "Informasi Jadwal & Pertemuan",
    description:
      "Koordinasi jadwal latihan dan pemantauan kuota pertemuan berjalan terstruktur melalui pengelolaan resmi akademi.",
  },
  {
    title: "Pemantauan Perkembangan & Evaluasi",
    description:
      "Tahapan penguasaan keterampilan air dan gaya renang dicatat secara bertahap agar orang tua mengikuti progres anak secara jelas.",
  },
  {
    title: "Pengelolaan Administrasi Tertib",
    description:
      "Alur registrasi, konfirmasi, dan komunikasi dengan admin klub berlangsung terarah tanpa mengandalkan catatan terpisah.",
  },
];

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: CLUB_INFO.name,
    alternateName: "BSC Karawang",
    description:
      "Swimming academy, les renang, dan kursus renang di Karawang dengan pembinaan bertahap, fokus water safety, dan pelatih renang bersertifikat.",
    areaServed: CLUB_INFO.serviceArea,
    telephone: CLUB_INFO.whatsappDisplay,
    sameAs: [CLUB_INFO.instagramUrl],
  };

  return (
    <main className="overflow-x-clip bg-white text-slate-800">
      <div className="mx-auto max-w-6xl px-4 pt-4"><InformationSwipeBanner compact /></div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. HERO SECTION */}
      <section
        id="beranda-bsc"
        className="relative pt-14 pb-20 md:pt-20 md:pb-28 bg-gradient-to-br from-ocean-50 via-white to-brand-100/50 border-b border-slate-200/70"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-r from-navy/5 via-ocean/10 to-magenta/5 pointer-events-none"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-left space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-navy/5 border border-navy/15 text-navy text-xs sm:text-sm font-bold tracking-wide">
                <span className="w-2 h-2 rounded-full bg-magenta" />
                <span>Swimming Academy &amp; Kursus Renang • Karawang</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-navy tracking-tight leading-[1.12]">
                Building Confident Swimmers,{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-ocean to-magenta">
                  One Stroke at a Time.
                </span>
              </h1>

              <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-2xl mx-auto lg:mx-0">
                Bougenville Swimming Club hadir untuk membantu setiap anak mengenal air, membangun kepercayaan diri, menguasai teknik renang, dan berkembang menjadi perenang yang lebih baik.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-1">
                <Link
                  href="/daftar"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-gradient-to-r from-navy to-ocean hover:opacity-95 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-navy/15 transition-all"
                >
                  <span>Daftar Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/#tentang-bsc"
                  onClick={(e) => {
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      e.preventDefault();
                      window.dispatchEvent(new Event("bsc:open-mobile-nav"));
                    }
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white hover:bg-ocean-50 text-navy border border-slate-300 font-bold text-sm sm:text-base transition-colors"
                >
                  <span>Kenali BSC</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-slate-200/80 grid grid-cols-3 gap-2 sm:gap-3.5 text-center text-xs text-slate-700">
                <div className="min-w-0 h-full flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 bg-white/95 px-2 sm:px-3.5 py-2.5 sm:py-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-ocean flex-shrink-0" />
                  <span className="text-[10px] sm:text-xs font-bold text-navy leading-snug">
                    Fokus Water Safety &amp; Adaptasi
                  </span>
                </div>
                <div className="min-w-0 h-full flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 bg-white/95 px-2 sm:px-3.5 py-2.5 sm:py-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
                  <Award className="w-4 h-4 sm:w-5 sm:h-5 text-navy flex-shrink-0" />
                  <span className="text-[10px] sm:text-xs font-bold text-navy leading-snug">
                    Pelatih Renang Bersertifikat
                  </span>
                </div>
                <div className="min-w-0 h-full flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 bg-white/95 px-2 sm:px-3.5 py-2.5 sm:py-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
                  <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-magenta flex-shrink-0" />
                  <span className="text-[10px] sm:text-xs font-bold text-navy leading-snug">
                    Layanan {CLUB_INFO.serviceArea}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-gradient-to-br from-navy via-navy-950 to-ocean-700 p-7 sm:p-9 text-white shadow-xl border border-white/15 space-y-6">
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/15">
                  <Logo variant="light" size="md" href={undefined} />
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-sky-200">
                    Standar Akademi
                  </span>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-200">
                    Pembinaan Terstruktur di Karawang
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    Setiap peserta dibimbing bertahap sesuai usia dan kesiapan fisik—mulai dari rasa aman di air, keseimbangan luncuran, hingga penguasaan empat gaya renang utama.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                  <div className="rounded-2xl bg-white/10 p-3.5 border border-white/10">
                    <p className="text-sky-200 font-semibold">Format Kelas</p>
                    <p className="text-white font-extrabold text-sm mt-0.5">Reguler &amp; Private 1-on-1</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-3.5 border border-white/10">
                    <p className="text-sky-200 font-semibold">Jadwal Latihan</p>
                    <p className="text-white font-extrabold text-sm mt-0.5">Via Appointment Admin</p>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-sky-100">
                  <span>Instagram: {CLUB_INFO.instagramHandle}</span>
                  <Link href="/#program-bsc" className="font-bold underline hover:text-white">
                    Lihat Program &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT US — TENTANG BSC */}
      <section id="tentang-bsc" className="py-12 sm:py-20 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-block text-xs font-extrabold text-ocean uppercase tracking-widest bg-ocean-50 px-3.5 py-1.5 rounded-full border border-ocean/20">
                Tentang Bougenville Swimming Club
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight leading-tight">
                Layanan Kursus &amp; Pelatihan Renang di Karawang dengan Standar Akademi
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                Bougenville Swimming Club (BSC) melayani kursus dan pelatihan renang di Karawang dan sekitarnya untuk membantu peserta membangun kepercayaan diri di air, menguasai keselamatan dasar, serta meningkatkan keterampilan berenang secara konsisten.
              </p>
            </div>

            <div className="flex items-center justify-end sm:hidden mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean bg-ocean-50/90 border border-ocean/20 px-2.5 py-1 rounded-full">
                Geser ke kanan &rarr;
              </span>
            </div>
            <div className="lg:col-span-7 flex items-stretch overflow-x-auto snap-x snap-mandatory bsc-horizontal-track pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 gap-5">
              <div className="min-w-[84%] sm:min-w-0 snap-center p-6 rounded-2xl bg-ocean-50/70 border border-slate-200/80 space-y-2">
                <h3 className="text-base font-extrabold text-navy">Filosofi &amp; Kepercayaan Diri</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Kami membangun rasa nyaman dan percaya diri secara bertahap agar peserta—terutama anak-anak—dapat belajar tanpa tekanan berlebih.
                </p>
              </div>
              <div className="min-w-[84%] sm:min-w-0 snap-center p-6 rounded-2xl bg-ocean-50/70 border border-slate-200/80 space-y-2">
                <h3 className="text-base font-extrabold text-navy">Keselamatan &amp; Water Safety</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pengenalan air, kontrol napas, dan kemampuan mengapung bertahan ditempatkan sebagai fondasi utama sebelum melangkah ke teknik lanjutan.
                </p>
              </div>
              <div className="min-w-[84%] sm:min-w-0 snap-center p-6 rounded-2xl bg-ocean-50/70 border border-slate-200/80 space-y-2">
                <h3 className="text-base font-extrabold text-navy">Pendekatan Pembelajaran Bertahap</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Materi disesuaikan dengan usia, kesiapan gerak, dan tingkat kemampuan peserta sehingga setiap sesi memiliki arah yang jelas.
                </p>
              </div>
              <div className="min-w-[84%] sm:min-w-0 snap-center p-6 rounded-2xl bg-ocean-50/70 border border-slate-200/80 space-y-2">
                <h3 className="text-base font-extrabold text-navy">Komitmen Perkembangan Peserta</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Setiap pertemuan diarahkan pada kemajuan nyata yang terukur serta komunikasi yang terbuka bersama orang tua atau wali.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. WHY CHOOSE BSC */}
      <section id="keunggulan-bsc" className="py-12 sm:py-20 bg-ocean-50/50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-extrabold text-navy uppercase tracking-widest bg-white px-3.5 py-1.5 rounded-full border border-slate-200">
              Keunggulan BSC
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-navy mt-3 tracking-tight">
              Mengapa Orang Tua Memilih Bougenville Swimming Club?
            </h2>
            <p className="text-slate-600 mt-3 text-sm sm:text-base leading-relaxed">
              Proses belajar renang yang terarah lahir dari keselamatan air, pendampingan yang sesuai kemampuan peserta, serta sistem pelayanan yang tertata.
            </p>
          </div>

          <div className="flex items-center justify-end sm:hidden mb-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean bg-ocean-50/90 border border-ocean/20 px-2.5 py-1 rounded-full">
              Geser ke kanan &rarr;
            </span>
          </div>
          <div className="flex items-stretch overflow-x-auto snap-x snap-mandatory bsc-horizontal-track pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid lg:grid-cols-3 gap-6">
            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-ocean-100 text-navy flex items-center justify-center mb-5">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Pengenalan Air &amp; Water Safety</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Menanamkan keselamatan air, teknik mengapung bertahan, dan kontrol pernapasan sejak awal latihan.
              </p>
            </div>

            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-ocean-100 text-ocean flex items-center justify-center mb-5">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Sesuai Kemampuan Peserta</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Pendekatan sabar dan adaptif yang menyesuaikan kesiapan fisik serta kenyamanan belajar tiap peserta.
              </p>
            </div>

            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-ocean-100 text-navy flex items-center justify-center mb-5">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Jadwal &amp; Layanan Terorganisasi</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Penjadwalan disepakati via appointment bersama admin klub agar selaras dengan waktu luang dan agenda keluarga.
              </p>
            </div>

            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-ocean-100 text-ocean flex items-center justify-center mb-5">
                <Waves className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Pengembangan Teknik Renang</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Tersedia opsi Reguler maupun Private 1-on-1 untuk membangun luncuran, koordinasi gerak, hingga teknik gaya renang.
              </p>
            </div>

            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-magenta/10 text-magenta flex items-center justify-center mb-5">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Komunikasi Perkembangan Peserta</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Orang tua dapat mengikuti perkembangan latihan, jadwal, pertemuan, dan evaluasi anak melalui sistem pelayanan BSC.
              </p>
            </div>

            <div className="min-w-[84%] sm:min-w-0 snap-center bg-white p-7 rounded-2xl border border-slate-200/80 hover:border-ocean/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-ocean-100 text-navy flex items-center justify-center mb-5">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">Pembelajaran Bertahap &amp; Terukur</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Jenjang latihan tersusun dari adaptasi air hingga penguasaan empat gaya renang utama bersama pelatih bersertifikat.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PROGRAM RENANG & KURIKULUM */}
      <section id="program-bsc" className="py-12 sm:py-20 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-extrabold text-ocean uppercase tracking-widest bg-ocean-50 px-3.5 py-1.5 rounded-full border border-ocean/20">
              Program &amp; Paket Resmi
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-navy tracking-tight">
              Pilihan Program Latihan &amp; Informasi Biaya
            </h2>
            <p className="text-slate-600 text-xs sm:text-base leading-relaxed">
              Pilih paket <strong>Regular</strong> (kelompok kecil terarah) atau <strong>Private (1-on-1)</strong> sesuai kebutuhan. Harga paket di luar tiket masuk kolam (menyesuaikan lokasi latihan di Karawang).
            </p>
          </div>

          <div className="flex items-center justify-end md:hidden mb-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean bg-ocean-50/90 border border-ocean/20 px-2.5 py-1 rounded-full">
              Geser ke kanan &rarr;
            </span>
          </div>
          <div className="flex items-stretch overflow-x-auto snap-x snap-mandatory bsc-horizontal-track pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 max-w-4xl mx-auto gap-4 sm:gap-6">
            {PROGRAMS.map((program) => {
              const isPrivate = program.id === "private";
              return (
                <div
                  key={program.id}
                  className={`rounded-3xl p-5 sm:p-7 border flex flex-col justify-between transition-shadow hover:shadow-md ${
                    isPrivate
                      ? "bg-white border-magenta/30 shadow-sm"
                      : "bg-ocean-50/60 border-slate-200/80"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1.5 ${
                            isPrivate
                              ? "bg-magenta/10 text-magenta"
                              : "bg-ocean-100 text-navy"
                          }`}
                        >
                          {isPrivate ? "1-on-1 Intensif" : "Kelompok Terarah"}
                        </span>
                        <h3 className="text-lg sm:text-xl font-extrabold text-navy leading-snug">{program.title}</h3>
                      </div>
                      {program.badge && (
                        <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-magenta/10 text-magenta whitespace-nowrap">
                          {program.badge}
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="text-xl sm:text-2xl font-black text-navy tracking-tight">{program.priceDisplay}</p>
                      {program.priceNote && (
                        <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">{program.priceNote}</p>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{program.description}</p>

                    <ul className="space-y-1.5 pt-2.5 border-t border-slate-200/70 text-xs text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-ocean flex-shrink-0" />
                        <span>{program.sessions} • {program.duration}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-ocean flex-shrink-0" />
                        <span>{program.ratio}</span>
                      </li>
                    </ul>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-200/70">
                    <Link
                      href={`/daftar?program=${program.id}`}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-navy hover:bg-ocean text-white font-bold text-xs sm:text-sm transition-colors"
                    >
                      <span>Daftar {program.title}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/90 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              <strong className="text-navy">Jalur Kelas Berbasis Asesmen:</strong> Baik pada{" "}
              <strong className="text-slate-800">Regular</strong> maupun{" "}
              <strong className="text-slate-800">Private (1-on-1)</strong>, setiap peserta ditempatkan pada tahap{" "}
              <strong className="text-slate-800">Beginner</strong>,{" "}
              <strong className="text-slate-800">Intermediate</strong>, atau{" "}
              <strong className="text-slate-800">Advanced / Achievement</strong> sesuai kemampuan—bukan batasan umur.
            </p>
            <a
              href="#kurikulum"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-navy hover:text-magenta whitespace-nowrap transition-colors flex-shrink-0"
            >
              <span>Lihat Kurikulum</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <CurriculumStages isCard />
        </div>
      </section>

      {/* 5. COACHING TEAM */}
      <div id="pelatih-bsc">
        <CoachProfile showCta={false} />
      </div>

      {/* 6. PARENT EXPERIENCE DAN DIGITAL SYSTEM */}
      <div id="sistem-pengelolaan-bsc" className="scroll-mt-24"><section id="sistem-digital-bsc" className="py-12 sm:py-20 bg-ocean-50/60 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center mb-12 space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy uppercase tracking-widest bg-white px-3.5 py-1.5 rounded-full border border-slate-200">
              <LayoutGrid className="w-3.5 h-3.5 text-ocean" />
              <span>Sistem Pengelolaan Akademi</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
              Pengalaman Digital &amp; Pelayanan Terorganisasi bagi Orang Tua
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Bougenville Swimming Club mengelola data pendaftaran, jadwal latihan, pemantauan perkembangan peserta, dan administrasi secara tertata untuk mendukung pelayanan akademi yang profesional.
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
            {PARENT_SYSTEM_PILLARS.map((item) => (
              <div
                key={item.title}
                className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-2"
              >
                <h3 className="text-base font-extrabold text-navy">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section></div>

      {/* 7. GALERI DAN DOKUMENTASI */}
      <div className="scroll-mt-24"><section id="galeri-bsc" className="py-12 sm:py-20 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ocean uppercase tracking-widest bg-ocean-50 px-3.5 py-1.5 rounded-full border border-ocean/20">
                <Camera className="w-3.5 h-3.5 text-ocean" />
                <span>Galeri &amp; Dokumentasi</span>
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
                Dokumentasi Kegiatan &amp; Suasana Latihan
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                Saat ini foto dokumentasi kegiatan latihan renang belum tersedia di repositori publik. Slot dokumentasi di bawah disiapkan untuk foto asli kegiatan latihan, pendampingan pelatih, dan suasana belajar di Karawang.
              </p>
            </div>
            <a
              href={CLUB_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-navy hover:text-ocean"
            >
              <Instagram className="w-4 h-4 text-magenta" />
              <span>Pantau {CLUB_INFO.instagramHandle}</span>
            </a>
          </div>

          <div className="flex items-center justify-end md:hidden mb-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean bg-ocean-50/90 border border-ocean/20 px-2.5 py-1 rounded-full">
              Geser ke kanan &rarr;
            </span>
          </div>
          <div className="flex items-stretch overflow-x-auto snap-x snap-mandatory bsc-horizontal-track pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid md:grid-cols-3 gap-6">
            {GALLERY_SLOTS.map((slot) => (
              <div
                key={slot.title}
                className="min-w-[84%] sm:min-w-0 snap-center rounded-3xl bg-ocean-50/50 border border-dashed border-slate-300 p-7 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
<div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-navy flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                  <span className="inline-block text-[11px] font-bold text-ocean uppercase tracking-wider">
                    {slot.category}
                  </span>
                  <h3 className="text-lg font-extrabold text-navy">{slot.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{slot.description}</p>
                </div>
                <p className="text-[11px] font-semibold text-slate-500 pt-3 border-t border-slate-200/80">
                  {slot.status}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section></div>

      {/* 8. TESTIMONIAL */}
      <div id="testimoni-bsc">
        <TestimonialsSection />
      </div>

      {/* FAQ */}
      <div id="faq-bsc" className="scroll-mt-24">
        <FaqAccordion />
      </div>

      {/* 9. REGISTRATION CTA & 10. KONTAK */}
      <section
        id="daftar-cta-bsc"
        className="py-12 sm:py-20 bg-gradient-to-br from-navy via-navy-950 to-ocean-700 text-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 text-xs font-bold uppercase tracking-wider">
                Pendaftaran Peserta Baru
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
                Start Your Swimming Journey with BSC.
              </h2>
              <p className="text-slate-200 text-base sm:text-lg max-w-2xl">
                Take the first step toward becoming a confident swimmer.
              </p>
              <div className="pt-3 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Link
                  href="/daftar"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-white hover:bg-ocean-50 text-navy font-extrabold text-sm sm:text-base shadow-lg transition-colors"
                >
                  <span>Daftar Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={CLUB_INFO.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm transition-colors"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Konsultasi via WhatsApp</span>
                </a>
              </div>
            </div>

            <div id="kontak-bsc" className="lg:col-span-5 rounded-3xl bg-white/10 backdrop-blur-sm border border-white/15 p-7 space-y-4">
              <h3 className="text-xl font-extrabold text-white">Kontak &amp; Area Layanan</h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Hubungi admin untuk informasi penjadwalan appointment, pemilihan program, maupun pertanyaan seputar latihan di {CLUB_INFO.serviceArea}.
              </p>
              <div className="space-y-3 text-xs sm:text-sm text-slate-100 pt-1">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-sky-300 flex-shrink-0 mt-0.5" />
                  <span>{CLUB_INFO.trainingLocations}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <PhoneCall className="w-4 h-4 text-sky-300 flex-shrink-0" />
                  <a href={CLUB_INFO.whatsappUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                    WhatsApp: {CLUB_INFO.whatsappDisplay}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Instagram className="w-4 h-4 text-magenta flex-shrink-0" />
                  <a href={CLUB_INFO.instagramUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                    Instagram: {CLUB_INFO.instagramHandle}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
