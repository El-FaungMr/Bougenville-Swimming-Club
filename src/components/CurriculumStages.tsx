import { ShieldCheck, Compass, Award, CheckCircle2, Waves, Users } from "lucide-react";

interface CurriculumStagesProps {
  isCard?: boolean;
  className?: string;
}

const AGE_APPROACH_GUIDES = [
  {
    label: "Usia Dini (≤5 tahun)",
    summary: "Pendekatan adaptasi air, permainan terarah, instruksi sederhana, dan rasa aman.",
  },
  {
    label: "Anak (6–12 tahun)",
    summary: "Pendekatan koordinasi gerak, aktivitas terstruktur, dan pembiasaan teknik dasar.",
  },
  {
    label: "Remaja (13–17 tahun)",
    summary: "Pendekatan teknik, koordinasi, dan ketahanan bertahap sesuai kesiapan fisik.",
  },
  {
    label: "Dewasa (≥18 tahun)",
    summary: "Pendekatan sesuai pengalaman awal, tujuan latihan, dan kesiapan fisik masing-masing.",
  },
];

export default function CurriculumStages({
  isCard = false,
  className = "",
}: CurriculumStagesProps) {
  const levels = [
  {
    stage: "Preschool (Adaptasi Air)",
    level: "Preschool (Adaptasi Air)",
    title: "Preschool (Adaptasi Air)",
    ageRange: "Acuan 3-5 tahun (kesiapan di air)",
    summary: "Jenjang awal untuk pengenalan air, rasa nyaman, dan keselamatan dasar melalui pendekatan bermain (play-based), dengan acuan usia sekitar 3-5 tahun (penempatan akhir tetap mengikuti kesiapan anak di air, bukan angka umur saja).",
    focus: [
      "Beradaptasi dengan cipratan air, masuk kolam tanpa takut, dan melatih napas ringan (gelembung/tiup).",
      "Floating berbantuan, meluncur pendek, dan berpegangan ke tepi kolam.",
      "Keselamatan dasar (water safety) menggunakan alat bantu dan permainan terarah.",
    ],
    highlights: [
      "Beradaptasi dengan cipratan air, masuk kolam tanpa takut, dan melatih napas ringan (gelembung/tiup).",
      "Floating berbantuan, meluncur pendek, dan berpegangan ke tepi kolam.",
      "Keselamatan dasar (water safety) menggunakan alat bantu dan permainan terarah.",
    ],
  },
    {
      levelLabel: "Beginner",
      title: "Water Confidence & Safety",
      focus: "Adaptasi & Keselamatan Air",
      formatNote: "Dapat ditempuh pada Regular atau Private sesuai kebutuhan pendampingan",
      badgeColor: "bg-cyan-100 text-cyan-900 border-cyan-200",
      accentBg: "bg-ocean",
      icon: ShieldCheck,
      audience:
        "Peserta dari berbagai kelompok usia yang membutuhkan adaptasi air, rasa nyaman, dan keterampilan dasar.",
      description:
        "Berbasis kemampuan (bukan batasan umur): fokus membangun kenyamanan di air, kontrol napas/bubbling, dan mengapung bertahan sesuai kesiapan masing-masing peserta.",
      points: [
        "Adaptasi air ramah peserta & bebas tekanan",
        "Kontrol pernapasan tenang dan gelembung (bubbling)",
        "Teknik mengapung bertahan (survival floating)",
        "Rasa aman di kolam sebelum masuk ke gerak lanjutan",
      ],
    },
    {
      levelLabel: "Intermediate",
      title: "Gliding, Propulsion & Basic Stroke Coordination",
      focus: "Luncuran & Koordinasi Gerak Dasar",
      formatNote: "Dapat ditempuh pada Regular atau Private sesuai ritme latihan",
      badgeColor: "bg-brand-100 text-navy border-brand-200",
      accentBg: "bg-navy",
      icon: Compass,
      audience:
        "Peserta yang sudah nyaman di air dan memiliki fondasi dasar, tanpa terikat batasan usia tertentu.",
      description:
        "Berbasis kemampuan: mengembangkan posisi luncuran, dorongan kaki, koordinasi lengan-tungkai, serta ritme napas sesuai kesiapan teknik peserta.",
      points: [
        "Posisi luncuran tubuh yang seimbang dan lurus",
        "Koordinasi kayuhan dan dorongan tungkai kaki",
        "Ritme pengambilan napas di permukaan air",
        "Efisiensi gerak maju tanpa cepat lelah",
      ],
    },
    {
      levelLabel: "Advanced / Achievement",
      title: "Stroke Mastery, Endurance & Performance",
      focus: "Penguasaan Gaya, Daya Tahan & Performa",
      formatNote: "Dapat ditempuh pada Regular atau Private sesuai target pembinaan",
      badgeColor: "bg-magenta/10 text-magenta border-magenta/25",
      accentBg: "bg-magenta",
      icon: Award,
      audience:
        "Peserta dengan fondasi teknik dan koordinasi yang baik, ditentukan melalui asesmen pelatih.",
      description:
        "Berbasis kemampuan: penyempurnaan gaya renang, efisiensi kayuhan, daya tahan, serta target perkembangan terukur sesuai hasil asesmen pelatih.",
      points: [
        "Penyempurnaan teknik gaya renang secara bertahap",
        "Koordinasi gerak dan pernapasan yang lebih efisien",
        "Peningkatan ritme, jarak, dan daya tahan berenang",
        "Evaluasi teknik dan target perkembangan terukur",
      ],
    },
  ];

  const innerContent = (
    <div id="kurikulum" className="space-y-12 scroll-mt-28">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-ocean-50 border border-ocean/20 text-navy text-xs font-bold uppercase tracking-wider">
          <Waves className="w-3.5 h-3.5 text-ocean" />
          <span>Kurikulum Berbasis Kemampuan</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
          Tahapan Kurikulum Latihan
        </h2>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          Jenjang kurikulum disusun berdasarkan level pembelajaran (Beginner, Intermediate, Advanced / Achievement) dan asesmen pelatih—bukan umur. Usia tidak selalu menentukan kemampuan berenang, dan setiap jenjang dapat ditempuh melalui Regular maupun Private.
        </p>
      </div>

      <div className="flex items-center justify-end md:hidden mb-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean bg-ocean-50/90 border border-ocean/20 px-2.5 py-1 rounded-full">
          Geser ke kanan &rarr;
        </span>
      </div>
      <div className="flex items-stretch overflow-x-auto snap-x snap-mandatory bsc-horizontal-track pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid md:grid-cols-3 gap-6 lg:gap-8">
        {levels.map((lvl, index) => {
          const IconComponent = lvl.icon;
          return (
            <div
              key={lvl.levelLabel}
              className="rounded-3xl p-7 sm:p-8 border transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1 relative bg-slate-50/90 border-slate-200/90 hover:bg-white hover:border-ocean/40 hover:shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between mb-5 gap-2">
                  <span
                    className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full border ${lvl.badgeColor}`}
                  >
                    {lvl.levelLabel}
                  </span>
                  <div
                    className={`w-10 h-10 rounded-2xl ${lvl.accentBg} text-white flex items-center justify-center shadow-sm`}
                  >
                    {IconComponent ? <IconComponent className="w-5 h-5" /> : <span className="text-xs font-bold">PA</span>}
                  </div>
                </div>

                <h3 className="text-xl font-extrabold text-navy">
                  {lvl.title}
                </h3>
                <p className="text-xs font-semibold text-ocean mt-1 mb-3">
                  {lvl.focus}
                </p>

                <div className="mb-4 p-3 rounded-2xl bg-white border border-slate-200/80 space-y-1.5 text-[11px]">
                  <p className="text-slate-700 leading-relaxed">
                    <strong>Sasaran Kemampuan:</strong> {lvl.audience}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    <strong>Format Kelas:</strong> {lvl.formatNote}
                  </p>
                </div>

                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6">
                  {lvl.description}
                </p>

                <div className="space-y-2.5 pt-4 border-t border-slate-200/70">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Target Kompetensi:
                  </p>
                  <ul className="space-y-2">
                    {(lvl.points ?? lvl.focus ?? []).map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-ocean flex-shrink-0 mt-0.5" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Tahap {index + 1} dari 3</span>
                <span className="text-navy font-semibold">Berbasis Asesmen Pelatih</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Panduan Pendekatan Usia Terpisah dari Kurikulum */}
      <div className="rounded-3xl bg-ocean-50/60 p-6 sm:p-8 border border-slate-200/80 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-navy uppercase tracking-wider">
          <Users className="w-4 h-4 text-ocean" />
          <span>Panduan Pendekatan Kelompok Usia (Bukan Penentu Jenjang)</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {AGE_APPROACH_GUIDES.map((g) => (
            <div key={g.label} className="rounded-2xl bg-white p-4 border border-slate-200/80 space-y-1">
              <p className="text-xs font-extrabold text-navy">{g.label}</p>
              <p className="text-[11px] sm:text-xs text-slate-600 leading-snug sm:leading-relaxed">{g.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (isCard) {
    return (
      <div
        className={`bg-white p-8 sm:p-12 rounded-3xl border border-slate-200 shadow-sm ${className}`}
      >
        {innerContent}
      </div>
    );
  }

  return (
    <section className={`py-16 md:py-20 bg-white border-t border-slate-100 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">{innerContent}</div>
    </section>
  );
}
