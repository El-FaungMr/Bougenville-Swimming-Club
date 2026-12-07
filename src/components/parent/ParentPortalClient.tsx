"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCcw,
  ShieldCheck,
  User,
} from "lucide-react";
import type { ParentPortalOverview, ScheduleRequest } from "@/types/academy";
import { printProgressReportPdf, downloadProgressReportPdf } from "@/lib/progress-report-pdf";

const ADMIN_WA = "6285135630305";

function addOneHour(timeStr: string): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + 60;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function todayStrLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  return isNaN(d.getTime())
    ? dateStr
    : d.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

export default function ParentPortalClient({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<ParentPortalOverview | null>(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [reqOpen, setReqOpen] = useState(false);
  const [reqSlots, setReqSlots] = useState<Array<{ date: string; startTime: string; locationId: string }>>([]);
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<ScheduleRequest | null>(null);

  const fetchOverview = async (silent = false) => {
    if (silent) { setRefreshing(true); } else { setLoading(true); }
    setError(null);
    try {
      const res = await fetch(`/api/portal/overview?token=${encodeURIComponent(token)}&_t=${Date.now()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memuat Portal Orang Tua.");
      }
      setOverview(json.data); setLastSyncedAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
      if (json.data?.students?.length > 0) {
        setActiveStudentId(json.data.students[0].id);
      }
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false); setRefreshing(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchOverview(false);
      const onSync = () => { if (document.visibilityState === "visible") fetchOverview(true); };
      window.addEventListener("focus", onSync);
      document.addEventListener("visibilitychange", onSync);
      return () => { window.removeEventListener("focus", onSync); document.removeEventListener("visibilitychange", onSync); };
    } else {
      setError("Token akses portal tidak ditemukan.");
      setLoading(false); setRefreshing(false);
    }
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-600">
        <RefreshCcw className="w-8 h-8 animate-spin text-brand-600 mb-3" />
        <p className="text-sm font-medium">Memuat Portal Orang Tua Bougenville Swimming Club...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 bg-rose-50 rounded-full flex items-center justify-center mx-auto text-rose-600">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Akses Portal Terbatas</h1>
          <p className="text-sm text-slate-600">{error || "Token tidak valid atau kedaluwarsa."}</p>
          <a
            href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
              "Halo Admin Bougenville Swimming Club, saya ingin meminta link Portal Orang Tua yang baru."
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm shadow-sm hover:bg-emerald-700 transition"
          >
            <Phone className="w-4 h-4" /> Hubungi Admin via WA
          </a>
        </div>
      </div>
    );
  }

  const openRequestForm = () => {
    if (!overview || !currentStudent || currentStudent.remainingSessions <= 0) return;
    const defaultLoc =
      overview.locations.find(
        (l) => currentStudent.preferredPool && l.name.toLowerCase().includes(currentStudent.preferredPool.toLowerCase())
      )?.id ||
      overview.locations[0]?.id ||
      "";
    setReqSlots([{ date: todayStrLocal(), startTime: "08:00", locationId: defaultLoc }]);
    setReqError(null);
    setSubmittedReq(null);
    setReqOpen(true);
  };

  const addRequestSlot = () => {
    if (!overview || !currentStudent || reqSlots.length >= currentStudent.remainingSessions) return;
    const lastSlot = reqSlots[reqSlots.length - 1];
    const baseDate = lastSlot?.date ? new Date(`${lastSlot.date}T00:00:00`) : new Date();
    baseDate.setDate(baseDate.getDate() + 2);
    const nextDate = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, "0")}-${String(baseDate.getDate()).padStart(2, "0")}`;
    setReqSlots((prev) => [
      ...prev,
      {
        date: nextDate,
        startTime: lastSlot?.startTime || "08:00",
        locationId: lastSlot?.locationId || overview.locations[0]?.id || "",
      },
    ]);
  };

  const submitScheduleRequest = async () => {
    if (!currentStudent) return;
    setReqError(null);
    const seenDates = new Set<string>();
    for (let i = 0; i < reqSlots.length; i++) {
      const s = reqSlots[i];
      if (!s.date) return setReqError(`Tanggal Sesi ${i + 1} wajib dipilih.`);
      if (seenDates.has(s.date)) {
        return setReqError(`Tanggal Sesi ${i + 1} (${formatDate(s.date)}) sama dengan sesi lain. Pilih hari yang berbeda.`);
      }
      seenDates.add(s.date);
      if (!s.startTime) return setReqError(`Jam mulai Sesi ${i + 1} wajib diisi.`);
      if (!s.locationId) return setReqError(`Lokasi kolam Sesi ${i + 1} wajib dipilih.`);
    }
    setReqSubmitting(true);
    try {
      const res = await fetch(`/api/portal/schedule-requests?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: currentStudent.id, slots: reqSlots }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mengirim pengajuan jadwal.");
      }
      setSubmittedReq(json.data);
      setReqOpen(false);
      await fetchOverview(true);
    } catch (err: any) {
      setReqError(err.message || "Terjadi kesalahan saat menyimpan pengajuan.");
    } finally {
      setReqSubmitting(false);
    }
  };

  const { guardian, students } = overview;
  const currentStudent = students.find((s) => s.id === activeStudentId) || students[0];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-12">
      <header className="bg-brand-900 text-white shadow-md">
        <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center font-black text-2xl text-brand-200 border border-white/20">
                BSC
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight">Bougenville Swimming Club</h1>
                <p className="text-xs text-brand-200">Parent Portal • Portal Resmi Orang Tua / Wali</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2"><button type="button" onClick={() => fetchOverview(true)} disabled={refreshing} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-60 text-white text-xs font-bold transition border border-white/20 shadow-sm" title={lastSyncedAt ? `Terakhir diperbarui pukul ${lastSyncedAt}` : "Muat ulang data terbaru"}><RefreshCcw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />{refreshing ? "Memuat..." : "Muat Ulang"}</button><a href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} (Wali Murid).`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
              data-testid="portal-admin-wa-button"
            >
              <Phone className="w-3.5 h-3.5" /> Hubungi Admin</a></div>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="text-brand-200 font-medium">Orang Tua / Wali:</p>
              <p className="text-sm font-bold text-white">{guardian.fullName}</p>
            </div>
            <div className="flex items-center gap-4 text-brand-200">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> WhatsApp: {guardian.phoneMasked}
              </span>
              <span>•</span>
              <span>{students.length} Anak Terdaftar</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 mt-6 space-y-6">
        {students.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {students.map((s) => {
              const active = s.id === currentStudent?.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveStudentId(s.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs whitespace-nowrap transition shadow-sm ${
                    active
                      ? "bg-brand-600 text-white shadow-brand-600/20"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                  data-testid={`student-pill-${s.id}`}
                >
                  <User className="w-3.5 h-3.5" />
                  {s.fullName}
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {s.remainingSessions} sesi
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {currentStudent && (
          <div className="space-y-6" data-testid="student-portal-detail">
            {/* Kartu Status Kuota & Level */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center font-black text-xl border border-brand-100">
                    <User className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-slate-900" data-testid="portal-student-name">
                      {currentStudent.fullName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Program: <strong className="text-slate-700">{currentStudent.program}</strong> • Level:{" "}
                      <strong className="text-slate-700">{currentStudent.level}</strong> • Status:{" "}
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                        {currentStudent.status}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center sm:text-right">
                  <p className="text-[11px] font-medium text-slate-500">Sisa Kuota Latihan</p>
                  <p
                    className={`text-2xl font-black ${
                      currentStudent.remainingSessions <= 0
                        ? "text-rose-600"
                        : currentStudent.remainingSessions === 1
                        ? "text-amber-600"
                        : "text-brand-600"
                    }`}
                    data-testid="portal-remaining-sessions"
                  >
                    {currentStudent.remainingSessions}{" "}
                    <span className="text-xs font-normal text-slate-500">sesi</span>
                  </p>
                </div>
              </div>

              {currentStudent.remainingSessions === 1 && (
                <div
                  className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900"
                  data-testid="portal-warning-1-session"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wide">
                        Perhatian: Sisa Kuota 1 Sesi
                      </h3>
                      <p className="text-xs text-amber-700 mt-0.5">
                        Sisa sesi latihan ananda tinggal 1 kali lagi. Segera lakukan perpanjangan paket agar
                        latihan tidak terputus.
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                      `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} ingin memperpanjang paket latihan untuk ananda ${currentStudent.fullName} yang tersisa 1 sesi terakhir.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 transition shadow-sm whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" /> Perpanjang Paket via WA
                  </a>
                </div>
              )}

              {currentStudent.remainingSessions <= 0 && (
                <div
                  className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-rose-900"
                  data-testid="portal-warning-0-session"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wide">
                        Kuota Latihan Habis (0 Sesi)
                      </h3>
                      <p className="text-xs text-rose-700 mt-0.5">
                        Sisa sesi latihan ananda sudah habis. Harap lakukan pendaftaran paket lanjutan agar
                        dapat mengikuti sesi latihan berikutnya.
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                      `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} ingin mendaftarkan paket lanjutan untuk ananda ${currentStudent.fullName} karena kuota sesi sudah habis (0 sesi).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition shadow-sm whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" /> Daftar Paket Lanjutan WA
                  </a>
                </div>
              )}
            </div>

            {/* Pengajuan Jadwal Mandiri & Status Pengajuan */}
            {currentStudent.remainingSessions > 0 && (
              <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-brand-600" /> Pengajuan Jadwal Latihan Mandiri
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tersedia <strong>{currentStudent.remainingSessions} sesi</strong> yang dapat dijadwalkan sekaligus di hari berbeda (durasi otomatis 60 menit/sesi).
                    </p>
                  </div>
                  {!reqOpen && (
                    <button
                      type="button"
                      onClick={openRequestForm}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs transition shadow-sm"
                    >
                      <Calendar className="w-3.5 h-3.5" /> Ajukan Jadwal ({currentStudent.remainingSessions} Sesi)
                    </button>
                  )}
                </div>

                {submittedReq && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs">
                        <p className="font-extrabold text-emerald-950">
                          Pengajuan {submittedReq.slots.length} Sesi Tersimpan (Menunggu Persetujuan Admin)
                        </p>
                        <p className="text-emerald-800">
                          Silakan kirim konfirmasi ke WhatsApp Admin agar jadwal segera disetujui dan masuk ke daftar absensi:
                        </p>
                      </div>
                    </div>
                    <a
                      href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                        `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} telah mengajukan jadwal latihan untuk ananda ${currentStudent.fullName} sebanyak ${submittedReq.slots.length} sesi:\n` +
                          submittedReq.slots
                            .map(
                              (sl, idx) =>
                                `${idx + 1}. ${formatDate(sl.date)} | Pukul ${sl.startTime} - ${sl.endTime} WIB | Kolam: ${sl.locationName}`
                            )
                            .join("\n") +
                          `\n\nMohon konfirmasi persetujuannya melalui Portal Admin. Terima kasih.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
                    >
                      <MessageCircle className="w-4 h-4" /> Kirim Konfirmasi Pengajuan ke WA Admin
                    </a>
                  </div>
                )}

                {reqOpen && (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800">
                        Slot Jadwal Diajukan ({reqSlots.length} dari maksimal {currentStudent.remainingSessions} sesi)
                      </span>
                      {reqSlots.length < currentStudent.remainingSessions && (
                        <button
                          type="button"
                          onClick={addRequestSlot}
                          className="text-xs font-bold text-brand-700 hover:underline"
                        >
                          + Tambah Sesi ({reqSlots.length + 1}/{currentStudent.remainingSessions})
                        </button>
                      )}
                    </div>

                    {reqError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                        {reqError}
                      </div>
                    )}

                    <div className="space-y-3">
                      {reqSlots.map((slot, idx) => {
                        const endPreview = addOneHour(slot.startTime);
                        return (
                          <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-extrabold text-brand-700">Sesi ke-{idx + 1}</span>
                              {reqSlots.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setReqSlots((prev) => prev.filter((_, i) => i !== idx))}
                                  className="text-[11px] font-bold text-rose-600 hover:underline"
                                >
                                  Hapus Sesi
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <label className="space-y-1 block">
                                <span className="font-bold text-slate-700">Tanggal Latihan *</span>
                                <input
                                  type="date"
                                  min={todayStrLocal()}
                                  value={slot.date}
                                  onChange={(e) =>
                                    setReqSlots((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, date: e.target.value } : item))
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium"
                                />
                                {slot.date && (
                                  <span className="block text-[11px] font-semibold text-brand-700">
                                    {formatDate(slot.date)}
                                  </span>
                                )}
                              </label>

                              <label className="space-y-1 block">
                                <span className="font-bold text-slate-700">Jam Mulai (Otomatis 1 Jam) *</span>
                                <input
                                  type="time"
                                  value={slot.startTime}
                                  onChange={(e) =>
                                    setReqSlots((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, startTime: e.target.value } : item))
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium"
                                />
                                {endPreview && (
                                  <span className="block text-[11px] font-semibold text-emerald-700">
                                    Selesai otomatis: {endPreview} WIB (60 menit)
                                  </span>
                                )}
                              </label>

                              <label className="space-y-1 block">
                                <span className="font-bold text-slate-700">Lokasi Kolam Renang *</span>
                                <select
                                  value={slot.locationId}
                                  onChange={(e) =>
                                    setReqSlots((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, locationId: e.target.value } : item))
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium"
                                >
                                  <option value="">-- Pilih Kolam --</option>
                                  {(overview.locations || []).map((loc) => (
                                    <option key={loc.id} value={loc.id}>
                                      {loc.name} {loc.city ? `(${loc.city})` : ""}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setReqOpen(false)}
                        disabled={reqSubmitting}
                        className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs hover:bg-slate-100"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={submitScheduleRequest}
                        disabled={reqSubmitting}
                        className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm disabled:opacity-60"
                      >
                        {reqSubmitting ? "Menyimpan..." : `Kirim Pengajuan (${reqSlots.length} Sesi)`}
                      </button>
                    </div>
                  </div>
                )}

                {(overview.scheduleRequests || []).filter((r) => r.studentId === currentStudent.id).length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <p className="text-xs font-extrabold text-slate-700">Status Pengajuan Jadwal Ananda:</p>
                    {(overview.scheduleRequests || [])
                      .filter((r) => r.studentId === currentStudent.id)
                      .slice(0, 3)
                      .map((req) => (
                        <div key={req.id} className="bg-slate-50 rounded-2xl border border-slate-200 p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{req.slots.length} Sesi Diajukan</span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                req.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : req.status === "rejected"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {req.status === "approved"
                                ? "Disetujui Admin"
                                : req.status === "rejected"
                                ? "Perlu Penyesuaian"
                                : "Menunggu Persetujuan Admin"}
                            </span>
                          </div>
                          <ul className="text-slate-600 space-y-0.5 pl-4 list-disc">
                            {req.slots.map((sl, i) => (
                              <li key={i}>
                                {formatDate(sl.date)} ({sl.startTime}-{sl.endTime}) - {sl.locationName}
                              </li>
                            ))}
                          </ul>
                          {req.status === "approved" && (
                            <p className="text-[11px] text-emerald-700 font-semibold">
                              Admin telah menyetujui jadwal latihan ini. Jangan lupa datang tepat waktu sesuai jadwal &amp; lokasi kolam.
                            </p>
                          )}
                          {req.adminNote && <p className="text-[11px] text-rose-700 font-medium">Catatan Admin: {req.adminNote}</p>}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Jadwal Latihan Mendatang */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-600" /> Jadwal Latihan Mendatang
                </h3>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                  {currentStudent.upcomingSessions.length} sesi
                </span>
              </div>

              {currentStudent.upcomingSessions.length === 0 ? (
                <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-3">
                  <Clock className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-slate-600">
                    Belum ada jadwal latihan mendatang untuk ananda.
                  </p>
                  <a
                    href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                      `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} ingin mengajukan jadwal latihan baru untuk ananda ${currentStudent.fullName}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs transition shadow-sm"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Ajukan Jadwal Latihan Baru WA
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentStudent.upcomingSessions.map((session) => {
                    const confirmMsg = `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} (wali dari ${currentStudent.fullName}) mengonfirmasi HADIR untuk sesi latihan "${session.title}" pada ${formatDate(session.date)} (${session.startTime} - ${session.endTime}) di ${session.locationName}. Terima kasih.`;
                    const rescheduleMsg = `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} (wali dari ${currentStudent.fullName}) ingin mengajukan RESCHEDULE untuk sesi latihan "${session.title}" pada ${formatDate(session.date)} (${session.startTime} - ${session.endTime}). Mohon info jadwal pengganti yang tersedia. Terima kasih.`;

                    return (
                      <div
                        key={session.id}
                        className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
                        data-testid={`upcoming-session-${session.id}`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-extrabold text-slate-900">{session.title}</h4>
                            <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-1">
                              <Calendar className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                              {formatDate(session.date)} ({session.startTime} - {session.endTime} WIB)
                            </p>
                          </div>
                          <div className="text-xs text-slate-500 space-y-0.5">
                            <p className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />{" "}
                              {session.locationName}
                            </p>
                            <p className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Pelatih:{" "}
                              {session.coachName}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/60">
                          <a
                            href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(confirmMsg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
                            data-testid={`confirm-wa-${session.id}`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Konfirmasi Hadir WA
                          </a>
                          <a
                            href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                              rescheduleMsg
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-sm"
                            data-testid={`reschedule-wa-${session.id}`}
                          >
                            <RefreshCcw className="w-3.5 h-3.5" /> Ajukan Reschedule WA
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Timeline Laporan Perkembangan Anak */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-600" /> Timeline Laporan Perkembangan Anak
              </h3>
              {currentStudent.progressReports.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl text-center">
                  Belum ada laporan perkembangan yang diunggah pelatih.
                </p>
              ) : (
                <div className="space-y-3" data-testid="progress-reports-timeline">
                  {currentStudent.progressReports.map((report) => (
                    <div
                      key={report.id}
                      onClick={() => window.open(`/rapor/${report.id}`, "_blank")}
                      className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2.5 cursor-pointer hover:border-brand-500 hover:bg-white transition shadow-sm group"
                      data-testid={`progress-report-card-${report.id}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-brand-700">
                          {formatDate(report.sessionDate || report.createdAt.slice(0, 10))}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-800 text-[11px] font-bold border border-brand-200">
                          {report.levelNote}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-slate-900 group-hover:text-brand-700 transition">
                        🎯 Fokus: {report.focusSkill}
                      </p>
                      {report.coachFeedback && (
                        <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                          <span className="font-bold text-slate-900">💬 Feedback Pelatih:</span> {report.coachFeedback}
                        </p>
                      )}
                      {report.parentSummary && (
                        <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                          <span className="font-bold text-slate-900">📝 Ringkasan Orang Tua:</span> {report.parentSummary}
                        </p>
                      )}
                      <div className="pt-2 flex items-center justify-between text-xs text-brand-600 font-bold">
                        <span className="text-[11px] text-slate-400">ID: {report.id}</span>
                        <span className="group-hover:translate-x-1 transition-transform">
                          Klik untuk membuka rapor resmi →
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Riwayat Absensi & Kuota */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-600" /> Riwayat Absensi & Kuota
              </h3>
              {currentStudent.recentAttendance.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl text-center">
                  Belum ada riwayat absensi tercatat.
                </p>
              ) : (
                <div className="space-y-2.5" data-testid="attendance-history-list">
                  {currentStudent.recentAttendance.map((att, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-50 rounded-2xl border border-slate-200 p-3 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{att.title}</p>
                        <p className="text-slate-500">
                          {formatDate(att.date)} {att.startTime && att.endTime ? `(${att.startTime} - ${att.endTime})` : ""}
                        </p>
                        {att.locationName && (
                          <p className="text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {att.locationName}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            att.status === "present" || att.status === "hadir"
                              ? "bg-emerald-100 text-emerald-800"
                              : att.status === "excused" || att.status === "izin"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {att.status === "present" || att.status === "hadir"
                            ? "Hadir"
                            : att.status === "excused" || att.status === "izin"
                            ? "Izin/Sakit"
                            : "Alpha"}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {att.sessionDeducted ? "Kuota terpotong (-1)" : "Kuota aman"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer Ringkas Khusus Portal */}
      <footer className="max-w-3xl mx-auto px-4 mt-10 pt-6 border-t border-slate-300 text-center text-xs text-slate-500 space-y-2">
        <p>© {new Date().getFullYear()} Bougenville Swimming Club. Hak Cipta Dilindungi Undang-Undang.</p>
        <p className="text-slate-600 font-medium flex flex-wrap justify-center items-center gap-3">
          <a href="mailto:bougenvillesc@gmail.com" className="hover:underline hover:text-brand-600 transition-colors">
            📧 Email: bougenvillesc@gmail.com
          </a>
          <span className="text-slate-300">•</span>
          <a href="https://www.instagram.com/bougenville.sc/" target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-brand-600 transition-colors">
            📸 Instagram: @bougenville.sc
          </a>
          <span className="text-slate-300">•</span>
          <a href="https://wa.me/6285135630305" target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-brand-600 transition-colors">
            💬 WhatsApp Admin: +62 851-3563-0305
          </a>
        </p>
      </footer>
    </div>
  );
}