"use client";
import { getAgeCategoryFromAge } from "@/lib/constants";

import Link from "next/link";

import { useEffect, useRef, useState } from "react";
import {
  Trash2,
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
  RefreshCw,
  ClipboardCheck,
  Award,
  FileText,
} from "lucide-react";
import type { ParentPortalOverview, ScheduleRequest } from "@/types/academy";
import { printProgressReportPdf, downloadProgressReportPdf } from "@/lib/progress-report-pdf";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import PortalGuardianInformation from "@/components/parent/PortalGuardianInformation";
import InformationSwipeBanner from "@/components/public/InformationSwipeBanner";

const ADMIN_WA = "6285135630305";

const ATTENDANCE_BADGE: Record<string, { label: string; cls: string }> = {
  present: { label: "Hadir", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  hadir: { label: "Hadir", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  excused: { label: "Izin / Sakit", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  izin: { label: "Izin / Sakit", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  absent: { label: "Alpha", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  alpha: { label: "Alpha", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

function isWithin24Hours(dateStr?: string, timeStr?: string, fallbackIso?: string): boolean {
  const now = Date.now();
  const limitMs = 24 * 60 * 60 * 1000;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const t = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : "23:59";
    const dt = new Date(`${dateStr}T${t}:00+07:00`).getTime();
    if (!Number.isNaN(dt)) return now - dt <= limitMs;
  }
  if (fallbackIso) {
    const created = new Date(fallbackIso).getTime();
    if (!Number.isNaN(created)) return now - created <= limitMs;
  }
  return true;
}

function addOneHour(timeStr: string): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + 60;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const SCHEDULE_CONFLICT_MESSAGE =
  "Jadwal bentrok pada tanggal dan jam tersebut karena sudah ada sesi latihan. Silakan cek kalender untuk memilih jam lain.";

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

function computeEndTime(start: string): string {
  const [hStr, mStr] = start.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return start;
  const total = (h * 60 + m + 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function formatJalurKelasDisplay(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "Belum Ditentukan";
  const lower = clean.toLowerCase();
  if (lower.includes("preschool") || lower.includes("adaptasi")) { return "Preschool (Adaptasi Air)"; }
  if (lower === "beginner" || lower === "dasar" || lower === "pemula") {
    return "Beginner";
  }
  if (lower === "intermediate" || lower === "menengah") {
    return "Intermediate";
  }
  if (
    lower === "advanced / achievement program" ||
    lower === "advanced / achievement" ||
    lower === "advanced" ||
    lower === "lanjutan" ||
    lower === "mahir"
  ) {
    return "Advanced / Achievement Program";
  }
  return clean;
}

export default function ParentPortalClient({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [overviewToken, setOverviewToken] = useState<string | null>(null);
  const overviewRequestVersion = useRef(0);
  const [dismissedSlots, setDismissedSlots] = useState<string[]>([]);
  const [respondingSessionId, setRespondingSessionId] = useState<string | null>(null);
  const [acceptedAdminSession, setAcceptedAdminSession] = useState<{ title: string; date: string; startTime: string; endTime: string; locationName: string; coachName: string } | null>(null);
  const [rescheduleModalSess, setRescheduleModalSess] = useState<{ id: string; title: string; date: string; startTime: string; endTime: string; locationName: string; coachName: string; isPendingAdmin?: boolean } | null>(null);
  const [rescheduleCategory, setRescheduleCategory] = useState<"Sakit" | "Izin Mendesak">("Sakit");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleAltDate, setRescheduleAltDate] = useState("");
  const [rescheduleAltTime, setRescheduleAltTime] = useState("16:00");
  const [rescheduleWaReady, setRescheduleWaReady] = useState<string | null>(null);

  const handleAdminSessionRespond = async (sess: { id: string; title: string; date: string; startTime: string; endTime: string; locationName: string; coachName: string }, action: "accept" | "reject", reason = "") => {
    setRespondingSessionId(sess.id);
    try {
      const res = await fetch(`/api/portal/sessions/${sess.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action, reason }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.error || "Gagal memproses persetujuan jadwal.");
        return;
      }
      if (action === "accept") {
        setAcceptedAdminSession(sess);
      }
      await fetchOverview(true);
    } catch {
      alert("Terjadi gangguan koneksi saat memproses jadwal.");
    } finally {
      setRespondingSessionId(null);
    }
  };

  useEffect(() => {
    setDismissedSlots([]);
    try {
      const saved = window.localStorage.getItem(`bsc_dismissed_slots_${token}`);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) {
        setDismissedSlots(parsed.filter((value): value is string => typeof value === "string"));
      }
    } catch {}
  }, [token]);

  const dismissSlotHistory = (reqId: string, slotIndex: number) => {
    const key = `${reqId}:${slotIndex}`;
    setDismissedSlots((prev) => {
      const next = prev.includes(key) ? prev : [...prev, key];
      try {
        window.localStorage.setItem(`bsc_dismissed_slots_${token}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<ParentPortalOverview | null>(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [reqOpen, setReqOpen] = useState(false);
  const [reqSlots, setReqSlots] = useState<Array<{ date: string; startTime: string; locationId: string; coachId?: string; coachName?: string }>>([]);
  const [reqCoachId, setReqCoachId] = useState<string>("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [portalNowMs, setPortalNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setPortalNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [portalInfoSummaries, setPortalInfoSummaries] = useState<Array<{ id?: string; title?: string; category?: string; publishDate?: string; expiresAt?: string | null }>>([]);
  useEffect(() => {
    let active = true;
    async function loadSummaries() {
      try {
        const res = await fetch("/api/portal/information", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.items)) {
          setPortalInfoSummaries(data.items);
        }
      } catch {}
    }
    loadSummaries();
    const timer = setInterval(loadSummaries, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState<string>(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  });
  const [reqError, setReqError] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<ScheduleRequest | null>(null);

  const fetchOverview = async (silent = false, requestVersion?: number) => {
    const version = requestVersion ?? ++overviewRequestVersion.current;
    const requestToken = token;
    if (silent) { setRefreshing(true); } else { setLoading(true); }
    setError(null);
    try {
      const res = await fetch(`/api/portal/overview?token=${encodeURIComponent(requestToken)}&_t=${Date.now()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memuat Portal Orang Tua.");
      }
      if (version !== overviewRequestVersion.current) return;
      setOverview(json.data);
      setOverviewToken(requestToken);
      setLastSyncedAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
      if (json.data?.students?.length > 0) {
        setActiveStudentId(json.data.students[0].id);
      } else {
        setActiveStudentId(null);
      }
    } catch (err: any) {
      if (version !== overviewRequestVersion.current) return;
      setError(err.message || "Terjadi kesalahan.");
    } finally {
      if (version === overviewRequestVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    const version = ++overviewRequestVersion.current;
    setOverview(null);
    setOverviewToken(null);
    setActiveStudentId(null);
    setAcceptedAdminSession(null);
    setRescheduleModalSess(null);
    setRescheduleWaReady(null);
    setSubmittedReq(null);
    setReqSlots([]);
    setReqOpen(false);
    setReqError(null);
    setRespondingSessionId(null);
    setError(null);
    if (token) {
      setLoading(true);
      fetchOverview(false, version);
      const onSync = () => { if (document.visibilityState === "visible") fetchOverview(true); };
      window.addEventListener("focus", onSync);
      document.addEventListener("visibilitychange", onSync);
      return () => {
        window.removeEventListener("focus", onSync);
        document.removeEventListener("visibilitychange", onSync);
        if (overviewRequestVersion.current === version) overviewRequestVersion.current++;
      };
    } else {
      setError("Token akses portal tidak ditemukan.");
      setLoading(false); setRefreshing(false);
    }
  }, [token]);

  if (loading || (!error && overviewToken !== token)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-600">
        <RefreshCcw className="w-8 h-8 animate-spin text-brand-600 mb-3" />
        <p className="text-sm font-medium">Memuat Portal Orang Tua Bougenville Swimming Club...</p>
      </div>
    );
  }

  if (error || !overview || overviewToken !== token) {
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
    if (!overview || !currentStudent) return;
    if (currentStudent.isArchivedCycle || currentStudent.activeInvoice?.isPaid === false) return;
    const defaultLoc =
      overview.locations.find(
        (l) => currentStudent.preferredPool && l.name.toLowerCase().includes(currentStudent.preferredPool.toLowerCase())
      )?.id ||
      overview.locations[0]?.id ||
      "";
    const defCoach = currentStudent.coachId || overview.coaches?.[0]?.id || "";
    const defCoachName = (overview.coaches || []).find((ch) => ch.id === defCoach)?.name || "";
    setReqCoachId(defCoach);
    setReqSlots([{ date: todayStrLocal(), startTime: "08:00", locationId: defaultLoc, coachId: defCoach, coachName: defCoachName }]);
    setReqError(null);
    setSubmittedReq(null);
    setReqOpen(true);
  };

  const addRequestSlot = () => {
    if (!overview || !currentStudent) return;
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
    const hasConflict = reqSlots.some((slot) => {
      const endTime = addOneHour(slot.startTime);
      return (overview?.clubCalendarSlots || []).some(
        (existing) =>
          existing.date === slot.date &&
          slot.startTime < existing.endTime &&
          endTime > existing.startTime
      );
    });
    if (hasConflict) return setReqError(SCHEDULE_CONFLICT_MESSAGE);
    setReqSubmitting(true);
    try {
      const res = await fetch(`/api/portal/schedule-requests?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: currentStudent.id, coachId: reqCoachId, coachName: (overview.coaches || []).find((ch) => ch.id === reqCoachId)?.name || "", slots: reqSlots.map((sl) => ({ ...sl, coachId: sl.coachId || reqCoachId, coachName: sl.coachName || (overview.coaches || []).find((ch) => ch.id === reqCoachId)?.name || "" })) }),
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
  const hasScheduleRequestConflict = reqSlots.some((slot) => {
    const endTime = addOneHour(slot.startTime);
    return overview.clubCalendarSlots.some(
      (existing) =>
        existing.date === slot.date &&
        slot.startTime < existing.endTime &&
        endTime > existing.startTime
    );
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-12">
      <div className="max-w-3xl mx-auto px-4 pt-4 sm:pt-5 pb-3">
        <div className="rounded-2xl shadow-md ring-1 ring-sky-200/80 bg-white/95 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
          <InformationSwipeBanner apiUrl="/api/portal/information" showAllLink={false} compact />
        </div>
      </div>
      <header className="bg-brand-900 text-white shadow-md">
        <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setCalendarOpen(true)}
                aria-label="Buka Kalender Jadwal"
                title="Buka Kalender Jadwal Bulanan & Tahunan"
                data-testid="portal-calendar-hamburger-btn"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-slate-200/90 hover:bg-slate-300 active:scale-95 text-slate-700 flex flex-col items-center justify-center gap-1.5 border border-slate-300/80 shadow-sm transition flex-shrink-0"
              >
                <span className="w-5 h-0.5 bg-slate-600 rounded-full" />
                <span className="w-5 h-0.5 bg-slate-600 rounded-full" />
                <span className="w-5 h-0.5 bg-slate-600 rounded-full" />
              </button>
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/10 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-lg sm:text-2xl text-brand-200 border border-white/20 flex-shrink-0">
                BSC
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black tracking-tight leading-snug">Bougenville Swimming Club</h1>
                <p className="text-[11px] sm:text-xs text-brand-200 leading-snug">Parent Portal • Portal Resmi Orang Tua / Wali</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => fetchOverview(true)}
                disabled={refreshing}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-60 text-white text-xs font-bold transition border border-white/20 shadow-sm"
                title={lastSyncedAt ? `Terakhir diperbarui pukul ${lastSyncedAt}` : "Muat ulang data terbaru"}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Memuat..." : "Muat Ulang"}
              </button>
              <a
                href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                  `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} (Wali Murid).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
                data-testid="portal-admin-wa-button"
              >
                <Phone className="w-3.5 h-3.5" /> Hubungi Admin
              </a>
            </div>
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

        {currentStudent && (() => {
          const allStudentReqs = (overview.scheduleRequests || []).filter((r) => r.studentId === currentStudent.id);
          const recentStudentReqs = allStudentReqs.filter((r) =>
            r.slots.some((sl) => isWithin24Hours(sl.date, sl.endTime, r.updatedAt || r.createdAt)) ||
            isWithin24Hours(undefined, undefined, r.createdAt)
          );
          let pendingSlotsCount = 0;
          allStudentReqs.forEach((r) => {
            r.slots.forEach((sl) => {
              if ((sl.status || r.status) === "pending") pendingSlotsCount++;
            });
          });
          const upcomingCount = currentStudent.upcomingSessions.length;
          const pendingGuardianCount = currentStudent.pendingGuardianSessions?.length ?? 0;
  const upcomingScheduledCount = currentStudent.upcomingSessions?.length ?? 0;
  const reservedSessionsCount = pendingSlotsCount + pendingGuardianCount + upcomingScheduledCount;
  const availableToBook = Math.max(0, currentStudent.remainingSessions - reservedSessionsCount);
          const isRegulerProgram = String(currentStudent.program || "").toLowerCase().includes("reguler");
  const archivedCycle = currentStudent.isArchivedCycle === true;
  const renewalPaymentPending = !archivedCycle && currentStudent.activeInvoice?.isPaid === false;
  const sessionsUsedThisCycle = Math.min(
    4,
    currentStudent.recentAttendance.filter((attendance) => attendance.sessionDeducted).length
  );
          const trulyExhausted = currentStudent.remainingSessions <= 0 && (isRegulerProgram ? true : pendingSlotsCount === 0) && upcomingCount === 0;

          return (
          <div className="space-y-6" data-testid="student-portal-detail">
            {archivedCycle && (
              <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-xs font-semibold text-slate-700" data-testid="portal-archived-cycle-notice">
                Tautan ini menampilkan arsip paket sebelumnya. Untuk informasi siklus dan pengajuan jadwal terbaru, gunakan link Portal Wali yang baru.
              </div>
            )}
            {/* Kartu Status Kuota & Level */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col gap-3.5 border-b border-slate-100 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center font-black text-xl border border-brand-100 flex-shrink-0">
                      <User className="w-6 h-6 sm:w-7 sm:h-7" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug" data-testid="portal-student-name">
                          {currentStudent.fullName}
                        </h2>
                        {(() => {
                          const rawStatus = String(currentStudent.status || "active").toLowerCase();
                          const statusLabel =
                            rawStatus === "active"
                              ? "Aktif"
                              : rawStatus === "inactive"
                              ? "Nonaktif"
                              : rawStatus === "graduated"
                              ? "Lulus"
                              : currentStudent.status || "Aktif";
                          const statusBadgeClass =
                            rawStatus === "inactive"
                              ? "bg-slate-100 text-slate-600 border-slate-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200";
                          return (
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadgeClass}`}>
                              {statusLabel}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 sm:p-3 flex sm:block items-center justify-between text-left sm:text-right flex-shrink-0">
                    <p className="text-[11px] font-medium text-slate-500">Sisa Kuota Paket</p>
                    <div>
                      <p
                        className={`text-xl sm:text-2xl font-black ${
                          trulyExhausted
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
                      <p className="text-[10px] font-semibold text-slate-500 mt-0.5" data-testid="portal-cycle-session-usage">
                        {sessionsUsedThisCycle}/4 pertemuan terpakai
                      </p>
                      {pendingSlotsCount > 0 && (
                        <p className="text-[11px] font-bold text-amber-700 mt-0.5">
                          {pendingSlotsCount} sesi menunggu persetujuan dari admin
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {(() => {
                  const stu = currentStudent as {
                    age?: number;
                    birthDate?: string;
                    ageCategory?: string;
                    program?: string;
                    level?: string;
                    status?: string;
                  };
                  let resolvedAge: number | null =
                    typeof stu.age === "number" && stu.age > 0 ? stu.age : null;
                  if (resolvedAge === null && stu.birthDate) {
                    const dob = new Date(stu.birthDate);
                    if (!Number.isNaN(dob.getTime())) {
                      const now = new Date();
                      let y = now.getFullYear() - dob.getFullYear();
                      const m = now.getMonth() - dob.getMonth();
                      if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) y--;
                      if (y >= 0) resolvedAge = y;
                    }
                  }
                  const resolvedCategory =
                    stu.ageCategory ||
                    (resolvedAge !== null ? getAgeCategoryFromAge(resolvedAge) : "-");
                  const resolvedProgram =
                    stu.program && !["Baby", "Kids", "Youth", "Adult"].includes(stu.program)
                      ? stu.program
                      : "Belum diatur";
                  const resolvedJalur =
                    !stu.level || stu.level.toLowerCase().includes("belum")
                      ? "Perlu asesmen pelatih"
                      : formatJalurKelasDisplay(stu.level);

                  return (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                      <div className="min-w-0 rounded-xl bg-slate-50 border border-slate-200/80 px-2 sm:px-3 py-2 text-center sm:text-left">
                        <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400">Kategori Usia</p>
                        <p className="text-[11px] sm:text-xs font-bold text-slate-800 mt-0.5 leading-snug">
                          {resolvedAge !== null
                            ? resolvedAge + " Tahun (" + resolvedCategory + ")"
                            : resolvedCategory}
                        </p>
                      </div>
                      <div className="min-w-0 rounded-xl bg-slate-50 border border-slate-200/80 px-2 sm:px-3 py-2 text-center sm:text-left">
                        <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400">Program / Paket</p>
                        <p className="text-[11px] sm:text-xs font-bold text-slate-800 mt-0.5 leading-snug">{resolvedProgram}</p>
                      </div>
                      <div className="min-w-0 rounded-xl bg-slate-50 border border-slate-200/80 px-2 sm:px-3 py-2 text-center sm:text-left">
                        <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400">Jalur Kelas</p>
                        <p className="text-[11px] sm:text-xs font-bold text-slate-800 mt-0.5 leading-snug">{resolvedJalur}</p>
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const inv = currentStudent.activeInvoice;
                  if (!inv) return null;
                  return (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Invoice Paket Aktif
                          </span>
                          <span className="font-mono text-[11px] font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-100">
                            {inv.invoiceNumber}
                          </span>
                          {inv.isPaid ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Lunas
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                              Menunggu Verifikasi Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {inv.programLabel} &bull;{" "}
                          <strong className="text-slate-900">
                            Rp {Number(inv.amount || 0).toLocaleString("id-ID")}
                          </strong>
                        </p>
                      </div>

                      {inv.isPaid ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => downloadInvoicePdf(inv)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition"
                            data-testid="portal-download-invoice-pdf"
                          >
                            <FileText className="w-3.5 h-3.5" /> Unduh Invoice PDF
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 shrink-0">
                          Invoice dapat diunduh setelah pembayaran diverifikasi admin
                        </span>
                      )}
                    </div>
                  );
                })()}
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
                        Sisa sesi latihan ananda tinggal 1 kali lagi. Segera lakukan perpanjangan paket agar latihan tidak terputus.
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

              {trulyExhausted && (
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
                        Sisa sesi latihan ananda sudah habis. Harap lakukan pendaftaran paket lanjutan agar dapat mengikuti sesi latihan berikutnya.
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

            {/* Pengajuan Jadwal Mandiri & Status Pengajuan (Hanya Paket Private) */}
            {!isRegulerProgram && (currentStudent.remainingSessions > 0 || recentStudentReqs.length > 0 || (currentStudent.pendingGuardianSessions?.length ?? 0) > 0 || renewalPaymentPending || archivedCycle) && (
              <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-brand-600" /> Pengajuan Jadwal Latihan
                    </h3>
                    {archivedCycle ? (
                      <p className="text-xs font-semibold text-slate-700 mt-1 rounded-xl border border-slate-200 bg-slate-100 p-3">
                        Riwayat pengajuan dan kuota di halaman ini hanya untuk paket sebelumnya. Pengajuan jadwal baru dinonaktifkan pada link arsip.
                      </p>
                    ) : renewalPaymentPending ? (
                      <p className="text-xs font-semibold text-amber-800 mt-1 rounded-xl border border-amber-200 bg-amber-50 p-3" data-testid="portal-renewal-payment-pending">
                        Paket baru Anda sedang menunggu verifikasi pembayaran oleh Admin. Pengajuan jadwal latihan akan otomatis terbuka setelah pembayaran dikonfirmasi Lunas.
                      </p>
                    ) : <p className="text-xs text-slate-500 mt-0.5">
                      {availableToBook > 0 ? (
                        <>
                          Tersedia <strong>{availableToBook} sesi</strong>{reservedSessionsCount > 0 ? ` dari ${currentStudent.remainingSessions} kuota paket (${reservedSessionsCount} sesi sudah terjadwal/diajukan)` : ` dari ${currentStudent.remainingSessions} kuota paket`} yang dapat dijadwalkan sekaligus atau satu per satu di hari berbeda (durasi otomatis 60 menit/sesi).
                        </>
                      ) : pendingSlotsCount > 0 ? (
                        <>
                          <strong>{pendingSlotsCount} dari {currentStudent.remainingSessions} sesi</strong> sudah diajukan dan sedang <strong>menunggu persetujuan Admin</strong>.
                        </>
                      ) : (
                        <>Seluruh kuota sesi ananda sudah terjadwal.</>
                      )}
                    </p>}
                  </div>
                  {!archivedCycle && !renewalPaymentPending && !reqOpen && availableToBook > 0 && (
                    <button
                      type="button"
                      onClick={openRequestForm}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs transition shadow-sm"
                    >
                      <Calendar className="w-3.5 h-3.5" /> Ajukan Jadwal ({availableToBook} Sesi)
                    </button>
                  )}
                </div>

                                {acceptedAdminSession && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-1 text-xs">
                          <p className="font-extrabold text-emerald-950">
                            Jadwal Latihan Berhasil Diterima &amp; Masuk ke Jadwal Mendatang!
                          </p>
                          <p className="text-emerald-800">
                            Silakan kirim pesan follow-up ke WhatsApp Admin/Pelatih bahwa Anda telah menyetujui jadwal latihan ini:
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAcceptedAdminSession(null)}
                        className="text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        Tutup
                      </button>
                    </div>
                    <a
                      href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                        `Halo Admin & Pelatih ${acceptedAdminSession.coachName} (Bougenville Swimming Club), saya Bapak/Ibu ${guardian.fullName} sudah memberikan jawaban *MENERIMA JADWAL* melalui Website Portal Wali atas pengajuan jadwal latihan dari Admin untuk ananda ${currentStudent.fullName}:\n- Sesi: ${acceptedAdminSession.title}\n- Hari/Tanggal: ${formatDate(acceptedAdminSession.date)}\n- Jam: ${acceptedAdminSession.startTime} - ${acceptedAdminSession.endTime} WIB\n- Lokasi Kolam: ${acceptedAdminSession.locationName}\n\nAnanda siap hadir tepat waktu. Terima kasih.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
                    >
                      <MessageCircle className="w-4 h-4" /> Kirim Konfirmasi Penerimaan ke WA Admin/Pelatih
                    </a>
                  </div>
                )}

                {(currentStudent.pendingGuardianSessions?.length ?? 0) > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-extrabold text-amber-900">
                      Jadwal Latihan Diajukan Admin (Menunggu Persetujuan Anda):
                    </p>
                    {currentStudent.pendingGuardianSessions!.map((sess) => (
                      <div key={sess.id} className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{sess.title}</span>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-bold">
                              Menunggu Persetujuan Orang Tua/Wali
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
                            <span className="flex items-center gap-1 font-semibold text-brand-700">
                              <Calendar className="w-3.5 h-3.5" /> {formatDate(sess.date)} ({sess.startTime} - {sess.endTime} WIB)
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-500" /> {sess.locationName}
                            </span>
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-slate-500" /> Pelatih {sess.coachName}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 pt-0.5">
                            Kuota 1 sesi ananda sementara dicadangkan. Klik <strong>Terima Jadwal</strong> jika sesuai, atau <strong>Tolak / Reschedule</strong> untuk memulihkan kuota dan memilih waktu lain.
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={respondingSessionId === sess.id}
                            onClick={() => handleAdminSessionRespond(sess, "accept")}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs transition shadow-sm"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {respondingSessionId === sess.id ? "Memproses..." : "Terima Jadwal"}
                          </button>
                          <button
                            type="button"
                            disabled={respondingSessionId === sess.id}
                            onClick={() => {
                              setRescheduleModalSess({ ...sess, isPendingAdmin: true });
                              setRescheduleCategory("Izin Mendesak");
                              setRescheduleReason("");
                              setRescheduleAltDate(sess.date);
                              setRescheduleAltTime(sess.startTime);
                              setRescheduleWaReady(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs transition"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Tolak / Ajukan Reschedule
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
{(() => {
                  const activePendingSlots = recentStudentReqs.flatMap((r) =>
                    r.slots
                      .map((sl, idx) => ({ sl, idx, st: sl.status || r.status }))
                      .filter((x) => x.st === "pending")
                  );
                  if (!submittedReq && activePendingSlots.length === 0) return null;
                  const displayCount = submittedReq ? submittedReq.slots.length : activePendingSlots.length;
                  const waSlots = submittedReq ? submittedReq.slots : activePendingSlots.map((x) => x.sl);
                  const waText =
                    `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} telah mengajukan jadwal latihan untuk ananda ${currentStudent.fullName} sebanyak ${waSlots.length} sesi:\n` +
                    waSlots
                      .map(
                        (sl, idx) =>
                          `${idx + 1}. ${formatDate(sl.date)} | Pukul ${sl.startTime} - ${sl.endTime} WIB | Kolam: ${sl.locationName}`
                      )
                      .join("\n") +
                    `\n\nMohon konfirmasi persetujuannya melalui Portal Admin. Terima kasih.`;

                  return (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-1 text-xs">
                          <p className="font-extrabold text-emerald-950">
                            Pengajuan {displayCount} Sesi Tersimpan (Menunggu Persetujuan Admin)
                          </p>
                          <p className="text-emerald-800">
                            Silakan kirim konfirmasi ke WhatsApp Admin agar jadwal segera disetujui dan masuk ke daftar absensi:
                          </p>
                        </div>
                      </div>
                      <a
                        href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
                      >
                        <MessageCircle className="w-4 h-4" /> Kirim Konfirmasi Pengajuan ke WA Admin
                      </a>
                    </div>
                  );
                })()}

                {reqOpen && !archivedCycle && !renewalPaymentPending && (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800">
                        Slot Jadwal Diajukan ({reqSlots.length} dari maksimal {availableToBook} sesi tersedia • sisa {Math.max(0, availableToBook - reqSlots.length)} sesi)
                      </span>
                      {reqSlots.length < availableToBook && (
                        <button
                          type="button"
                          onClick={addRequestSlot}
                          className="text-xs font-bold text-brand-700 hover:underline"
                        >
                          + Tambah Sesi ({reqSlots.length + 1}/{availableToBook})
                        </button>
                      )}
                    </div>

                    {reqError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                        {reqError}
                      </div>
                    )}
                    {(overview.coaches || []).length > 0 && (
                      <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Pelatih Latihan *</label>
                        <select
                          value={reqCoachId || overview.coaches?.[0]?.id || ""}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            const nextName = (overview.coaches || []).find((ch) => ch.id === nextId)?.name || "";
                            setReqCoachId(nextId);
                            setReqSlots((prev) => prev.map((item) => ({ ...item, coachId: nextId, coachName: nextName })));
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold"
                        >
                          {(overview.coaches || []).map((coach) => (
                            <option key={coach.id} value={coach.id}>{coach.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {hasScheduleRequestConflict && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                        {SCHEDULE_CONFLICT_MESSAGE}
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
                        disabled={reqSubmitting || hasScheduleRequestConflict}
                        className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm disabled:opacity-60"
                      >
                        {reqSubmitting ? "Menyimpan..." : `Kirim Pengajuan (${reqSlots.length} Sesi)`}
                      </button>
                    </div>
                  </div>
                )}

                {(() => {
                    const visibleReqs = recentStudentReqs
                      .map((req) => ({
                        ...req,
                        visibleSlots: req.slots
                          .map((sl, i) => ({ sl, i }))
                          .filter(({ i }) => !dismissedSlots.includes(`${req.id}:${i}`)),
                      }))
                      .filter((req) => req.visibleSlots.length > 0);

                    if (visibleReqs.length === 0) return null;

                    return (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-xs font-extrabold text-slate-700">Status Pengajuan Jadwal Ananda (Aktif 24 Jam):</p>
                        {visibleReqs.map((req) => (
                          <div key={req.id} className="bg-slate-50 rounded-2xl border border-slate-200 p-3 text-xs space-y-2">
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
                            <ul className="text-slate-700 space-y-1.5">
                              {req.visibleSlots.map(({ sl, i }) => {
                                const slotStatus = sl.status || req.status;
                                const slotNote = sl.adminNote || (slotStatus === "rejected" ? req.adminNote : "");
                                const canDismiss = slotStatus === "approved" || slotStatus === "rejected";
                                return (
                                  <li key={i} className="bg-white rounded-xl border border-slate-200/80 p-2.5 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="font-semibold">
                                        Sesi {i + 1}: {formatDate(sl.date)} ({sl.startTime}-{sl.endTime} WIB) - {sl.locationName}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            slotStatus === "approved"
                                              ? "bg-emerald-100 text-emerald-800"
                                              : slotStatus === "rejected"
                                              ? "bg-rose-100 text-rose-800"
                                              : "bg-amber-100 text-amber-800"
                                          }`}
                                        >
                                          {slotStatus === "approved"
                                            ? "Disetujui"
                                            : slotStatus === "rejected"
                                            ? "Ditolak"
                                            : "Menunggu Persetujuan"}
                                        </span>
                                        {canDismiss && (
                                          <button
                                            type="button"
                                            onClick={() => dismissSlotHistory(req.id, i)}
                                            title="Hapus riwayat sesi ini"
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition"
                                          >
                                            <Trash2 className="w-3 h-3" /> Hapus
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    {slotStatus === "approved" && (
                                      <p className="text-[11px] text-emerald-700 font-semibold">
                                        Admin telah menyetujui jadwal latihan ini. Jangan lupa datang tepat waktu sesuai jadwal &amp; lokasi kolam.
                                      </p>
                                    )}
                                    {slotStatus === "rejected" && (
                                      <p className="text-[11px] text-rose-700 font-medium">
                                        Alasan Admin: {slotNote || "Mohon ajukan ulang jadwal di hari/jam lain."} (Kuota sesi tetap tersedia untuk dijadwalkan ulang)
                                      </p>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Jadwal Latihan Mendatang */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-600" /> Jadwal Latihan Mendatang
                </h3>
                <span className="text-xs font-bold text-slate-500">{currentStudent.upcomingSessions.length} sesi</span>
              </div>

              {currentStudent.upcomingSessions.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <Clock className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">
                    {isRegulerProgram
                      ? "Jadwal latihan kelas Reguler akan ditetapkan langsung oleh Admin / Head Coach dan otomatis tampil di sini."
                      : pendingSlotsCount > 0
                      ? "Jadwal latihan akan otomatis muncul di sini setelah pengajuan disetujui Admin."
                      : "Belum ada jadwal latihan mendatang untuk ananda."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentStudent.upcomingSessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      data-testid={`portal-upcoming-${sess.id}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">{sess.title}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            {isRegulerProgram ? "Terjadwal oleh Admin" : "Disetujui Admin"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span className="flex items-center gap-1 font-medium text-brand-700">
                            <Calendar className="w-3.5 h-3.5" /> {formatDate(sess.date)} ({sess.startTime} - {sess.endTime} WIB)
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" /> {sess.locationName}
                          </span>
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-slate-400" /> Pelatih {sess.coachName}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                            `Halo Admin Bougenville Swimming Club, saya Bapak/Ibu ${guardian.fullName} mengonfirmasi kehadiran latihan untuk ananda ${currentStudent.fullName} pada ${formatDate(sess.date)} pukul ${sess.startTime}-${sess.endTime} WIB di ${sess.locationName}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Konfirmasi Hadir WA
                        </a>
                        {!isRegulerProgram && (
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleModalSess({ ...sess, isPendingAdmin: false });
                              setRescheduleCategory("Sakit");
                              setRescheduleReason("");
                              setRescheduleAltDate(sess.date);
                              setRescheduleAltTime(sess.startTime);
                              setRescheduleWaReady(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs transition"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Ajukan Reschedule (Sakit/Izin)
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Riwayat Absensi & Pemotongan Kuota */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-teal-600" /> Riwayat Absensi &amp; Kuota
                </h3>
                <span className="text-xs font-bold text-slate-500">{currentStudent.recentAttendance.length} catatan</span>
              </div>

              {currentStudent.recentAttendance.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  Belum ada riwayat absensi pada siklus paket ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {currentStudent.recentAttendance.map((att) => {
                    const badge = ATTENDANCE_BADGE[att.status] || ATTENDANCE_BADGE.present;
                    return (
                      <div
                        key={att.sessionId}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        data-testid={`portal-attendance-${att.sessionId}`}
                      >
                                                <div className="space-y-1">
                          <p className="text-xs font-bold text-slate-900">🏊‍♂️ {att.title}</p>
                          <p className="text-[11px] text-slate-500">
                            📅 {formatDate(att.date)} • ⏰ {att.startTime}-{att.endTime} • 📍 {att.locationName}
                          </p>
                          {(att as { coachName?: string }).coachName && (
                            <p className="text-[11px] font-medium text-slate-600">
                              🏅 Pelatih {(att as { coachName?: string }).coachName}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {att.sessionDeducted ? "(-1 kuota)" : "(kuota tetap)"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Timeline Laporan Perkembangan */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" /> Timeline Laporan Perkembangan Anak
                </h3>
                <span className="text-xs font-bold text-slate-500">{currentStudent.progressReports.length} rapor</span>
              </div>

              {currentStudent.progressReports.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  Belum ada laporan perkembangan yang diunggah pelatih.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentStudent.progressReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-2.5 bg-gradient-to-br from-white to-slate-50"
                      data-testid={`portal-report-${rep.id}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div>
                          <span className="text-[11px] font-bold text-brand-700 uppercase tracking-wide">
                            {formatDate(rep.sessionDate)}
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900">{rep.focusSkill}</h4>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            Jalur Kelas: {formatJalurKelasDisplay(rep.levelNote)}
                          </span>
                          <Link
                            href={`/rapor/${rep.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-600 text-white text-[11px] font-bold hover:bg-brand-700 transition"
                            data-testid={`portal-report-pdf-${rep.id}`}
                          >
                            <FileText className="w-3.5 h-3.5" /> Rapor PDF
                          </Link>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{rep.parentSummary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          );
        })()}
      </main>

      {rescheduleModalSess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-xl space-y-4">
            <div className="space-y-1">
              <h4 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                {rescheduleModalSess.isPendingAdmin
                  ? "Tolak & Ajukan Jadwal Pengganti ke Admin"
                  : "Pengajuan Reschedule Jadwal Latihan"}
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Jadwal Semula: <strong>{rescheduleModalSess.title}</strong> — {formatDate(rescheduleModalSess.date)} ({rescheduleModalSess.startTime}-{rescheduleModalSess.endTime} WIB)
              </p>
            </div>

            {!rescheduleWaReady ? (
              <div className="space-y-3.5 text-xs">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Kategori Alasan</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Sakit", "Izin Mendesak"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setRescheduleCategory(cat)}
                        className={`py-2.5 px-3 rounded-xl border font-bold transition ${
                          rescheduleCategory === cat
                            ? "bg-brand-600 text-white border-brand-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Alasan Konkret (Terkirim Langsung ke Portal Admin)
                  </label>
                  <textarea
                    rows={3}
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder={
                      rescheduleCategory === "Sakit"
                        ? "Contoh: Ananda demam tinggi sejak tadi malam sehingga belum bisa latihan."
                        : "Contoh: Bentrok dengan agenda keluarga/sekolah pada jam tersebut."
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="space-y-2.5 rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="font-extrabold text-slate-800">Usulan Jadwal Pengganti (Hari, Tanggal &amp; Jam)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block font-bold text-slate-600">Hari &amp; Tanggal Pengganti</label>
                      <input
                        type="date"
                        value={rescheduleAltDate}
                        onChange={(e) => setRescheduleAltDate(e.target.value)}
                        className="w-full min-h-[42px] appearance-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-bold text-slate-600">Jam Mulai (60 Menit)</label>
                      <input
                        type="time"
                        value={rescheduleAltTime}
                        onChange={(e) => setRescheduleAltTime(e.target.value)}
                        className="w-full min-h-[42px] appearance-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  {rescheduleAltDate && rescheduleAltTime && (
                    <p className="text-[11px] font-semibold text-brand-700 leading-relaxed pt-0.5">
                      Usulan: {formatDate(rescheduleAltDate)} • Pukul {rescheduleAltTime} - {computeEndTime(rescheduleAltTime)} WIB
                      <span className="block text-slate-500 font-normal">
                        Otomatis masuk ke daftar Pengajuan Jadwal Latihan (Menunggu Persetujuan Admin).
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRescheduleModalSess(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={
                      rescheduleReason.trim().length < 5 ||
                      !rescheduleAltDate ||
                      !rescheduleAltTime ||
                      respondingSessionId === rescheduleModalSess.id
                    }
                    onClick={async () => {
                      const altEndTime = computeEndTime(rescheduleAltTime);
                      const altDayDateLabel = formatDate(rescheduleAltDate);
                      const cleanReason = `[${rescheduleCategory}] ${rescheduleReason.trim()}`;

                      setRespondingSessionId(rescheduleModalSess.id);
                      try {
                        const res = await fetch(`/api/portal/sessions/${rescheduleModalSess.id}/respond`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            token,
                            action: "reject",
                            reason: cleanReason,
                            proposedSchedule: {
                              dayDateLabel: altDayDateLabel,
                              date: rescheduleAltDate,
                              startTime: rescheduleAltTime,
                              endTime: altEndTime,
                            },
                          }),
                        });
                        const json = await res.json();
                        if (!res.ok || !json.success) {
                          alert(json.error || "Gagal menyimpan jawaban reschedule ke website admin.");
                          return;
                        }
                        await fetchOverview(true);
                        const waMsg =
                          `Halo Admin & Pelatih ${rescheduleModalSess.coachName} (Bougenville Swimming Club), saya Bapak/Ibu ${guardian.fullName} sudah mengirimkan jawaban *TIDAK / PENGAJUAN RESCHEDULE* melalui Website Portal Wali atas jadwal latihan ananda ${currentStudent.fullName}:\n` +
                          `- Jadwal Semula: ${formatDate(rescheduleModalSess.date)} (${rescheduleModalSess.startTime}-${rescheduleModalSess.endTime} WIB) di ${rescheduleModalSess.locationName}\n` +
                          `- Kategori & Alasan: [${rescheduleCategory}] ${rescheduleReason.trim()}\n` +
                          `- Usulan Jadwal Pengganti: ${altDayDateLabel}, Pukul ${rescheduleAltTime} - ${altEndTime} WIB\n\n` +
                          `Detail alasan dan usulan jadwal pengganti sudah tercatat otomatis di Portal Admin dan kuota sesi ananda telah dipulihkan. Mohon konfirmasinya. Terima kasih.`;
                        setRescheduleWaReady(waMsg);
                      } catch {
                        alert("Terjadi gangguan koneksi saat menyimpan jawaban.");
                      } finally {
                        setRespondingSessionId(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold shadow-sm"
                  >
                    {respondingSessionId === rescheduleModalSess.id ? "Menyimpan ke Admin..." : "Kirim Jawaban ke Website Admin"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
                  <p className="font-extrabold">
                    Jawaban &amp; Usulan Reschedule Tersimpan di Website Admin!
                  </p>
                  <p className="text-emerald-800">
                    Alasan ({rescheduleCategory}) beserta usulan hari, tanggal, dan jam pengganti sudah sinkron ke Portal Admin &amp; kuota sesi ananda telah pulih. Silakan lanjutkan follow-up ke WhatsApp Admin:
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRescheduleModalSess(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
                  >
                    Tutup
                  </button>
                  <a
                    href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(rescheduleWaReady)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" /> Follow Up ke WhatsApp Admin
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
        {calendarOpen && currentStudent && (() => {
          const monthNames = [
            "Januari", "Februari", "Maret", "April", "Mei", "Juni",
            "Juli", "Agustus", "September", "Oktober", "November", "Desember",
          ];
          const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

          type CalHolidayInfo = {
            kind: "Nasional" | "Internasional";
            title: string;
            reason: string;
            isRedDate: boolean;
          };

          const fixedHolidays: Record<string, CalHolidayInfo> = {
            "01-01": {
              kind: "Nasional",
              title: "Tahun Baru Masehi / Tahun Baru Internasional",
              reason: "Hari libur nasional dan peringatan pergantian tahun kalender Masehi secara global.",
              isRedDate: true,
            },
            "02-04": {
              kind: "Internasional",
              title: "Hari Kanker Sedunia",
              reason: "Peringatan kesehatan global untuk edukasi pencegahan dan deteksi dini kanker.",
              isRedDate: false,
            },
            "03-08": {
              kind: "Internasional",
              title: "Hari Perempuan Internasional",
              reason: "Peringatan internasional atas peran, kesetaraan, dan pencapaian perempuan di berbagai bidang.",
              isRedDate: false,
            },
            "04-07": {
              kind: "Internasional",
              title: "Hari Kesehatan Sedunia",
              reason: "Peringatan WHO untuk kesadaran kesehatan masyarakat dan gaya hidup sehat.",
              isRedDate: false,
            },
            "04-22": {
              kind: "Internasional",
              title: "Hari Bumi Internasional",
              reason: "Peringatan global untuk pelestarian lingkungan, iklim, dan keberlanjutan bumi.",
              isRedDate: false,
            },
            "05-01": {
              kind: "Nasional",
              title: "Hari Buruh Internasional (May Day)",
              reason: "Hari libur nasional sekaligus peringatan solidaritas pekerja dan buruh di berbagai negara.",
              isRedDate: true,
            },
            "06-01": {
              kind: "Nasional",
              title: "Hari Lahir Pancasila",
              reason: "Hari libur nasional memperingati rumusan dasar negara Indonesia, Pancasila.",
              isRedDate: true,
            },
            "08-17": {
              kind: "Nasional",
              title: "Hari Kemerdekaan Republik Indonesia",
              reason: "Hari libur nasional memperingati Proklamasi Kemerdekaan Indonesia 17 Agustus 1945.",
              isRedDate: true,
            },
            "11-20": {
              kind: "Internasional",
              title: "Hari Anak Sedunia",
              reason: "Peringatan internasional untuk perlindungan, kesejahteraan, dan hak-hak anak.",
              isRedDate: false,
            },
            "12-25": {
              kind: "Nasional",
              title: "Hari Raya Natal",
              reason: "Hari libur nasional keagamaan memperingati kelahiran Yesus Kristus.",
              isRedDate: true,
            },
          };

          const datedHolidays: Record<string, CalHolidayInfo> = {
            "2026-01-16": {
              kind: "Nasional",
              title: "Isra Mikraj Nabi Muhammad SAW",
              reason: "Hari libur nasional keagamaan Islam pada kalender 2026.",
              isRedDate: true,
            },
            "2026-02-17": {
              kind: "Nasional",
              title: "Tahun Baru Imlek 2577 Kongzili",
              reason: "Hari libur nasional perayaan Tahun Baru Imlek pada kalender 2026.",
              isRedDate: true,
            },
            "2026-03-19": {
              kind: "Nasional",
              title: "Hari Suci Nyepi Tahun Baru Saka 1948",
              reason: "Hari libur nasional keagamaan Hindu untuk penyucian dan ketenangan batin.",
              isRedDate: true,
            },
            "2026-03-20": {
              kind: "Nasional",
              title: "Idulfitri 1447 Hijriah (Hari ke-1)",
              reason: "Hari libur nasional keagamaan Islam merayakan Idulfitri 1447 H.",
              isRedDate: true,
            },
            "2026-03-21": {
              kind: "Nasional",
              title: "Idulfitri 1447 Hijriah (Hari ke-2)",
              reason: "Hari libur nasional keagamaan Islam lanjutan perayaan Idulfitri 1447 H.",
              isRedDate: true,
            },
            "2026-04-03": {
              kind: "Nasional",
              title: "Wafat Yesus Kristus",
              reason: "Hari libur nasional keagamaan Kristiani pada kalender 2026.",
              isRedDate: true,
            },
            "2026-05-14": {
              kind: "Nasional",
              title: "Kenaikan Yesus Kristus",
              reason: "Hari libur nasional keagamaan Kristiani pada kalender 2026.",
              isRedDate: true,
            },
            "2026-05-27": {
              kind: "Nasional",
              title: "Iduladha 1447 Hijriah",
              reason: "Hari libur nasional keagamaan Islam memperingati Hari Raya Iduladha 1447 H.",
              isRedDate: true,
            },
            "2026-05-31": {
              kind: "Nasional",
              title: "Hari Raya Waisak 2570 BE",
              reason: "Hari libur nasional keagamaan Buddha pada kalender 2026.",
              isRedDate: true,
            },
            "2026-06-16": {
              kind: "Nasional",
              title: "Tahun Baru Islam 1448 Hijriah",
              reason: "Hari libur nasional keagamaan Islam menandai awal tahun 1448 H.",
              isRedDate: true,
            },
            "2026-08-25": {
              kind: "Nasional",
              title: "Maulid Nabi Muhammad SAW 1448 H",
              reason: "Hari libur nasional keagamaan Islam memperingati kelahiran Nabi Muhammad SAW.",
              isRedDate: true,
            },
            "2027-01-01": {
              kind: "Nasional",
              title: "Tahun Baru 2027 Masehi",
              reason: "Hari libur nasional memperingati awal tahun kalender Masehi 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-01-05": {
              kind: "Nasional",
              title: "Isra Mikraj Nabi Muhammad SAW",
              reason: "Hari libur nasional keagamaan Islam pada kalender 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-02-05": {
              kind: "Nasional",
              title: "Cuti Bersama Tahun Baru Imlek 2578 Kongzili",
              reason: "Cuti bersama nasional menjelang Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-02-06": {
              kind: "Nasional",
              title: "Tahun Baru Imlek 2578 Kongzili",
              reason: "Hari libur nasional perayaan Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-08": {
              kind: "Nasional",
              title: "Hari Suci Nyepi (Tahun Baru Saka 1949)",
              reason: "Hari libur nasional keagamaan Hindu memperingati Tahun Baru Saka 1949 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-09": {
              kind: "Nasional",
              title: "Cuti Bersama Idulfitri 1448 Hijriah",
              reason: "Cuti bersama nasional rangkaian perayaan Idulfitri 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-10": {
              kind: "Nasional",
              title: "Idulfitri 1448 Hijriah (Hari ke-1)",
              reason: "Hari libur nasional keagamaan Islam merayakan Idulfitri 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-11": {
              kind: "Nasional",
              title: "Idulfitri 1448 Hijriah (Hari ke-2)",
              reason: "Hari libur nasional keagamaan Islam lanjutan Idulfitri 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-12": {
              kind: "Nasional",
              title: "Cuti Bersama Idulfitri 1448 Hijriah",
              reason: "Cuti bersama nasional lanjutan rangkaian Idulfitri 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-15": {
              kind: "Nasional",
              title: "Cuti Bersama Idulfitri 1448 Hijriah",
              reason: "Cuti bersama nasional penutup rangkaian Idulfitri 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-25": {
              kind: "Nasional",
              title: "Cuti Bersama Wafat Yesus Kristus",
              reason: "Cuti bersama nasional menjelang Wafat Yesus Kristus (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-26": {
              kind: "Nasional",
              title: "Wafat Yesus Kristus",
              reason: "Hari libur nasional keagamaan Kristiani pada kalender 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-03-28": {
              kind: "Nasional",
              title: "Hari Kebangkitan Yesus Kristus (Paskah)",
              reason: "Hari libur nasional keagamaan Kristiani memperingati Paskah 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-01": {
              kind: "Nasional",
              title: "Hari Buruh Internasional",
              reason: "Hari libur nasional sekaligus peringatan Hari Buruh Internasional 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-06": {
              kind: "Nasional",
              title: "Kenaikan Yesus Kristus",
              reason: "Hari libur nasional keagamaan Kristiani pada kalender 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-17": {
              kind: "Nasional",
              title: "Iduladha 1448 Hijriah",
              reason: "Hari libur nasional keagamaan Islam memperingati Iduladha 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-18": {
              kind: "Nasional",
              title: "Cuti Bersama Iduladha 1448 Hijriah",
              reason: "Cuti bersama nasional rangkaian perayaan Iduladha 1448 Hijriah (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-19": {
              kind: "Nasional",
              title: "Cuti Bersama Hari Raya Waisak 2571 BE",
              reason: "Cuti bersama nasional menjelang Hari Raya Waisak 2571 BE (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-05-20": {
              kind: "Nasional",
              title: "Hari Raya Waisak 2571 BE",
              reason: "Hari libur nasional keagamaan Buddha memperingati Waisak 2571 BE (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-06-01": {
              kind: "Nasional",
              title: "Hari Lahir Pancasila",
              reason: "Hari libur nasional memperingati Hari Lahir Pancasila 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-06-06": {
              kind: "Nasional",
              title: "1 Muharam Tahun Baru Islam 1449 Hijriah",
              reason: "Hari libur nasional keagamaan Islam menandai Tahun Baru Islam 1449 H (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-08-15": {
              kind: "Nasional",
              title: "Maulid Nabi Muhammad SAW",
              reason: "Hari libur nasional keagamaan Islam memperingati Maulid Nabi Muhammad SAW 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-08-17": {
              kind: "Nasional",
              title: "Proklamasi Kemerdekaan",
              reason: "Hari libur nasional memperingati Proklamasi Kemerdekaan Republik Indonesia ke-82 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-12-24": {
              kind: "Nasional",
              title: "Cuti Bersama Kelahiran Yesus Kristus (Natal)",
              reason: "Cuti bersama nasional menjelang Kelahiran Yesus Kristus / Natal 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-12-25": {
              kind: "Nasional",
              title: "Kelahiran Yesus Kristus (Natal)",
              reason: "Hari libur nasional keagamaan Kristiani memperingati Hari Natal 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
            "2027-12-26": {
              kind: "Nasional",
              title: "Isra Mikraj Nabi Muhammad SAW",
              reason: "Hari libur nasional keagamaan Islam pada akhir kalender 2027 (SKB 3 Menteri).",
              isRedDate: true,
            },
          };

          const getCalendarDayInfo = (isoDate: string): CalHolidayInfo | null => {
            if (datedHolidays[isoDate]) return datedHolidays[isoDate];
            const mmdd = isoDate.slice(5);
            if (fixedHolidays[mmdd]) return fixedHolidays[mmdd];
            return null;
          };
          const byDateMap = new Map<string, typeof overview.clubCalendarSlots>();
          for (const slot of overview.clubCalendarSlots) {
            const arr = byDateMap.get(slot.date) || [];
            arr.push(slot);
            byDateMap.set(slot.date, arr);
          }

          const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
          const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
          const cells: Array<{ day: number | null; isoDate?: string }> = [];
          for (let b = 0; b < firstDayOfMonth; b++) cells.push({ day: null });
          for (let d = 1; d <= daysInMonth; d++) {
            const mm = String(calMonth + 1).padStart(2, "0");
            const dd = String(d).padStart(2, "0");
            cells.push({ day: d, isoDate: `${calYear}-${mm}-${dd}` });
          }

          const now = new Date();
          const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          const selectedSessions = byDateMap.get(selectedCalDate) || [];
          const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-`;
          const monthGreenDatesCount = Array.from(byDateMap.entries()).filter(
            ([date, slots]) => date.startsWith(monthPrefix) && slots.some((slot) => slot.isOwnStudent)
          ).length;
          const monthOccupiedDatesCount = Array.from(byDateMap.entries()).filter(
            ([date, slots]) => date.startsWith(monthPrefix) && slots.every((slot) => !slot.isOwnStudent)
          ).length;

          const shiftMonth = (delta: number) => {
            const target = new Date(calYear, calMonth + delta, 1);
            setCalYear(target.getFullYear());
            setCalMonth(target.getMonth());
          };

          const yearOptions: number[] = [];
          for (let y = now.getFullYear() - 2; y <= now.getFullYear() + 3; y++) {
            yearOptions.push(y);
          }

          return (
            <div
              className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
              data-testid="portal-calendar-modal"
            >
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in">
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Kalender Jadwal Sinkron Admin
                    </p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      {monthNames[calMonth]} {calYear} • {currentStudent.fullName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition"
                  >
                    Tutup
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                      >
                        &lt; Bulan Lalu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCalYear(now.getFullYear());
                          setCalMonth(now.getMonth());
                          setSelectedCalDate(todayIso);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold"
                      >
                        Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                      >
                        Bulan Depan &gt;
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={calMonth}
                        onChange={(e) => setCalMonth(Number(e.target.value))}
                        aria-label="Pilih Bulan"
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                      >
                        {monthNames.map((mName, idx) => (
                          <option key={mName} value={idx}>{mName}</option>
                        ))}
                      </select>
                      <select
                        value={calYear}
                        onChange={(e) => setCalYear(Number(e.target.value))}
                        aria-label="Pilih Tahun"
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                      >
                        {yearOptions.map((yr) => (
                          <option key={yr} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200/80">
                    <div className="flex flex-wrap items-center gap-3 font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-emerald-800">
                        <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                        Hijau = Jadwal ananda ({monthGreenDatesCount} hari)
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-amber-800">
                        <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
                        Kuning = Slot terisi ({monthOccupiedDatesCount} hari)
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-rose-700">
                        <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
                        Merah = Libur Nasional / Cuti Bersama
                      </span>
                    </div>
                    <span className="text-slate-500">
                      Menunggu persetujuan tidak masuk kalender
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {dayNames.map((dName) => (
                      <div key={dName} className="text-[11px] font-bold text-slate-400 py-1">
                        {dName}
                      </div>
                    ))}
                    {cells.map((c, idx) => {
                      if (!c.day || !c.isoDate) {
                        return <div key={`empty-${idx}`} className="h-10 rounded-xl bg-transparent" />;
                      }
                      const daySlots = byDateMap.get(c.isoDate) || [];
                      const hasGreen = daySlots.some((slot) => slot.isOwnStudent);
                      const hasOccupied = daySlots.length > 0 && !hasGreen;
                      const dayInfo = getCalendarDayInfo(c.isoDate);
                      const isRed = !hasGreen && !hasOccupied && Boolean(dayInfo?.isRedDate);
                      const isIntlOnly = !hasGreen && !hasOccupied && Boolean(dayInfo && !dayInfo.isRedDate);
                      const isSelected = selectedCalDate === c.isoDate;
                      const isToday = todayIso === c.isoDate;
                      return (
                        <button
                          key={c.isoDate}
                          type="button"
                          onClick={() => setSelectedCalDate(c.isoDate!)}
                          title={dayInfo ? `${dayInfo.kind}: ${dayInfo.title}` : undefined}
                          className={`h-10 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition border ${
                            hasGreen
                              ? isSelected
                                ? "bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-300 shadow-sm"
                                : "bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                              : isRed
                              ? isSelected
                                ? "bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300 shadow-sm"
                                : "bg-rose-500 hover:bg-rose-600 text-white border-rose-600 shadow-2xs"
                                : hasOccupied
                                ? isSelected
                                  ? "bg-amber-500 text-white border-amber-600 ring-2 ring-amber-300 shadow-sm"
                                  : "bg-amber-400 hover:bg-amber-500 text-amber-950 border-amber-500 shadow-2xs"
                              : isIntlOnly
                              ? isSelected
                                ? "bg-amber-100 text-amber-950 border-amber-500 ring-2 ring-amber-200"
                                : "bg-amber-50/90 hover:bg-amber-100 text-amber-900 border-amber-300"
                              : isSelected
                              ? "bg-brand-50 text-brand-800 border-brand-400"
                              : isToday
                              ? "bg-slate-100 text-slate-900 border-slate-400"
                              : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200/80"
                          }`}
                        >
                          <span>{c.day}</span>
                          {(hasGreen || hasOccupied || isRed || isIntlOnly) && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                                hasGreen
                                  ? isSelected ? "bg-white" : "bg-emerald-100"
                                  : hasOccupied
                                  ? isSelected ? "bg-white" : "bg-amber-900"
                                  : isRed
                                  ? isSelected ? "bg-white" : "bg-rose-100"
                                  : "bg-amber-500"
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-slate-800">
                        Detail Tanggal: {selectedCalDate}
                      </p>
                      <span className="text-[11px] font-bold text-slate-500">
                        {selectedSessions.length} jadwal tersinkron
                      </span>
                    </div>
                    {(() => {
                      const activeDayInfo = getCalendarDayInfo(selectedCalDate);
                      if (!activeDayInfo) return null;
                      return (
                        <div
                          className={`rounded-xl border px-3 py-2 text-xs space-y-0.5 ${
                            activeDayInfo.isRedDate
                              ? "bg-rose-50 border-rose-200 text-rose-950"
                              : "bg-amber-50 border-amber-200 text-amber-950"
                          }`}
                          data-testid="calendar-holiday-detail"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold">{activeDayInfo.title}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                activeDayInfo.isRedDate
                                  ? "bg-rose-200/80 text-rose-900"
                                  : "bg-amber-200/80 text-amber-900"
                              }`}
                            >
                              {activeDayInfo.isRedDate ? `Tanggal Merah • ${activeDayInfo.kind}` : `Peringatan ${activeDayInfo.kind}`}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed opacity-90">
                            <strong>Penjelasan:</strong> {activeDayInfo.reason}
                          </p>
      <section className="mt-8 space-y-3">
        <h2 className="text-lg font-semibold">Informasi & Edaran Wali Murid</h2>
        <PortalGuardianInformation />
      </section>
                        </div>
                      );
                    })()}
                    {selectedSessions.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Tidak ada sesi latihan klub pada tanggal ini.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {selectedSessions.map((slot) => (
                          <li
                            key={slot.id}
                            className={`rounded-xl px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 border ${
                              slot.isOwnStudent
                                ? "bg-emerald-50/90 border-emerald-200 text-emerald-950"
                                : "bg-amber-50/90 border-amber-200 text-amber-950"
                            }`}
                          >
                            {slot.isOwnStudent ? (
                              <div>
                                <span className="font-bold">{slot.studentNames.join(", ")}</span>
                                {slot.program && <span className="text-emerald-800"> • {slot.program}</span>}
                                {slot.locationName && <span className="text-emerald-800"> • {slot.locationName}</span>}
                              </div>
                            ) : (
                              <span className="font-bold">Slot Terisi</span>
                            )}
                            <span className={`text-[11px] font-bold ${slot.isOwnStudent ? "text-emerald-700" : "text-amber-800"}`}>
                              {slot.startTime} - {slot.endTime}
                              {slot.isOwnStudent
                                ? ` • ${slot.status === "pending_guardian" ? "Menunggu Persetujuan Wali" : "Terjadwal"}`
                                : ` • Slot Terisi${slot.coachName ? ` (${slot.coachName})` : ""}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}