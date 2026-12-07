"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  Clock,
  Edit,
  Loader2,
  MapPin,
  MessageCircle,
  PlusCircle,
  Search,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import {
  PROGRESS_SKILLS,
  SESSION_PROGRAMS,
  SESSION_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type Coach,
  type Guardian,
  type Location,
  type ProgressReport,
  type SaveAttendanceResult,
  type ScheduleRequest,
  type SessionBalanceChange,
  type Student,
  type TrainingSession,
} from "@/types/academy";
import type { AdminRequest } from "./academy-client";
import { waLink } from "./academy-client";
import { Badge, btn, ConfirmDialog, Field, FormError, inputClass, Modal, StateBlock, STUDENT_STATUS_LABEL } from "./ui";

export const SESSION_STATUS_LABEL: Record<string, string> = {
  scheduled: "Terjadwal",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};
const SESSION_STATUS_TONE: Record<string, string> = { scheduled: "graduated", completed: "on", cancelled: "off" };

const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string; active: string }[] = [
  { value: "present", label: "Hadir (-1 Sesi)", active: "bg-emerald-600 text-white border-emerald-600" },
  { value: "excused", label: "Izin / Sakit (Kuota Tetap)", active: "bg-amber-500 text-white border-amber-500" },
  { value: "absent", label: "Alpha (-1 Sesi)", active: "bg-rose-600 text-white border-rose-600" },
];

export function attendanceSummaryMessage(
  guardian: Guardian,
  student: Student,
  session: TrainingSession,
  locationName: string,
  status: AttendanceStatus | undefined,
  notes: string
): string {
  const remaining = student.remainingSessions;
  const dateStr = formatDate(session.date);
  const timeStr = `${session.startTime} - ${session.endTime}`;
  const renewalWarning = remaining <= 0 
    ? " Peringatan: Kuota sesi ananda telah habis (0 sesi). Mohon segera lakukan perpanjangan paket latihan."
    : remaining === 1 
    ? " Pengingat: Kuota sesi hampir habis (sisa 1 sesi), mohon perpanjang paket latihan."
    : "";

  if (status === "present" || status === "hadir") {
    return `Halo Bapak/Ibu ${guardian.fullName}, konfirmasi kehadiran latihan renang Bougenville Swimming Club untuk ananda ${student.fullName} pada ${dateStr} (${timeStr}, ${locationName}) telah tercatat (Hadir). Sisa kuota sesi ananda saat ini: ${remaining} sesi.${renewalWarning}`;
  }
  if (status === "absent" || status === "alpha") {
    return `Halo Bapak/Ibu ${guardian.fullName}, pemberitahuan bahwa ketidakhadiran ananda ${student.fullName} pada sesi latihan ${dateStr} (${timeStr}) tercatat sebagai Alpha tanpa konfirmasi sebelumnya. Sesuai ketentuan klub, 1 kuota sesi tetap terpotong. Sisa kuota sesi ananda saat ini: ${remaining} sesi.${renewalWarning}`;
  }
  if (status === "excused" || status === "izin") {
    const reason = notes.trim() ? `"${notes.trim()}"` : "Izin/Sakit";
    return `Halo Bapak/Ibu ${guardian.fullName}, izin/sakit ananda ${student.fullName} pada sesi latihan ${dateStr} (${timeStr}) telah dicatat dengan alasan logis: ${reason}. Sesuai kebijakan klub, kuota sesi ananda aman (tidak dipotong). Sisa kuota sesi ananda saat ini: ${remaining} sesi.${renewalWarning}`;
  }
  return `Halo Bapak/Ibu ${guardian.fullName}, informasi absensi latihan renang Bougenville Swimming Club ananda ${student.fullName} pada ${dateStr}. Sisa kuota sesi: ${remaining} sesi.${renewalWarning}`;
}

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  return isNaN(d.getTime())
    ? date
    : d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function renewalMessage(guardian: Guardian, student: Student): string {
  return `Halo Bapak/Ibu ${guardian.fullName}, kami dari admin Bougenville Swimming Club. Sisa kuota latihan ananda ${student.fullName} saat ini tinggal ${student.remainingSessions} sesi. Yuk perpanjang paket latihannya agar jadwal renang ananda tetap berlanjut. Terima kasih.`;
}

