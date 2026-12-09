"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { downloadProgressReportPdf } from "@/lib/progress-report-pdf";

function formatJalurKelasDisplay(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "Belum Ditentukan";
  const lower = clean.toLowerCase();
  if (lower === "beginner" || lower === "dasar" || lower === "pemula") {
    return "Beginner";
  }
  if (lower === "intermediate" || lower === "menengah") {
    return "Intermediate";
  }
  if (
    lower === "advanced / achievement program" ||
    lower === "advanced / achievement" ||
    lower === "advanced" ||
    lower === "lanjutan" ||
    lower === "mahir"
  ) {
    return "Advanced / Achievement Program";
  }
  return clean;
}


function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return "6 Desember 2026";
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function RaporClientPage() {
  const params = useParams();
  const reportId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<any>(null);

  useEffect(() => {
    if (!reportId) {
      setError("ID Rapor tidak ditemukan");
      setLoading(false);
      return;
    }

    async function fetchReport() {
      try {
        const res = await fetch(`/api/rapor/${encodeURIComponent(reportId as string)}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Gagal memuat rapor");
        }
        setReportData(json.data);
      } catch (err: any) {
        setError(err.message || "Terjadi kesalahan saat memuat rapor");
      } finally {
        setLoading(false);
      }
    }

    fetchReport();
  }, [reportId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-700">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm font-bold">Memuat Rapor Resmi Bougenville Swimming Club...</p>
        </div>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-800 p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold">!</div>
          <h1 className="text-lg font-black text-slate-900">Rapor Tidak Ditemukan</h1>
          <p className="text-xs text-slate-500">{error || "Data rapor tidak tersedia atau telah dihapus."}</p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition"
          >
            Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  const { report, student, guardian, coach } = reportData;
  const dateFormatted = formatIndonesianDate(report.sessionDate || report.createdAt?.slice(0, 10) || "");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-6 px-4 print:p-0 print:bg-white">
      {/* Action Bar */}
      <div className="max-w-3xl mx-auto mb-6 print-hidden flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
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
            <button
              type="button"
              onClick={() => downloadProgressReportPdf(student, report, guardian, coach, report.sessionsIncluded || [])}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5"
              data-testid="download-pdf-btn"
            >
              📥 Download PDF Rapor
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5"
            >
              🖨️ Cetak / Print
            </button>
          </div>
        </div>

        {/* Rapor Card Container */}
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden print:shadow-none print:border-none print:rounded-none print-compact">
          {/* Header */}
          <div className="bg-brand-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 print:bg-brand-900 print:text-white border-b-4 border-brand-600 print:p-4">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-2xl p-1.5 shadow-md flex items-center justify-center shrink-0">
                <img src="/logo.jpeg" alt="Logo BSC" className="w-full h-full object-contain rounded-xl" />
              </div>
              <div className="space-y-0.5">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">BOUGENVILLE SWIMMING CLUB</h1>
                <p className="text-xs sm:text-sm text-brand-200 font-medium">Pusat Pelatihan Renang Profesional Karawang</p>
                <div className="text-[11px] text-brand-200 pt-1 space-y-0.5 font-normal">
                  <p>📍 Lokasi: Kolam Renang Wonderland Galuh Mas, Karawang</p>
                  <p>📞 WhatsApp / HP: +62 851-3563-0305 | ✉️ Email: bougenvillesc@gmail.com | 📸 IG: @bougenville.sc</p>
                </div>
              </div>
            </div>
            <div className="text-center sm:text-right bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/25 shrink-0">
              <p className="text-[10px] uppercase tracking-widest text-brand-200 font-extrabold">STATUS RAPOR</p>
              <p className="text-sm font-black text-white mt-0.5">RESMI & TERVERIFIKASI</p>
            </div>
          </div>

        {/* Content */}
        <div className="p-6 sm:p-10 space-y-8">
          <div className="text-center space-y-2 pb-6 border-b border-slate-200">
            <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wide text-slate-900">
              LAPORAN PERKEMBANGAN LATIHAN RENANG
            </h2>
            <p className="text-xs text-slate-500">
              Dokumen Resmi Penilaian Kemampuan & Evaluasi Pelatih Akademi Renang BSC
            </p>
          </div>

          {/* Student & Session Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-2xl border border-slate-200">
            <div className="space-y-2">
              <p className="text-slate-500">Nama Lengkap Murid: <strong className="text-slate-900 font-bold block text-sm">{student.fullName}</strong></p>
              <p className="text-slate-500">Nama Panggilan: <strong className="text-slate-800">{student.nickname || "-"}</strong></p>
              <p className="text-slate-500">Program / Jalur Kelas: <strong className="text-slate-800">{student.program} / {formatJalurKelasDisplay(student.level)}</strong></p>
            </div>
            <div className="space-y-2">
              <p className="text-slate-500">Orang Tua / Wali: <strong className="text-slate-900 font-bold block text-sm">{guardian?.fullName || "-"}</strong></p>
              <p className="text-slate-500">Tanggal Penilaian: <strong className="text-brand-700 font-bold">{dateFormatted}</strong></p>
              <p className="text-slate-500">Pelatih Pembimbing: <strong className="text-slate-800">{coach?.fullName || "Tim Pelatih BSC"}</strong></p>
            </div>
          </div>

          {/* Rekapitulasi Sesi Latihan Yang Sudah Dilaksanakan */}
          {report.sessionsIncluded && report.sessionsIncluded.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
              <span className="text-xs font-black text-slate-700 uppercase tracking-wider block">
                Rekapitulasi Sesi Latihan Yang Sudah Dilaksanakan ({report.sessionsIncluded.length} Sesi)
              </span>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse border border-slate-200 bg-white rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                      <th className="p-2.5 text-center w-10">No</th>
                      <th className="p-2.5">Hari & Tanggal</th>
                      <th className="p-2.5">Waktu</th>
                      <th className="p-2.5">Kolam</th>
                      <th className="p-2.5">Pelatih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sessionsIncluded.map((s: any, idx: number) => (
                      <tr key={s.sessionId || idx} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-2.5 text-center font-bold text-slate-600">{idx + 1}</td>
                        <td className="p-2.5 font-medium text-slate-800">{formatIndonesianDate(s.date)}</td>
                        <td className="p-2.5 text-slate-600">{s.startTime && s.endTime ? `${s.startTime} - ${s.endTime} WIB` : (s.startTime ? `${s.startTime} WIB` : "-")}</td>
                        <td className="p-2.5 text-slate-600">{s.locationName || "Kolam Renang"}</td>
                        <td className="p-2.5 font-semibold text-slate-800">{s.coachName || "Fahd Maulana Malik Akbar"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Evaluation Details */}
          <div className="space-y-4">
            <div className="bg-brand-50 border border-brand-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-brand-800 uppercase tracking-wider block">🎯 Fokus Latihan (Focus Skill)</span>
              <p className="text-base font-extrabold text-brand-900">{report.focusSkill}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <span className="text-xs font-black text-slate-700 uppercase tracking-wider block">📊 Jalur Kelas & Capaian</span>
              <p className="text-sm font-bold text-slate-800">{formatJalurKelasDisplay(report.levelNote)}</p>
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

          {/* Footer & Signature Block */}
          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 print:break-inside-avoid">
            <div className="text-xs text-slate-500 text-center sm:text-left space-y-1">
              <p>Dicetak otomatis dari Sistem Akademik</p>
              <p className="font-bold text-slate-700">Bougenville Swimming Club Karawang</p>
              <p className="text-[10px] text-slate-400">ID Dokumen: {report.id}</p>
            </div>

            <div className="text-center w-60 shrink-0 space-y-2">
              <p className="text-xs font-medium text-slate-600">Karawang, {dateFormatted}</p>
              <p className="text-xs font-bold text-slate-800">Head Coach BSC Karawang</p>
              
              {/* Ruang kosong bersih setinggi h-16 tanpa gambar tanda tangan digital */}
              <div className="h-16 w-full flex items-center justify-center"><img src="/signatureFAHD.png" alt="Tanda Tangan Head Coach" className="h-16 w-auto object-contain mix-blend-multiply" /></div>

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