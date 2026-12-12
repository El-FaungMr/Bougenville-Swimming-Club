"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { downloadInvoicePdf, printInvoicePdf, type InvoiceDocumentData } from "@/lib/invoice-pdf";
import { formatIndonesianDate } from "@/lib/progress-report-pdf";

export default function InvoicePublicPage() {
  const params = useParams();
  const invoiceId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<InvoiceDocumentData | null>(null);

  useEffect(() => {
    if (!invoiceId) {
      setError("ID Invoice tidak ditemukan.");
      setLoading(false);
      return;
    }

    async function loadInvoice() {
      try {
        const res = await fetch(`/api/invoice/${encodeURIComponent(invoiceId as string)}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Gagal memuat invoice.");
        }
        setInvoice(json.data);
      } catch (err: any) {
        setError(err.message || "Terjadi kesalahan saat memuat invoice.");
      } finally {
        setLoading(false);
      }
    }

    loadInvoice();
  }, [invoiceId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-700">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold">Memuat Invoice Resmi Bougenville Swimming Club...</p>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 max-w-md w-full text-center space-y-4">
          <h1 className="text-lg font-black text-slate-900">Invoice Tidak Ditemukan</h1>
          <p className="text-xs text-slate-500">{error || "Data invoice tidak tersedia."}</p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl"
          >
            Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  const paidDateFormatted = formatIndonesianDate(
    (invoice.paidAt || invoice.createdAt || new Date().toISOString()).slice(0, 10)
  );
  const methodLabel =
    invoice.paymentMethod === "qris"
      ? "QRIS Bougenville Swimming Club"
      : invoice.paymentMethod === "bank_transfer"
      ? invoice.selectedBankName
        ? `Transfer Bank (${invoice.selectedBankName})`
        : "Transfer Bank"
      : "Tunai / Cash di Kolam";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-6 px-4 print:p-0 print:bg-white">
      <div className="max-w-3xl mx-auto mb-5 print:hidden flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500" />
          <span className="text-xs font-bold text-slate-700">
            Invoice Resmi Bougenville Swimming Club Karawang
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadInvoicePdf(invoice)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
          >
            Download PDF Invoice
          </button>
          <button
            type="button"
            onClick={() => printInvoicePdf(invoice)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition"
          >
            Cetak / Print
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-brand-600 pb-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.jpeg"
              alt="Logo BSC"
              className="w-14 h-14 rounded-2xl object-cover border border-slate-200"
            />
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 uppercase">
                Bougenville Swimming Club Karawang
              </h1>
              <p className="text-xs text-slate-500">
                Akademi & Kursus Renang Profesional Karawang, Jawa Barat
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-black border ${
                invoice.isPaid
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-amber-50 text-amber-700 border-amber-300"
              }`}
            >
              {invoice.isPaid ? "LUNAS / PAID" : "MENUNGGU VERIFIKASI"}
            </span>
            <p className="text-xs font-mono font-bold text-slate-800 mt-1.5">{invoice.invoiceNumber}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-[11px] font-bold uppercase text-slate-400">Ditagihkan Kepada</p>
            <p className="text-base font-extrabold text-slate-900">{invoice.fullName}</p>
            <p className="text-xs text-slate-600">
              Orang Tua / Wali: <strong>{invoice.parentName}</strong>
            </p>
            <p className="text-xs font-mono text-slate-500">ID: {invoice.id}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-[11px] font-bold uppercase text-slate-400">Detail Pembayaran</p>
            <p className="text-sm font-extrabold text-slate-900">{paidDateFormatted}</p>
            <p className="text-xs text-slate-600">
              Metode: <strong>{methodLabel}</strong>
            </p>
            <p className="text-xs text-slate-600">
              Kategori: <strong>{invoice.isRenewal ? "Perpanjangan Paket" : "Pendaftaran Paket"}</strong>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="p-3">No</th>
                <th className="p-3">Program Latihan</th>
                <th className="p-3">Kuota</th>
                <th className="p-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="p-3 font-bold">1</td>
                <td className="p-3">
                  <p className="font-bold text-slate-900">{invoice.programLabel}</p>
                  {invoice.notes && <p className="text-xs text-brand-700 mt-0.5">Catatan: {invoice.notes}</p>}
                </td>
                <td className="p-3 font-semibold">4 Sesi</td>
                <td className="p-3 text-right font-extrabold text-slate-900">
                  Rp {Number(invoice.amount || 0).toLocaleString("id-ID")}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-500 max-w-sm space-y-2">
            {invoice.isPaid && (
              <span className="inline-block px-3 py-1 rounded-lg border-2 border-emerald-600 text-emerald-700 font-black tracking-wider">
                TERVERIFIKASI LUNAS
              </span>
            )}
            <p>
              Bukti pembayaran sah diterbitkan otomatis oleh Sistem Akademik Bougenville Swimming Club Karawang.
            </p>
          </div>

          <div className="text-center w-60 self-end">
            <p className="text-xs text-slate-600">Karawang, {paidDateFormatted}</p>
            <img
              src="/signatureFAHD.png"
              alt="Tanda Tangan Head Coach Fahd Maulana Malik Akbar"
              className="h-16 object-contain mx-auto my-1 mix-blend-multiply"
            />
            <div className="border-b border-slate-900 mb-1" />
            <p className="text-xs font-extrabold text-slate-900">Fahd Maulana Malik Akbar</p>
            <p className="text-[11px] text-slate-500">Head Coach Bougenville Swimming Club</p>
          </div>
        </div>
      </div>
    </div>
  );
}