export function sessionReminderMessage(guardian: Guardian, student: Student, session: TrainingSession, locationName: string, coachName?: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://bougenville-swimming-club.vercel.app";
  const portalUrl = guardian.portalToken ? `\nLink Portal Wali: ${origin}/wali/${guardian.portalToken}` : "";
  const coachLine = coachName ? `\nPelatih: ${coachName}` : "";
  return `Halo Bapak/Ibu ${guardian.fullName}, berikut informasi jadwal latihan renang Bougenville Swimming Club untuk ananda ${student.fullName}:\n- Hari/Tanggal: ${formatDate(session.date)}\n- Jam Latihan: ${session.startTime} - ${session.endTime} WIB\n- Lokasi Kolam: ${locationName}${coachLine}${portalUrl}\n\nMohon hadir tepat waktu. Terima kasih.`;
}
export function exhaustedPackageMessage(guardian: Guardian, student: Student): string {
  const portalUrl = guardian.portalToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/wali/${guardian.portalToken}` : "";
  return `Halo Bapak/Ibu ${guardian.fullName}, kami dari admin Bougenville Swimming Club. Paket latihan renang ananda ${student.fullName} saat ini sudah habis (0 sesi). ${portalUrl ? `Anda dapat memantau kuota dan progres ananda melalui Parent Portal:\n${portalUrl}\n\n` : ""}Segera daftarkan paket lanjutan agar jadwal latihan ananda tetap berjalan. Terima kasih.`;
}

export function progressReportMessage(guardian: Guardian, student: Student, session: TrainingSession, report: { focusSkill: string; levelNote: string; coachFeedback: string; parentSummary: string; sessionDate: string }): string {
  const portalUrl = guardian.portalToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/wali/${guardian.portalToken}` : "";
  return `Halo Bapak/Ibu ${guardian.fullName}, berikut Laporan Perkembangan Latihan Renang Bougenville Swimming Club untuk ananda ${student.fullName} (${report.sessionDate}):\n🎯 Fokus Latihan: ${report.focusSkill}\n⭐ Catatan Level: ${report.levelNote}\n💬 Feedback Pelatih: ${report.coachFeedback}\n📝 Ringkasan untuk Orang Tua: ${report.parentSummary}${portalUrl ? `\n\nPantau selengkapnya via Parent Portal:\n${portalUrl}` : ""}\nTerima kasih.`;
}

/** Memuat daftar jadwal dari API Fase 4. */
export function useSessions(request: AdminRequest, enabled: boolean) {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setLoading(true);
    const res = await request<TrainingSession[]>("GET", "/api/admin/sessions");
    setLoading(false);
    if (res.ok && Array.isArray(res.data)) {
      setSessions(res.data);
      setError(null);
    } else setError(res.error || "Gagal memuat jadwal.");
  }, [request]);
  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);
  return { sessions, loading, error, reload };
}

interface SessionForm {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  locationId: string;
  coachId: string;
  program: string;
  status: string;
  notes: string;
  studentIds: string[];
}

