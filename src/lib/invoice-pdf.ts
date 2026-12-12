import { formatIndonesianDate, loadJsPdfConstructor, fetchImageDataUrl } from "./progress-report-pdf";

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
    html, body { width: 100%; max-width: 100%; font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 0; padding: 12px 14px; background: #ffffff; line-height: 1.42; }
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
      <td style="width:175px;text-align:right;vertical-align:top;padding-bottom:12px;">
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
      <td style="width:280px;background:#f0f9ff;border:1.5px solid #bae6fd;border-radius:12px;padding:12px 14px;">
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
      <td style="width:230px;text-align:center;vertical-align:bottom;">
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

  try {
    const JsPDF = await loadJsPdfConstructor();
    if (!JsPDF) {
      printInvoicePdf(inv);
      return;
    }

    const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const pageW = 210;
    const margin = 15;
    const contentW = pageW - margin * 2;
    let y = 16;

    const [logoImg, signImg] = await Promise.all([
      fetchImageDataUrl("/logo.jpeg"),
      fetchImageDataUrl("/signatureFAHD.png"),
    ]);

    // 1. Header Klub & Lencana Status
    if (logoImg) {
      doc.addImage(logoImg.dataUrl, logoImg.format, margin, y, 16, 16);
    }
    const textX = logoImg ? margin + 19 : margin;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("BOUGENVILLE SWIMMING CLUB KARAWANG", textX, y + 5.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text("Akademi & Kursus Renang Profesional Karawang, Jawa Barat", textX, y + 10.8);
    doc.text("Bukti Pembayaran & Invoice Resmi Administrasi Akademi", textX, y + 15);

    // Badge Status LUNAS / MENUNGGU di kanan atas
    const badgeW = 40;
    const badgeX = pageW - margin - badgeW;
    if (inv.isPaid) {
      doc.setFillColor(220, 252, 231);
      doc.setDrawColor(134, 239, 172);
      doc.setTextColor(22, 101, 52);
    } else {
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(252, 211, 77);
      doc.setTextColor(146, 64, 14);
    }
    doc.setLineWidth(0.4);
    doc.roundedRect(badgeX, y + 0.5, badgeW, 7.5, 3.7, 3.7, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(inv.isPaid ? "LUNAS / PAID" : "MENUNGGU VERIFIKASI", badgeX + badgeW / 2, y + 5.4, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(inv.invoiceNumber, pageW - margin, y + 13.5, { align: "right" });

    y += 20;
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.9);
    doc.line(margin, y, pageW - margin, y);
    y += 7;

    // 2. Dua Kartu Info (Murid & Transaksi)
    const formattedPaidDate = formatIndonesianDate(rawDate);
    const methodLabel = formatPaymentMethodLabel(inv.paymentMethod, inv.selectedBankName);
    const gap = 5;
    const cardW = (contentW - gap) / 2;
    const cardH = 31;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, y, cardW, cardH, 3, 3, "FD");
    doc.roundedRect(margin + cardW + gap, y, cardW, cardH, 3, 3, "FD");

    // Kartu Kiri: Murid & Wali
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text("DITAGIHKAN KEPADA (MURID & WALI)", margin + 4, y + 6);

    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(String(inv.fullName || "-"), margin + 4, y + 12.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Orang Tua / Wali: ${inv.parentName || "-"}`, margin + 4, y + 17.8);
    doc.text(`WhatsApp: ${inv.whatsapp || "-"}`, margin + 4, y + 22.8);
    doc.text(`ID Pendaftaran: ${inv.id}`, margin + 4, y + 27.8);

    // Kartu Kanan: Rincian Transaksi
    const rX = margin + cardW + gap + 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text("RINCIAN TRANSAKSI", rX, y + 6);

    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(formattedPaidDate, rX, y + 12.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    const methodLines = doc.splitTextToSize(`Metode Bayar: ${methodLabel}`, cardW - 8);
    doc.text(methodLines, rX, y + 17.8);
    doc.text(
      `Jenis: ${inv.isRenewal ? "Perpanjangan Paket Latihan" : "Pendaftaran Paket Latihan"}`,
      rX,
      y + (methodLines.length > 1 ? 26.8 : 22.8)
    );

    y += cardH + 7;

    // 3. Tabel Item Program
    const programTitle =
      inv.programLabel ||
      (inv.program === "reguler-4"
        ? "Reguler 4 Pertemuan (90 Menit, Maks. 4 Anak)"
        : "Private (1-on-1) - 4 Pertemuan (60 Menit)");
    const amountFormatted = `Rp ${Number(inv.amount || 0).toLocaleString("id-ID")}`;

    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentW, 9, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("NO", margin + 3.5, y + 6);
    doc.text("DESKRIPSI PROGRAM LATIHAN", margin + 15, y + 6);
    doc.text("KUOTA", margin + 124, y + 6);
    doc.text("NOMINAL", pageW - margin - 3.5, y + 6, { align: "right" });

    y += 9;
    const descLines = doc.splitTextToSize(programTitle, 102);
    const rowH = Math.max(18, descLines.length * 5 + 11);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentW, rowH, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("1", margin + 3.5, y + 6.5);
    doc.text(descLines, margin + 15, y + 6.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "Program latihan renang terstruktur Bougenville Swimming Club Karawang",
      margin + 15,
      y + 6.5 + descLines.length * 4.8
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text("4 Sesi", margin + 124, y + 6.5);
    doc.text(amountFormatted, pageW - margin - 3.5, y + 6.5, { align: "right" });

    y += rowH + 7;

    // 4. Kotak Ringkasan Total & Stamp Lunas
    const totalBoxW = 78;
    const totalBoxX = pageW - margin - totalBoxW;
    const totalBoxH = inv.isPaid ? 35 : 26;

    doc.setFillColor(240, 249, 255);
    doc.setDrawColor(186, 230, 253);
    doc.setLineWidth(0.5);
    doc.roundedRect(totalBoxX, y, totalBoxW, totalBoxH, 3, 3, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text("Subtotal Paket", totalBoxX + 4, y + 6.5);
    doc.setFont("helvetica", "bold");
    doc.text(amountFormatted, totalBoxX + totalBoxW - 4, y + 6.5, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.text("Biaya Admin", totalBoxX + 4, y + 12.2);
    doc.setFont("helvetica", "bold");
    doc.text("Rp 0", totalBoxX + totalBoxW - 4, y + 12.2, { align: "right" });

    doc.setDrawColor(125, 211, 252);
    doc.line(totalBoxX + 4, y + 15, totalBoxX + totalBoxW - 4, y + 15);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(3, 105, 161);
    doc.text("TOTAL BAYAR", totalBoxX + 4, y + 21.5);
    doc.text(amountFormatted, totalBoxX + totalBoxW - 4, y + 21.5, { align: "right" });

    if (inv.isPaid) {
      doc.setDrawColor(22, 163, 74);
      doc.setLineWidth(0.6);
      doc.roundedRect(totalBoxX + totalBoxW - 48, y + 24.5, 44, 7.2, 1.8, 1.8, "D");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(22, 163, 74);
      doc.text("TERVERIFIKASI LUNAS", totalBoxX + totalBoxW - 26, y + 29.2, { align: "center" });
    }

    y += totalBoxH + 8;

    // 5. Link Verifikasi Publik
    const base = typeof window !== "undefined" ? window.location.origin : "https://bougenville-swimming-club.vercel.app";
    const invoicePublicUrl = `${base}/invoice/${encodeURIComponent(inv.id)}`;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y, contentW, 9, 2, 2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Verifikasi Invoice Digital: ${invoicePublicUrl}`, margin + 3.5, y + 5.8);

    y += 16;

    // 6. Keterangan Sah & Tanda Tangan Resmi Head Coach
    const footerY = Math.max(y, 215);
    const legalLines = doc.splitTextToSize(
      "Dokumen ini diterbitkan secara otomatis oleh Sistem Administrasi Keuangan Bougenville Swimming Club Karawang dan sah sebagai bukti pembayaran resmi tanpa memerlukan tanda tangan basah.",
      98
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text(legalLines, margin, footerY + 10);

    const signCenterX = pageW - margin - 33;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`Karawang, ${formattedPaidDate}`, signCenterX, footerY + 2, { align: "center" });

    if (signImg) {
      doc.addImage(signImg.dataUrl, signImg.format, signCenterX - 19, footerY + 4, 38, 14.5);
    }

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.45);
    doc.line(signCenterX - 30, footerY + 20, signCenterX + 30, footerY + 20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Fahd Maulana Malik Akbar", signCenterX, footerY + 25, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(100, 116, 139);
    doc.text("Head Coach Bougenville Swimming Club", signCenterX, footerY + 29.5, { align: "center" });

    doc.save(filename);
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
