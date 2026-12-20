"use client";

import React, { useState } from "react";
import { Sparkles, Waves, Compass, Trophy, CheckCircle2 } from "lucide-react";

interface CurriculumStage {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  skillTarget: string;
  classFormat: string;
  summary: string;
  points: string[];
  accent: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
  footerTag: string;
}

const STAGES: CurriculumStage[] = [
  {
    id: "preschool",
    badge: "Preschool",
    title: "Preschool (Adaptasi Air)",
    subtitle: "Play-Based & Water Safety Awal",
    skillTarget:
      "Anak usia dini (acuan 3-5 tahun) yang baru berkenalan dengan air; penempatan akhir tetap mengikuti kesiapan di air, bukan angka umur saja.",
    classFormat:
      "Disarankan Private (1-on-1) atau rasio sangat kecil dengan pendampingan intensif.",
    summary:
      "Pendekatan bermain (play-based) untuk menumbuhkan rasa aman, keberanian menyentuh air, dan refleks keselamatan awal sebelum masuk teknik renang formal.",
    points: [
      "Masuk kolam, membasuh wajah, dan meniup gelembung (blowing bubbles) lewat permainan.",
      "Floating telentang/telungkup berbantuan, meluncur pendek, dan berpegangan ke tepi kolam.",
      "Water safety dasar (mengenali batas aman, naik-turun tangga, dan bertahan singkat).",
    ],
    accent: "border-amber-200 bg-amber-50/40",
    badgeClass: "bg-amber-100 text-amber-900",
    icon: Sparkles,
    footerTag: "Play-Based Assessment",
  },
  {
    id: "beginner",
    badge: "Beginner",
    title: "Water Confidence & Fundamental Skills",
    subtitle: "Fondasi Posisi Tubuh & Gerak Dasar",
    skillTarget:
      "Peserta dari berbagai usia yang sudah nyaman di air dan siap membangun kemandirian gerak dasar.",
    classFormat:
      "Dapat ditempuh pada Regular atau Private sesuai kebutuhan pendampingan.",
    summary:
      "Transisi dari pengenalan air menuju kontrol tubuh hidrostatis, dorongan kaki, dan kemampuan kembali ke posisi berdiri secara mandiri.",
    points: [
      "Posisi streamline awal serta front & back glide jarak pendek tanpa pegangan penuh.",
      "Bobbing teratur dan kontrol buang napas di bawah permukaan.",
      "Flutter kick konsisten serta recovery berdiri dari posisi mengapung.",
    ],
    accent: "border-sky-200 bg-sky-50/40",
    badgeClass: "bg-sky-100 text-sky-900",
    icon: Waves,
    footerTag: "Fondasi Teknik",
  },
  {
    id: "intermediate",
    badge: "Intermediate",
    title: "Stroke Development & Coordination",
    subtitle: "Rangkaian Kayuhan & Napas Ritmis",
    skillTarget:
      "Peserta yang menguasai apung/luncur dasar dan siap menyatukan kayuhan lengan, tungkai, serta napas.",
    classFormat:
      "Dapat ditempuh pada Regular atau Private sesuai ritme latihan.",
    summary:
      "Pengembangan koordinasi lintas bagian tubuh, pengenalan gaya lanjutan, dan kemampuan bertahan di kedalaman yang lebih menantang.",
    points: [
      "Koordinasi gaya bebas dengan napas samping yang lebih tenang dan berulang.",
      "Pengenalan teknik dasar gaya punggung dan tendangan/koordinasi gaya dada.",
      "Treading water singkat dan perpindahan arah di air.",
    ],
    accent: "border-indigo-200 bg-indigo-50/40",
    badgeClass: "bg-indigo-100 text-indigo-900",
    icon: Compass,
    footerTag: "Koordinasi Multi-Gaya",
  },
  {
    id: "achievement",
    badge: "Advanced / Achievement",
    title: "Stroke Mastery, Endurance & Performance",
    subtitle: "Efisiensi Kayuhan, Daya Tahan & Target Terukur",
    skillTarget:
      "Peserta dengan fondasi teknik yang matang; kenaikan dan target ditentukan melalui asesmen pelatih.",
    classFormat:
      "Dapat ditempuh pada Regular atau Private sesuai target pembinaan.",
    summary:
      "Pemurnian biomekanika, penghematan energi, dan peningkatan kapasitas aerobik untuk kebutuhan kebugaran maupun lintasan prestasi.",
    points: [
      "Penyempurnaan teknik gaya renang secara bertahap dan efisien.",
      "Ritme napas, push-off/start, serta pembalikan yang lebih terkontrol.",
      "Peningkatan jarak tempuh, daya tahan, dan evaluasi performa berkala.",
    ],
    accent: "border-rose-200 bg-rose-50/40",
    badgeClass: "bg-rose-100 text-rose-900",
    icon: Trophy,
    footerTag: "Berbasis Asesmen Pelatih",
  },
];

interface CurriculumStagesProps { isCard?: boolean; }

export default function CurriculumStages({ isCard = false }: CurriculumStagesProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {STAGES.map((stage, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition border ${
                active
                  ? "bg-sky-700 text-white border-sky-700 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {idx + 1}. {stage.badge}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {STAGES.map((stage, idx) => {
          const IconComp = stage.icon;
          const isSelected = idx === selectedIndex;
          return (
            <article
              key={stage.id}
              onClick={() => setSelectedIndex(idx)}
              className={`cursor-pointer rounded-2xl border p-5 transition flex flex-col justify-between gap-4 ${stage.accent} ${
                isSelected ? "ring-2 ring-sky-600/60" : "hover:border-slate-300"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${stage.badgeClass}`}
                  >
                    {stage.badge}
                  </span>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-800 shadow-xs border border-slate-200/70">
                    <IconComp className="h-4 w-4" />
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-slate-900">{stage.title}</h3>
                  <p className="text-xs font-medium text-slate-600">{stage.subtitle}</p>
                </div>

                <div className="rounded-xl bg-white/85 p-3 border border-slate-200/60 space-y-1.5 text-xs text-slate-700">
                  <p>
                    <span className="font-semibold text-slate-900">Sasaran Kemampuan:</span>{" "}
                    {stage.skillTarget}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Format Kelas:</span>{" "}
                    {stage.classFormat}
                  </p>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{stage.summary}</p>

                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Target Kompetensi
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {stage.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 text-xs text-slate-600">
                <span>
                  Tahap {idx + 1} dari {STAGES.length}
                </span>
                <span className="font-semibold text-slate-800">{stage.footerTag}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}