"use client";

import { downloadInvoicePdf, type InvoiceDocumentData } from "@/lib/invoice-pdf";
import { waLink } from "./academy-client";

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Eye,
  Loader2,
  PlusCircle,
  QrCode,
  Save,
  Trash2,
  TrendingUp,
  Wallet,
  XCircle,
  Edit,
  FileDown,
  Send,
} from "lucide-react";
import type { RegistrationRecord } from "@/lib/types";
import { formatReferralSummary } from "@/lib/constants";
import { safeDateString } from "@/lib/academy-normalize";
import {
  DEFAULT_PAYMENT_SETTINGS,
  type BankAccountSetting,
  type PaymentSettings,
} from "@/lib/payment-settings";
import { btn, inputClass, Modal, type ToastState } from "./ui";

interface Props {
  registrations: RegistrationRecord[];
  getAuthToken: () => Promise<string | null>;
  onRefreshRegistrations: () => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
}

function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export default function FinancePaymentsTab({
  registrations,
  getAuthToken,
  onRefreshRegistrations,
  notify,
}: Props) {
  const [settings, setSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  );
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [proofPreview, setProofPreview] = useState<RegistrationRecord | null>(null);

  const buildInvoicePayloadFromRec = (rec: RegistrationRecord, forcePaid = false): InvoiceDocumentData => {
    const amount =
      typeof rec.estimatedPrice === "number" && rec.estimatedPrice > 0
        ? rec.estimatedPrice
        : rec.program === "reguler-4"
        ? 150000
        : 250000;
    const createdDate = safeDateString((rec as any).paymentVerifiedAt || rec.createdAt || new Date().toISOString(), true);
    const ym = createdDate.replace(/-/g, "").slice(0, 6) || "202612";
    const suffix = String(rec.id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0001";
    const invoiceNumber = (rec as any).invoiceNumber || `INV/BSC/${ym}/${suffix}`;
    const isPaid = forcePaid || rec.paymentStatus === "verified";
    return {
      id: rec.id,
      invoiceNumber,
      isPaid,
      fullName: rec.fullName,
      parentName: rec.parentName || "Orang Tua / Wali",
      whatsapp: (rec as any).whatsapp || "",
      program: rec.program,
      programLabel:
        (rec as any).programLabel ||
        (rec.program === "reguler-4"
          ? "Reguler 4 Pertemuan (90 Menit)"
          : "Private (1-on-1) - 4 Pertemuan (60 Menit)"),
      amount,
      paymentMethod: rec.paymentMethod,
      selectedBankName: rec.selectedBankName,
      paidAt: (rec as any).paymentVerifiedAt || new Date().toISOString(),
      createdAt: rec.createdAt,
      isRenewal: Boolean((rec as any).isRenewal),
      notes: rec.paymentAdminNote || rec.adminNotes || "",
    };
  };

  const buildInvoiceWhatsAppUrl = (rec: RegistrationRecord) => {
    const inv = buildInvoicePayloadFromRec(rec, true);
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://bougenville-swimming-club.vercel.app";
    const invoiceUrl = `${origin}/invoice/${encodeURIComponent(rec.id)}`;
    const msg = `Halo Ayah/Bunda ${inv.parentName}, pembayaran paket latihan renang ananda *${inv.fullName}* (${inv.programLabel}) sebesar *Rp ${inv.amount.toLocaleString("id-ID")}* telah kami verifikasi *LUNAS*.\n\nNo. Invoice: *${inv.invoiceNumber}*\nUnduh Invoice Resmi (PDF bertanda tangan Head Coach): ${invoiceUrl}\n\nTerima kasih telah mempercayakan latihan renang di Bougenville Swimming Club Karawang.`;
    return waLink((rec as any).whatsapp || "", msg);
  };
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<RegistrationRecord | null>(null);
  const [editAmount, setEditAmount] = useState<number>(350000);
  const [editMethod, setEditMethod] = useState<"qris" | "bank_transfer" | "cash">("cash");
  const [editStatus, setEditStatus] = useState<"pending_verification" | "cash_pending" | "verified" | "rejected">("verified");
  const [editNote, setEditNote] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditModal = (rec: RegistrationRecord) => {
    const currentAmount =
      typeof rec.estimatedPrice === "number" && rec.estimatedPrice > 0
        ? rec.estimatedPrice
        : rec.program === "reguler-4"
        ? 150000
        : 250000;
    const currentStatus =
      rec.paymentStatus || (rec.paymentMethod === "cash" ? "cash_pending" : "pending_verification");
    setEditingRecord(rec);
    setEditAmount(currentAmount);
    setEditMethod((rec.paymentMethod as "qris" | "bank_transfer" | "cash") || "cash");
    setEditStatus(currentStatus);
    setEditNote(rec.paymentAdminNote || "");
  };

  const saveEditTransaction = async () => {
    if (!editingRecord) return;
    setSavingEdit(true);
    try {
      const token = await getAuthToken();
      if (!token) return notify("error", "Sesi admin berakhir. Silakan login ulang.");
      const res = await fetch("/api/admin/registrations", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: editingRecord.id,
          estimatedPrice: Number(editAmount) || 0,
          paymentMethod: editMethod,
          paymentStatus: editStatus,
          paymentAdminNote: editNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return notify("error", json.error || "Gagal memperbarui nominal transaksi.");
      }
      notify("success", `Data pembayaran ${editingRecord.fullName} berhasil diperbarui.`);
      setEditingRecord(null);
      await onRefreshRegistrations();
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteTransaction = async (rec: RegistrationRecord) => {
    if (!window.confirm(`Hapus catatan transaksi "${rec.fullName}" (${rec.id}) dari daftar keuangan?`)) return;
    setVerifyingId(rec.id);
    try {
      const token = await getAuthToken();
      if (!token) return notify("error", "Sesi admin berakhir.");
      const res = await fetch(`/api/admin/registrations?id=${encodeURIComponent(rec.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        return notify("error", json.error || "Gagal menghapus data.");
      }
      notify("success", `Data ${rec.fullName} berhasil dihapus.`);
      await onRefreshRegistrations();
    } finally {
      setVerifyingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/payment-settings")
      .then((r) => r.json())
      .then((res) => {
        if (active && res?.data) {
          const data = res.data as Partial<PaymentSettings>;
          setSettings({
            ...DEFAULT_PAYMENT_SETTINGS,
            ...data,
            bankAccounts: Array.isArray(data.bankAccounts)
              ? data.bankAccounts.filter((bank) => bank !== null && typeof bank === "object")
              : [],
          });
        }
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQrisFileChange = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 820;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.78);
        setSettings((prev) => ({
          ...prev,
          qrisEnabled: true,
          qrisImageUrl: compressed,
        }));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const addBankRow = () => {
    setSettings((prev) => ({
      ...prev,
      bankTransferEnabled: true,
      bankAccounts: [
        ...prev.bankAccounts,
        {
          id: `bank-${Date.now()}`,
          bankName: "",
          accountNumber: "",
          accountHolder: "Fahd Maulana Malik Akbar",
          isActive: true,
        },
      ],
    }));
  };

  const updateBankRow = (id: string, patch: Partial<BankAccountSetting>) => {
    setSettings((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const removeBankRow = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.filter((b) => b.id !== id),
    }));
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const token = await getAuthToken();
      if (!token) return notify("error", "Sesi admin berakhir. Silakan login ulang.");
      const res = await fetch("/api/admin/payment-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok) {
        return notify("error", json.error || "Gagal menyimpan pengaturan pembayaran.");
      }
      if (json.data) setSettings(json.data);
      notify("success", "Pengaturan QRIS, rekening bank & opsi cash berhasil disimpan dan langsung aktif.");
    } finally {
      setSavingSettings(false);
    }
  };

  const updatePaymentStatus = async (
    rec: RegistrationRecord,
    nextStatus: "verified" | "rejected"
  ) => {
    setVerifyingId(rec.id);
    try {
      const token = await getAuthToken();
      if (!token) return notify("error", "Sesi admin berakhir.");
      const res = await fetch("/api/admin/registrations", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: rec.id,
          paymentStatus: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return notify("error", json.error || "Gagal memperbarui status pembayaran.");
      }
      notify(
        "success",
        nextStatus === "verified"
          ? `Pembayaran ${rec.fullName} dikonfirmasi LUNAS & Invoice PDF otomatis diterbitkan.`
          : `Bukti pembayaran ${rec.fullName} ditolak.`
      );
      setProofPreview(null);
      await onRefreshRegistrations();
    } finally {
      setVerifyingId(null);
    }
  };

  const monthlyStats = useMemo(() => {
    const inMonth = (Array.isArray(registrations) ? registrations : [])
      .filter((r) => safeDateString(r.createdAt).startsWith(selectedMonth));
    let verifiedTotal = 0;
    let pendingTotal = 0;
    let regulerTotal = 0;
    let privateTotal = 0;
    let qrisTotal = 0;
    let bankTotal = 0;
    let cashTotal = 0;
    let verifiedCount = 0;

    for (const r of inMonth) {
      if (r.status === "Dibatalkan") continue;
      const amount =
        typeof r.estimatedPrice === "number" && r.estimatedPrice > 0
          ? r.estimatedPrice
          : r.program === "reguler-4"
          ? 150000
          : 250000;
      const pStatus = r.paymentStatus || (r.paymentMethod === "cash" ? "cash_pending" : "pending_verification");
      if (pStatus === "verified") {
        verifiedTotal += amount;
        verifiedCount += 1;
        if (r.program === "reguler-4") regulerTotal += amount;
        else privateTotal += amount;

        if (r.paymentMethod === "qris") qrisTotal += amount;
        else if (r.paymentMethod === "bank_transfer") bankTotal += amount;
        else cashTotal += amount;
      } else if (pStatus !== "rejected") {
        pendingTotal += amount;
      }
    }

    return {
      verifiedTotal,
      pendingTotal,
      regulerTotal,
      privateTotal,
      qrisTotal,
      bankTotal,
      cashTotal,
      verifiedCount,
    };
  }, [registrations, selectedMonth]);

  const filteredPayments = useMemo(() => {
    return (Array.isArray(registrations) ? registrations : []).filter((r) => {
      const pStatus = r.paymentStatus || (r.paymentMethod === "cash" ? "cash_pending" : "pending_verification");
      if (paymentFilter === "all") return true;
      return pStatus === paymentFilter;
    });
  }, [registrations, paymentFilter]);

  return (
    <section className="space-y-6">
      {/* 1. Statistik Keuangan Bulanan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              Statistik Pendapatan Bulanan
            </h2>
            <p className="text-xs text-slate-500">
              Rekap pemasukan dari transaksi berstatus Lunas (Terverifikasi) per bulan.
            </p>
          </div>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className={`${inputClass} w-full sm:w-48`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-xs font-bold text-emerald-800 block">Pendapatan Lunas ({monthlyStats.verifiedCount} transaksi)</span>
            <span className="text-xl font-extrabold text-emerald-950 mt-1 block">{formatIdr(monthlyStats.verifiedTotal)}</span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-xs font-bold text-amber-800 block">Menunggu Verifikasi / Tunai</span>
            <span className="text-xl font-extrabold text-amber-950 mt-1 block">{formatIdr(monthlyStats.pendingTotal)}</span>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
            <span className="text-xs font-bold text-sky-800 block">Rincian Program (Lunas)</span>
            <span className="text-xs font-semibold text-slate-700 mt-1 block">
              Reguler: <strong>{formatIdr(monthlyStats.regulerTotal)}</strong>
            </span>
            <span className="text-xs font-semibold text-slate-700 block">
              Private: <strong>{formatIdr(monthlyStats.privateTotal)}</strong>
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-bold text-slate-700 block">Rincian Metode Bayar (Lunas)</span>
            <span className="text-[11px] text-slate-600 mt-1 block">
              QRIS: <strong>{formatIdr(monthlyStats.qrisTotal)}</strong> - Bank: <strong>{formatIdr(monthlyStats.bankTotal)}</strong>
            </span>
            <span className="text-[11px] text-slate-600 block">
              Tunai / Cash: <strong>{formatIdr(monthlyStats.cashTotal)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Pengaturan Metode Pembayaran Dinamis (Tanpa Edit Kode) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-brand-600" />
              Pengaturan Metode Pembayaran (Otomatis ke Halaman Daftar)
            </h2>
            <p className="text-xs text-slate-500">
              Ubah QRIS, tambah/hapus rekening bank (SeaBank, BCA, BRI, dll.), dan atur opsi pembayaran tunai langsung dari sini.
            </p>
          </div>
          <button
            type="button"
            disabled={savingSettings || loadingSettings}
            onClick={saveSettings}
            className={btn.primary}
          >
            {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Pengaturan
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Blok QRIS */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-brand-600" /> Pembayaran QRIS
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.qrisEnabled}
                  onChange={(e) => setSettings((p) => ({ ...p, qrisEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-brand-600"
                />
                Aktif
              </label>
            </div>
            <input
              type="text"
              placeholder="Label QRIS (misal: QRIS Bougenville SC)"
              value={settings.qrisLabel}
              onChange={(e) => setSettings((p) => ({ ...p, qrisLabel: e.target.value }))}
              className={inputClass}
            />
            {settings.qrisImageUrl ? (
              <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center space-y-2">
                <img
                  src={settings.qrisImageUrl}
                  alt="Preview QRIS"
                  className="max-h-44 mx-auto object-contain rounded"
                />
                <button
                  type="button"
                  onClick={() => setSettings((p) => ({ ...p, qrisImageUrl: "", qrisEnabled: false }))}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  Hapus Gambar QRIS
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">Belum ada gambar QRIS diunggah.</p>
            )}
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600 block mb-1">Upload / Ganti Foto QRIS:</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleQrisFileChange(e.target.files?.[0])}
                className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-600 file:text-white"
              />
            </label>
          </div>

          {/* Blok Multi-Bank */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-brand-600" /> Rekening Transfer Bank
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.bankTransferEnabled}
                  onChange={(e) => setSettings((p) => ({ ...p, bankTransferEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-brand-600"
                />
                Aktif
              </label>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {(Array.isArray(settings.bankAccounts) ? settings.bankAccounts : []).map((bank) => (
                <div key={bank.id} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      placeholder="Nama Bank (misal: SeaBank / BCA)"
                      value={bank.bankName}
                      onChange={(e) => updateBankRow(bank.id, { bankName: e.target.value })}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeBankRow(bank.id)}
                      className="p-2 text-slate-400 hover:text-rose-600"
                      title="Hapus rekening"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Nomor Rekening"
                    value={bank.accountNumber}
                    onChange={(e) => updateBankRow(bank.id, { accountNumber: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                  <input
                    type="text"
                    placeholder="Nama Pemilik Rekening"
                    value={bank.accountHolder}
                    onChange={(e) => updateBankRow(bank.id, { accountHolder: e.target.value })}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addBankRow}
              className="w-full py-2 px-3 rounded-xl border border-dashed border-brand-400 text-brand-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-brand-50"
            >
              <PlusCircle className="w-4 h-4" /> Tambah Rekening Bank Lain
            </button>
          </div>

          {/* Blok Cash / Tunai */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-emerald-600" /> Tunai / Cash di Kolam
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.cashEnabled}
                  onChange={(e) => setSettings((p) => ({ ...p, cashEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-brand-600"
                />
                Aktif
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              Jika aktif, orang tua yang tidak memiliki mobile banking/QRIS dapat memilih bayar tunai di kolam tanpa wajib upload foto bukti transfer.
            </p>
            <div>
              <span className="text-[11px] font-bold text-slate-600 block mb-1">Catatan Instruksi Tunai:</span>
              <textarea
                rows={4}
                value={settings.cashInstruction}
                onChange={(e) => setSettings((p) => ({ ...p, cashInstruction: e.target.value }))}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Antrean Verifikasi Pembayaran */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Verifikasi Pembayaran Pendaftar</h2>
            <p className="text-xs text-slate-500">
              Cek bukti bayar QRIS/Transfer Bank atau konfirmasi pembayaran tunai saat diterima di kolam.
            </p>
          </div>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className={`${inputClass} w-full sm:w-56`}
          >
            <option value="all">Semua Status Bayar</option>
            <option value="pending_verification">Menunggu Verifikasi Bukti</option>
            <option value="cash_pending">Menunggu Tunai (Cash)</option>
            <option value="verified">Lunas (Terverifikasi)</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>

        <div className="space-y-2.5">
          {filteredPayments.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada transaksi pembayaran pada filter ini.</p>
          ) : (
            filteredPayments.map((rec) => {
              const pStatus =
                rec.paymentStatus || (rec.paymentMethod === "cash" ? "cash_pending" : "pending_verification");
              const amount =
                typeof rec.estimatedPrice === "number" && rec.estimatedPrice > 0
                  ? rec.estimatedPrice
                  : rec.program === "reguler-4"
                  ? 150000
                  : 250000;
              const methodLabel =
                rec.paymentMethod === "qris"
                  ? "QRIS"
                  : rec.paymentMethod === "bank_transfer"
                  ? `Transfer Bank${rec.selectedBankName ? ` (${rec.selectedBankName})` : ""}`
                  : "Tunai / Cash di Kolam";

              return (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                        {rec.id}
                      </span>
                      <span className="font-extrabold text-sm text-slate-900">{rec.fullName}</span>
                      <span className="text-xs font-bold text-slate-600">- {rec.programTitle}</span>
                      <span className="text-xs font-extrabold text-brand-800">{formatIdr(amount)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Metode: <strong className="text-slate-700">{methodLabel}</strong></span>
                      <span>- Wali: {rec.parentName}</span>
                      <span>
                        - Status:{" "}
                        {pStatus === "verified" ? (
                          <strong className="text-emerald-700">Lunas (Terverifikasi)</strong>
                        ) : pStatus === "cash_pending" ? (
                          <strong className="text-amber-700">Menunggu Tunai di Kolam</strong>
                        ) : pStatus === "rejected" ? (
                          <strong className="text-rose-700">Bukti Ditolak</strong>
                        ) : (
                          <strong className="text-blue-700">Menunggu Verifikasi Bukti</strong>
                        )}
                      </span>
                      {formatReferralSummary(rec.referralSource, rec.referralDetail) && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold"
                          data-testid={`finance-referral-badge-${rec.id}`}
                        >
                          Info: {formatReferralSummary(rec.referralSource, rec.referralDetail)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(pStatus === "verified" || rec.status === "Diterima") && (
                      <>
                        <button
                          type="button"
                          onClick={() => downloadInvoicePdf(buildInvoicePayloadFromRec(rec, true))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition"
                        >
                          <FileDown className="w-3.5 h-3.5" /> Unduh Invoice PDF
                        </button>
                        {(rec as any).whatsapp && (
                          <a
                            href={buildInvoiceWhatsAppUrl(rec)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                          >
                            <Send className="w-3.5 h-3.5" /> Kirim Invoice ke WA
                          </a>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-brand-200 bg-brand-50 text-xs font-bold text-brand-700 hover:bg-brand-600 hover:text-white transition"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit Nominal / Status
                    </button>
                    {rec.paymentProofUrl && (
                      <button
                        type="button"
                        onClick={() => setProofPreview(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" /> Lihat Bukti
                      </button>
                    )}
                    {pStatus !== "verified" && (
                      <button
                        type="button"
                        disabled={verifyingId === rec.id}
                        onClick={() => updatePaymentStatus(rec, "verified")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Konfirmasi Lunas
                      </button>
                    )}
                    {pStatus !== "rejected" && rec.paymentMethod !== "cash" && (
                      <button
                        type="button"
                        disabled={verifyingId === rec.id}
                        onClick={() => updatePaymentStatus(rec, "rejected")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-bold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tolak
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={verifyingId === rec.id}
                      onClick={() => deleteTransaction(rec)}
                      title="Hapus data transaksi / uji coba"
                      className="inline-flex items-center p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {proofPreview && (
        <Modal
          title={`Bukti Pembayaran - ${proofPreview.fullName} (${proofPreview.id})`}
          onClose={() => setProofPreview(null)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setProofPreview(null)}>
                Tutup
              </button>
              <button
                type="button"
                className={btn.primary}
                onClick={() => updatePaymentStatus(proofPreview, "verified")}
              >
                <CheckCircle2 className="w-4 h-4" /> Konfirmasi Lunas
              </button>
            </>
          }
        >
          {proofPreview.paymentProofUrl ? (
            <img
              src={proofPreview.paymentProofUrl}
              alt="Bukti Bayar"
              className="max-h-[70vh] w-auto mx-auto rounded-xl border border-slate-200"
            />
          ) : (
            <p className="text-xs text-slate-500">Tidak ada foto bukti pembayaran.</p>
          )}
        </Modal>
      )}
      {editingRecord && (
        <Modal
          title={`Edit Pembayaran - ${editingRecord.fullName}`}
          onClose={() => setEditingRecord(null)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setEditingRecord(null)}>
                Batal
              </button>
              <button type="button" disabled={savingEdit} className={btn.primary} onClick={saveEditTransaction}>
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Simpan Perubahan
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditAmount(350000);
                  setEditStatus("verified");
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
              >
                Set Tarif Murid Lama: Rp350.000 (Lunas)
              </button>
              <button
                type="button"
                onClick={() => setEditAmount(250000)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-200"
              >
                Rp250.000
              </button>
              <button
                type="button"
                onClick={() => setEditAmount(150000)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-200"
              >
                Rp150.000
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nominal Pembayaran (Rp)</label>
              <input
                type="number"
                min={0}
                step={5000}
                value={editAmount}
                onChange={(e) => setEditAmount(Number(e.target.value))}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Metode Pembayaran</label>
              <select
                value={editMethod}
                onChange={(e) => setEditMethod(e.target.value as "qris" | "bank_transfer" | "cash")}
                className={inputClass}
              >
                <option value="cash">Tunai / Cash</option>
                <option value="bank_transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status Pembayaran</label>
              <select
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(
                    e.target.value as "pending_verification" | "cash_pending" | "verified" | "rejected"
                  )
                }
                className={inputClass}
              >
                <option value="verified">Lunas (Terverifikasi)</option>
                <option value="cash_pending">Menunggu Tunai di Kolam</option>
                <option value="pending_verification">Menunggu Verifikasi Bukti</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catatan Admin (Opsional)</label>
              <input
                type="text"
                placeholder="Misal: Murid lama sudah lunas sebelum website aktif"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
