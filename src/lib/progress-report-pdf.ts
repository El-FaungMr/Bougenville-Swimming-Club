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
        return `<tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${idx + 1}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(formatIndonesianDate(s.date))}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(waktu)}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(s.locationName || "Kolam Renang")}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(s.coachName || coach?.fullName || "Fahd Maulana Malik Akbar")}</td></tr>`;
      }).join("")
    : `<tr><td colspan="5" style="padding:8px;text-align:center;color:#64748b;font-size:11px;">Tanggal Sesi: ${escapeHtml(formattedDate)} &bull; Pelatih: ${escapeHtml(coach?.fullName || "Fahd Maulana Malik Akbar")}</td></tr>`;

  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8" /><title>Laporan Perkembangan - ${escapeHtml(student.fullName)} - Bougenville Swimming Club</title><style>
    * { box-sizing: border-box; }
    html, body { width: 100%; max-width: 100%; font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 0; padding: 12px 14px; background: #ffffff; line-height: 1.4; }
    table { border-collapse: collapse; }
    .section-title { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #0369a1; margin-bottom: 5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; letter-spacing: 0.3px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
    .label { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .value { font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    .text-box { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; margin-top: 4px; font-size: 11px; color: #334155; white-space: pre-line; }
    table.sessions-table { width: 100%; border-collapse: collapse; margin-top: 4px; background: #fff; border: 1px solid #cbd5e1; font-size: 10.5px; }
    table.sessions-table th { background: #f1f5f9; color: #0f172a; font-weight: 800; text-align: left; padding: 6px 8px; border-bottom: 1px solid #cbd5e1; }
  </style></head><body>
  <table style="width:100%;border-bottom:3px solid #0284c7;padding-bottom:10px;margin-bottom:12px;">
    <tr>
      <td style="width:62px;vertical-align:middle;padding-bottom:10px;">
        <img src="/logo.jpeg" alt="Logo BSC" width="50" height="50" style="width:50px;height:50px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0;display:block;" onerror="this.style.display='none'" />
      </td>
      <td style="vertical-align:middle;padding-bottom:10px;">
        <div style="font-size:16px;font-weight:900;color:#0f172a;text-transform:uppercase;line-height:1.2;">Bougenville Swimming Club Karawang</div>
        <div style="font-size:10.5px;color:#64748b;margin-top:2px;line-height:1.35;">Kolam Renang Resmi &amp; Pusat Pelatihan Renang Profesional<br/>Karawang, Jawa Barat &bull; Laporan Perkembangan Resmi</div>
      </td>
      <td style="width:135px;text-align:right;vertical-align:top;padding-bottom:10px;">
        <span style="display:inline-block;background:#e0f2fe;color:#0369a1;font-weight:800;font-size:9.5px;padding:5px 10px;border-radius:20px;border:1px solid #bae6fd;">LAPORAN SELESAI</span>
      </td>
    </tr>
  </table>

  <table style="width:100%;margin-bottom:10px;">
    <tr>
      <td style="width:49%;vertical-align:top;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
        <div class="label">Data Murid / Atlet</div>
        <div class="value">${escapeHtml(student.fullName)}</div>
        <div style="font-size:10.5px;color:#475569;margin-top:3px;">Program: <strong>${escapeHtml(student.program)}</strong> &bull; Level: <strong>${escapeHtml(report.levelNote || student.level)}</strong><br/>Sisa Kuota: <strong>${student.remainingSessions ?? 0} Sesi</strong></div>
      </td>
      <td style="width:2%;"></td>
      <td style="width:49%;vertical-align:top;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
        <div class="label">Informasi Laporan &amp; Wali</div>
        <div class="value" style="font-size:12px;">Tanggal: ${escapeHtml(formattedDate)}</div>
        <div style="font-size:10.5px;color:#475569;margin-top:3px;">Orang Tua/Wali: <strong>${escapeHtml(guardian?.fullName || "-")}</strong><br/>Pelatih Utama: <strong>${escapeHtml(coach?.fullName || "Fahd Maulana Malik Akbar")}</strong></div>
      </td>
    </tr>
  </table>

  <div class="card">
    <div class="section-title">Rekapitulasi Sesi Latihan Yang Sudah Dilaksanakan (${sessionsList.length} Sesi)</div>
    <table class="sessions-table"><thead><tr><th style="width:30px;">No</th><th>Hari &amp; Tanggal</th><th>Waktu</th><th>Kolam</th><th>Pelatih</th></tr></thead><tbody>${sessionRowsHtml}</tbody></table>
  </div>
  <div class="card">
    <div class="section-title">Fokus Keterampilan Latihan (Focus Skill)</div>
    <div style="font-size:13px;font-weight:800;color:#0369a1;margin-top:2px;">${escapeHtml(report.focusSkill)}</div>
  </div>
  <div class="card">
    <div class="section-title">Evaluasi &amp; Catatan Pelatih</div>
    <div class="text-box">${escapeHtml(report.coachFeedback || "Seluruh rangkaian sesi latihan telah diselesaikan dengan baik.")}</div>
  </div>
  <div class="card">
    <div class="section-title">Ringkasan untuk Orang Tua / Wali</div>
    <div class="text-box">${escapeHtml(report.parentSummary || "Ananda telah menyelesaikan seluruh sesi latihan paket dengan baik.")}</div>
  </div>
  <div style="font-size:9.5px;color:#64748b;margin-top:6px;background:#f1f5f9;padding:7px 10px;border-radius:6px;word-break:break-all;">
    Tautan Rapor: <a href="${escapeHtml(raporUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(raporUrl)}</a>${portalUrl ? ` &bull; Portal Wali: <a href="${escapeHtml(portalUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(portalUrl)}</a>` : ""}
  </div>

  <table style="width:100%;margin-top:14px;">
    <tr>
      <td style="vertical-align:bottom;font-size:9.5px;color:#64748b;line-height:1.45;">
        Dokumen resmi dari Sistem Akademik<br/><strong>Bougenville Swimming Club Karawang</strong><br/>ID: ${escapeHtml(report.id)}
      </td>
      <td style="width:220px;text-align:center;vertical-align:bottom;">
        <div style="font-size:10.5px;margin-bottom:2px;">Karawang, ${escapeHtml(todayFormatted)}</div>
        <img src="/signatureFAHD.png" alt="Tanda Tangan Digital Pelatih" width="130" height="48" style="width:130px;height:48px;object-fit:contain;display:block;margin:2px auto;" onerror="this.style.display='none'" />
        <div style="border-bottom:1.5px solid #0f172a;margin-bottom:4px;"></div>
        <div style="font-weight:800;font-size:12px;color:#0f172a;">Fahd Maulana Malik Akbar</div>
        <div style="font-size:9.5px;color:#64748b;">Head Coach Bougenville Swimming Club</div>
      </td>
    </tr>
  </table>
  </body></html>`;
}

export async function loadJsPdfConstructor(): Promise<any> {
  if (typeof window === "undefined") return null;
  const win = window as any;
  if (win.jspdf?.jsPDF) return win.jspdf.jsPDF;
  if (win.jsPDF) return win.jsPDF;

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Gagal memuat library jsPDF"));
    document.head.appendChild(script);
  });

  return (window as any).jspdf?.jsPDF || (window as any).jsPDF || null;
}

export async function fetchImageDataUrl(url: string): Promise<{ dataUrl: string; format: "JPEG" | "PNG" } | null> {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const format: "JPEG" | "PNG" = blob.type.includes("png") ? "PNG" : "JPEG";
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("read failed"));
      reader.readAsDataURL(blob);
    });
    return dataUrl ? { dataUrl, format } : null;
  } catch {
    return null;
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

  try {
    const JsPDF = await loadJsPdfConstructor();
    if (!JsPDF) {
      printProgressReportPdf(student, report, guardian, coach, completedSessions);
      return;
    }

    const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const pageW = 210;
    const margin = 14;
    const contentW = pageW - margin * 2;
    let y = 14;

    const [logoImg, signImg] = await Promise.all([
      fetchImageDataUrl("/logo.jpeg"),
      fetchImageDataUrl("/signatureFAHD.png"),
    ]);

    // Header Kop Klub
    if (logoImg) {
      doc.addImage(logoImg.dataUrl, logoImg.format, margin, y, 15, 15);
    }
    const textStartX = logoImg ? margin + 18 : margin;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(15, 23, 42);
    doc.text("BOUGENVILLE SWIMMING CLUB KARAWANG", textStartX, y + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Kolam Renang Resmi & Pusat Pelatihan Renang Profesional", textStartX, y + 10);
    doc.text("Karawang, Jawa Barat • Laporan Perkembangan Resmi", textStartX, y + 14);

    // Badge Kanan
    doc.setFillColor(224, 242, 254);
    doc.setDrawColor(186, 230, 253);
    doc.roundedRect(pageW - margin - 34, y + 1, 34, 7, 3.5, 3.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(3, 105, 161);
    doc.text("LAPORAN SELESAI", pageW - margin - 17, y + 5.6, { align: "center" });

    y += 18;
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageW - margin, y);
    y += 5;

    // Dua Kartu Identitas
    const formattedDate = formatIndonesianDate(rawDate);
    const colGap = 4;
    const colW = (contentW - colGap) / 2;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, colW, 24, 2.5, 2.5, "FD");
    doc.roundedRect(margin + colW + colGap, y, colW, 24, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("DATA MURID / ATLET", margin + 3.5, y + 5);
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(student.fullName || "-"), margin + 3.5, y + 10.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Program: ${student.program} • Level: ${report.levelNote || student.level}`, margin + 3.5, y + 15.5);
    doc.text(`Sisa Kuota: ${student.remainingSessions ?? 0} Sesi`, margin + 3.5, y + 20);

    const rightX = margin + colW + colGap + 3.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("INFORMASI LAPORAN & WALI", rightX, y + 5);
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Tanggal: ${formattedDate}`, rightX, y + 10.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Orang Tua/Wali: ${guardian?.fullName || "-"}`, rightX, y + 15.5);
    doc.text(`Pelatih Utama: ${coach?.fullName || "Fahd Maulana Malik Akbar"}`, rightX, y + 20);

    y += 28;

    // Tabel Rekap Sesi
    const sessionsList = completedSessions.length > 0 ? completedSessions : (report.completedSessions || []);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(3, 105, 161);
    doc.text(`REKAPITULASI SESI LATIHAN DILAKSANAKAN (${sessionsList.length} SESI)`, margin, y + 3.5);
    y += 5.5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 6.5, "F");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text("No", margin + 2, y + 4.5);
    doc.text("Hari & Tanggal", margin + 12, y + 4.5);
    doc.text("Waktu", margin + 68, y + 4.5);
    doc.text("Kolam", margin + 104, y + 4.5);
    doc.text("Pelatih", margin + 144, y + 4.5);
    y += 6.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    if (sessionsList.length > 0) {
      sessionsList.slice(0, 8).forEach((s, idx) => {
        const waktu = s.startTime && s.endTime ? `${s.startTime}-${s.endTime}` : (s.startTime || "-");
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + 6, pageW - margin, y + 6);
        doc.text(String(idx + 1), margin + 2, y + 4.2);
        doc.text(formatIndonesianDate(s.date).slice(0, 28), margin + 12, y + 4.2);
        doc.text(waktu, margin + 68, y + 4.2);
        doc.text(String(s.locationName || "Kolam Renang").slice(0, 20), margin + 104, y + 4.2);
        doc.text(String(s.coachName || coach?.fullName || "Fahd Maulana").slice(0, 20), margin + 144, y + 4.2);
        y += 6;
      });
    } else {
      doc.setTextColor(100, 116, 139);
      doc.text(`Tanggal Sesi: ${formattedDate} • Pelatih: ${coach?.fullName || "Fahd Maulana Malik Akbar"}`, margin + 2, y + 4.5);
      y += 6.5;
    }

    y += 4;

    const drawTextSection = (title: string, bodyText: string, highlight = false) => {
      const lines = doc.splitTextToSize(bodyText || "-", contentW - 7);
      const boxH = Math.max(13, lines.length * 4.3 + 8.5);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentW, boxH, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(3, 105, 161);
      doc.text(title.toUpperCase(), margin + 3.5, y + 4.8);

      doc.setFont("helvetica", highlight ? "bold" : "normal");
      doc.setFontSize(highlight ? 10 : 8.8);
      doc.setTextColor(highlight ? 3 : 51, highlight ? 105 : 65, highlight ? 161 : 85);
      doc.text(lines, margin + 3.5, y + 9.5);
      y += boxH + 3.5;
    };

    drawTextSection("Fokus Keterampilan Latihan (Focus Skill)", report.focusSkill || "-", true);
    drawTextSection("Evaluasi & Catatan Pelatih", report.coachFeedback || "Seluruh rangkaian sesi latihan telah diselesaikan dengan baik.");
    drawTextSection("Ringkasan untuk Orang Tua / Wali", report.parentSummary || "Ananda telah menyelesaikan seluruh sesi latihan paket dengan baik.");

    // Tautan Verifikasi
    const raporUrl = `${window.location.origin}/rapor/${encodeURIComponent(report.id)}`;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y, contentW, 8, 2, 2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Verifikasi Rapor Digital: ${raporUrl}`, margin + 3, y + 5.2);
    y += 12;

    // Footer & Tanda Tangan Head Coach
    const footerY = Math.max(y, 245);
    const todayFormatted = formatIndonesianDate(new Date().toISOString().slice(0, 10));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Dokumen resmi dari Sistem Akademik", margin, footerY + 6);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text("Bougenville Swimming Club Karawang", margin, footerY + 10.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`ID Dokumen: ${report.id}`, margin, footerY + 15);

    const signCenterX = pageW - margin - 32;
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Karawang, ${todayFormatted}`, signCenterX, footerY + 2, { align: "center" });

    if (signImg) {
      doc.addImage(signImg.dataUrl, signImg.format, signCenterX - 18, footerY + 3.5, 36, 13.5);
    }

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    doc.line(signCenterX - 28, footerY + 18.5, signCenterX + 28, footerY + 18.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Fahd Maulana Malik Akbar", signCenterX, footerY + 23, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Head Coach Bougenville Swimming Club", signCenterX, footerY + 27, { align: "center" });

    doc.save(filename);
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
