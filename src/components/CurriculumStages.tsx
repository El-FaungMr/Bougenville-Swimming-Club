import { ShieldCheck, Compass, Award, CheckCircle2, Waves, Users, Sparkles } from "lucide-react";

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
      ageFit: "Usia Dini (<= 5 thn) & Pemula Baru Masuk Air",
      programFit: "Idealnya Private 1-on-1 (4 Pertemuan) untuk adaptasi intensif atau Reguler 3/4 Pertemuan",
      badgeColor: "bg-cyan-100 text-cyan-800 border-cyan-200",
      accentBg: "bg-cyan-500",
      icon: ShieldCheck,
      description:
        "Fokus utama adaptasi air, menghilangkan rasa takut atau cemas, melatih kontrol gelembung napas (bubbling), dan menanamkan teknik mengapung bertahan (survival floating) sesuai kenyamanan peserta.",
      points: [
        "Adaptasi air ramah usia dini & bebas tekanan",
        "Kontrol pernapasan tenang dan gelembung (bubbling)",
        "Teknik mengapung bertahan (survival floating)",
        "Rasa aman di kolam sebelum masuk ke gerak lanjutan",
      ],
    },
    {
      level: "Level 2",
      title: "Gliding & Propulsion",
      focus: "Luncuran & Keseimbangan Gerak",
      ageFit: "Anak (6-12 thn) & Remaja (13-17 thn) Tahap Dasar",
      programFit: "Cocok di Reguler 4 Pertemuan (rutinitas terarah) atau Private 1-on-1 (akselerasi ritme)",
      badgeColor: "bg-brand-100 text-brand-800 border-brand-200",
      accentBg: "bg-brand-600",
      icon: Compass,
      description:
        "Mempelajari posisi luncuran tubuh yang seimbang, koordinasi dorongan tungkai kaki, serta ritme pengambilan napas yang lebih teratur sesuai kesiapan koordinasi gerak tiap usia.",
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
      ageFit: "Remaja (13-17 thn), Dewasa (>= 18 thn) & Perenang Lanjutan",
      programFit: "Sesuai untuk Reguler 4 Pertemuan atau Private 1-on-1 (4 Pertemuan, fokus teknik/stamina)",
      badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-200",
      accentBg: "bg-indigo-600",
      icon: Award,
      description:
        "Penguasaan teknik 4 gaya renang utama—gaya dada, gaya bebas, gaya punggung, dan gaya kupu-kupu—secara bertahap dan efisien, termasuk sinkronisasi napas serta daya tahan berenang mandiri.",
      points: [
        "Teknik kayuhan efisien gaya dada (breaststroke)",
        "Penguasaan kayuhan stabil gaya bebas (freestyle)",
        "Harmonisasi pernapasan dan mekanika kayuhan",
        "Peningkatan stamina dan kepercayaan diri berenang mandiri",
      ],
    },
  ];

  const innerContent = (
    <>
      <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-14 space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-bold uppercase tracking-wider shadow-sm">
          <Waves className="w-3.5 h-3.5 text-cyan-600" />
          <span>Kurikulum Bertahap &amp; Terukur</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Tahapan Kurikulum Latihan
        </h2>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          Materi latihan disusun berjenjang sesuai usia, kesiapan fisik, serta kenyamanan belajar peserta. Setiap jenjang dapat ditempuh melalui paket Reguler (3 atau 4 pertemuan) maupun Private 1-on-1 (4 pertemuan, di luar tiket kolam) sesuai kebutuhan pendampingan.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {levels.map((lvl, index) => {
          const IconComponent = lvl.icon;
          return (
            <div
              key={lvl.level}
              className="rounded-3xl p-7 sm:p-8 border transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1 relative bg-slate-50/90 border-slate-200/90 hover:bg-white hover:border-brand-300 hover:shadow-xl"
            >
              <div>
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

                <h3 className="text-xl font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                  {lvl.title}
                </h3>
                <p className="text-xs font-semibold text-brand-700 mt-1 mb-3">
                  {lvl.focus}
                </p>

                <div className="mb-4 p-3 rounded-2xl bg-white border border-slate-200/80 space-y-1.5 text-[11px]">
                  <p className="text-slate-700 flex items-start gap-1.5">
                    <Users className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
                    <span><strong>Kelompok Usia:</strong> {lvl.ageFit}</span>
                  </p>
                  <p className="text-slate-600 flex items-start gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-600 shrink-0 mt-0.5" />
                    <span><strong>Kecocokan Program:</strong> {lvl.programFit}</span>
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
                    {lvl.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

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
