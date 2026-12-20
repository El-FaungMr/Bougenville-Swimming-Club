"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Edit, Loader2, Lock, Minus, Phone, Plus, PlusCircle, RefreshCw, Search, Send, Trash2, UserPlus } from "lucide-react";
import {
  GENDERS,
  STUDENT_LEVELS,
  STUDENT_PROGRAMS,
  STUDENT_STATUSES,
  type Coach,
  type Guardian,
  type ProgressReport,
  type Student,
  calculateAge,
  getAgeCategory,
} from "@/types/academy";

const SERVICE_PROGRAM_OPTIONS = [
  "Private (1-on-1)",
  "Reguler 4 Pertemuan",
] as const;

const JALUR_KELAS_OPTIONS = ["Belum Ditentukan", "Preschool (Adaptasi Air)", "Beginner", "Intermediate", "Advanced / Achievement Program"] as const;

function normalizeStudentJalurKelas(raw?: string): string {
  const v = (raw || "").trim();
  const lower = v.toLowerCase();
  if (!v || lower === "unsure" || lower.includes("belum")) return "Belum Ditentukan";
  if (lower.includes("advanced") || lower.includes("achievement") || lower === "mahir") return "Advanced / Achievement Program";
  if (lower.includes("intermediate") || lower === "menengah") return "Intermediate";
  if (lower.includes("preschool") || lower.includes("adaptasi")) return "Preschool (Adaptasi Air)";
  if (lower.includes("beginner") || lower === "pemula") return "Beginner";
  return v;
}
import type { AdminRequest } from "./academy-client";
import { getAgeCategoryFromAge } from "@/lib/constants";
import { waLink } from "./academy-client";
import { normalizeProgressReport } from "@/lib/academy-normalize";
import { DEFAULT_PAYMENT_SETTINGS, type PaymentSettings } from "@/lib/payment-settings";
import {
  Badge,
  btn,
  ConfirmDialog,
  Field,
  FormError,
  GENDER_LABEL,
  inputClass,
  Modal,
  StateBlock,
  STUDENT_STATUS_LABEL,
} from "./ui";

const NEW_GUARDIAN = "__new__";

interface StudentForm {
  fullName: string;
  nickname: string;
  birthDate: string;
  age: string;
  gender: string;
  guardianId: string;
  program: string;
  level: string;
  status: string;
  remainingSessions: string;
  coachId: string;
  medicalNotes: string;
  gFullName: string;
  gPhone: string;
  gEmail: string;
}

const emptyForm = (): StudentForm => ({
  fullName: "",
  nickname: "",
  birthDate: "",
  age: "",
  gender: "unspecified",
  guardianId: "",
  program: "",
  level: "Belum Ditentukan",
  status: "active",
  remainingSessions: "0",
  coachId: "",
  medicalNotes: "",
  gFullName: "",
  gPhone: "",
  gEmail: "",
});

