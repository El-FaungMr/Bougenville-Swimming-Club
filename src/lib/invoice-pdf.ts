import { formatIndonesianDate } from "./progress-report-pdf";

export interface InvoiceDocumentData {
  id: string;
  invoiceNumber: string;
  isPaid: boolean;
  fullName: string;
  parentName: string;
  whatsapp?: string;
  program: string;
  programLabel?: string;
  amount: number;
  paymentMethod?: string;
  selectedBankName?: string;
  paidAt?: string;
  createdAt?: string;
  isRenewal?: boolean;
  notes?: string;
}

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatPaymentMethodLabel(method?: string, bankName?: string): string {
  if (method === "qris") return "QRIS Bougenville Swimming Club";
  if (method === "bank_transfer") {
    return bankName ? `Transfer Bank (${bankName})` : "Transfer Bank";
  }
  return "Tunai / Cash di Kolam";
}

export function buildInvoiceHtml(inv: InvoiceDocumentData, originUrl?: string): string {
  const base = originUrl || (typeof window !== "undefined" ? window.location.origin : "https://bougenville-swimming-club.vercel.app");
  const invoicePublicUrl = `${base}/invoice/${encodeURIComponent(inv.id)}`;
  const rawPaidDate = (inv.paidAt || inv.createdAt || new Date().toISOString()).slice(0, 10);
  const formattedPaidDate = formatIndonesianDate(rawPaidDate);
  const programTitle =
    inv.programLabel ||
    (inv.program === "reguler-4"
      ? "Reguler 4 Pertemuan (90 Menit, Maks. 4 Anak)"
      : "Private (1-on-1) - 4 Pertemuan (60 Menit)");
  const amountFormatted = `Rp ${Number(inv.amount || 0).toLocaleString("id-ID")}`;
  const methodLabel = formatPaymentMethodLabel(inv.paymentMethod, inv.selectedBankName);
  const statusBadgeText = inv.isPaid ? "LUNAS / PAID" : "MENUNGGU VERIFIKASI";
  const statusBadgeBg = inv.isPaid ? "#dcfce7" : "#fef3c7";
  const statusBadgeColor = inv.isPaid ? "#166534" : "#92400e";
  const statusBadgeBorder = inv.isPaid ? "#86efac" : "#fcd34d";

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(inv.invoiceNumber)} - ${escapeHtml(inv.fullName)} - Bougenville Swimming Club</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1e293b; margin: 0; padding: 30px; background: #fff; line-height: 1.5; }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 16px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-start; }
    .club-title { font-size: 19px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: 0.3px; }
    .club-sub { font-size: 11px; color: #64748b; margin-top: 3px; }
    .logo-img { width: 52px; height: 52px; object-fit: cover; border-radius: 12px; border: 1px solid #e2e8f0; margin-right: 14px; }
    .inv-badge { background: ${statusBadgeBg}; color: ${statusBadgeColor}; font-weight: 900; font-size: 11px; padding: 6px 14px; border-radius: 999px; border: 1.5px solid ${statusBadgeBorder}; letter-spacing: 0.5px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; }
    .label { font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.4px; }
    .value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 3px; }
    .sub-value { font-size: 11px; color: #475569; margin-top: 4px; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 8px; border: 1px solid #cbd5e1; font-size: 12px; }
    table.items th { background: #0f172a; color: #ffffff; font-weight: 800; text-align: left; padding: 10px 12px; font-size: 11px; text-transform: uppercase; }
    table.items td { padding: 12px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .total-box { margin-top: 16px; display: flex; justify-content: flex-end; }
    .total-card { width: 290px; background: #f0f9ff; border: 1.5px solid #bae6fd; border-radius: 12px; padding: 14px 16px; }
    .total-row { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #334155; margin-bottom: 6px; }
    .total-grand { display: flex; justify-content: space-between; align-items: center; font-size: 16px; font-weight: 900; color: #0369a1; border-top: 1px dashed #7dd3fc; padding-top: 8px; margin-top: 6px; }
    .stamp-lunas { display: inline-block; border: 2.5px solid #16a34a; color: #16a34a; font-weight: 900; font-size: 13px; padding: 4px 14px; border-radius: 8px; transform: rotate(-3deg); letter-spacing: 1px; margin-top: 10px; }
    .footer { margin-top: 28px; display: flex; justify-content: space-between; align-items: flex-end; page-break-inside: avoid; }
    .signature-box { text-align: center; width: 240px; }
    .sign-img { height: 58px; object-fit: contain; mix-blend-mode: multiply; display: block; margin: 4px auto 2px auto; }
    .sign-line { border-bottom: 1.5px solid #0f172a; margin-bottom: 5px; }
    .sign-name { font-weight: 800; font-size: 13px; color: #0f172a; }
    .sign-title { font-size: 10px; color: #64748b; font-weight: 600; }
  </style>
</head>
<body>
  <div class="header">
    <div style="display:flex;align-items:center;">
      <img src="/logo.jpeg" alt="Logo BSC" class="logo-img" onerror="this.style.display='none'" />
      <div>
        <div class="club-title">Bougenville Swimming Club Karawang</div>
        <div class="club-sub">Akademi & Kursus Renang Profesional Karawang, Jawa Barat<br/>Bukti Pembayaran & Invoice Resmi Administrasi Akademi</div>
      </div>
    </div>
    <div style="text-align:right;">
      <div class="inv-badge">${statusBadgeText}</div>
      <div style="font-size:11px;font-weight:800;color:#0f172a;margin-top:6px;">${escapeHtml(inv.invoiceNumber)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="card">
      <div class="label">Ditagihkan Kepada (Murid & Wali)</div>
      <div class="value">${escapeHtml(inv.fullName)}</div>
      <div class="sub-value">
        Orang Tua / Wali: <strong>${escapeHtml(inv.parentName)}</strong><br/>
        ${inv.whatsapp ? `WhatsApp: <strong>${escapeHtml(inv.whatsapp)}</strong><br/>` : ""}
        ID Pendaftaran: <span style="font-family:monospace;">${escapeHtml(inv.id)}</span>
      </div>
    </div>
    <div class="card">
      <div class="label">Rincian Transaksi</div>
      <div class="value">${escapeHtml(formattedPaidDate)}</div>
      <div class="sub-value">
        Metode Bayar: <strong>${escapeHtml(methodLabel)}</strong><br/>
        Jenis Transaksi: <strong>${inv.isRenewal ? "Perpanjangan Paket Latihan" : "Pendaftaran Paket Latihan"}</strong>
      </div>
    </div>
  </div>

  <table class="items">
    <thead>
      <tr>
        <th style="width:36px;">No</th>
        <th>Deskripsi Program Latihan</th>
        <th style="width:90px;">Kuota</th>
        <th style="width:130px;text-align:right;">Nominal</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="font-weight:700;">1</td>
        <td>
          <strong>${escapeHtml(programTitle)}</strong><br/>
          <span style="font-size:11px;color:#64748b;">Program latihan renang terstruktur Bougenville Swimming Club Karawang</span>
          ${inv.notes ? `<div style="font-size:10px;color:#0369a1;margin-top:4px;">Catatan: ${escapeHtml(inv.notes)}</div>` : ""}
        </td>
        <td style="font-weight:700;">4 Sesi</td>
        <td style="text-align:right;font-weight:800;color:#0f172a;">${escapeHtml(amountFormatted)}</td>
      </tr>
    </tbody>
  </table>

  <div class="total-box">
    <div class="total-card">
      <div class="total-row">
        <span>Subtotal Paket</span>
        <strong>${escapeHtml(amountFormatted)}</strong>
      </div>
      <div class="total-row">
        <span>Biaya Admin</span>
        <strong>Rp 0</strong>
      </div>
      <div class="total-grand">
        <span>TOTAL BAYAR</span>
        <span>${escapeHtml(amountFormatted)}</span>
      </div>
      ${inv.isPaid ? '<div style="text-align:right;"><span class="stamp-lunas">TERVERIFIKASI LUNAS</span></div>' : ""}
    </div>
  </div>

  <div style="font-size:10px;color:#64748b;margin-top:18px;background:#f1f5f9;padding:9px 12px;border-radius:8px;">
    Verifikasi Invoice Digital: <a href="${escapeHtml(invoicePublicUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(invoicePublicUrl)}</a>
  </div>

  <div class="footer">
    <div style="font-size:10px;color:#64748b;max-width:340px;">
      Dokumen ini diterbitkan secara otomatis oleh Sistem Administrasi Keuangan <strong>Bougenville Swimming Club Karawang</strong> dan sah sebagai bukti pembayaran resmi tanpa memerlukan tanda tangan basah.
    </div>
    <div class="signature-box">
      <div style="font-size:11px;margin-bottom:2px;">Karawang, ${escapeHtml(formattedPaidDate)}</div>
      <img src="/signatureFAHD.png" alt="Tanda Tangan Head Coach" class="sign-img" onerror="this.style.display='none'" />
      <div class="sign-line"></div>
      <div class="sign-name">Fahd Maulana Malik Akbar</div>
      <div class="sign-title">Head Coach Bougenville Swimming Club</div>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadInvoicePdf(inv: InvoiceDocumentData) {
  const safeName = inv.fullName.replace(/[^a-zA-Z0-9]/g, "_");
  const rawDate = (inv.paidAt || inv.createdAt || new Date().toISOString()).slice(0, 10);
  const filename = `Invoice_BSC_${safeName}_${rawDate}.pdf`;

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "794px";
  container.style.background = "#ffffff";
  container.innerHTML = buildInvoiceHtml(inv);
  document.body.appendChild(container);

  const imgs = Array.from(container.querySelectorAll("img"));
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

  try {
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

    if (html2pdfLib) {
      await html2pdfLib()
        .from(container)
        .set({
          margin: [8, 8, 8, 8],
          filename,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, logging: false },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .save();
    } else {
      printInvoicePdf(inv);
    }
  } catch {
    printInvoicePdf(inv);
  } finally {
    if (container.parentNode) container.parentNode.removeChild(container);
  }
}

export function printInvoicePdf(inv: InvoiceDocumentData) {
  const printWindow = window.open("", "_blank", "width=860,height=1100");
  if (!printWindow) {
    alert("Popup diblokir browser. Izinkan popup untuk mencetak invoice.");
    return;
  }
  const html = buildInvoiceHtml(inv).replace(
    "</body>",
    "<script>window.onload=function(){setTimeout(function(){window.print();},350);};</script></body>"
  );
  printWindow.document.write(html);
  printWindow.document.close();
}
