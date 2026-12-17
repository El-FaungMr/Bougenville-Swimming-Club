"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Logo from "@/components/Logo";
import { RegistrationRecord, RegistrationStatus } from "@/lib/types";
import type { ConvertRegistrationResult, ProgressReport } from "@/types/academy";
import { useAdminSession } from "@/components/admin/useAdminSession";
import { useAcademyData, useAdminRequest } from "@/components/admin/academy-client";
import StudentsTab from "@/components/admin/StudentsTab";
import GuardiansTab from "@/components/admin/GuardiansTab";
import CoachesLocationsTab from "@/components/admin/CoachesLocationsTab";
import SessionsTab, { useSessions } from "@/components/admin/SessionsTab";
import ProgressReportsTab from "@/components/admin/ProgressReportsTab";
import FinancePaymentsTab from "@/components/admin/FinancePaymentsTab";
import ClubCalendarModal, { type ClubCalendarSessionItem } from "@/components/shared/ClubCalendarModal";
import { btn, Field, FormError, inputClass, Modal, Toast, type ToastState } from "@/components/admin/ui";
import { REGISTRATION_STATUSES, PROGRAMS, CLUB_INFO, formatReferralSummary } from "@/lib/constants";
import { normalizeProgressReport, normalizeRegistration } from "@/lib/academy-normalize";
import { buildAdminContactParentWhatsAppUrl } from "@/lib/whatsapp";
import {
  Users,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  CalendarCheck,
  Calendar,
  AlertCircle,
  XCircle,
  MessageSquare,
  Trash2,
  Edit,
  LogOut,
  RefreshCw,
  Eye,
  Shield,
  Phone,
  ChevronRight,
  Save,
  X,
  Loader2,
  PlusCircle,
  UserCheck,
  GraduationCap,
  ClipboardList,
  Waves,
  FileText,
  Wallet,
  Lock,
} from "lucide-react";
import InformationTab from "@/components/admin/InformationTab";

type AdminTab = "registrations" | "students" | "guardians" | "staff" | "sessions" | "progress-reports" | "finance" | "information";

const TABS: { id: AdminTab; label: string; short: string; icon: typeof Users }[] = [
  { id: "registrations", label: "Pendaftaran Masuk", short: "Pendaftaran", icon: ClipboardList },
  { id: "students", label: "Data Murid", short: "Murid", icon: GraduationCap },
  { id: "guardians", label: "Orang Tua / Wali", short: "Wali", icon: Users },
  { id: "staff", label: "Pelatih & Lokasi", short: "Pelatih & Kolam", icon: Waves },
  { id: "sessions", label: "Jadwal & Absensi", short: "Jadwal", icon: CalendarCheck },
  { id: "progress-reports", label: "Laporan Perkembangan", short: "Laporan", icon: FileText },
  { id: "finance", label: "Keuangan & Bayar", short: "Keuangan", icon: Wallet },
  { id: "information", label: "Informasi", short: "Informasi", icon: FileText },
];


/** Pendaftar yang belum dikonversi menjadi murid. */
const formatAdminPriceSync = (rec: RegistrationRecord): string => {
  if (typeof rec.estimatedPrice === "number" && Number.isFinite(rec.estimatedPrice) && rec.estimatedPrice > 0) {
    const formatted = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(rec.estimatedPrice);
    return rec.priceDisplay && rec.priceDisplay.includes("(")
      ? `${formatted} ${rec.priceDisplay.slice(rec.priceDisplay.indexOf("("))}`
      : formatted;
  }
  return rec.priceDisplay;
};

const formatRegistrationJalurKelas = (rec: RegistrationRecord & { skillLevelChoice?: string; jalurKelas?: string }): string => {
  const raw = (rec.jalurKelas || rec.skillLevelChoice || "").trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === "unsure" || lower.includes("belum")) {
    return "Belum tahu (Perlu asesmen pelatih)";
  }
  if (lower.includes("advanced") || lower.includes("achievement") || lower === "mahir") {
    return "Advanced / Achievement Program";
  }
  if (lower.includes("intermediate") || lower === "menengah") {
    return "Intermediate";
  }
  if (lower.includes("beginner") || lower === "pemula") {
    return "Beginner";
  }
  return raw;
};

const canConvert = (r: RegistrationRecord) => r.status !== "Diterima" && !r.convertedStudentId;
const isPaymentVerified = (r: RegistrationRecord) => r.paymentStatus === "verified";

