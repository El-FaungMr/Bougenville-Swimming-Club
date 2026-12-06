import { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProgressReportDetail } from "@/lib/academy-service";

export const dynamic = "force-dynamic";

function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const data = await getProgressReportDetail(params.id);
  if (!data || !data.student) return { title: "Rapor Resmi • Bougenville Swimming Club" };
  return {
    title: `Rapor Perkembangan ${data.student.fullName} • Bougenville Swimming Club`,
  };
}

export default async function RaporPage({ params }: { params: { id: string } }) {
  const reportId = params?.id;
  if (!reportId) notFound();

  const data = await getProgressReportDetail(reportId);
  if (!data || !data.report || !data.student) {
    notFound();
  }

  const { report, student, guardian, coach } = data;
  const dateFormatted = formatIndonesianDate(report.sessionDate || report.createdAt.slice(0, 10));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:p-0 print:bg-white">
      <div className="max-w-3xl mx-auto mb-6 print:hidden flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-xs font-bold text-slate-700">Rapor Resmi Bougenville Swimming Club Karawang</span>
        </div>
        <div className="flex items-center gap-2">
          {report.reportPdfUrl && (
            <a
              href={report.reportPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5"
              data-testid="buka-gdrive-btn"
            >
              📂 Buka PDF Google Drive
            </a>
          )}
          <a
            href={`https://wa.me/${guardian?.phone || "6285135630305"}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1"
          >
            💬 Hubungi Wali / Admin
          </a>
        </div>
      </div>
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden print:shadow-none print:border-none print:rounded-none">
        <div className="bg-brand-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 print:bg-brand-900 print:text-white border-b-4 border-brand-600">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-2xl p-1.5 shadow-md flex items-center justify-center shrink-0">
              <img src="/logo.jpeg" alt="Logo BSC" className="w-full h-full object-contain rounded-xl" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">BOUGENVILLE SWIMMING CLUB</h1>
              <p className="text-xs sm:text-sm text-brand-200 font-medium">Pusat Pelatihan Renang Profesional Karawang</p>
              <p className="text-[11px] text-brand-300 mt-1">Kolam Renang Bougenville, Karawang • WhatsApp: 0851-3563-0305</p>
            </div>
          </div>
          <div className="text-center sm:text-right bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/25 shrink-0">
            <p className="text-[10px] uppercase tracking-widest text-brand-200 font-extrabold">STATUS RAPOR</p>
            <p className="text-sm font-black text-white mt-0.5">RESMI & TERVERIFIKASI</p>
          </div>
        </div>

        <div className="p-6 sm:p-10 space-y-8">
          <div className="text-center space-y-2 pb-6 border-b border-slate-200">
            <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wide text-slate-900">
              LAPORAN PERKEMBANGAN LATIHAN RENANG
            </h2>
            <p className="text-xs text-slate-500">
              Dokumen Resmi Penilaian Kemampuan & Evaluasi Pelatih Akademi Renang BSC
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-2xl border border-slate-200">
            <div className="space-y-2">
              <p className="text-slate-500">Nama Lengkap Murid: <strong className="text-slate-900 font-bold block text-sm">{student.fullName}</strong></p>
              <p className="text-slate-500">Nama Panggilan: <strong className="text-slate-800">{student.nickname || "-"}</strong></p>
              <p className="text-slate-500">Program / Level: <strong className="text-slate-800">{student.program} / {student.level}</strong></p>
            </div>
            <div className="space-y-2">
              <p className="text-slate-500">Orang Tua / Wali: <strong className="text-slate-900 font-bold block text-sm">{guardian?.fullName || "-"}</strong></p>
              <p className="text-slate-500">Tanggal Penilaian: <strong className="text-brand-700 font-bold">{dateFormatted}</strong></p>
              <p className="text-slate-500">Pelatih Pembimbing: <strong className="text-slate-800">{coach?.fullName || "Tim Pelatih BSC"}</strong></p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-brand-50 border border-brand-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-brand-800 uppercase tracking-wider block">🎯 Fokus Latihan (Focus Skill)</span>
              <p className="text-base font-extrabold text-brand-900">{report.focusSkill}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-slate-700 uppercase tracking-wider block">📊 Catatan Level & Capaian</span>
              <p className="text-sm font-bold text-slate-800">{report.levelNote}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-slate-700 uppercase tracking-wider block">💬 Evaluasi & Feedback Pelatih</span>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{report.coachFeedback || "-"}</p>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-emerald-800 uppercase tracking-wider block">📝 Ringkasan untuk Orang Tua</span>
              <p className="text-sm text-emerald-900 whitespace-pre-line leading-relaxed">{report.parentSummary || "-"}</p>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 print:break-inside-avoid">
            <div className="text-xs text-slate-500 text-center sm:text-left space-y-1">
              <p>Dicetak otomatis dari Sistem Akademik</p>
              <p className="font-bold text-slate-700">Bougenville Swimming Club Karawang</p>
              <p className="text-[10px] text-slate-400">ID Dokumen: {report.id}</p>
            </div>

            <div className="text-center w-60 shrink-0 space-y-2">
              <p className="text-xs font-medium text-slate-600">Karawang, {dateFormatted}</p>
              <p className="text-xs font-bold text-slate-800">Head Coach BSC Karawang</p>
              <div className="h-20 flex flex-col items-center justify-center relative">
                <img 
                  src="/signature-fahd.png.jpg" 
                  alt="Tanda Tangan Head Coach" 
                  className="max-h-16 object-contain"
                  onError={(e) => {
                    const target = e.currentTarget;
                    const errEl = target.nextElementSibling as HTMLElement;
                    if (errEl) errEl.style.display = "block";
                  }}
                />
                <span className="text-[10px] text-red-500 hidden mt-1" data-testid="img-error-indicator">
                  Path error: /signature-fahd.png.jpg gagal dimuat
                </span>
              </div>
              <div className="border-b-2 border-slate-900 pb-1">
                <p className="font-extrabold text-sm text-slate-900">Fahd Maulana Malik Akbar</p>
              </div>
              <p className="text-[10px] text-slate-500">NIP. BSC-001/HEAD</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
