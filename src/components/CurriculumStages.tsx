import { ShieldCheck, Compass, Award, CheckCircle2, Waves } from "lucide-react";

interface CurriculumStagesProps {
  isCard?: boolean;
  className?: string;
}

export default function CurriculumStages({
  isCard = false,
  className = "",
}: CurriculumStagesProps) {
  const levels = [
    {
      level: "Level 1",
      title: "Water Confidence & Safety",
      focus: "Adaptasi & Keselamatan Air",
      badgeColor: "bg-cyan-100 text-cyan-800 border-cyan-200",
      accentBg: "bg-cyan-500",
      icon: ShieldCheck,
      description:
        "Fokus utama adaptasi air, menghilangkan rasa takut atau trauma, melatih kontrol gelembung napas (bubbling), dan menanamkan teknik mengapung bertahan (survival floating).",
      points: [
        "Adaptasi air ramah anak dan bebas trauma",
        "Kontrol pernapasan tenang dan gelembung (bubbling)",
        "Teknik mengapung bertahan (survival floating)",
        "Keberanian eksplorasi dan rasa aman di kolam",
      ],
    },
    {
      level: "Level 2",
      title: "Gliding & Propulsion",
      focus: "Luncuran & Keseimbangan Gerak",
      badgeColor: "bg-brand-100 text-brand-800 border-brand-200",
      accentBg: "bg-brand-600",
      icon: Compass,
      description:
        "Mempelajari teknik meluncur seimbang secara hidrodinamis, koordinasi dorongan gerakan tungkai kaki (kicking), serta melatih ritme pengambilan napas di permukaan air.",
      points: [
        "Posisi luncuran tubuh yang seimbang dan lurus",
        "Koordinasi kayuhan dan dorongan tungkai kaki",
        "Ritme pengambilan napas di permukaan air",
        "Efisiensi gerak maju tanpa cepat lelah",
      ],
    },
    {
      level: "Level 3",
      title: "Stroke Mastery & Stamina",
      focus: "Teknik Gaya Renang & Ketahanan",
      badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-200",
      accentBg: "bg-indigo-600",
      icon: Award,
      description:
        "Penguasaan teknik dasar gaya dada dan gaya bebas yang efisien, harmonisasi sinkronisasi kayuhan dan pernapasan, serta peningkatan daya tahan fisik berenang.",
      points: [
        "Teknik kayuhan efisien gaya dada (breaststroke)",
        "Penguasaan kayuhan stabil gaya bebas (freestyle)",
        "Harmonisasi pernapasan dan mekanika kayuhan",
        "Peningkatan stamina dan kepercayaan diri berenang mandiri",
      ],
    },
  ];

  const content = (
    <>
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-14 space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold uppercase tracking-wider shadow-sm">
          <Waves className="w-3.5 h-3.5 text-cyan-600" />
          <span>Kurikulum Bertahap &amp; Terukur</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Tahapan Kurikulum Latihan
        </h2>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          Materi latihan disusun berjenjang sesuai kesiapan fisik dan psikologis anak. Dari membangun rasa aman di air hingga menguasai gaya renang kompetitif dengan teknik yang benar.
        </p>
      </div>

      {/* 3 Level Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {levels.map((lvl, index) => {
          const IconComponent = lvl.icon;
          return (
            <div
              key={lvl.level}
              className={`rounded-3xl p-7 sm:p-8 border transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1 relative ${
                isCard
                  ? "bg-slate-50/90 border-slate-200/90 hover:bg-white hover:border-brand-300 hover:shadow-xl"
                  : "bg-slate-50/70 border-slate-200/90 hover:bg-white hover:border-brand-300 hover:shadow-xl"
              }`}
            >
              <div>
                {/* Step Header */}
                <div className="flex items-center justify-between mb-5">
                  <span
                    className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full border ${lvl.badgeColor}`}
                  >
                    {lvl.level}
                  </span>
                  <div
                    className={`w-10 h-10 rounded-2xl ${lvl.accentBg} text-white flex items-center justify-center shadow-md shadow-brand-500/20 group-hover:scale-105 transition-transform`}
                  >
                    <IconComponent className="w-5 h-5" />
                  </div>
                </div>

                {/* Title & Focus */}
                <h3 className="text-xl font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                  {lvl.title}
                </h3>
                <p className="text-xs font-semibold text-brand-700 mt-1 mb-3">
                  {lvl.focus}
                </p>

                {/* Description */}
                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6">
                  {lvl.description}
                </p>

                {/* Checkpoints */}
                <div className="space-y-2.5 pt-4 border-t border-slate-200/70">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Target Kompetensi:
                  </p>
                  <ul className="space-y-2">
                    {lvl.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Bottom Step Indicator */}
              <div className="mt-8 pt-4 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-400 font-medium">
                <span>Tahap {index + 1} dari 3</span>
                <span className="text-brand-600 font-semibold group-hover:translate-x-1 transition-transform">
                  Lanjut ke tahap berikutnya &rarr;
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );

  if (isCard) {
    return (
      <div
        className={`bg-white p-8 sm:p-12 rounded-3xl border border-slate-200 shadow-sm ${className}`}
      >
        {content}
      </div>
    );
  }

  return (
    <section className={`py-16 md:py-20 bg-white border-t border-slate-100 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">{content}</div>
    </section>
  );
}