export default function AdminDashboardPage() {
  // 1. Sesi login (wajib Firebase Auth "" tidak ada fallback lokal), alur Fase 0
  const { authLoading, adminEmail, getAuthToken, forceSignOut } = useAdminSession();

  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProgram, setSelectedProgram] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  // Modal Detail & Edit
  const [selectedRecord, setSelectedRecord] = useState<RegistrationRecord | null>(null);
  const [editStatus, setEditStatus] = useState<RegistrationStatus>("Baru");
  const [editAgreedSchedule, setEditAgreedSchedule] = useState("");
  const [editAdminNotes, setEditAdminNotes] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  // Modal Konfirmasi Hapus
  const [deleteConfirmRecord, setDeleteConfirmRecord] = useState<RegistrationRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fase 3: tab, notifikasi, dan konversi pendaftar -> murid
  const [activeTab, setActiveTab] = useState<AdminTab>("registrations");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [adminCalendarOpen, setAdminCalendarOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qTab = params.get("tab") as AdminTab | null;
    const validTabs: AdminTab[] = ["registrations", "students", "guardians", "staff", "sessions", "progress-reports", "finance", "information"];
    if (qTab && validTabs.includes(qTab)) {
      setActiveTab(qTab);
    } else if (window.innerWidth < 768) {
      setActiveTab("sessions");
    }
  }, []);

  const selectAdminTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  }, []);
  const [toast, setToast] = useState<ToastState>(null);
  const [progressReportTargetStudentId, setProgressReportTargetStudentId] = useState<string | null>(null);
  const [activeReportsCount, setActiveReportsCount] = useState<number>(0);
  const [convertTarget, setConvertTarget] = useState<RegistrationRecord | null>(null);
  const [convertNickname, setConvertNickname] = useState("");
  const [convertLoading, setConvertLoading] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);

  const notify = useCallback((type: "success" | "error", message: string) => setToast({ type, message }), []);
  const closeToast = useCallback(() => setToast(null), []);
  const handleUnauthorized = useCallback(
    (message: string) => {
      setErrorMessage(message);
      forceSignOut();
    },
    [forceSignOut]
  );
  const adminRequest = useAdminRequest(getAuthToken, handleUnauthorized);
  const academy = useAcademyData(adminRequest, !authLoading && !!adminEmail);
  const sessionsState = useSessions(adminRequest, !authLoading && !!adminEmail);
  const paymentStatusByStudentId = useMemo(() => {
    const registrationById = new Map(registrations.map((registration) => [registration.id, registration]));
    const latestByStudentId = new Map<string, RegistrationRecord>();
    [...registrations]
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      .forEach((registration) => {
        if (registration.studentId && !latestByStudentId.has(registration.studentId)) {
          latestByStudentId.set(registration.studentId, registration);
        }
      });

    return new Map(
      academy.state.students.items.map((student) => {
        const registration =
          (student.activeRegistrationId ? registrationById.get(student.activeRegistrationId) : undefined) ||
          latestByStudentId.get(student.id) ||
          (student.sourceRegistrationId ? registrationById.get(student.sourceRegistrationId) : undefined);
        const status =
          registration?.paymentStatus ||
          (registration?.paymentMethod === "cash" ? "cash_pending" : undefined);
        return [student.id, status] as const;
      })
    );
  }, [registrations, academy.state.students.items]);

  // 2. Ambil data pendaftaran dari Admin API (terautentikasi Firebase ID Token)
  const fetchRegistrations = async () => {
    setDataLoading(true);
    setErrorMessage(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        await forceSignOut();
        return;
      }

      const res = await fetch("/api/admin/registrations", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        // Token kedaluwarsa / sesi tidak valid
        setErrorMessage("Sesi telah berakhir. Silakan masuk kembali.");
        await forceSignOut();
        return;
      }

      const json = await res.json();
      if (res.status === 403) {
        // Terautentikasi tetapi bukan pengelola resmi
        setErrorMessage(json.error || "Akses ditolak. Akun ini bukan pengelola resmi.");
        await forceSignOut();
        return;
      }

      if (res.ok && json.success && Array.isArray(json.data)) {
        setRegistrations(json.data.map(normalizeRegistration));
      } else {
        setErrorMessage(json.error || "Gagal mengambil data pendaftaran.");
      }
    } catch (err: any) {
      console.error("Fetch error:", err);
      setErrorMessage(err.message || "Gagal menghubungi server database.");
    } finally {
      setDataLoading(false);
    }
  };

  const refreshPaymentData = async () => {
    await Promise.all([
      fetchRegistrations(),
      academy.reload("students"),
      sessionsState.reload(),
    ]);
  };

  const silentSyncAll = useCallback(async () => {
    if (authLoading || !adminEmail) return;
    if (selectedRecord || convertTarget) return;
    try {
      const token = await getAuthToken();
      if (token) {
        const res = await fetch("/api/admin/registrations", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.success && Array.isArray(json.data)) {
          const normalized = json.data.map(normalizeRegistration);
          setRegistrations((prev) =>
            JSON.stringify(prev) === JSON.stringify(normalized) ? prev : normalized
          );
        }
      }
    } catch {
      // Abaikan gangguan jaringan sementara pada background sync
    }
    await Promise.all([
      academy.silentReload(),
      sessionsState.silentReload(),
    ]);
  }, [authLoading, adminEmail, selectedRecord, convertTarget, getAuthToken, academy, sessionsState]);

  useEffect(() => {
    if (!authLoading && adminEmail) {
      fetchRegistrations();
    }
  }, [authLoading, adminEmail]);

  useEffect(() => {
    if (authLoading || !adminEmail) return;
    const onVisibleOrFocus = () => {
      if (document.visibilityState === "visible") {
        silentSyncAll();
      }
    };
    const timer = window.setInterval(onVisibleOrFocus, 15000);
    window.addEventListener("focus", onVisibleOrFocus);
    document.addEventListener("visibilitychange", onVisibleOrFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisibleOrFocus);
      document.removeEventListener("visibilitychange", onVisibleOrFocus);
    };
  }, [authLoading, adminEmail, silentSyncAll]);

  useEffect(() => {
    if (!authLoading && adminEmail) {
      const fetchInitialReportsCount = async () => {
        const res = await adminRequest<ProgressReport[]>("GET", "/api/admin/progress-reports");
        if (res.ok && Array.isArray(res.data)) {
          const studentIds = new Set(academy.state.students.items.map((s) => s.id));
          const count = res.data
            .map(normalizeProgressReport)
            .filter((r) => studentIds.has(r.studentId)).length;
          setActiveReportsCount(count);
        }
      };
      fetchInitialReportsCount();
    }
  }, [authLoading, adminEmail, academy.state.students.items, adminRequest]);

  // 3. Logout action
  const handleLogout = async () => {
    if (confirm("Apakah Anda yakin ingin keluar dari Dashboard Admin?")) {
      await forceSignOut();
    }
  };

  // 4. Modal Open handler
  const handleOpenDetail = (record: RegistrationRecord) => {
    setSelectedRecord(record);
    setEditStatus(record.status);
    setEditAgreedSchedule(record.agreedSchedule || "");
    setEditAdminNotes(record.adminNotes || "");
    setSaveSuccessNotice(false);
  };

  // 5. Simpan perubahan detail (Status, Jadwal, Catatan Internal) via Admin API
  const handleSaveDetail = async () => {
    if (!selectedRecord) return;
    setSaveLoading(true);

    try {
      const token = await getAuthToken();
      if (!token) {
        await forceSignOut();
        return;
      }

      const res = await fetch("/api/admin/registrations", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: selectedRecord.id,
          status: editStatus,
          agreedSchedule: editAgreedSchedule,
          adminNotes: editAdminNotes,
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (res.status === 401 || res.status === 403) {
        setErrorMessage(json.error || "Sesi tidak valid. Silakan masuk kembali.");
        await forceSignOut();
        return;
      }

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan perubahan.");
      }

      // Update state lokal hanya setelah server mengonfirmasi sukses
      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === selectedRecord.id
            ? {
                ...r,
                status: editStatus,
                agreedSchedule: editAgreedSchedule,
                adminNotes: editAdminNotes,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );

      setSelectedRecord((prev) =>
        prev
          ? {
              ...prev,
              status: editStatus,
              agreedSchedule: editAgreedSchedule,
              adminNotes: editAdminNotes,
            }
          : null
      );

      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 3000);
    } catch (err: any) {
      alert("Gagal menyimpan perubahan: " + (err.message || "kesalahan tidak diketahui"));
    } finally {
      setSaveLoading(false);
    }
  };

  // 6. Hapus pendaftaran via Admin API
  const handleDeleteConfirm = async () => {
    if (!deleteConfirmRecord) return;
    setDeleteLoading(true);

    try {
      const token = await getAuthToken();
      if (!token) {
        await forceSignOut();
        return;
      }

      const res = await fetch(`/api/admin/registrations?id=${encodeURIComponent(deleteConfirmRecord.id)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => ({}));

      if (res.status === 401 || res.status === 403) {
        setErrorMessage(json.error || "Sesi tidak valid. Silakan masuk kembali.");
        await forceSignOut();
        return;
      }

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menghapus pendaftaran.");
      }

      setRegistrations((prev) => prev.filter((r) => r.id !== deleteConfirmRecord.id));
      if (selectedRecord?.id === deleteConfirmRecord.id) {
        setSelectedRecord(null);
      }
      setDeleteConfirmRecord(null);
    } catch (err: any) {
      alert("Gagal menghapus: " + (err.message || "kesalahan tidak diketahui"));
    } finally {
      setDeleteLoading(false);
    }
  };

  // 7. Konversi pendaftar menjadi murid aktif (Fase 2 API: POST /api/admin/registrations/[id]/convert)
  const openConvert = (record: RegistrationRecord) => {
    if (!isPaymentVerified(record)) {
      notify(
        "error",
        "Pembayaran pendaftar belum diverifikasi Lunas. Silakan verifikasi pembayaran terlebih dahulu di menu Keuangan & Bayar."
      );
      return;
    }
    setConvertTarget(record);
    setConvertNickname("");
    setConvertError(null);
  };

  const handleConvert = async () => {
    if (!convertTarget) return;
    setConvertLoading(true);
    setConvertError(null);
    const res = await adminRequest<ConvertRegistrationResult>(
      "POST",
      `/api/admin/registrations/${encodeURIComponent(convertTarget.id)}/convert`,
      { ...(convertNickname.trim() ? { nickname: convertNickname.trim() } : {}) }
    );
    setConvertLoading(false);
    if (!res.ok || !res.data) {
      setConvertError(res.error || "Gagal mengonversi pendaftar menjadi murid.");
      if (res.status === 409) await fetchRegistrations();
      return;
    }
    const { student, guardian, guardianCreated } = res.data;
    setConvertTarget(null);
    if (selectedRecord?.id === convertTarget.id) setSelectedRecord(null);
    notify(
      "success",
      `${student.fullName} resmi menjadi murid "" Program ${student.program}, Level ${student.level}, kuota awal ${student.remainingSessions} sesi. Wali: ${guardian.fullName}${guardianCreated ? " (baru)" : " (sudah terdaftar)"}.`
    );
    await Promise.all([fetchRegistrations(), academy.reload("students", "guardians")]);
  };

  // Statistik Jumlah Pendaftar
  const stats = useMemo(() => {
    return {
      total: registrations.length,
      baru: registrations.filter((r) => r.status === "Baru").length,
      dihubungi: registrations.filter((r) => r.status === "Dihubungi").length,
      terjadwal: registrations.filter((r) => r.status === "Terjadwal").length,
      diterima: registrations.filter((r) => r.status === "Diterima").length,
      selesai: registrations.filter((r) => r.status === "Selesai").length,
      dibatalkan: registrations.filter((r) => r.status === "Dibatalkan").length,
    };
  }, [registrations]);

  // Data Terfilter
  const filteredRegistrations = useMemo(() => {
    return registrations.filter((item) => {
      // Search
      const query = searchQuery.toLowerCase().trim();
      const matchSearch =
        !query ||
        item.fullName.toLowerCase().includes(query) ||
        item.parentName.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query);

      // Filter Program
      const matchProgram =
        selectedProgram === "all" || item.program === selectedProgram;

      // Filter Status
      const matchStatus =
        selectedStatus === "all" || item.status === selectedStatus;

      return matchSearch && matchProgram && matchStatus;
    });
  }, [registrations, searchQuery, selectedProgram, selectedStatus]);

    const adminSyncedCalendarItems = useMemo<ClubCalendarSessionItem[]>(() => {
    const studentMap = new Map((academy.state.students.items || []).map((s) => [s.id, s]));
    const locationMap = new Map((academy.state.locations.items || []).map((l) => [l.id, l]));
    const coachMap = new Map((academy.state.coaches.items || []).map((c) => [c.id, c]));

    const items: ClubCalendarSessionItem[] = [];
    const list = Array.isArray(sessionsState.sessions) ? sessionsState.sessions : [];
    for (const sess of list) {
      if (!sess) continue;
      const statusNorm = String(sess.status || "").toLowerCase();
      if (!["scheduled", "pending_guardian", "completed"].includes(statusNorm)) continue;
      if (!sess.date) continue;

      const sIds = Array.isArray(sess.studentIds) ? sess.studentIds : [];
      const activeStudents = sIds
        .map((id) => studentMap.get(id))
        .filter((student): student is NonNullable<typeof student> => Boolean(student));
      if (activeStudents.length === 0) continue;
      const loc = locationMap.get(sess.locationId);
      const coach = coachMap.get(sess.coachId);
      const timeText = [sess.startTime, sess.endTime].filter(Boolean).join(" - ");
      const placeParts = [loc?.name, coach ? `Pelatih ${coach.fullName}` : ""].filter(Boolean);

      const isPendingApproval = statusNorm === "pending_guardian";
      activeStudents.forEach((student) => {
        items.push({
          date: String(sess.date),
          label: `Latihan | ${student.fullName}`,
          programText: student.program,
          timeText,
          placeText: placeParts.join(" | "),
          source: isPendingApproval
            ? "Menunggu Persetujuan Wali"
            : statusNorm === "completed"
            ? "Sesi Selesai"
            : "Jadwal Terjadwal",
          isPendingApproval,
        });
      });
    }
    return items;
  }, [sessionsState.sessions, academy.state.students.items, academy.state.locations.items, academy.state.coaches.items]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center space-y-3">
          <Loader2 className="w-10 h-10 text-brand-600 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Memeriksa autentikasi pengelola...</p>
        </div>
      </div>
    );
  }


  return (
    <main className="min-h-screen bg-slate-100 pb-20">
      {/* Top Admin Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Menu Navigasi & Kalender Admin"
                title="Menu Navigasi & Kalender"
                data-testid="admin-calendar-hamburger-button"
                className="p-2.5 rounded-xl border border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200 transition flex flex-col items-center justify-center gap-1 shrink-0"
              >
                <span className="block w-4 h-0.5 rounded-full bg-slate-300" />
                <span className="block w-4 h-0.5 rounded-full bg-slate-300" />
                <span className="block w-4 h-0.5 rounded-full bg-slate-300" />
              </button>
              <Logo variant="light" size="sm" />
              <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-brand-800 text-cyan-300 text-xs font-bold">
                Admin Panel
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="hidden md:inline-block text-slate-400">
                Login sebagai: <strong className="text-white">{adminEmail}</strong>
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition font-medium"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Drawer Menu Navigasi & Kalender Admin (HP & Desktop) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col justify-between z-10 overflow-y-auto">
            <div>
              <div className="bg-slate-900 text-white px-4 py-4 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Logo size="sm" variant="light" />
                  <span className="text-xs font-bold text-slate-300">Menu Admin</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup Menu"
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 space-y-1">
                {[
                  TABS.find((t) => t.id === "sessions")!,
                  ...TABS.filter((t) => t.id !== "sessions"),
                ].map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  const count =
                    t.id === "registrations"
                      ? registrations.length
                      : t.id === "students"
                      ? academy.state.students.items.length
                      : t.id === "guardians"
                      ? academy.state.guardians.items.length
                      : t.id === "staff"
                      ? academy.state.coaches.items.length + academy.state.locations.items.length
                      : t.id === "sessions"
                      ? sessionsState.sessions.length
                      : t.id === "progress-reports"
                      ? activeReportsCount
                      : null;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectAdminTab(t.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-colors ${
                        active
                          ? "bg-brand-600 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{t.label}</span>
                      </span>
                      {count !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="pt-2 mt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      setAdminCalendarOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
                  >
                    <Calendar className="w-4 h-4 shrink-0 text-brand-600" />
                    <span>Kalender</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 text-[11px] text-slate-400">
              Bougenville Swimming Club | Admin
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 sm:pt-1 space-y-5">
        {activeTab === "students" && (
          <StudentsTab
            students={academy.state.students.items}
            guardians={academy.state.guardians.items}
            guardianById={academy.guardianById}
            loading={academy.state.students.loading || academy.state.guardians.loading}
            error={academy.state.students.error}
            request={adminRequest}
            reload={academy.reload}
            notify={notify}
            paymentStatusByStudentId={paymentStatusByStudentId}
            onRefreshRegistrations={fetchRegistrations}
            onOpenFinance={() => selectAdminTab("finance")}
          />
        )}
        {activeTab === "guardians" && (
          <GuardiansTab
            guardians={academy.state.guardians.items}
            students={academy.state.students.items}
            loading={academy.state.guardians.loading}
            error={academy.state.guardians.error}
            request={adminRequest}
            reload={academy.reload}
            notify={notify}
          />
        )}
        {activeTab === "staff" && (
          <CoachesLocationsTab
            coaches={academy.state.coaches.items}
            locations={academy.state.locations.items}
            coachesState={academy.state.coaches}
            locationsState={academy.state.locations}
            request={adminRequest}
            reload={academy.reload}
            notify={notify}
          />
        )}

        {activeTab === "sessions" && (
          <SessionsTab
            sessionsState={sessionsState}
            students={academy.state.students.items}
            guardianById={academy.guardianById}
            coaches={academy.state.coaches.items}
            locations={academy.state.locations.items}
            request={adminRequest}
            reloadStudents={() => academy.reload("students")}
            notify={notify}
            paymentStatusByStudentId={paymentStatusByStudentId}
            onOpenFinance={() => selectAdminTab("finance")}
            onOpenProgressReport={(studentId) => {
              setProgressReportTargetStudentId(studentId);
              selectAdminTab("progress-reports");
            }}
          />
        )}

        {activeTab === "finance" && (
          <FinancePaymentsTab
            registrations={registrations}
            getAuthToken={getAuthToken}
            onRefreshRegistrations={refreshPaymentData}
            notify={notify}
          />
        )}

        {activeTab === "information" && (
          <div className="mt-4">
            <InformationTab getAuthToken={getAuthToken} />
          </div>
        )}

        {activeTab === "progress-reports" && (
          <div className="space-y-6">
            <ProgressReportsTab
            students={academy.state.students.items}
            guardians={academy.state.guardians.items}
            guardianById={academy.guardianById}
            coaches={academy.state.coaches.items}
            sessions={sessionsState.sessions}
            request={adminRequest}
            notify={notify}
            targetStudentId={progressReportTargetStudentId}
            clearTargetStudentId={() => setProgressReportTargetStudentId(null)}
            onReportsCountChange={setActiveReportsCount}
          />
            <InformationTab getAuthToken={getAuthToken} />
          </div>
        )}

        {activeTab === "registrations" && (<>
        {/* Header Title & Refresh Button */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Dashboard Pendaftaran Atlet
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Kelola konfirmasi calon siswa, penentuan jadwal appointment, dan catatan latihan.
            </p>
          </div>

          <button
            onClick={fetchRegistrations}
            disabled={dataLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-sm transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? "animate-spin" : ""}`} />
            <span>Segarkan Data</span>
          </button>
        </div>

        {/* STATISTIK CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Pendaftar</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-sm bg-blue-50/40">
            <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Baru</p>
            <p className="text-2xl font-extrabold text-blue-900 mt-1">{stats.baru}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm bg-amber-50/40">
            <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Dihubungi</p>
            <p className="text-2xl font-extrabold text-amber-900 mt-1">{stats.dihubungi}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-purple-200 shadow-sm bg-purple-50/40">
            <p className="text-xs font-bold text-purple-700 uppercase tracking-wider">Terjadwal</p>
            <p className="text-2xl font-extrabold text-purple-900 mt-1">{stats.terjadwal}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-sm bg-teal-50/40">
            <p className="text-xs font-bold text-teal-700 uppercase tracking-wider">Diterima</p>
            <p className="text-2xl font-extrabold text-teal-900 mt-1" data-testid="stat-diterima">{stats.diterima}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm bg-emerald-50/40">
            <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Selesai</p>
            <p className="text-2xl font-extrabold text-emerald-900 mt-1">{stats.selesai}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm bg-slate-50">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Dibatalkan</p>
            <p className="text-2xl font-extrabold text-slate-700 mt-1">{stats.dibatalkan}</p>
          </div>
        </div>

        {/* SEARCH & FILTER BAR */}
        <div className="bg-white p-4 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            {/* Input Search */}
            <div className="sm:col-span-6 relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Cari nama atlet, orang tua, atau ID registrasi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
              />
            </div>

            {/* Filter Program */}
            <div className="sm:col-span-3">
              <select
                value={selectedProgram}
                onChange={(e) => setSelectedProgram(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm bg-white"
              >
                <option value="all">Semua Program</option>
                {PROGRAMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Status */}
            <div className="sm:col-span-3">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm bg-white"
              >
                <option value="all">Semua Status</option>
                {REGISTRATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    Status: {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            <span>
              Menampilkan <strong>{filteredRegistrations.length}</strong> dari {registrations.length} pendaftaran
            </span>
            {(searchQuery || selectedProgram !== "all" || selectedStatus !== "all") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedProgram("all");
                  setSelectedStatus("all");
                }}
                className="text-brand-600 hover:underline font-semibold"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* ERROR NOTICE */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* TABEL / CARD LIST PENDAFTAR */}
        {dataLoading ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm space-y-3">
            <Loader2 className="w-8 h-8 text-brand-600 animate-spin mx-auto" />
            <p className="text-xs sm:text-sm text-slate-500 font-medium">Memuat data pendaftar...</p>
          </div>
        ) : filteredRegistrations.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm space-y-3">
            <Users className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">Belum Ada Pendaftaran yang Cocok</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery || selectedProgram !== "all" || selectedStatus !== "all"
                ? "Tidak ada pendaftaran yang sesuai dengan kriteria filter."
                : "Belum ada pendaftaran baru yang masuk dari calon atlet."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Desktop Table View */}
            <div className="hidden lg:block bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider">
                  <tr>
                    <th className="py-4 px-6">ID / Tanggal</th>
                    <th className="py-4 px-6">Nama Atlet</th>
                    <th className="py-4 px-6">Orang Tua / Kontak</th>
                    <th className="py-4 px-6">Program & Biaya</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRegistrations.map((rec) => {
                    const waParentUrl = buildAdminContactParentWhatsAppUrl(rec);


  return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-4 px-6">
                          <span className="font-mono font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded text-[11px] border border-brand-200">
                            {rec.id}
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-1">
                            {rec.createdAt ? new Date(rec.createdAt).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }) : "-"}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-bold text-slate-900 text-sm block">
                            {rec.fullName}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {rec.age} Tahun | Jalur Kelas: {formatRegistrationJalurKelas(rec)}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-semibold text-slate-800 block">
                            {rec.parentName}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {rec.parentWhatsapp}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-semibold text-slate-900 block">
                            {rec.programTitle}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatAdminPriceSync(rec)}
                          </span>
                          {formatReferralSummary(rec.referralSource, rec.referralDetail) && (
                            <span
                              className="block text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 mt-1 w-fit max-w-[210px] truncate"
                              title={formatReferralSummary(rec.referralSource, rec.referralDetail)}
                              data-testid={`registration-referral-badge-${rec.id}`}
                            >
                              Info: {formatReferralSummary(rec.referralSource, rec.referralDetail)}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex flex-col items-start gap-1.5">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full font-bold text-[11px] ${
                                rec.status === "Baru"
                                  ? "bg-blue-100 text-blue-800"
                                  : rec.status === "Dihubungi"
                                  ? "bg-amber-100 text-amber-800"
                                  : rec.status === "Terjadwal"
                                  ? "bg-purple-100 text-purple-800"
                                  : rec.status === "Selesai"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : rec.status === "Diterima"
                                  ? "bg-teal-100 text-teal-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {rec.status}
                            </span>
                            {isPaymentVerified(rec) ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold"
                                data-testid={`registration-payment-verified-badge-${rec.id}`}
                              >
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Pembayaran Terverifikasi Lunas</span>
                              </span>
                            ) : (
                              canConvert(rec) && (
                                <div className="flex flex-col items-start gap-1">
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold leading-snug max-w-[230px]"
                                    data-testid={`registration-payment-locked-badge-${rec.id}`}
                                  >
                                    <Lock className="w-3 h-3 shrink-0 text-amber-600" />
                                    <span>Belum bisa diterima — Verifikasi pembayaran dulu di menu Keuangan &amp; Bayar</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => selectAdminTab("finance")}
                                    className="inline-flex items-center gap-1 text-[10px] font-extrabold text-brand-700 hover:text-brand-800 hover:underline"
                                    data-testid={`registration-goto-finance-${rec.id}`}
                                  >
                                    <Wallet className="w-3 h-3" />
                                    <span>Buka Keuangan &amp; Bayar</span>
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right space-x-2">
                          <a
                            href={waParentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 transition font-bold text-xs"
                            title="Chat WhatsApp Orang Tua"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>WA</span>
                          </a>

                          {canConvert(rec) && (
                            <button
                              type="button"
                              disabled={!isPaymentVerified(rec)}
                              onClick={() => openConvert(rec)}
                              title={
                                isPaymentVerified(rec)
                                  ? "Terima & jadikan murid aktif"
                                  : "Terkunci: Verifikasi pembayaran Lunas terlebih dahulu di menu Keuangan & Bayar"
                              }
                              className={
                                isPaymentVerified(rec)
                                  ? "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition font-bold text-xs shadow-sm"
                                  : "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed font-bold text-xs"
                              }
                              data-testid={`registration-convert-button-${rec.id}`}
                            >
                              {isPaymentVerified(rec) ? (
                                <UserCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                              <span>Terima Jadi Murid</span>
                            </button>
                          )}

                          <button
                            onClick={() => handleOpenDetail(rec)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-600 text-brand-700 hover:text-white border border-brand-200 transition font-bold text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>

                          <button
                            onClick={() => setDeleteConfirmRecord(rec)}
                            className="inline-flex items-center p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Hapus pendaftaran"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (Nyaman di HP) */}
            <div className="lg:hidden space-y-3">
              {filteredRegistrations.map((rec) => {
                const waParentUrl = buildAdminContactParentWhatsAppUrl(rec);


  return (
                  <div
                    key={rec.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono font-bold text-brand-700 text-xs bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                          {rec.id}
                        </span>
                        <h4 className="font-extrabold text-base text-slate-900 mt-1.5">
                          {rec.fullName}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {rec.age} Tahun | Level: {rec.swimmingLevel}
                        </p>
                      </div>

                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          rec.status === "Baru"
                            ? "bg-blue-100 text-blue-800"
                            : rec.status === "Dihubungi"
                            ? "bg-amber-100 text-amber-800"
                            : rec.status === "Terjadwal"
                            ? "bg-purple-100 text-purple-800"
                            : rec.status === "Selesai"
                            ? "bg-emerald-100 text-emerald-800"
                            : rec.status === "Diterima"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl">
                      <p>
                        <strong>Program:</strong> {rec.programTitle} ({formatAdminPriceSync(rec)})
                      </p>
                      <p>
                        <strong>Orang Tua:</strong> {rec.parentName} ({rec.parentWhatsapp})
                      </p>
                      <p>
                        <strong>Preferensi:</strong> {rec.preferredSchedule}
                      </p>
                      {rec.agreedSchedule && (
                        <p className="text-emerald-700 font-semibold">
                          <strong>Jadwal Sah:</strong> {rec.agreedSchedule}
                        </p>
                      )}
                      {formatReferralSummary(rec.referralSource, rec.referralDetail) && (
                        <p className="text-indigo-700 font-semibold" data-testid={`registration-referral-mobile-${rec.id}`}>
                          <strong>Sumber Info:</strong> {formatReferralSummary(rec.referralSource, rec.referralDetail)}
                        </p>
                      )}
                    </div>

                    {isPaymentVerified(rec) ? (
                      <div
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold"
                        data-testid={`registration-payment-verified-mobile-badge-${rec.id}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Pembayaran Terverifikasi Lunas</span>
                      </div>
                    ) : (
                      canConvert(rec) && (
                        <div
                          className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex flex-col gap-1.5"
                          data-testid={`registration-payment-locked-mobile-badge-${rec.id}`}
                        >
                          <p className="text-[11px] font-bold text-amber-800 flex items-start gap-1.5">
                            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
                            <span>Belum bisa diterima — Verifikasi pembayaran dulu di menu Keuangan &amp; Bayar</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => selectAdminTab("finance")}
                            className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-brand-50 text-brand-700 border border-amber-200 text-[11px] font-extrabold transition"
                            data-testid={`registration-goto-finance-mobile-${rec.id}`}
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Buka Keuangan &amp; Bayar</span>
                          </button>
                        </div>
                      )
                    )}

                    {canConvert(rec) && (
                      <button
                        type="button"
                        disabled={!isPaymentVerified(rec)}
                        onClick={() => openConvert(rec)}
                        title={
                          isPaymentVerified(rec)
                            ? "Terima & jadikan murid aktif"
                            : "Terkunci: Verifikasi pembayaran Lunas terlebih dahulu di menu Keuangan & Bayar"
                        }
                        className={
                          isPaymentVerified(rec)
                            ? "w-full min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
                            : "w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed font-bold text-sm flex items-center justify-center gap-2"
                        }
                        data-testid={`registration-convert-mobile-button-${rec.id}`}
                      >
                        {isPaymentVerified(rec) ? (
                          <UserCheck className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                        <span>Terima Jadi Murid</span>
                      </button>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={waParentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                      <button
                        onClick={() => handleOpenDetail(rec)}
                        className="flex-1 py-2 px-3 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold text-xs flex items-center justify-center gap-1.5 border border-brand-200"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Kelola</span>
                      </button>
                      <button
                        onClick={() => setDeleteConfirmRecord(rec)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </>)}
      </div>

      {/* MODAL DETAIL & MANAJEMEN PENDAFTARAN */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 my-auto">
            {/* Header Modal */}
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div>
                <span className="font-mono text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-md border border-brand-200">
                  {selectedRecord.id}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 mt-2">
                  Detail & Pengelolaan Pendaftaran
                </h3>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notice Sukses Simpan */}
            {saveSuccessNotice && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Perubahan berhasil disimpan!</span>
              </div>
            )}

            {/* Rincian Atlet & Orang Tua */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Informasi Atlet
                </p>
                <p className="text-sm font-bold text-slate-900">{selectedRecord.fullName}</p>
                <p className="text-slate-600">
                  Usia: <strong>{selectedRecord.age} Tahun</strong>
                  {selectedRecord.birthDate && ` (Lahir: ${selectedRecord.birthDate})`}
                </p>
                <p className="text-slate-600">
                  Jalur Kelas: <strong>{formatRegistrationJalurKelas(selectedRecord)}</strong>
                </p>
                <p className="text-slate-600">
                  Jenis Kelamin: <strong>{selectedRecord.gender === "male" ? "Laki-laki" : selectedRecord.gender === "female" ? "Perempuan" : "Belum diisi"}</strong>
                </p>
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Orang Tua / Wali
                </p>
                <p className="text-sm font-bold text-slate-900">{selectedRecord.parentName}</p>
                <p className="text-slate-600 font-mono">
                  WhatsApp: <strong>{selectedRecord.parentWhatsapp}</strong>
                </p>
                <div className="pt-1">
                  <a
                    href={buildAdminContactParentWhatsAppUrl(selectedRecord)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat Orang Tua</span>
                  </a>
                </div>
              </div>

              <div className="sm:col-span-2 bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-1.5">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Program & Preferensi
                </p>
                <div className="pt-2">
                  <p className="font-bold text-slate-700 mb-1">
                    Kebutuhan Pendampingan & Kenyamanan Belajar
                  </p>
                  {selectedRecord.gentleAdaptation || selectedRecord.intensiveSupport ? (
                    <ul className="list-disc pl-5 text-slate-600 space-y-1">
                      {selectedRecord.gentleAdaptation && (
                        <li>Adaptasi Kenyamanan & Perhatian Medis Ringan</li>
                      )}
                      {selectedRecord.intensiveSupport && (
                        <li>Pendampingan Individual Intensif (Fokus & Ritme Khusus)</li>
                      )}
                    </ul>
                  ) : (
                    <p className="text-slate-500">Tidak ada kebutuhan pendampingan tambahan.</p>
                  )}
                </div>
                <p className="text-slate-800">
                  Program: <strong>{selectedRecord.programTitle}</strong> "" {formatAdminPriceSync(selectedRecord)}
                </p>
                <p className="text-slate-800">
                  Preferensi Hari/Jam: <strong>{selectedRecord.preferredSchedule}</strong>
                </p>
                {selectedRecord.notes && (
                  <p className="text-slate-600 italic">
                    Catatan untuk Pelatih & Pendampingan: &ldquo;{selectedRecord.notes}&rdquo;
                  </p>
                )}
                {formatReferralSummary(selectedRecord.referralSource, selectedRecord.referralDetail) && (
                  <p className="text-indigo-700">
                    Sumber Info / Referral: <strong>{formatReferralSummary(selectedRecord.referralSource, selectedRecord.referralDetail)}</strong>
                  </p>
                )}
              </div>
            </div>

            {/* Form Pengelolaan Admin */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Aksi & Catatan Pengelola
              </h4>

              {/* Status Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Ubah Status Pendaftaran:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {REGISTRATION_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditStatus(st)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                        editStatus === st
                          ? "bg-brand-600 text-white border-brand-600 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Jadwal yang Disepakati */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jadwal Latihan yang Disepakati (Appointment):
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Sabtu & Minggu 08.00 - 09.00 WIB (Kolam Mitra A)"
                  value={editAgreedSchedule}
                  onChange={(e) => setEditAgreedSchedule(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>

              {/* Catatan Internal Admin */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Internal Pengelola (Hanya dilihat admin):
                </label>
                <textarea
                  rows={3}
                  placeholder="Contoh: Orang tua konfirmasi transfer tanggal 22, anak takut air kedalaman > 1.2m, pelatih Coach Dimas."
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Footer Modal Buttons */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteConfirmRecord(selectedRecord)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Pendaftaran Ini</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleSaveDetail}
                  disabled={saveLoading}
                  className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {saveLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteConfirmRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-slate-900">Konfirmasi Hapus Data</h3>
              <p className="text-xs text-slate-600">
                Apakah Anda yakin ingin menghapus data pendaftaran atlet{" "}
                <strong>{deleteConfirmRecord.fullName}</strong> ({deleteConfirmRecord.id}) secara permanen?
              </p>
            </div>
            <p className="text-[11px] text-rose-700 bg-rose-50 p-2.5 rounded-xl text-center">
              Tindakan ini tidak dapat dibatalkan. Seluruh data registrasi dan catatan internal akan dihapus.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRecord(null)}
                disabled={deleteLoading}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {deleteLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Ya, Hapus Data</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL KONVERSI PENDAFTAR -> MURID (Fase 3) */}
      {convertTarget && (
        <Modal
          title="Terima & Jadikan Murid"
          onClose={() => !convertLoading && setConvertTarget(null)}
          testId="convert-modal"
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setConvertTarget(null)} disabled={convertLoading}>
                Batal
              </button>
              <button
                type="button"
                className={`${btn.primary} bg-teal-600 hover:bg-teal-700`}
                onClick={handleConvert}
                disabled={convertLoading || !isPaymentVerified(convertTarget)}
                data-testid="convert-submit-button"
              >
                {convertLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                Terima Jadi Murid
              </button>
            </>
          }
        >
          <FormError message={convertError} />
          <div className="bg-slate-50 rounded-2xl p-4 text-sm text-slate-700 space-y-1">
            <p className="text-base font-extrabold text-slate-900">{convertTarget.fullName}</p>
            <p>{convertTarget.age} tahun | {convertTarget.programTitle} | Level {convertTarget.swimmingLevel}</p>
            <p>Wali: <strong>{convertTarget.parentName}</strong> <span className="font-mono text-slate-500">({convertTarget.parentWhatsapp})</span></p>
          </div>
          <p className="text-xs text-slate-600 bg-brand-50 border border-brand-200 rounded-xl p-3">
            Sistem otomatis membuat/menghubungkan data wali berdasarkan nomor WhatsApp, menentukan program dari usia
            (paket Private tetap Private), level dari kemampuan, kuota sesi dari paket (Reguler 4 &rarr; 4,
            Private &rarr; 0), lalu mengubah status pendaftaran menjadi <strong>Diterima</strong>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nama panggilan (opsional)">
              <input className={inputClass} value={convertNickname} onChange={(e) => setConvertNickname(e.target.value)} data-testid="convert-nickname-input" />
            </Field>
          </div>
        </Modal>
      )}

      <ClubCalendarModal
        open={adminCalendarOpen}
        onClose={() => setAdminCalendarOpen(false)}
        titleSubtitle="Semua Murid (Admin)"
        syncedItems={adminSyncedCalendarItems}
        allowPendingSessions={true}
        testId="admin-calendar-modal"
      />

      <Toast toast={toast} onClose={closeToast} />
    </main>
  );
}