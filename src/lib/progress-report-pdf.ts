import type { ProgressReport, Student, Guardian, Coach } from "@/types/academy";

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
