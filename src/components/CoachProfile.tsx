"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

const COACH_INFO = {
  name: "Fahd Maulana Malik Akbar",
  role: "Founder & Head Coach",
  education: "S1 PJKR — Universitas Singaperbangsa Karawang",
  experienceSummary: "Berpengalaman melatih renang anak, adaptasi air, dan pembinaan teknik dasar.",
  bio: "Pelatih renang berdedikasi tinggi pada pedagogi ramah anak, keselamatan air, dan pengembangan teknik bertahap.",
  image: "",
  specialization: "Baby & Kids, Water Safety, Freestyle",
  credentials: [
    "Sarjana Pendidikan Jasmani, Kesehatan & Rekreasi (PJKR)",
    "Pendekatan ramah anak & adaptasi air bertahap",
    "Evaluasi perkembangan berkala untuk orang tua",
    "Standar keselamatan & pendampingan langsung di kolam",
  ],
};

interface CoachProfileProps {
  showCta?: boolean;
}

interface RemoteCoach {
  id?: string;
  fullName?: string;
  role?: string;
  bio?: string;
  specialization?: string;
  photoUrl?: string;
}

export default function CoachProfile({ showCta = true }: CoachProfileProps) {
  const [imgError, setImgError] = useState(false);
  const [coaches, setCoaches] = useState<RemoteCoach[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/coaches/public", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !Array.isArray(d?.coaches)) return;
        const list: RemoteCoach[] = d.coaches;
        const sorted = [...list].sort((a, b) => {
          const aIsFounder = /founder|head coach|ceo|fahd/i.test(`${a.role || ""} ${a.fullName || ""}`) ? 0 : 1;
          const bIsFounder = /founder|head coach|ceo|fahd/i.test(`${b.role || ""} ${b.fullName || ""}`) ? 0 : 1;
          return aIsFounder - bIsFounder;
        });
        setCoaches(sorted);
        setActiveIndex(0);
        setImgError(false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const slides = useMemo<RemoteCoach[]>(() => {
    if (coaches.length > 0) return coaches;
    return [
      {
        fullName: COACH_INFO.name,
        role: COACH_INFO.role,
        bio: COACH_INFO.bio,
        specialization: COACH_INFO.specialization || "",
        photoUrl: COACH_INFO.image,
      },
    ];
  }, [coaches]);

  const safeIndex = activeIndex >= 0 && activeIndex < slides.length ? activeIndex : 0;
  const currentCoach = slides[safeIndex] || {};

  const coachName = currentCoach.fullName || COACH_INFO.name;
  const coachRole = currentCoach.role || COACH_INFO.role;
  const coachBio = currentCoach.bio || COACH_INFO.bio;
  const coachPhoto = currentCoach.photoUrl || COACH_INFO.image;
  const coachSpecialization =
    currentCoach.specialization || COACH_INFO.specialization || "";

  const goToSlide = (nextIdx: number) => {
    const total = slides.length;
    if (total <= 1) return;
    const wrapped = ((nextIdx % total) + total) % total;
    setActiveIndex(wrapped);
    setImgError(false);
  };

  return (
    <section
      id="pelatih-bsc"
      className="py-20 bg-gradient-to-b from-white via-slate-50/60 to-white border-y border-slate-100"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Tim Pelatih & Founder Bougenville Swimming Club</span>
          </div>

          {slides.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToSlide(safeIndex - 1)}
                aria-label="Pelatih sebelumnya"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-brand-300 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-xs font-bold text-slate-600 px-2 tabular-nums">
                {safeIndex + 1} / {slides.length}
              </span>
              <button
                type="button"
                onClick={() => goToSlide(safeIndex + 1)}
                aria-label="Pelatih berikutnya"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-brand-300 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        <div
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              goToSlide(delta < 0 ? safeIndex + 1 : safeIndex - 1);
            }
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/80 shadow-sm"
        >
          {/* Kolom Kiri: Foto & Identitas Slide */}
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-900 text-cyan-200 text-xs font-semibold">
              <Award className="w-3.5 h-3.5" />
              <span>{coachRole}</span>
            </div>

            <div className="relative w-full aspect-[4/5] max-w-[360px] mx-auto rounded-2xl overflow-hidden shadow-xl border border-slate-200 bg-slate-900">
              {!imgError && coachPhoto ? (
                <img
                  src={coachPhoto}
                  alt={coachName}
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-105"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-slate-300 p-6 text-center">
                  <div className="w-20 h-20 rounded-full bg-cyan-500/20 border border-cyan-300/40 flex items-center justify-center">
                    <User className="w-10 h-10 text-cyan-200" />
                  </div>
                  <p className="text-sm font-semibold text-white">{coachName}</p>
                  <p className="text-xs text-slate-400">Foto pelatih belum tersedia</p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-4">
                <p className="font-extrabold text-lg text-white tracking-wide leading-tight">
                  {coachName}
                </p>
                <p className="text-xs text-cyan-300 font-semibold">{coachRole}</p>
              </div>

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => goToSlide(safeIndex - 1)}
                    aria-label="Slide sebelumnya"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/65 text-white flex items-center justify-center hover:bg-slate-950/85 transition"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToSlide(safeIndex + 1)}
                    aria-label="Slide berikutnya"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/65 text-white flex items-center justify-center hover:bg-slate-950/85 transition"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {slides.length > 1 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                {slides.map((coach, idx) => (
                  <button
                    key={coach.id || `${coach.fullName || "coach"}-${idx}`}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-label={`Lihat pelatih ${coach.fullName || idx + 1}`}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === safeIndex ? "w-7 bg-brand-700" : "w-2.5 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Detail Profil, Bio & Kredensial */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl bg-slate-900 text-white p-6 space-y-2">
              <h3 className="text-xl sm:text-2xl font-black tracking-tight">{coachName}</h3>
              <p className="text-xs sm:text-sm text-cyan-300 font-semibold flex items-center gap-2">
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>{COACH_INFO.education}</span>
              </p>
              <p className="text-xs sm:text-sm text-slate-300 pt-1 leading-relaxed">
                {COACH_INFO.experienceSummary}
              </p>
              {coachSpecialization ? (
                <span className="block mt-2 text-xs text-cyan-200 font-semibold">
                  Spesialisasi: {coachSpecialization}
                </span>
              ) : null}
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Latar Belakang & Pendekatan Kepelatihan
              </h4>
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {coachBio}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-brand-700" />
                <span>Standar & Kredensial Akademi</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
                {COACH_INFO.credentials.map((cred: string, i: number) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{cred}</span>
                  </div>
                ))}
              </div>
            </div>

            {showCta && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/daftar"
                  className="inline-flex items-center justify-center rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white hover:bg-brand-800 transition"
                >
                  Daftar Kelas & Trial
                </Link>
                <Link
                  href="/program"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition"
                >
                  Lihat Program Latihan
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}