export default function SessionsTab({
  sessionsState,
  students,
  guardianById,
  coaches,
  locations,
  request,
  reloadStudents,
  notify,
  onOpenProgressReport,
}: {
  sessionsState: ReturnType<typeof useSessions>;
  students: Student[];
  guardianById: Map<string, Guardian>;
  coaches: Coach[];
  locations: Location[];
  request: AdminRequest;
  reloadStudents: () => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
  onOpenProgressReport?: (studentId: string) => void;
}) {
  const { sessions, loading, error, reload } = sessionsState;
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<TrainingSession | "new" | null>(null);
  const [form, setForm] = useState<SessionForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerProgram, setPickerProgram] = useState("all");
  const [deleting, setDeleting] = useState<TrainingSession | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [attendanceFor, setAttendanceFor] = useState<TrainingSession | null>(null);
  const [followUpSession, setFollowUpSession] = useState<TrainingSession | null>(null);
  const [scheduleRequests, setScheduleRequests] = useState<ScheduleRequest[]>([]);
  const [reqActionLoading, setReqActionLoading] = useState<string | null>(null);
  const [approvedReqFollowUp, setApprovedReqFollowUp] = useState<ScheduleRequest | null>(null);

  const loadScheduleRequests = useCallback(async () => {
    const res = await request<ScheduleRequest[]>("GET", "/api/admin/schedule-requests");
    if (res.ok && Array.isArray(res.data)) {
      setScheduleRequests(res.data);
    }
  }, [request]);

  useEffect(() => {
    loadScheduleRequests();
  }, [loadScheduleRequests]);

  const handleScheduleRequestAction = async (reqItem: ScheduleRequest, action: "approve" | "reject") => {
    let adminNote = "";
    if (action === "reject") {
      const promptNote = window.prompt(
        `Masukkan alasan penolakan / saran jadwal pengganti untuk ${reqItem.studentName} (opsional):`,
        "Mohon pilih jam lain karena slot tersebut sudah terisi."
      );
      if (promptNote === null) return;
      adminNote = promptNote.trim();
    }
    setReqActionLoading(reqItem.id);
    const res = await request<{ scheduleRequest: ScheduleRequest }>(
      "PATCH",
      `/api/admin/schedule-requests/${reqItem.id}`,
      { action, adminNote }
    );
    setReqActionLoading(null);
    if (!res.ok) {
      return notify("error", res.error || "Gagal memproses pengajuan jadwal.");
    }
    if (action === "approve") {
      setApprovedReqFollowUp(res.data?.scheduleRequest || { ...reqItem, status: "approved" });
      notify(
        "success",
        `Pengajuan jadwal ${reqItem.studentName} (${reqItem.slots.length} sesi) disetujui & masuk daftar Jadwal & Absensi.`
      );
      await Promise.all([reload(), loadScheduleRequests()]);
    } else {
      notify("success", `Pengajuan jadwal ${reqItem.studentName} ditolak dengan catatan.`);
      await loadScheduleRequests();
    }
  };

  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const coachById = useMemo(() => new Map(coaches.map((c) => [c.id, c])), [coaches]);
  const locationById = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const today = todayLocal();
  const { upcoming, past } = useMemo(() => {
    const list = sessions.filter((s) => statusFilter === "all" || s.status === statusFilter);
    const byStart = (a: TrainingSession, b: TrainingSession) =>
      a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date);
    return {
      upcoming: list.filter((s) => s.date >= today).sort(byStart),
      past: list.filter((s) => s.date < today).sort((a, b) => byStart(b, a)),
    };
  }, [sessions, statusFilter, today]);

  const describeChanges = (changes: SessionBalanceChange[]) => {
    const minus = changes.filter((c) => c.to < c.from).length;
    const plus = changes.filter((c) => c.to > c.from).length;
    return [minus ? `${minus} kuota dipotong` : "", plus ? `${plus} kuota dikembalikan` : ""].filter(Boolean).join(", ");
  };

  const openForm = (s: TrainingSession | "new") => {
    setForm(
      s === "new"
        ? {
            title: "",
            date: today,
            startTime: "07:00",
            endTime: "08:00",
            locationId: locations.find((l) => l.isActive)?.id || "",
            coachId: coaches.find((c) => c.isActive)?.id || "",
            program: "Kids",
            status: "scheduled",
            notes: "",
            studentIds: [],
          }
        : {
            title: s.title,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            locationId: s.locationId,
            coachId: s.coachId,
            program: s.program,
            status: s.status,
            notes: s.notes || "",
            studentIds: [...s.studentIds],
          }
    );
    setPickerQuery("");
    setPickerProgram("all");
    setFormError(null);
    setEditing(s);
  };

  const set = <K extends keyof SessionForm>(k: K, v: SessionForm[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const pickable = useMemo(() => {
    if (!form) return [];
    const q = pickerQuery.trim().toLowerCase();
    return students
      .filter((s) => s.status === "active" || s.status === "paused" || form.studentIds.includes(s.id))
      .filter((s) => pickerProgram === "all" || s.program === pickerProgram)
      .filter((s) => !q || s.fullName.toLowerCase().includes(q) || (s.nickname || "").toLowerCase().includes(q));
  }, [students, form, pickerQuery, pickerProgram]);

  const toggleStudent = (id: string) =>
    setForm((f) =>
      f ? { ...f, studentIds: f.studentIds.includes(id) ? f.studentIds.filter((x) => x !== id) : [...f.studentIds, id] } : f
    );

  const save = async () => {
    if (!editing || !form) return;
    if (!form.title.trim()) return setFormError("Judul sesi wajib diisi.");
    if (!form.locationId) return setFormError("Pilih lokasi kolam (tambahkan di tab Pelatih & Lokasi bila belum ada).");
    if (!form.coachId) return setFormError("Pilih pelatih (tambahkan di tab Pelatih & Lokasi bila belum ada).");
    if (form.endTime <= form.startTime) return setFormError("Jam selesai harus setelah jam mulai.");
    const body: Record<string, unknown> = {
      title: form.title.trim(),
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      locationId: form.locationId,
      coachId: form.coachId,
      program: form.program,
      notes: form.notes.trim(),
      studentIds: form.studentIds,
    };
    if (editing !== "new") body.status = form.status;
    setSaving(true);
    const res =
      editing === "new"
        ? await request<TrainingSession>("POST", "/api/admin/sessions", body)
        : await request<TrainingSession>("PATCH", `/api/admin/sessions/${editing.id}`, body);
    setSaving(false);
    if (!res.ok) return setFormError(res.error || "Gagal menyimpan jadwal.");
    const changes = (res.body?.balanceChanges as SessionBalanceChange[] | undefined) || []; const wasNew = editing === "new"; setEditing(null); if (wasNew && res.data && res.data.studentIds?.length > 0) { setFollowUpSession(res.data); }
    notify("success", `Jadwal "${res.data?.title}" tersimpan.${changes.length ? ` ${describeChanges(changes)}.` : ""}`);
    await Promise.all([reload(), changes.length ? reloadStudents() : Promise.resolve()]);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await request("DELETE", `/api/admin/sessions/${deleting.id}`);
    setDeleteLoading(false);
    if (!res.ok) return notify("error", res.error || "Gagal menghapus jadwal.");
    const changes = (res.body?.balanceChanges as SessionBalanceChange[] | undefined) || [];
    notify("success", `Jadwal "${deleting.title}" dihapus.${changes.length ? ` ${describeChanges(changes)}.` : ""}`);
    setDeleting(null);
    await Promise.all([reload(), changes.length ? reloadStudents() : Promise.resolve()]);
  };

  const renderCard = (s: TrainingSession) => {
    const loc = locationById.get(s.locationId);
    const coach = coachById.get(s.coachId);
    const lowCount = s.studentIds.filter((id) => (studentById.get(id)?.remainingSessions ?? 99) <= 1).length;
    return (
      <li key={s.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3" data-testid={`session-row-${s.id}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900" data-testid="session-title">{s.title}</h3>
              <Badge tone="program">{s.program}</Badge>
              <Badge tone={SESSION_STATUS_TONE[s.status]} testId="session-status">{SESSION_STATUS_LABEL[s.status]}</Badge>
            </div>
            <p className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5 text-brand-600" />{formatDate(s.date)}</span>
              <span className="inline-flex items-center gap-1 font-bold"><Clock className="w-3.5 h-3.5 text-brand-600" />{s.startTime}–{s.endTime}</span>
            </p>
            <p className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{loc?.name || "— lokasi dihapus"}</span>
              <span className="inline-flex items-center gap-1"><UserCheck className="w-3.5 h-3.5" />{coach?.fullName || "— pelatih dihapus"}</span>
              <span className="inline-flex items-center gap-1" data-testid="session-participant-count"><Users className="w-3.5 h-3.5" />{s.studentIds.length} peserta</span>
            </p>
          </div>
          {lowCount > 0 && (
            <span className="flex-shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold" data-testid="session-low-quota-badge">
              <AlertTriangle className="w-3.5 h-3.5" /> {lowCount} kuota ≤ 1
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`${btn.primary} flex-1 bg-teal-600 hover:bg-teal-700`}
            onClick={() => setAttendanceFor(s)}
            disabled={s.status === "cancelled" || s.studentIds.length === 0}
            data-testid="session-attendance-button"
          >
            <ClipboardCheck className="w-4 h-4" /> Isi Absensi
          </button>
          {s.status === "scheduled" && s.studentIds.length > 0 && (<button type="button" className={btn.wa} onClick={() => setFollowUpSession(s)} title="Kirim info jadwal ke WhatsApp orang tua/wali" data-testid="session-wa-followup-button"><MessageCircle className="w-4 h-4" /> Kirim WA</button>)}<button type="button" className={btn.icon} onClick={() => openForm(s)} aria-label="Edit jadwal" data-testid="session-edit-button">
            <Edit className="w-4 h-4" />
          </button>
          <button type="button" className={`${btn.icon} hover:text-rose-600 hover:border-rose-200`} onClick={() => setDeleting(s)} aria-label="Hapus jadwal" data-testid="session-delete-button">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <section className="space-y-4" data-testid="sessions-tab">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Jadwal & Absensi</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {sessions.length} jadwal • Hadir memotong 1 kuota sesi otomatis; koreksi ke Izin/Alpha mengembalikannya.
          </p>
        </div>
        <div className="flex gap-2">
          <select className={`${inputClass} w-auto`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} data-testid="session-status-filter">
            <option value="all">Semua Status</option>
            {SESSION_STATUSES.map((s) => <option key={s} value={s}>{SESSION_STATUS_LABEL[s]}</option>)}
          </select>
          <button type="button" onClick={() => openForm("new")} className={btn.primary} data-testid="session-add-button">
            <PlusCircle className="w-4 h-4" /> Buat Jadwal
          </button>
        </div>
      </div>

            {approvedReqFollowUp && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-emerald-950">
                Pengajuan Jadwal {approvedReqFollowUp.studentName} Disetujui & Siap Absensi!
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Jadwal sudah otomatis masuk ke daftar di bawah (tombol "Isi Absensi"). Klik tombol di bawah untuk mengabari orang tua/wali via WhatsApp:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setApprovedReqFollowUp(null)}
              className="text-xs font-bold text-emerald-800 hover:underline px-2 py-1"
            >
              Tutup
            </button>
          </div>
          {(() => {
            const gd = guardianById.get(approvedReqFollowUp.guardianId);
            const origin = typeof window !== "undefined" ? window.location.origin : "https://bougenville-swimming-club.vercel.app";
            const portalUrl = gd?.portalToken ? `\n\nCek jadwal lengkap & absensi di Portal Wali:\n${origin}/wali/${gd.portalToken}` : "";
            const msg =
              `Halo Bapak/Ibu ${approvedReqFollowUp.guardianName}, pengajuan jadwal latihan renang Bougenville Swimming Club untuk ananda ${approvedReqFollowUp.studentName} telah *DISETUJUI* oleh Admin:\n` +
              approvedReqFollowUp.slots
                .map((sl, idx) => `${idx + 1}. ${formatDate(sl.date)} | Pukul ${sl.startTime} - ${sl.endTime} WIB | Kolam: ${sl.locationName}`)
                .join("\n") +
              portalUrl +
              `\n\nMohon hadir tepat waktu sesuai jadwal & lokasi kolam di atas. Sampai jumpa di kolam latihan!`;
            return (
              <a
                href={waLink(approvedReqFollowUp.guardianPhone, msg)}
                target="_blank"
                rel="noopener noreferrer"
                className={btn.wa}
              >
                <MessageCircle className="w-4 h-4" /> Kirim WhatsApp Persetujuan ke {approvedReqFollowUp.guardianName}
              </a>
            );
          })()}
        </div>
      )}

      {scheduleRequests.filter((r) => r.status === "pending").length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> Pengajuan Jadwal Baru dari Orang Tua/Wali ({scheduleRequests.filter((r) => r.status === "pending").length})
            </h3>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {scheduleRequests
              .filter((r) => r.status === "pending")
              .map((reqItem) => {
                const st = studentById.get(reqItem.studentId);
                const busy = reqActionLoading === reqItem.id;
                return (
                  <div key={reqItem.id} className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{reqItem.studentName}</p>
                        <p className="text-xs text-slate-500">
                          Wali: <strong className="text-slate-700">{reqItem.guardianName}</strong> • Sisa kuota saat ini:{" "}
                          <strong className="text-brand-700">{st?.remainingSessions ?? "-"} sesi</strong>
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                        {reqItem.slots.length} Sesi Diajukan
                      </span>
                    </div>
                    <ul className="text-xs text-slate-700 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {reqItem.slots.map((sl, idx) => (
                        <li key={idx} className="font-medium">
                          <strong>Sesi {idx + 1}:</strong> {formatDate(sl.date)} • <strong>{sl.startTime}-{sl.endTime} WIB</strong> • {sl.locationName}
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleScheduleRequestAction(reqItem, "approve")}
                        className={`${btn.primary} flex-1 bg-emerald-600 hover:bg-emerald-700`}
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />} Setujui Jadwal
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleScheduleRequestAction(reqItem, "reject")}
                        className={`${btn.secondary} text-rose-700 border-rose-200 hover:bg-rose-50`}
                      >
                        Tolak / Minta Ganti
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {followUpSession && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 space-y-3 shadow-sm" data-testid="session-whatsapp-followup-banner">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-emerald-950">Jadwal "{followUpSession.title}" Berhasil Dibuat - Kirim Follow-up WhatsApp ke Wali</p>
              <p className="text-xs text-emerald-800 mt-0.5">{formatDate(followUpSession.date)} ({followUpSession.startTime}-{followUpSession.endTime}) - {locationById.get(followUpSession.locationId)?.name || "Kolam"}</p>
            </div>
            <button type="button" onClick={() => setFollowUpSession(null)} className="text-xs font-bold text-emerald-800 hover:underline px-2 py-1">Tutup</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {followUpSession.studentIds.map((sid) => {
              const st = studentById.get(sid);
              const gd = st ? guardianById.get(st.guardianId) : undefined;
              if (!st || !gd) return null;
              const locName = locationById.get(followUpSession.locationId)?.name || "Kolam Renang";
              const coachName = coachById.get(followUpSession.coachId)?.fullName;
              return (
                <a key={sid} href={waLink(gd.phone, sessionReminderMessage(gd, st, followUpSession, locName, coachName))} target="_blank" rel="noopener noreferrer" className={btn.wa} data-testid={`followup-wa-student-${sid}`}>
                  <MessageCircle className="w-3.5 h-3.5" /> Kirim WA ke Wali {st.fullName} ({gd.fullName})
                </a>
              );
            })}
          </div>
        </div>
      )}
      <StateBlock
        loading={loading}
        error={error}
        empty={upcoming.length + past.length === 0}
        emptyTitle={sessions.length ? "Tidak ada jadwal dengan status ini" : "Belum ada jadwal latihan"}
        emptyText={sessions.length ? "Ubah filter status." : "Buat jadwal pertama: pilih tanggal, jam, kolam, pelatih, dan peserta."}
        onRetry={reload}
      >
        <div className="space-y-6">
          {upcoming.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-700">Hari ini & mendatang</h3>
              <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-testid="session-list-upcoming">{upcoming.map(renderCard)}</ul>
            </div>
          )}
          {past.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Sebelumnya</h3>
              <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-testid="session-list-past">{past.map(renderCard)}</ul>
            </div>
          )}
        </div>
      </StateBlock>

      {editing && form && (
        <Modal
          title={editing === "new" ? "Buat Jadwal Latihan" : `Edit Jadwal — ${editing.title}`}
          onClose={() => setEditing(null)}
          testId="session-form-modal"
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setEditing(null)} disabled={saving}>Batal</button>
              <button type="button" className={btn.primary} onClick={save} disabled={saving} data-testid="session-form-submit-button">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <FormError message={formError} />
          <Field label="Judul sesi" required>
            <input className={inputClass} placeholder="Sesi Pagi Kids & Baby" value={form.title} onChange={(e) => set("title", e.target.value)} data-testid="session-form-title-input" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Tanggal" required>
              <input type="date" className={inputClass} value={form.date} onChange={(e) => set("date", e.target.value)} data-testid="session-form-date-input" />
            </Field>
            <Field label="Mulai" required>
              <input type="time" className={inputClass} value={form.startTime} onChange={(e) => set("startTime", e.target.value)} data-testid="session-form-start-input" />
            </Field>
            <Field label="Selesai" required>
              <input type="time" className={inputClass} value={form.endTime} onChange={(e) => set("endTime", e.target.value)} data-testid="session-form-end-input" />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Lokasi kolam" required>
              <select className={inputClass} value={form.locationId} onChange={(e) => set("locationId", e.target.value)} data-testid="session-form-location-select">
                <option value="">— Pilih lokasi —</option>
                {locations.filter((l) => l.isActive || l.id === form.locationId).map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.city})</option>
                ))}
              </select>
            </Field>
            <Field label="Pelatih" required>
              <select className={inputClass} value={form.coachId} onChange={(e) => set("coachId", e.target.value)} data-testid="session-form-coach-select">
                <option value="">— Pilih pelatih —</option>
                {coaches.filter((c) => c.isActive || c.id === form.coachId).map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </Field>
            <Field label="Program" required>
              <select className={inputClass} value={form.program} onChange={(e) => set("program", e.target.value)} data-testid="session-form-program-select">
                {SESSION_PROGRAMS.map((p) => <option key={p} value={p}>{p === "Mixed" ? "Mixed (campuran)" : p}</option>)}
              </select>
            </Field>
            {editing !== "new" && (
              <Field label="Status">
                <select className={inputClass} value={form.status} onChange={(e) => set("status", e.target.value)} data-testid="session-form-status-select">
                  {SESSION_STATUSES.map((s) => <option key={s} value={s}>{SESSION_STATUS_LABEL[s]}</option>)}
                </select>
              </Field>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 p-3 space-y-2.5" data-testid="session-form-student-picker">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">Peserta ({form.studentIds.length} dipilih)</span>
              <button
                type="button"
                className="text-xs font-bold text-brand-700 hover:underline min-h-[32px]"
                onClick={() => set("studentIds", Array.from(new Set([...form.studentIds, ...pickable.map((s) => s.id)])))}
                data-testid="session-form-select-all-button"
              >
                Pilih semua yang tampil
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input className={`${inputClass} pl-9`} placeholder="Cari murid..." value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} data-testid="session-form-student-search" />
              </div>
              <select className={inputClass} value={pickerProgram} onChange={(e) => setPickerProgram(e.target.value)} data-testid="session-form-student-program-filter">
                <option value="all">Semua Program</option>
                {SESSION_PROGRAMS.filter((p) => p !== "Mixed").map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-100">
              {pickable.length === 0 && <li className="p-3 text-xs text-slate-500 text-center">Tidak ada murid aktif yang cocok.</li>}
              {pickable.map((s) => {
                const checked = form.studentIds.includes(s.id);
                return (
                  <li key={s.id}>
                    <label className={`flex items-center gap-3 px-3 min-h-[48px] cursor-pointer ${checked ? "bg-brand-50" : "hover:bg-slate-50"}`}>
                      <input type="checkbox" className="w-5 h-5 accent-brand-600" checked={checked} onChange={() => toggleStudent(s.id)} data-testid={`session-form-student-checkbox-${s.id}`} />
                      <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800 truncate">{s.fullName}</span>
                      <span className="text-[11px] text-slate-500">{s.program}</span>
                      <span className={`text-[11px] font-bold ${s.remainingSessions <= 1 ? "text-amber-700" : "text-slate-500"}`}>{s.remainingSessions} sesi</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {editing !== "new" && (
              <p className="text-[11px] text-slate-500">Menghapus peserta yang sudah tercatat hadir akan mengembalikan 1 kuota sesinya.</p>
            )}
          </div>
          <Field label="Catatan">
            <textarea rows={2} className={inputClass} value={form.notes} onChange={(e) => set("notes", e.target.value)} data-testid="session-form-notes-input" />
          </Field>
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Hapus Jadwal"
          message={
            <>
              Hapus jadwal <strong>{deleting.title}</strong> ({formatDate(deleting.date)})? Kuota murid yang sudah terpotong dari
              absensi sesi ini akan dikembalikan +1, lalu catatan absensinya ikut dihapus.
            </>
          }
          loading={deleteLoading}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      {attendanceFor && (
        <AttendancePanel
          session={attendanceFor}
          studentById={studentById}
          guardianById={guardianById}
          locationName={locationById.get(attendanceFor.locationId)?.name || "Kolam"}
          request={request}
          notify={notify}
          onClose={() => setAttendanceFor(null)}
          onSaved={async (result) => {
            await Promise.all([reload(), reloadStudents()]);
            setAttendanceFor(null);
            const exhausted = result.quotaExhausted.length;
            notify(
              "success",
              `Absensi tersimpan (${result.attendance.filter((a) => a.status === "present").length} hadir). ${
                describeChanges(result.balanceChanges) || "Tidak ada perubahan kuota"
              }.${exhausted ? ` ${exhausted} murid hadir dengan kuota 0 (tidak dipotong).` : ""}`
            );
          }}
        />
      )}
    </section>
  );
}

function AttendancePanel({
  session,
  studentById,
  guardianById,
  locationName,
  request,
  notify,
  onClose,
  onSaved,
}: {
  session: TrainingSession;
  studentById: Map<string, Student>;
  guardianById: Map<string, Guardian>;
  locationName: string;
  request: AdminRequest;
  notify: (type: "success" | "error", message: string) => void;
  onClose: () => void;
  onSaved: (result: SaveAttendanceResult) => Promise<void>;
}) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus | undefined>>({});
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [existing, setExisting] = useState<Record<string, AttendanceRecord>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await request<{ attendance: AttendanceRecord[] }>("GET", `/api/admin/sessions/${session.id}/attendance`);
      if (cancelled) return;
      setLoading(false);
      if (!res.ok || !res.data) return setLoadError(res.error || "Gagal memuat absensi.");
      const map: Record<string, AttendanceRecord> = {};
      const m: Record<string, AttendanceStatus> = {};
      const n: Record<string, string> = {};
      for (const a of res.data.attendance) {
        map[a.studentId] = a;
        m[a.studentId] = a.status;
        if (a.notes) n[a.studentId] = a.notes;
      }
      setExisting(map);
      setMarks(m);
      setNotesMap(n);
    })();
    return () => {
      cancelled = true;
    };
  }, [request, session.id]);

  const markedCount = session.studentIds.filter((id) => marks[id]).length;

  const save = async () => {
    const records = session.studentIds
      .filter((id) => marks[id])
      .map((id) => ({
        studentId: id,
        status: marks[id],
        notes: notesMap[id] ?? existing[id]?.notes ?? "",
      }));
    if (!records.length) return setSaveError("Pilih status minimal untuk satu murid.");
    setSaving(true);
    setSaveError(null);
    const res = await request<SaveAttendanceResult>("POST", `/api/admin/sessions/${session.id}/attendance`, { records });
    setSaving(false);
    if (!res.ok || !res.data) return setSaveError(res.error || "Gagal menyimpan absensi.");
    await onSaved(res.data);
  };

  return (
    <Modal
      title={`Absensi — ${session.title}`}
      onClose={() => !saving && onClose()}
      testId="attendance-panel"
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose} disabled={saving}>Tutup</button>
          <button type="button" className={`${btn.primary} bg-teal-600 hover:bg-teal-700`} onClick={save} disabled={saving || loading || !!loadError} data-testid="attendance-save-button">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Absensi ({markedCount}/{session.studentIds.length})
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>{formatDate(session.date)} • {session.startTime}–{session.endTime}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold"
          onClick={() => setMarks((m) => ({ ...m, ...Object.fromEntries(session.studentIds.map((id) => [id, "present" as const])) }))}
          disabled={loading}
          data-testid="attendance-mark-all-present-button"
        >
          <CheckCheck className="w-4 h-4" /> Tandai semua Hadir
        </button>
      </div>
      <FormError message={saveError || loadError} />
      {loading ? (
        <div className="py-10 text-center"><Loader2 className="w-7 h-7 animate-spin text-brand-600 mx-auto" /></div>
      ) : (
        <ul className="space-y-2.5" data-testid="attendance-list">
          {session.studentIds.map((id) => {
            const s = studentById.get(id);
            const g = s ? guardianById.get(s.guardianId) : undefined;
            const low = s ? s.remainingSessions <= 1 : false;
            const prev = existing[id];
            const currentStatus = marks[id];
            const currentNotes = notesMap[id] ?? prev?.notes ?? "";

            return (
              <li key={id} className={`rounded-2xl border p-3.5 space-y-2.5 ${low ? "border-amber-300 bg-amber-50/50" : "border-slate-200 bg-white"}`} data-testid={`attendance-row-${id}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{s?.fullName || "Murid sudah dihapus"}</p>
                    <p className="text-[11px] text-slate-500">
                      {s ? `${s.program} • ${STUDENT_STATUS_LABEL[s.status]}` : id}
                      {prev && <> • tersimpan: {ATTENDANCE_OPTIONS.find((o) => o.value === prev.status)?.label}{prev.sessionDeducted ? " (kuota terpotong)" : ""}</>}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className={`block text-lg font-extrabold leading-none ${low ? "text-amber-700" : "text-slate-900"}`} data-testid="attendance-remaining-sessions">
                      {s?.remainingSessions ?? "—"}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-500">sisa sesi</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={`Status absensi ${s?.fullName || id}`}>
                  {ATTENDANCE_OPTIONS.map((o) => {
                    const active = currentStatus === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setMarks((m) => ({ ...m, [id]: o.value }))}
                        className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold transition-colors px-1 ${active ? o.active : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                        data-testid={`attendance-${o.value}-button`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>

                {currentStatus === "excused" && (
                  <div className="space-y-1 pt-1" data-testid={`attendance-excused-notes-${id}`}>
                    <label className="text-[11px] font-bold text-amber-800">Alasan Izin / Sakit (Wajib diisi dengan alasan logis)</label>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="Contoh: Demam / acara keluarga (konfirmasi H-1)"
                      value={currentNotes}
                      onChange={(e) => setNotesMap((nm) => ({ ...nm, [id]: e.target.value }))}
                      data-testid={`attendance-reason-input-${id}`}
                    />
                  </div>
                )}

                {s && g && currentStatus && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                    <a
                      href={waLink(g.phone, attendanceSummaryMessage(g, s, session, locationName, currentStatus, currentNotes))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btn.wa}
                      data-testid={`attendance-wa-link-${id}`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Kirim WhatsApp Wali
                    </a>
                    {low && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold" data-testid="attendance-low-quota-badge">
                        <AlertTriangle className="w-3.5 h-3.5" /> Kuota hampir habis
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
