import { formatIndonesianDate, renderHtmlToPdf } from "./progress-report-pdf";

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
    * { box-sizing: border-box; }
    html, body { width: 595px; max-width: 595px; font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 0; padding: 12px 14px; background: #ffffff; line-height: 1.42; }
    table { border-collapse: collapse; }
    .label { font-size: 9.5px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.3px; }
    .value { font-size: 13.5px; font-weight: 800; color: #0f172a; margin-top: 3px; }
    .sub-value { font-size: 11px; color: #475569; margin-top: 4px; line-height: 1.45; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 6px; border: 1px solid #cbd5e1; font-size: 11.5px; }
    table.items th { background: #0f172a; color: #ffffff; font-weight: 800; text-align: left; padding: 9px 10px; font-size: 10.5px; text-transform: uppercase; }
    table.items td { padding: 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  </style>
</head>
<body>
  <table style="width:100%;border-bottom:3px solid #0284c7;margin-bottom:14px;">
    <tr>
      <td style="width:64px;vertical-align:middle;padding-bottom:12px;">
        <img src="/logo.jpeg" alt="Logo BSC" width="52" height="52" style="width:52px;height:52px;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0;display:block;" onerror="this.style.display='none'" />
      </td>
      <td style="vertical-align:middle;padding-bottom:12px;padding-right:8px;">
        <div style="font-size:16.5px;font-weight:900;color:#0f172a;text-transform:uppercase;line-height:1.25;">Bougenville Swimming Club Karawang</div>
        <div style="font-size:10.5px;color:#64748b;margin-top:3px;line-height:1.35;">Akademi &amp; Kursus Renang Profesional Karawang, Jawa Barat<br/>Bukti Pembayaran &amp; Invoice Resmi Administrasi Akademi</div>
      </td>
      <td style="width:155px;text-align:right;vertical-align:top;padding-bottom:12px;">
        <span style="display:inline-block;background:${statusBadgeBg};color:${statusBadgeColor};font-weight:900;font-size:10px;padding:5px 11px;border-radius:999px;border:1.5px solid ${statusBadgeBorder};letter-spacing:0.3px;">${statusBadgeText}</span>
        <div style="font-size:10.5px;font-weight:800;color:#0f172a;margin-top:6px;">${escapeHtml(inv.invoiceNumber)}</div>
      </td>
    </tr>
  </table>

  <table style="width:100%;margin-bottom:14px;">
    <tr>
      <td style="width:49%;vertical-align:top;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">
        <div class="label">Ditagihkan Kepada (Murid &amp; Wali)</div>
        <div class="value">${escapeHtml(inv.fullName)}</div>
        <div class="sub-value">
          Orang Tua / Wali: <strong>${escapeHtml(inv.parentName)}</strong><br/>
          ${inv.whatsapp ? `WhatsApp: <strong>${escapeHtml(inv.whatsapp)}</strong><br/>` : ""}
          ID Pendaftaran: <span style="font-family:monospace;">${escapeHtml(inv.id)}</span>
        </div>
      </td>
      <td style="width:2%;"></td>
      <td style="width:49%;vertical-align:top;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">
        <div class="label">Rincian Transaksi</div>
        <div class="value">${escapeHtml(formattedPaidDate)}</div>
        <div class="sub-value">
          Metode Bayar: <strong>${escapeHtml(methodLabel)}</strong><br/>
          Jenis Transaksi: <strong>${inv.isRenewal ? "Perpanjangan Paket Latihan" : "Pendaftaran Paket Latihan"}</strong>
        </div>
      </td>
    </tr>
  </table>

  <table class="items">
    <thead>
      <tr>
        <th style="width:34px;">No</th>
        <th>Deskripsi Program Latihan</th>
        <th style="width:80px;">Kuota</th>
        <th style="width:120px;text-align:right;">Nominal</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="font-weight:700;">1</td>
        <td>
          <strong>${escapeHtml(programTitle)}</strong><br/>
          <span style="font-size:10.5px;color:#64748b;">Program latihan renang terstruktur Bougenville Swimming Club Karawang</span>
          ${inv.notes ? `<div style="font-size:10px;color:#0369a1;margin-top:4px;">Catatan: ${escapeHtml(inv.notes)}</div>` : ""}
        </td>
        <td style="font-weight:700;">4 Sesi</td>
        <td style="text-align:right;font-weight:800;color:#0f172a;">${escapeHtml(amountFormatted)}</td>
      </tr>
    </tbody>
  </table>

  <table style="width:100%;margin-top:14px;">
    <tr>
      <td style="vertical-align:top;"></td>
      <td style="width:255px;background:#f0f9ff;border:1.5px solid #bae6fd;border-radius:12px;padding:12px 14px;">
        <table style="width:100%;font-size:11.5px;color:#334155;">
          <tr>
            <td style="padding-bottom:5px;">Subtotal Paket</td>
            <td style="padding-bottom:5px;text-align:right;font-weight:700;">${escapeHtml(amountFormatted)}</td>
          </tr>
          <tr>
            <td style="padding-bottom:7px;">Biaya Admin</td>
            <td style="padding-bottom:7px;text-align:right;font-weight:700;">Rp 0</td>
          </tr>
          <tr style="border-top:1px dashed #7dd3fc;">
            <td style="padding-top:8px;font-size:14px;font-weight:900;color:#0369a1;">TOTAL BAYAR</td>
            <td style="padding-top:8px;text-align:right;font-size:14px;font-weight:900;color:#0369a1;">${escapeHtml(amountFormatted)}</td>
          </tr>
        </table>
        ${inv.isPaid ? '<div style="text-align:right;margin-top:8px;"><span style="display:inline-block;border:2px solid #16a34a;color:#16a34a;font-weight:900;font-size:11px;padding:3px 11px;border-radius:6px;letter-spacing:0.6px;">TERVERIFIKASI LUNAS</span></div>' : ""}
      </td>
    </tr>
  </table>

  <div style="font-size:10px;color:#64748b;margin-top:14px;background:#f1f5f9;padding:8px 12px;border-radius:8px;word-break:break-all;">
    Verifikasi Invoice Digital: <a href="${escapeHtml(invoicePublicUrl)}" target="_blank" style="color:#0284c7;">${escapeHtml(invoicePublicUrl)}</a>
  </div>

  <table style="width:100%;margin-top:18px;">
    <tr>
      <td style="vertical-align:bottom;font-size:10px;color:#64748b;padding-right:16px;line-height:1.45;">
        Dokumen ini diterbitkan secara otomatis oleh Sistem Administrasi Keuangan <strong>Bougenville Swimming Club Karawang</strong> dan sah sebagai bukti pembayaran resmi tanpa memerlukan tanda tangan basah.
      </td>
      <td style="width:210px;text-align:center;vertical-align:bottom;">
        <div style="font-size:10.5px;margin-bottom:2px;">Karawang, ${escapeHtml(formattedPaidDate)}</div>
        <img src="/signatureFAHD.png" alt="Tanda Tangan Head Coach" width="135" height="50" style="width:135px;height:50px;object-fit:contain;display:block;margin:2px auto;" onerror="this.style.display='none'" />
        <div style="border-bottom:1.5px solid #0f172a;margin-bottom:4px;"></div>
        <div style="font-weight:800;font-size:12.5px;color:#0f172a;">Fahd Maulana Malik Akbar</div>
        <div style="font-size:10px;color:#64748b;font-weight:600;">Head Coach Bougenville Swimming Club</div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function downloadInvoicePdf(inv: InvoiceDocumentData) {
  const safeName = inv.fullName.replace(/[^a-zA-Z0-9]/g, "_");
  const rawDate = (inv.paidAt || inv.createdAt || new Date().toISOString()).slice(0, 10);
  const filename = `Invoice_BSC_${safeName}_${rawDate}.pdf`;
  const html = buildInvoiceHtml(inv);
  try {
    const ok = await renderHtmlToPdf(html, filename);
    if (!ok) printInvoicePdf(inv);
  } catch {
    printInvoicePdf(inv);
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
