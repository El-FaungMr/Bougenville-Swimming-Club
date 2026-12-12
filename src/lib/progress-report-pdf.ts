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

async function inlineImagesAsDataUrls(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute("src") || "";
      if (!src || src.startsWith("data:")) return;
      try {
        const res = await fetch(src, { cache: "force-cache" });
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("read failed"));
          reader.readAsDataURL(blob);
        });
        if (dataUrl) img.src = dataUrl;
      } catch {
        // biarkan fallback src asli jika gagal
      }
    })
  );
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
}

export async function renderHtmlToPdf(fullHtml: string, filename: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const prevScrollX = window.scrollX;
  const prevScrollY = window.scrollY;

  const overlay = document.createElement("div");
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.zIndex = "999999";
  overlay.style.background = "rgba(15, 23, 42, 0.82)";
  overlay.style.display = "flex";
  overlay.style.alignItems = "center";
  overlay.style.justifyContent = "center";

  const statusPill = document.createElement("div");
  statusPill.textContent = "Sedang membuat PDF resmi, mohon tunggu...";
  statusPill.style.background = "#0f172a";
  statusPill.style.color = "#ffffff";
  statusPill.style.padding = "13px 22px";
  statusPill.style.borderRadius = "999px";
  statusPill.style.fontFamily = "Arial, sans-serif";
  statusPill.style.fontSize = "13px";
  statusPill.style.fontWeight = "700";
  statusPill.style.boxShadow = "0 12px 30px rgba(0,0,0,0.45)";
  overlay.appendChild(statusPill);

  // Ekstrak <style> dan isi <body> dari fullHtml agar dirender langsung di host lebar tetap 760px
  const styleMatch = fullHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const cssText = styleMatch ? styleMatch[1] : "";
  const bodyHtml = bodyMatch ? bodyMatch[1] : fullHtml;

  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.top = "0";
  host.style.left = "0";
  host.style.width = "760px";
  host.style.minWidth = "760px";
  host.style.maxWidth = "760px";
  host.style.background = "#ffffff";
  host.style.color = "#1e293b";
  host.style.padding = "20px 24px";
  host.style.boxSizing = "border-box";
  host.style.fontFamily = "Arial, Helvetica, sans-serif";
  host.style.zIndex = "999998";
  host.innerHTML = `<style>${cssText.replace(/html,\s*body/g, ".pdf-root-scope")}</style><div class="pdf-root-scope" style="width:100%;box-sizing:border-box;">${bodyHtml}</div>`;

  document.body.appendChild(host);
  document.body.appendChild(overlay);

  try {
    window.scrollTo(0, 0);
    await inlineImagesAsDataUrls(host);
    await new Promise((r) => setTimeout(r, 200));

    const contentHeight = Math.max(host.scrollHeight, 1020);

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
      .from(host)
      .set({
        margin: [6, 6, 6, 6],
        filename,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          backgroundColor: "#ffffff",
          x: 0,
          y: 0,
          scrollX: 0,
          scrollY: 0,
          width: 760,
          windowWidth: 1200,
          windowHeight: contentHeight + 100,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .save();

    return true;
  } finally {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (host.parentNode) host.parentNode.removeChild(host);
    window.scrollTo(prevScrollX, prevScrollY);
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
