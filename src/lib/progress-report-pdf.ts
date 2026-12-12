import type { ProgressReport, Student, Guardian, Coach } from "@/types/academy";

export interface CompletedSessionSummary {
  id?: string;
  title?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  locationName?: string;
  coachName?: string;
}

const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_ID = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return "-";
  const cleanDate = dateStr.slice(0, 10);
  const parts = cleanDate.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parseInt(parts[0], 10);
  const monthNum = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(monthNum) || isNaN(day)) return dateStr;
  const dt = new Date(year, monthNum - 1, day);
  const dayName = !isNaN(dt.getTime()) ? HARI_ID[dt.getDay()] : "";
  const monthName = BULAN_ID[monthNum] || parts[1];
  return dayName ? `${dayName}, ${day} ${monthName} ${year}` : `${day} ${monthName} ${year}`;
}

function escapeHtml(text: string): string {
  return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildReportHtml(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport & { completedSessions?: CompletedSessionSummary[] },
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string },
  completedSessions: CompletedSessionSummary[] = []
): string {
  const portalUrl = guardian?.portalToken ? `${window.location.origin}/wali/${guardian.portalToken}` : "";
  const raporUrl = `${window.location.origin}/rapor/${encodeURIComponent(report.id)}`;
  const rawDate = report.sessionDate || (report.createdAt ? report.createdAt.slice(0, 10) : "");
  const formattedDate = formatIndonesianDate(rawDate);
  const todayFormatted = formatIndonesianDate(new Date().toISOString().slice(0, 10));
  const sessionsList = completedSessions.length > 0 ? completedSessions : (report.completedSessions || []);
  const sessionRowsHtml = sessionsList.length > 0
    ? sessionsList.map((s, idx) => {
        const waktu = s.startTime && s.endTime ? `${s.startTime} - ${s.endTime} WIB` : (s.startTime ? `${s.startTime} WIB` : "-");
        return `<tr><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${idx + 1}</td><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(formatIndonesianDate(s.date))}</td><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(waktu)}</td><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(s.locationName || "Kolam Renang")}</td><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(s.coachName || coach?.fullName || "Fahd Maulana Malik Akbar")}</td></tr>`;
      }).join("")
    : `<tr><td colspan="5" style="padding:10px 8px;text-align:center;color:#64748b;font-size:11px;">Tanggal Sesi: ${escapeHtml(formattedDate)} • Pelatih: ${escapeHtml(coach?.fullName || "Fahd Maulana Malik Akbar")}</td></tr>`;

  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8" /><title>Laporan Perkembangan — ${escapeHtml(student.fullName)} — Bougenville Swimming Club</title><style>
    * { box-sizing: border-box; } html, body { width: 730px; max-width: 730px; font-family: Arial, sans-serif; color: #1e293b; margin: 0; padding: 18px 20px; background: #fff; line-height: 1.42; }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .club-title { font-size: 19px; font-weight: 900; color: #0f172a; text-transform: uppercase; }
    .club-sub { font-size: 11px; color: #64748b; margin-top: 3px; }
    .logo-img { width: 48px; height: 48px; object-fit: cover; border-radius: 10px; border: 1px solid #e2e8f0; margin-right: 12px; }
    .doc-badge { background: #e0f2fe; color: #0369a1; font-weight: bold; font-size: 10px; padding: 5px 10px; border-radius: 20px; border: 1px solid #bae6fd; }
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #0369a1; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 14px; }
    .label { font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    .text-box { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; margin-top: 6px; font-size: 12px; color: #334155; white-space: pre-line; }
    table.sessions-table { width: 100%; border-collapse: collapse; margin-top: 6px; background: #fff; border: 1px solid #cbd5e1; font-size: 11px; }
    table.sessions-table th { background: #f1f5f9; color: #0f172a; font-weight: 800; text-align: left; padding: 7px 8px; border-bottom: 1px solid #cbd5e1; }
    .footer { margin-top: 24px; display: flex; justify-content: space-between; align-items: flex-end; page-break-inside: avoid; }
    .signature-box { text-align: center; width: 230px; }
    .sign-img { height: 54px; object-fit: contain; mix-blend-mode: multiply; display: block; margin: 4px auto 2px auto; }
    .sign-line { border-bottom: 1.5px solid #0f172a; margin-bottom: 4px; }
    .sign-name { font-weight: 800; font-size: 13px; color: #0f172a; }
    .sign-title { font-size: 10px; color: #64748b; }
  </style></head><body>
  <div class="header"><div style="display:flex;align-items:center;"><img src="/logo.jpeg" alt="Logo BSC" class="logo-img" onerror="this.style.display='none'" /><div><div class="club-title">Bougenville Swimming Club Karawang</div><div class="club-sub">Kolam Renang Resmi & Pusat Pelatihan Renang Profesional<br/>Karawang, Jawa Barat • Laporan Perkembangan Resmi</div></div></div><div class="doc-badge">LAPORAN SELESAI</div></div>
  <div class="grid"><div class="card" style="margin-bottom:0;"><div class="label">Data Murid / Atlet</div><div class="value" style="font-size:15px;margin-top:2px;">${escapeHtml(student.fullName)}</div><div style="font-size:11px;color:#475569;margin-top:3px;">Program: <strong>${escapeHtml(student.program)}</strong> • Level: <strong>${escapeHtml(report.levelNote || student.level)}</strong><br/>Sisa Kuota: <strong>${student.remainingSessions ?? 0} Sesi</strong></div></div><div class="card" style="margin-bottom:0;"><div class="label">Informasi Laporan & Wali</div><div class="value" style="font-size:13px;margin-top:2px;">Tanggal: ${escapeHtml(formattedDate)}</div><div style="font-size:11px;color:#475569;margin-top:3px;">Orang Tua/Wali: <strong>${escapeHtml(guardian?.fullName || "-")}</strong><br/>Pelatih Utama: <strong>${escapeHtml(coach?.fullName || "Fahd Maulana Malik Akbar")}</strong></div></div></div>
  <div class="card"><div class="section-title">Rekapitulasi Sesi Latihan Yang Sudah Dilaksanakan (${sessionsList.length} Sesi)</div><table class="sessions-table"><thead><tr><th style="width:34px;">No</th><th>Hari & Tanggal</th><th>Waktu</th><th>Kolam</th><th>Pelatih</th></tr></thead><tbody>${sessionRowsHtml}</tbody></table></div>
  <div class="card"><div class="section-title">Fokus Keterampilan Latihan (Focus Skill)</div><div style="font-size:14px;font-weight:800;color:#0369a1;margin-top:3px;">${escapeHtml(report.focusSkill)}</div></div>
  <div class="card"><div class="section-title">Evaluasi & Catatan Pelatih</div><div class="text-box">${escapeHtml(report.coachFeedback || "Seluruh rangkaian sesi latihan telah diselesaikan dengan baik.")}</div></div>
  <div class="card"><div class="section-title">Ringkasan untuk Orang Tua / Wali</div><div class="text-box">${escapeHtml(report.parentSummary || "Ananda telah menyelesaikan seluruh sesi latihan paket dengan baik.")}</div></div>
  <div style="font-size:10px;color:#64748b;margin-top:8px;background:#f1f5f9;padding:8px 12px;border-radius:6px;">Tautan Rapor: <a href="${escapeHtml(raporUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(raporUrl)}</a>${portalUrl ? ` • Portal Wali: <a href="${escapeHtml(portalUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(portalUrl)}</a>` : ""}</div>
  <div class="footer"><div style="font-size:10px;color:#64748b;">Dokumen resmi dari Sistem Akademik<br/><strong>Bougenville Swimming Club Karawang</strong><br/>ID: ${escapeHtml(report.id)}</div><div class="signature-box"><div style="font-size:11px;margin-bottom:2px;">Karawang, ${escapeHtml(todayFormatted)}</div><img src="/signatureFAHD.png" alt="Tanda Tangan Digital Pelatih" class="sign-img" onerror="this.style.display='none'" /><div class="sign-line"></div><div class="sign-name">Fahd Maulana Malik Akbar</div><div class="sign-title">Head Coach Bougenville Swimming Club</div></div></div>
  </body></html>`;
}

export async function renderHtmlToPdf(fullHtml: string, filename: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const overlay = document.createElement("div");
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.zIndex = "999999";
  overlay.style.background = "rgba(15, 23, 42, 0.78)";
  overlay.style.pointerEvents = "none";

  const statusPill = document.createElement("div");
  statusPill.textContent = "Sedang menyiapkan dokumen PDF...";
  statusPill.style.position = "fixed";
  statusPill.style.top = "50%";
  statusPill.style.left = "50%";
  statusPill.style.transform = "translate(-50%, -50%)";
  statusPill.style.zIndex = "1000001";
  statusPill.style.background = "#0f172a";
  statusPill.style.color = "#ffffff";
  statusPill.style.padding = "12px 22px";
  statusPill.style.borderRadius = "999px";
  statusPill.style.fontFamily = "Arial, sans-serif";
  statusPill.style.fontSize = "13px";
  statusPill.style.fontWeight = "700";
  statusPill.style.boxShadow = "0 12px 30px rgba(0,0,0,0.4)";

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.top = "0";
  iframe.style.left = "0";
  iframe.style.width = "730px";
  iframe.style.height = "1040px";
  iframe.style.border = "none";
  iframe.style.background = "#ffffff";
  iframe.style.zIndex = "999998";

  document.body.appendChild(iframe);
  document.body.appendChild(overlay);
  document.body.appendChild(statusPill);

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return false;
    doc.open();
    doc.write(fullHtml);
    doc.close();

    const imgs = Array.from(doc.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            })
      )
    );

    await new Promise((r) => setTimeout(r, 250));

    const contentHeight = Math.max(doc.body.scrollHeight, 960);
    iframe.style.height = contentHeight + "px";

    const win = window as any;
    let html2pdfLib = win.html2pdf;
    if (!html2pdfLib) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Gagal memuat html2pdf"));
        document.head.appendChild(script);
      });
      html2pdfLib = (window as any).html2pdf;
    }

    if (!html2pdfLib) return false;

    await html2pdfLib()
      .from(doc.body)
      .set({
        margin: [8, 8, 8, 8],
        filename,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff",
          x: 0,
          y: 0,
          scrollX: 0,
          scrollY: 0,
          width: 730,
          windowWidth: 730,
          windowHeight: contentHeight,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .save();

    return true;
  } finally {
    if (statusPill.parentNode) statusPill.parentNode.removeChild(statusPill);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  }
}

export async function downloadProgressReportPdf(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport & { completedSessions?: CompletedSessionSummary[] },
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string },
  completedSessions: CompletedSessionSummary[] = []
) {
  const safeName = student.fullName.replace(/[^a-zA-Z0-9]/g, "_");
  const rawDate = report.sessionDate || (report.createdAt ? report.createdAt.slice(0, 10) : "2026-12-08");
  const filename = `Rapor_Selesai_BSC_${safeName}_${rawDate}.pdf`;
  const html = buildReportHtml(student, report, guardian, coach, completedSessions);
  try {
    const ok = await renderHtmlToPdf(html, filename);
    if (!ok) printProgressReportPdf(student, report, guardian, coach, completedSessions);
  } catch {
    printProgressReportPdf(student, report, guardian, coach, completedSessions);
  }
}

export function printProgressReportPdf(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport & { completedSessions?: CompletedSessionSummary[] },
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string },
  completedSessions: CompletedSessionSummary[] = []
) {
  const printWindow = window.open("", "_blank", "width=860,height=1100");
  if (!printWindow) { alert("Popup diblokir browser."); return; }
  const html = buildReportHtml(student, report, guardian, coach, completedSessions).replace("</body>", "<script>window.onload=function(){setTimeout(function(){window.print();},350);};</script></body>");
  printWindow.document.write(html);
  printWindow.document.close();
}