export default function StudentsTab({
  students,
  guardians,
  guardianById,
  coaches = [],
  loading,
  error,
  request,
  reload,
  notify,
  paymentStatusByStudentId,
  onRefreshRegistrations,
  onOpenFinance,
}: {
  students: Student[];
  guardians: Guardian[];
  guardianById: Map<string, Guardian>;
  coaches?: Coach[];
  loading: boolean;
  error: string | null;
  request: AdminRequest;
  reload: (...e: ("students" | "guardians")[]) => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
  paymentStatusByStudentId: Map<string, string | undefined>;
  onRefreshRegistrations: () => Promise<void>;
  onOpenFinance: () => void;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [programFilter, setProgramFilter] = useState("all");
  const [editing, setEditing] = useState<Student | "new" | null>(null);
  const [form, setForm] = useState<StudentForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Student | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [sessionBusy, setSessionBusy] = useState<string | null>(null);
  const [levelBusy, setLevelBusy] = useState<string | null>(null);
  const [studentProgressReports, setStudentProgressReports] = useState<ProgressReport[]>([]);
  const [renewTarget, setRenewTarget] = useState<Student | null>(null);
  const [renewProgram, setRenewProgram] = useState<"Private (1-on-1)" | "Reguler 4 Pertemuan">("Private (1-on-1)");
  const [renewMethod, setRenewMethod] = useState<"qris" | "bank_transfer" | "cash">("cash");
  const [renewAmount, setRenewAmount] = useState("250000");
  const [renewNote, setRenewNote] = useState("");
  const [renewSubmitting, setRenewSubmitting] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [renewSuccessResult, setRenewSuccessResult] = useState<{
    studentName: string;
    guardianName: string;
    guardianPhone: string;
    newPortalToken: string;
    program: string;
    estimatedPrice: number;
    registrationId: string;
  } | null>(null);

  const defaultRenewalAmount = (program: string) =>
    program === "Reguler 4 Pertemuan" ? 150000 : 250000;

  useEffect(() => {
    let active = true;
    fetch("/api/payment-settings")
      .then((response) => response.json())
      .then((result) => {
        if (active && result?.data) {
          setPaymentSettings({
            ...DEFAULT_PAYMENT_SETTINGS,
            ...result.data,
            bankAccounts: Array.isArray(result.data.bankAccounts)
              ? result.data.bankAccounts.filter((bank: unknown) => bank && typeof bank === "object")
              : DEFAULT_PAYMENT_SETTINGS.bankAccounts,
          });
        }
      })
      .catch(() => {
        if (active) notify("error", "Pengaturan pembayaran tidak dapat dimuat; informasi pembayaran di WA mungkin belum lengkap.");
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const renewalFollowUpMessage = (student: Student, guardian: Guardian) => {
    const activeBanks = (Array.isArray(paymentSettings.bankAccounts) ? paymentSettings.bankAccounts : [])
      .filter((bank) => bank?.isActive && String(bank.accountNumber ?? "").trim());
    const bankDetails = activeBanks.length
      ? activeBanks.map((bank) => `${bank.bankName}: ${bank.accountNumber} a.n. ${bank.accountHolder}`).join("\n")
      : "Silakan konfirmasi nomor rekening resmi kepada Admin.";
    const paymentDetails = [
      paymentSettings.qrisEnabled ? `QRIS: ${paymentSettings.qrisLabel || "QRIS Bougenville Swimming Club"}` : "",
      paymentSettings.bankTransferEnabled ? `Transfer bank:\n${bankDetails}` : "",
    ].filter(Boolean).join("\n");
    const childName = student.nickname
      ? `${student.fullName} (panggilan ${student.nickname})`
      : student.fullName;
    const currentProgram = student.program || "program saat ini";
    return `Halo Bapak/Ibu ${guardian.fullName}, izin menghubungi terkait latihan ananda ${childName}.\n\nPaket 4 sesi latihan renang ananda di Bougenville Swimming Club telah selesai (kuota 0 sesi). Apakah ananda akan melanjutkan perpanjangan paket untuk siklus berikutnya?\n\nApakah tetap di program ${currentProgram}, atau ingin beralih ke Reguler 4 Pertemuan (Rp 150.000) / Private 1-on-1 (Rp 250.000)?\n\n${paymentDetails || "Silakan hubungi Admin untuk informasi pembayaran resmi."}\n\nMohon kirim bukti pembayaran kepada Admin agar jadwal siklus baru dapat segera dibuka. Terima kasih.`;
  };

  const closeRenewModal = () => {
    setRenewTarget(null);
    setRenewSuccessResult(null);
    setRenewError(null);
  };

  const openRenewModal = (s: Student) => {
    const defaultProg =
      s.program === "Reguler 4 Pertemuan" ? "Reguler 4 Pertemuan" : "Private (1-on-1)";
    setRenewTarget(s);
    setRenewProgram(defaultProg);
    setRenewMethod("cash");
    setRenewAmount(String(defaultRenewalAmount(defaultProg)));
    setRenewNote("");
    setRenewError(null);
    setRenewSuccessResult(null);
  };

  const submitRenewal = async () => {
    if (!renewTarget) return;
    const amount = Number(renewAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      setRenewError("Nominal tagihan harus lebih besar dari Rp 0.");
      return;
    }

    setRenewSubmitting(true);
    setRenewError(null);
    try {
      const res = await request<{
        studentName: string;
        guardianName: string;
        guardianPhone: string;
        newPortalToken: string;
        program: string;
        estimatedPrice: number;
        registrationId: string;
      }>("POST", `/api/admin/students/${renewTarget.id}/renew`, {
        program: renewProgram,
        amount,
        paymentMethod: renewMethod,
        adminNotes: renewNote,
      });

      if (!res.ok || !res.data) {
        const message = res.error || "Gagal membuat tagihan perpanjangan paket.";
        setRenewError(message);
        notify("error", message);
        return;
      }

      notify(
        "success",
        `Tagihan perpanjangan untuk ${res.data.studentName} dibuat. Kuota aktif setelah pembayaran diverifikasi Lunas.`
      );
      setRenewSuccessResult(res.data);
      try {
        await Promise.all([
          reload("students", "guardians"),
          onRefreshRegistrations(),
        ]);
      } catch {
        notify("error", "Tagihan berhasil dibuat, tetapi data belum termuat ulang. Silakan muat ulang halaman.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Terjadi kesalahan saat membuat tagihan perpanjangan.";
      setRenewError(message);
      notify("error", message);
    } finally {
      setRenewSubmitting(false);
    }
  };
  const [loadingReports, setLoadingReports] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (editing && editing !== "new") {
      setLoadingReports(true);
      request<ProgressReport[]>("GET", `/api/admin/progress-reports?studentId=${editing.id}`).then((res) => {
        if (cancelled) return;
        setLoadingReports(false);
        if (res.ok && Array.isArray(res.data)) {
          setStudentProgressReports(res.data.map(normalizeProgressReport));
        } else {
          setStudentProgressReports([]);
        }
      });
    } else {
      setStudentProgressReports([]);
    }
    return () => {
      cancelled = true;
    };
  }, [editing, request]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const guardianName = guardianById.get(s.guardianId)?.fullName || "";
      const matchQ =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        (s.nickname || "").toLowerCase().includes(q) ||
        guardianName.toLowerCase().includes(q);
      return (
        matchQ &&
        (statusFilter === "all" || s.status === statusFilter) &&
        (programFilter === "all" || s.program === programFilter)
      );
    });
  }, [students, guardianById, query, statusFilter, programFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of students) c[s.status] = (c[s.status] || 0) + 1;
    return c;
  }, [students]);

  const getStudentAgeCategory = (s: Student): string => {
    if (s.ageCategory) return s.ageCategory;
    const age = s.age ?? (s.birthDate ? calculateAge(s.birthDate) : 7) ?? 7;
    return getAgeCategory(age);
  };

  const set = (k: keyof StudentForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => {
    setForm({ ...emptyForm(), guardianId: guardians[0]?.id || NEW_GUARDIAN });
    setFormError(null);
    setEditing("new");
  };

  const openEdit = (s: Student) => {
    setForm({
      ...emptyForm(),
      fullName: s.fullName,
      nickname: s.nickname || "",
      birthDate: s.birthDate || "",
      age: String(s.age ?? ""),
      gender: s.gender,
      guardianId: s.guardianId,
      program: ["Baby", "Kids", "Youth", "Adult"].includes(s.program) ? "" : (s.program || ""),
      level: normalizeStudentJalurKelas(s.level),
      status: s.status,
      remainingSessions: String(s.remainingSessions ?? 0),
      coachId: s.coachId || "",
      medicalNotes: s.medicalNotes || "",
    });
    setFormError(null);
    setEditing(s);
  };

  const save = async () => {
    if (!editing) return;
    setFormError(null);
    const isNew = editing === "new";
    const usingNewGuardian = isNew && form.guardianId === NEW_GUARDIAN;
    if (!form.fullName.trim()) return setFormError("Nama murid wajib diisi.");
    if (!form.age.trim() && !form.birthDate) return setFormError("Isi usia atau tanggal lahir murid.");
    if (!usingNewGuardian && !form.guardianId) return setFormError("Pilih orang tua / wali murid.");
    if (usingNewGuardian && (!form.gFullName.trim() || !form.gPhone.trim())) {
      return setFormError("Isi nama dan nomor WhatsApp wali baru.");
    }

    const body: Record<string, unknown> = {
      fullName: form.fullName.trim(),
      nickname: form.nickname.trim(),
      birthDate: form.birthDate,
      gender: form.gender,
      program: form.program,
      level: form.level,
      status: form.status,
      remainingSessions: Number(form.remainingSessions || 0),
      coachId: form.coachId,
      medicalNotes: form.medicalNotes.trim(),
    };
    if (form.age.trim()) body.age = Number(form.age);
    if (usingNewGuardian) {
      body.newGuardian = {
        fullName: form.gFullName.trim(),
        phone: form.gPhone.trim(),
        ...(form.gEmail.trim() ? { email: form.gEmail.trim() } : {}),
      };
    } else {
      body.guardianId = form.guardianId;
    }

    setSaving(true);
    const res = isNew
      ? await request<Student>("POST", "/api/admin/students", body)
      : await request<Student>("PATCH", `/api/admin/students/${editing.id}`, body);
    setSaving(false);
    if (!res.ok) return setFormError(res.error || "Gagal menyimpan data murid.");

    setEditing(null);
    notify(
      "success",
      isNew
        ? `Murid ${res.data?.fullName} ditambahkan${usingNewGuardian ? " beserta wali baru" : ""}.`
        : `Data ${res.data?.fullName} diperbarui.`
    );
    await reload(...(usingNewGuardian ? (["students", "guardians"] as const) : (["students"] as const)));
  };

  const changeLevel = async (s: Student, nextLevel: string) => {
    if (s.level === nextLevel) return;
    setLevelBusy(s.id);
    const res = await request<Student>("PATCH", `/api/admin/students/${s.id}`, { level: nextLevel });
    setLevelBusy(null);
    if (!res.ok) return notify("error", res.error || "Gagal memperbarui jalur kelas murid.");
    notify("success", `Jalur kelas ${s.fullName} ditetapkan ke ${nextLevel}.`);
    await reload("students");
  };

  const changeSessions = async (s: Student, delta: number) => {
    const next = Math.max(0, (s.remainingSessions || 0) + delta);
    if (next === s.remainingSessions) return;
    setSessionBusy(s.id);
    const res = await request<Student>("PATCH", `/api/admin/students/${s.id}`, { remainingSessions: next });
    setSessionBusy(null);
    if (!res.ok) return notify("error", res.error || "Gagal memperbarui sisa sesi.");
    notify("success", `Sisa sesi ${s.fullName}: ${next} pertemuan.`);
    await reload("students");
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await request("DELETE", `/api/admin/students/${deleting.id}`);
    setDeleteLoading(false);
    if (!res.ok) return notify("error", res.error || "Gagal menghapus murid.");
    notify("success", `Murid ${deleting.fullName} dihapus.`);
    setDeleting(null);
    await reload("students");
  };

  return (
    <section className="space-y-4" data-testid="students-tab">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Data Murid</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {students.length} murid • Aktif {counts.active || 0} • Cuti {counts.paused || 0} • Lulus {counts.graduated || 0} • Nonaktif {counts.inactive || 0}
          </p>
        </div>
        <button type="button" onClick={openNew} className={btn.primary} data-testid="student-add-button">
          <PlusCircle className="w-4 h-4" /> Tambah Murid
        </button>
      </div>

      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="relative sm:col-span-6">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputClass} pl-10`}
            placeholder="Cari nama murid atau wali..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="student-search-input"
          />
        </div>
        <select className={`${inputClass} sm:col-span-3`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} data-testid="student-status-filter">
          <option value="all">Semua Status</option>
          {STUDENT_STATUSES.map((s) => (
            <option key={s} value={s}>{STUDENT_STATUS_LABEL[s]}</option>
          ))}
        </select>
        <select className={`${inputClass} sm:col-span-3`} value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} data-testid="student-program-filter">
          <option value="all">Semua Program</option>
          {STUDENT_PROGRAMS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      <StateBlock
        loading={loading}
        error={error}
        empty={filtered.length === 0}
        emptyTitle={students.length ? "Tidak ada murid yang cocok" : "Belum ada data murid"}
        emptyText={students.length ? "Ubah kata kunci atau filter." : "Tambah murid baru atau terima pendaftar dari tab Pendaftaran Masuk."}
        onRetry={() => reload("students")}
      >
        <ul className="space-y-2.5" data-testid="student-list">
          {filtered.map((s) => {
            const g = guardianById.get(s.guardianId);
            const low = s.remainingSessions <= 1;
            const paymentStatus = paymentStatusByStudentId.get(s.id) ?? s.activePaymentStatus;
            const paymentPending =
              (Boolean(s.activeRegistrationId) && paymentStatus !== "verified") ||
              ["pending_verification", "cash_pending", "pending", "submitted"].includes(paymentStatus || "");
            return (
              <li key={s.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center gap-3" data-testid={`student-row-${s.id}`}>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900 truncate" data-testid="student-name">
                      {s.fullName}
                      {s.nickname ? <span className="font-semibold text-slate-500"> ({s.nickname})</span> : null}
                    </h3>
                    <Badge tone="program" testId="student-program">{s.program}</Badge>
                    <Badge tone={getStudentAgeCategory(s)} testId="student-age-category">{getStudentAgeCategory(s)}</Badge>
                    <Badge tone={s.status} testId="student-status">{STUDENT_STATUS_LABEL[s.status]}</Badge>
                    {paymentStatus !== "verified" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200" data-testid={`student-payment-pending-${s.id}`}>
                        <Lock className="w-3 h-3" /> Menunggu Pelunasan Perpanjangan
                      </span>
                    )}
                    {typeof s.estimatedPrice === "number" && s.estimatedPrice > 0 && (
                      <Badge tone="program" testId="student-price">
                        Rp {s.estimatedPrice.toLocaleString("id-ID")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{s.age} th • {GENDER_LABEL[s.gender]} • Jalur Kelas:</span>
                    {s.level === "Belum Ditentukan" ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        Belum Ditentukan (Asesmen)
                      </span>
                    ) : (
                      <strong className="text-slate-700">{s.level}</strong>
                    )}
                    <div className="inline-flex flex-wrap items-center gap-1 ml-1">
                      {(["Beginner", "Intermediate", "Advanced / Achievement Program"] as const).map((lvl) => {
                        const shortLabel = lvl.startsWith("Advanced") ? "Advanced" : lvl;
                        const active = s.level === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            disabled={levelBusy === s.id || active}
                            onClick={() => changeLevel(s, lvl)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                              active
                                ? "bg-brand-600 text-white border-brand-600 cursor-default"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-300"
                            }`}
                            title={`Tetapkan jalur kelas menjadi ${lvl}`}
                          >
                            {shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600" data-testid="student-guardian">
                    Wali: <strong>{g?.fullName || "— (wali tidak ditemukan)"}</strong>
                    {g && <span className="font-mono text-slate-400"> • {g.phone}</span>}
                    {s.coachId && (
                      <span className="text-brand-700 font-semibold">
                        {" "}• Pelatih: {coaches.find((c) => c.id === s.coachId)?.fullName || "Pelatih"}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-start gap-2 lg:justify-end">
                  <div className={`flex items-center gap-1 rounded-xl border px-1 py-1 ${low ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
                    <button type="button" className={btn.icon} onClick={() => changeSessions(s, -1)} disabled={sessionBusy === s.id || s.remainingSessions <= 0} aria-label="Kurangi 1 sesi" data-testid="student-session-minus-button">
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="w-16 text-center leading-tight">
                      {sessionBusy === s.id ? (
                        <Loader2 className="w-4 h-4 animate-spin mx-auto text-brand-600" />
                      ) : (
                        <span className={`block text-lg font-extrabold ${low ? "text-amber-700" : "text-slate-900"}`} data-testid="student-remaining-sessions">{s.remainingSessions}</span>
                      )}
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">sisa sesi</span>
                    </div>
                    <button type="button" className={btn.icon} onClick={() => changeSessions(s, 1)} disabled={sessionBusy === s.id} aria-label="Tambah 1 sesi" data-testid="student-session-plus-button">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {s.remainingSessions <= 0 && paymentPending ? (
                    <button
                      type="button"
                      onClick={onOpenFinance}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-sm transition"
                      data-testid="student-renewal-finance-button"
                    >
                      <Lock className="w-3.5 h-3.5" /> Lunasi di Keuangan &amp; Bayar
                    </button>
                  ) : s.remainingSessions <= 0 ? (
                    <button
                      type="button"
                      onClick={() => openRenewModal(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm transition"
                      data-testid="student-renew-package-button"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Perpanjang Paket
                    </button>
                  ) : paymentStatus !== "verified" ? (
                    <button
                      type="button"
                      onClick={onOpenFinance}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-sm transition"
                      data-testid="student-payment-finance-button"
                    >
                      <Lock className="w-3.5 h-3.5" /> Keuangan &amp; Bayar
                    </button>
                  ) : null}
                  {g && s.remainingSessions === 0 && (
                    <a
                      href={waLink(g.phone, renewalFollowUpMessage(s, g))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btn.wa} whitespace-nowrap`}
                      data-testid="student-wa-follow-up-link"
                    >
                      <Phone className="w-3.5 h-3.5" /> WA Follow-Up
                    </a>
                  )}
                  <button type="button" className={btn.icon} onClick={() => openEdit(s)} aria-label="Edit murid" data-testid="student-edit-button">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button type="button" className={`${btn.icon} hover:text-rose-600 hover:border-rose-200`} onClick={() => setDeleting(s)} aria-label="Hapus murid" data-testid="student-delete-button">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </StateBlock>

      {editing && (
        <Modal
          title={editing === "new" ? "Tambah Murid" : `Edit Murid — ${editing.fullName}`}
          onClose={() => setEditing(null)}
          testId="student-form-modal"
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setEditing(null)} disabled={saving}>Batal</button>
              <button type="button" className={btn.primary} onClick={save} disabled={saving} data-testid="student-form-submit-button">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <FormError message={formError} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nama lengkap" required>
              <input className={inputClass} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} data-testid="student-form-fullname-input" />
            </Field>
            <Field label="Nama panggilan">
              <input className={inputClass} value={form.nickname} onChange={(e) => set("nickname", e.target.value)} data-testid="student-form-nickname-input" />
            </Field>
            <Field label="Tanggal lahir" hint="Usia dihitung otomatis bila usia dikosongkan.">
              <input type="date" className={inputClass} value={form.birthDate} onChange={(e) => set("birthDate", e.target.value)} data-testid="student-form-birthdate-input" />
            </Field>
            <Field label="Usia (tahun)">
              <input type="number" min={1} max={100} inputMode="numeric" className={inputClass} value={form.age} onChange={(e) => set("age", e.target.value)} data-testid="student-form-age-input" />
            </Field>
            <Field label="Jenis kelamin">
              <select className={inputClass} value={form.gender} onChange={(e) => set("gender", e.target.value)} data-testid="student-form-gender-select">
                {GENDERS.map((g) => <option key={g} value={g}>{GENDER_LABEL[g]}</option>)}
              </select>
            </Field>
            <Field label="Orang tua / wali" required>
              <select className={inputClass} value={form.guardianId} onChange={(e) => set("guardianId", e.target.value)} data-testid="student-form-guardian-select">
                {editing !== "new" && !guardianById.has(form.guardianId) && <option value={form.guardianId}>— wali tidak ditemukan —</option>}
                {guardians.map((g) => <option key={g.id} value={g.id}>{g.fullName} ({g.phone})</option>)}
                {editing === "new" && <option value={NEW_GUARDIAN}>+ Tambah wali baru</option>}
              </select>
            </Field>
          </div>

          {editing === "new" && form.guardianId === NEW_GUARDIAN && (
            <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 space-y-3" data-testid="student-form-new-guardian">
              <p className="text-xs font-bold text-brand-800 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> Wali baru — disimpan bersamaan dengan murid (gagal salah satu, keduanya batal)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nama wali" required>
                  <input className={inputClass} value={form.gFullName} onChange={(e) => set("gFullName", e.target.value)} data-testid="student-form-guardian-name-input" />
                </Field>
                <Field label="WhatsApp wali" required>
                  <input type="tel" inputMode="tel" placeholder="0812xxxxxxx" className={inputClass} value={form.gPhone} onChange={(e) => set("gPhone", e.target.value)} data-testid="student-form-guardian-phone-input" />
                </Field>
                <Field label="Email wali">
                  <input type="email" className={inputClass} value={form.gEmail} onChange={(e) => set("gEmail", e.target.value)} data-testid="student-form-guardian-email-input" />
                </Field>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Program / Layanan">
              <select className={inputClass} value={form.program} onChange={(e) => set("program", e.target.value)} data-testid="student-form-program-select">
                <option value="">-- Belum diatur --</option>
                {SERVICE_PROGRAM_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Jalur Kelas" required>
              <select className={inputClass} value={form.level} onChange={(e) => set("level", e.target.value)} data-testid="student-form-level-select">
                {!JALUR_KELAS_OPTIONS.includes(form.level as (typeof JALUR_KELAS_OPTIONS)[number]) && form.level && (
                  <option value={form.level}>{form.level}</option>
                )}
                {JALUR_KELAS_OPTIONS.map((jalur) => (
                  <option key={jalur} value={jalur}>{jalur}</option>
                ))}
              </select>
            </Field>
            <Field label="Pelatih Utama (Tersinkron dengan Tab Pelatih)" hint="Nomor WA pelatih otomatis dipakai untuk konfirmasi & reschedule di Portal Wali.">
              <select className={inputClass} value={form.coachId} onChange={(e) => set("coachId", e.target.value)} data-testid="student-form-coach-select">
                <option value="">-- Otomatis / Pelatih Aktif Utama --</option>
                {coaches.filter((c) => c.isActive || c.id === form.coachId).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.phone})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => set("status", e.target.value)} data-testid="student-form-status-select">
                {STUDENT_STATUSES.map((s) => <option key={s} value={s}>{STUDENT_STATUS_LABEL[s]}</option>)}
              </select>
            </Field>
            <Field label="Sisa pertemuan (Sesi)">
              <div className="space-y-2">
                <input type="number" min={0} max={500} inputMode="numeric" className={inputClass} value={form.remainingSessions} onChange={(e) => set("remainingSessions", e.target.value)} data-testid="student-form-sessions-input" />
                <div className="flex flex-wrap gap-1.5" data-testid="student-session-quick-buttons">
                  <button type="button" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200 hover:bg-brand-100 min-h-[32px]" onClick={() => set("remainingSessions", String(Math.max(0, Number(form.remainingSessions || 0) + 1)))}>+1 Sesi</button>
                  <button type="button" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200 hover:bg-brand-100 min-h-[32px]" onClick={() => set("remainingSessions", String(Math.max(0, Number(form.remainingSessions || 0) + 4)))}>+4 Sesi</button>
                  <button type="button" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200 hover:bg-brand-100 min-h-[32px]" onClick={() => set("remainingSessions", String(Math.max(0, Number(form.remainingSessions || 0) + 8)))}>+8 Sesi</button>
                </div>
              </div>
            </Field>
          </div>
          <Field label="Catatan medis / khusus">
            <textarea rows={3} className={inputClass} value={form.medicalNotes} onChange={(e) => set("medicalNotes", e.target.value)} data-testid="student-form-medical-input" />
          </Field>
          {editing !== "new" && (
            <div className="space-y-2 pt-1 border-t border-slate-200" data-testid="student-progress-reports-section">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-brand-700">Riwayat Laporan Perkembangan Anak</h4>
              {loadingReports ? (
                <div className="py-4 text-center"><Loader2 className="w-5 h-5 animate-spin text-brand-600 mx-auto" /></div>
              ) : studentProgressReports.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada riwayat laporan perkembangan.</p>
              ) : (
                <ul className="space-y-2 max-h-60 overflow-y-auto">
                  {studentProgressReports.map((r) => (
                    <li key={r.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>📅 {r.sessionDate}</span>
                        <span className="text-brand-700">{r.focusSkill}</span>
                      </div>
                      <p className="text-xs text-slate-600"><strong>Level / Catatan:</strong> {r.levelNote}</p>
                      {r.coachFeedback && <p className="text-xs text-slate-600"><strong>Feedback:</strong> {r.coachFeedback}</p>}
                      {r.parentSummary && <p className="text-xs text-slate-600"><strong>Untuk Orang Tua:</strong> {r.parentSummary}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

        </Modal>
      )}

      {renewTarget && (
        <Modal
          title={renewSuccessResult ? "Tagihan Perpanjangan Dibuat" : `Perpanjang Paket Latihan — ${renewTarget.fullName}`}
          onClose={() => {
            if (!renewSubmitting) closeRenewModal();
          }}
          testId="student-renew-package-modal"
          footer={
            renewSuccessResult ? (
              <>
                <button type="button" className={btn.secondary} onClick={closeRenewModal}>Tutup</button>
                <button
                  type="button"
                  className={btn.primary}
                  onClick={() => {
                    closeRenewModal();
                    onOpenFinance();
                  }}
                  data-testid="student-renewal-open-finance-button"
                >
                  Buka Keuangan &amp; Bayar
                </button>
              </>
            ) : (
              <>
                <button type="button" className={btn.secondary} onClick={closeRenewModal} disabled={renewSubmitting}>Batal</button>
                <button
                  type="button"
                  className={btn.primary}
                  onClick={submitRenewal}
                  disabled={renewSubmitting}
                  data-testid="student-renew-package-submit-button"
                >
                  {renewSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Simpan &amp; Buat Tagihan Perpanjangan
                </button>
              </>
            )
          }
        >
          {renewSuccessResult ? (
            <div className="space-y-4" data-testid="student-renew-package-success">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                Tagihan <strong>{renewSuccessResult.registrationId}</strong> sebesar{" "}
                <strong>Rp {renewSuccessResult.estimatedPrice.toLocaleString("id-ID")}</strong> menunggu verifikasi pembayaran.
                Empat sesi akan aktif setelah admin memverifikasi pembayaran sebagai Lunas.
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <p className="text-xs font-bold text-slate-700">Link Portal Wali baru</p>
                <a
                  href={`/wali/${renewSuccessResult.newPortalToken}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-brand-700 break-all underline"
                >
                  /wali/{renewSuccessResult.newPortalToken}
                </a>
                <p className="text-[11px] text-slate-500">Link Portal Wali sebelumnya tetap aktif.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4" data-testid="student-renew-package-form">
              <FormError message={renewError} />
              <p className="text-xs text-slate-600">
                Pilih paket untuk siklus berikutnya. Kuota empat sesi tetap terkunci sampai pembayaran diverifikasi Lunas.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  { program: "Reguler 4 Pertemuan", description: "4 Sesi • Rp 150.000" },
                  { program: "Private (1-on-1)", description: "4 Sesi • Rp 250.000" },
                ] as const).map((option) => (
                  <label
                    key={option.program}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      renewProgram === option.program
                        ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100"
                        : "border-slate-200 hover:border-brand-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="renewProgram"
                      className="sr-only"
                      value={option.program}
                      checked={renewProgram === option.program}
                      onChange={() => {
                        setRenewProgram(option.program);
                        setRenewAmount(String(defaultRenewalAmount(option.program)));
                      }}
                    />
                    <span className="block text-sm font-extrabold text-slate-900">{option.program}</span>
                    <span className="block mt-1 text-xs text-slate-600">{option.description}</span>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nominal tagihan (Rp)" required>
                  <input
                    type="number"
                    min={1}
                    step={1000}
                    inputMode="numeric"
                    className={inputClass}
                    value={renewAmount}
                    onChange={(event) => setRenewAmount(event.target.value)}
                    data-testid="student-renewal-amount-input"
                  />
                </Field>
                <Field label="Metode pembayaran" required>
                  <select
                    className={inputClass}
                    value={renewMethod}
                    onChange={(event) => setRenewMethod(event.target.value as typeof renewMethod)}
                    data-testid="student-renewal-payment-method-select"
                  >
                    <option value="qris">QRIS Instan</option>
                    <option value="bank_transfer">Transfer Bank</option>
                    <option value="cash">Tunai / Cash di Kolam</option>
                  </select>
                </Field>
              </div>
              <Field label="Catatan admin (Opsional)">
                <textarea
                  rows={2}
                  className={inputClass}
                  value={renewNote}
                  onChange={(event) => setRenewNote(event.target.value)}
                  data-testid="student-renewal-note-input"
                />
              </Field>
            </div>
          )}
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Hapus Murid"
          message={<>Hapus data murid <strong>{deleting.fullName}</strong> secara permanen? Data wali tidak ikut terhapus.</>}
          loading={deleteLoading}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  );
}
