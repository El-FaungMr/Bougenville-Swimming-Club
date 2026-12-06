import type { ProgressReport, Student, Guardian, Coach } from "@/types/academy";

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return "-";
  const cleanDate = dateStr.slice(0, 10);
  const parts = cleanDate.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthNum = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  const months = [
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const monthName = months[monthNum] || parts[1];
  return `${day} ${monthName} ${year}`;
}

async function getBase64Image(url: string): Promise<string> {
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width || 150;
        canvas.height = img.naturalHeight || img.height || 150;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/jpeg"));
        } else {
          resolve("");
        }
      };
      img.onerror = () => resolve("");
      img.src = url;
    });
  } catch {
    return "";
  }
}

async function loadJsPDF(): Promise<any> {
  const win = window as any;
  if (win.jspdf && win.jspdf.jsPDF) {
    return win.jspdf.jsPDF;
  }
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Gagal memuat pustaka jsPDF dari CDN."));
    document.head.appendChild(script);
  });
  return win.jspdf.jsPDF;
}

function buildReportHtml(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport,
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string }
): string {
  const portalUrl = guardian?.portalToken ? `${window.location.origin}/wali/${guardian.portalToken}` : "";
  const rawDate = report.sessionDate || (report.createdAt ? report.createdAt.slice(0, 10) : "");
  const formattedDate = formatIndonesianDate(rawDate);
  const todayFormatted = formatIndonesianDate(new Date().toISOString().slice(0, 10));

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Perkembangan — ${student.fullName} — Bougenville Swimming Club</title>
  <style>
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e293b; margin: 0; padding: 30px; background: #fff; line-height: 1.5; }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; }
    .club-title { font-size: 20px; font-weight: 900; color: #0f172a; text-transform: uppercase; }
    .club-sub { font-size: 11px; color: #64748b; margin-top: 4px; }
    .logo-img { width: 50px; height: 50px; object-fit: cover; border-radius: 10px; border: 1px solid #e2e8f0; margin-right: 12px; }
    .doc-badge { background: #e0f2fe; color: #0369a1; font-weight: bold; font-size: 11px; padding: 5px 10px; border-radius: 20px; border: 1px solid #bae6fd; }
    .section-title { font-size: 12px; font-weight: 800; text-transform: uppercase; color: #0369a1; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 16px; }
    .label { font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    .text-box { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-top: 6px; font-size: 12px; color: #334155; }
    .footer { margin-top: 30px; display: flex; justify-content: space-between; align-items: flex-end; page-break-inside: avoid; }
    .signature-box { text-align: center; width: 220px; }
    .sign-img { height: 45px; object-fit: contain; margin-bottom: -8px; display: block; margin-left: auto; margin-right: auto; }
    .sign-line { border-bottom: 1px solid #334155; height: 35px; margin-bottom: 4px; }
    .sign-name { font-weight: 800; font-size: 13px; color: #0f172a; }
    .sign-title { font-size: 10px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div style="display: flex; align-items: center;">
      <img src="/logo.jpeg" alt="Logo BSC" class="logo-img" onerror="this.style.display='none'" />
      <div>
        <div class="club-title">Bougenville Swimming Club Karawang</div>
        <div class="club-sub">Kolam Renang Resmi & Pusat Pelatihan Atlet Renang Profesional<br/>Karawang, Jawa Barat • Official Progress Report</div>
      </div>
    </div>
    <div class="doc-badge">LAPORAN RESMI</div>
  </div>

  <div class="grid">
    <div class="card" style="margin-bottom:0;">
      <div class="label">Data Atlet / Murid</div>
      <div class="value" style="font-size:15px; margin-top:2px;">${student.fullName}</div>
      <div style="font-size:11px; color:#475569; margin-top:3px;">
        Program: <strong>${student.program}</strong> • Level: <strong>${report.levelNote || student.level}</strong><br/>
        Sisa Kuota: <strong style="color:${(student.remainingSessions ?? 0) <= 0 ? '#e11d48' : '#0369a1'}">${student.remainingSessions ?? 0} Sesi</strong>
      </div>
    </div>
    <div class="card" style="margin-bottom:0;">
      <div class="label">Informasi Sesi & Wali</div>
      <div class="value" style="font-size:13px; margin-top:2px;">Tanggal: ${formattedDate}</div>
      <div style="font-size:11px; color:#475569; margin-top:3px;">
        Wali: <strong>${guardian?.fullName || "-"}</strong><br/>
        Pelatih: <strong>${coach?.fullName || "Tim Pelatih BSC"}</strong>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="section-title">🎯 Fokus Keterampilan Latihan (Focus Skill)</div>
    <div style="font-size:14px; font-weight:800; color:#0369a1; margin-top:3px;">${report.focusSkill}</div>
  </div>

  <div class="card">
    <div class="section-title">💬 Evaluasi & Catatan Pelatih (Coach Feedback)</div>
    <div class="text-box">${report.coachFeedback || "Belum ada catatan khusus dari pelatih."}</div>
  </div>

  <div class="card">
    <div class="section-title">📝 Ringkasan untuk Orang Tua (Parent Summary)</div>
    <div class="text-box">${report.parentSummary || "Ananda menunjukkan perkembangan yang sangat baik pada sesi latihan ini."}</div>
  </div>

  ${portalUrl ? `<div style="font-size:10px; color:#64748b; margin-top:10px; background:#f1f5f9; padding:8px 12px; border-radius:6px;">Parent Portal: <a href="${portalUrl}" target="_blank" style="color:#0284c7;">${portalUrl}</a></div>` : ""}

  <div class="footer">
    <div style="font-size:10px; color:#64748b;">
      Dicetak otomatis dari Sistem Akademik<br/>Bougenville Swimming Club Karawang
    </div>
    <div class="signature-box">
      <div style="font-size:11px; margin-bottom:3px;">Karawang, ${todayFormatted}</div>
      <img src="/signature-fahd.png.jpg" alt="Tanda Tangan Head Coach" class="sign-img" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
      <div style="font-size:9px; color:#ef4444; display:none; margin-top:2px;">Path error: /signature-fahd.png.jpg</div>
      <div class="sign-line"></div>
      <div class="sign-name">Fahd Maulana Malik Akbar</div>
      <div class="sign-title">Head Coach Bougenville Swimming Club</div>
    </div>
  </div>
</body>
</html>`;
}


export async function downloadProgressReportPdf(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport,
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string }
) {
  const safeName = student.fullName.replace(/[^a-zA-Z0-9]/g, "_");
  const rawDate = report.sessionDate || (report.createdAt ? report.createdAt.slice(0, 10) : "2026-12-06");
  const filename = `Rapor_BSC_${safeName}_${rawDate}.pdf`;

  const container = document.createElement("div");
  container.style.position = "absolute";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "800px";
  container.innerHTML = buildReportHtml(student, report, guardian, coach);
  document.body.appendChild(container);

  try {
    let html2pdfLib = (window as any).html2pdf;
    if (!html2pdfLib) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Gagal memuat pustaka html2pdf dari CDN."));
        document.head.appendChild(script);
      });
      html2pdfLib = (window as any).html2pdf;
    }

    if (html2pdfLib) {
      const opt = {
        margin: 10,
        filename: filename,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      };
      await html2pdfLib().from(container).set(opt).save();
    } else {
      throw new Error("html2pdf tidak tersedia.");
    }
  } catch (err) {
    console.warn("Direct download via html2pdf failed, falling back to print view:", err);
    printProgressReportPdf(student, report, guardian, coach);
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}



export function printProgressReportPdf(
  student: Student | { fullName: string; program: string; level: string; remainingSessions: number },
  report: ProgressReport,
  guardian?: Guardian | { fullName: string; portalToken?: string },
  coach?: Coach | { fullName: string }
) {
  const printWindow = window.open("", "_blank", "width=850,height=1100");
  if (!printWindow) {
    alert("Popup diblokir oleh browser. Izinkan popup untuk mencetak PDF laporan perkembangan.");
    return;
  }

  const portalUrl = guardian?.portalToken
    ? `${window.location.origin}/wali/${guardian.portalToken}`
    : "";

  const html = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Perkembangan — ${student.fullName} — Bougenville Swimming Club</title>
  <style>
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e293b; margin: 0; padding: 40px; background: #fff; line-height: 1.5; }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-start; }
    .club-title { font-size: 22px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; }
    .club-sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .doc-badge { background: #e0f2fe; color: #0369a1; font-weight: bold; font-size: 11px; padding: 6px 12px; border-radius: 20px; border: 1px.solid #bae6fd; }
    .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0369a1; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px; }
    .label { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    .text-box { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-top: 8px; font-size: 13px; color: #334155; }
    .footer { margin-top: 50px; display: flex; justify-content: space-between; align-items: flex-end; page-break-inside: avoid; }
    .signature-box { text-align: center; width: 220px; }
    .sign-line { border-bottom: 1px solid #334155; height: 60px; margin-bottom: 6px; }
    .sign-name { font-weight: 800; font-size: 14px; color: #0f172a; }
    .sign-title { font-size: 11px; color: #64748b; }
    @media print {
      body { padding: 20px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="club-title">Bougenville Swimming Club Karawang</div>
      <div class="club-sub">Kolam Renang Resmi & Pusat Pelatihan Atlet Renang Profesional<br/>Karawang, Jawa Barat • Official Progress Report</div>
    </div>
    <div class="doc-badge">LAPORAN RESMI</div>
  </div>

  <div class="grid">
    <div class="card" style="margin-bottom:0;">
      <div class="label">Data Atlet / Murid</div>
      <div class="value" style="font-size:16px; margin-top:4px;">${student.fullName}</div>
      <div style="font-size:12px; color:#475569; margin-top:4px;">
        Program: <strong>${student.program}</strong> • Level: <strong>${report.levelNote || student.level}</strong><br/>
        Sisa Kuota Sesi: <strong style="color:${(student.remainingSessions ?? 0) <= 0 ? '#e11d48' : '#0369a1'}">${student.remainingSessions ?? 0} Sesi</strong>
      </div>
    </div>
    <div class="card" style="margin-bottom:0;">
      <div class="label">Informasi Sesi & Wali</div>
      <div class="value" style="font-size:14px; margin-top:4px;">Tanggal: ${report.sessionDate || report.createdAt.slice(0, 10)}</div>
      <div style="font-size:12px; color:#475569; margin-top:4px;">
        Orang Tua/Wali: <strong>${guardian?.fullName || "-"}</strong><br/>
        Pelatih: <strong>${coach?.fullName || "Tim Pelatih BSC"}</strong>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="section-title">🎯 Fokus Keterampilan Latihan (Focus Skill)</div>
    <div style="font-size:15px; font-weight:800; color:#0369a1; margin-top:4px;">${report.focusSkill}</div>
  </div>

  <div class="card">
    <div class="section-title">💬 Evaluasi & Catatan Pelatih (Coach Feedback)</div>
    <div class="text-box">${report.coachFeedback || "Belum ada catatan khusus dari pelatih."}</div>
  </div>

  <div class="card">
    <div class="section-title">📝 Ringkasan untuk Orang Tua (Parent Summary)</div>
    <div class="text-box">${report.parentSummary || "Ananda menunjukkan perkembangan yang sangat baik pada sesi latihan ini."}</div>
  </div>

  ${
    portalUrl
      ? `<div style="font-size:11px; color:#64748b; margin-top:15px; background:#f1f5f9; padding:10px 14px; border-radius:8px;">
          Pantau selalu perkembangan dan sisa kuota sesi anak melalui Parent Portal resmi: <a href="${portalUrl}" target="_blank" style="color:#0284c7; word-break:break-all;">${portalUrl}</a>
         </div>`
      : ""
  }

  <div class="footer">
    <div style="font-size:11px; color:#64748b;">
      Dicetak otomatis dari Sistem Akademik<br/>Bougenville Swimming Club Karawang
    </div>
    <div class="signature-box">
      <div style="font-size:12px; margin-bottom:4px;">Karawang, ${new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <img src="/signature-fahd.png.jpg" alt="Tanda Tangan Head Coach" class="sign-img" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
      <div style="font-size:9px; color:#ef4444; display:none; margin-top:2px;">Path error: /signature-fahd.png.jpg</div>
      <div class="sign-line"></div>
      <div class="sign-name">Fahd Maulana Malik Akbar</div>
      <div class="sign-title">Head Coach Bougenville Swimming Club</div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(() => { window.print(); }, 300);
    };
  </script>
</body>
</html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
