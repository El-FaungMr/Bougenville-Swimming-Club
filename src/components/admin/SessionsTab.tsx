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
  Lock,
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
import { normalizeTrainingSession, safeDateString, safeString } from "@/lib/academy-normalize";
import { Badge, btn, ConfirmDialog, Field, FormError, inputClass, Modal, StateBlock, STUDENT_STATUS_LABEL } from "./ui";

export const SESSION_STATUS_LABEL: Record<string, string> = {
  pending_guardian: "Menunggu Persetujuan Wali",
  scheduled: "Terjadwal",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function normalizeScheduleRequest(value: unknown): ScheduleRequest {
  const request = value !== null && typeof value === "object"
    ? value as Partial<ScheduleRequest>
    : {};
  const slots = Array.isArray(request.slots) ? request.slots : [];
  return {
    ...request,
    id: safeString(request.id),
    guardianId: safeString(request.guardianId),
    guardianName: safeString(request.guardianName),
    guardianPhone: safeString(request.guardianPhone),
    studentId: safeString(request.studentId),
    studentName: safeString(request.studentName),
    status: safeString(request.status),
    adminNote: safeString(request.adminNote),
    createdAt: safeDateString(request.createdAt),
    updatedAt: safeDateString(request.updatedAt),
    slots: slots
      .filter((slot) => slot !== null && typeof slot === "object")
      .map((slot) => ({
        ...slot,
        date: safeDateString(slot.date, true),
        startTime: safeString(slot.startTime),
        endTime: safeString(slot.endTime),
        locationId: safeString(slot.locationId),
        locationName: safeString(slot.locationName),
      })),
  } as ScheduleRequest;
}

const SESSION_STATUS_TONE: Record<string, string> = { pending_guardian: "pending", scheduled: "graduated", completed: "on", cancelled: "off" };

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

function addMinutesToTime(startTime: string, minutesToAdd: number): string {
  const [hh, mm] = startTime.split(":").map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return startTime;
  const total = (hh * 60 + mm + minutesToAdd) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function getDurationForProgram(program: string): number {
  return program.toLowerCase().includes("reguler") ? 90 : 60;
}

function getMaxParticipantsForProgram(program: string): number {
  if (program.toLowerCase().includes("private")) return 1;
  if (program.toLowerCase().includes("reguler")) return 4;
  return 10;
}

type OfficialProgram = "Reguler 4 Pertemuan" | "Private (1-on-1)";
const OFFICIAL_PROGRAMS: readonly OfficialProgram[] = [
  "Reguler 4 Pertemuan",
  "Private (1-on-1)",
];

function normalizeStudentProgram(program?: string | null): OfficialProgram {
  return (program || "").trim().toLowerCase().includes("private")
    ? "Private (1-on-1)"
    : "Reguler 4 Pertemuan";
}

function matchesProgramFilter(studentProgram: string | undefined, filterProgram: string): boolean {
  if (filterProgram === "all") return true;
  const normFilter = filterProgram.toLowerCase();
  const normStudent = (studentProgram || "").trim().toLowerCase();
  if (normFilter.includes("private")) {
    return normStudent.includes("private");
  }
  if (normFilter.includes("reguler")) {
    return normStudent.includes("reguler");
  }
  return normStudent === normFilter;
}

function getAgeBracketLabel(age: number): string {
  if (age <= 5) return "Usia Dini (3-5 th)";
  if (age <= 12) return "Anak (6-12 th)";
  if (age <= 17) return "Remaja (13-17 th)";
  return "Dewasa (18+ th)";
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
  if (session.status === "pending_guardian") {
    return `Halo Bapak/Ibu ${guardian.fullName}, admin Bougenville Swimming Club telah membuat usulan jadwal latihan renang untuk ananda ${student.fullName} dan saat ini masih menunggu persetujuan dari Bapak/Ibu:\n- Hari/Tanggal: ${formatDate(session.date)}\n- Jam Latihan: ${session.startTime} - ${session.endTime} WIB\n- Lokasi Kolam: ${locationName}${coachLine}${portalUrl}\n\nMohon segera buka Link Portal Wali di atas untuk mengonfirmasi (Terima Jadwal) atau mengajukan perubahan jadwal (Reschedule) jika berhalangan. Terima kasih.`;
  }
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
      setSessions(res.data.map(normalizeTrainingSession));
      setError(null);
    } else setError(res.error || "Gagal memuat jadwal.");
  }, [request]);
  const silentReload = useCallback(async () => {
    const res = await request<TrainingSession[]>("GET", "/api/admin/sessions");
    if (res.ok && Array.isArray(res.data)) {
      const normalized = res.data.map(normalizeTrainingSession);
      setSessions((prev) => (JSON.stringify(prev) === JSON.stringify(normalized) ? prev : normalized));
      setError(null);
    }
  }, [request]);
  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);
  return { sessions, loading, error, reload, silentReload };
}

function addSixtyMinutes(start: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec((start || "").trim());
  if (!match) return start || "09:00";
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m)) return start;
  const total = (h * 60 + m + 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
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

function isSessionWithin48Hours(dateStr?: string, endTimeStr?: string, fallbackIso?: string): boolean {
  const now = Date.now();
  const limitMs = 48 * 60 * 60 * 1000;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const t = endTimeStr && /^\d{2}:\d{2}$/.test(endTimeStr) ? endTimeStr : "23:59";
    const dt = new Date(`${dateStr}T${t}:00+07:00`).getTime();
    if (!Number.isNaN(dt)) return now - dt <= limitMs;
  }
  if (fallbackIso) {
    const created = new Date(fallbackIso).getTime();
    if (!Number.isNaN(created)) return now - created <= limitMs;
  }
  return true;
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
  paymentStatusByStudentId,
  onOpenFinance,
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
  paymentStatusByStudentId: Map<string, string | undefined>;
  onOpenFinance: () => void;
  onOpenProgressReport?: (studentId: string) => void;
}) {
  const { sessions, loading, error, reload } = sessionsState;
  const [sessionStudentQuery, setSessionStudentQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<TrainingSession | "new" | null>(null);
  const [form, setForm] = useState<SessionForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [groupMode, setGroupMode] = useState<"level" | "age" | "both">("level");
  const [pickerLevel, setPickerLevel] = useState<string>("all");
  const [pickerAgeGroup, setPickerAgeGroup] = useState<string>("all");
  const [pickerProgram, setPickerProgram] = useState("all");
  const [lockedProgramFilter, setLockedProgramFilter] = useState<OfficialProgram | null>(null);
  const [deleting, setDeleting] = useState<TrainingSession | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [attendanceFor, setAttendanceFor] = useState<TrainingSession | null>(null);
  const [followUpSession, setFollowUpSession] = useState<TrainingSession | null>(null);
  const [scheduleRequests, setScheduleRequests] = useState<ScheduleRequest[]>([]);
  const [reqActionLoading, setReqActionLoading] = useState<string | null>(null);
  const [approvedReqFollowUp, setApprovedReqFollowUp] = useState<ScheduleRequest | null>(null);

  const loadScheduleRequests = useCallback(async () => {
    const res = await request<ScheduleRequest[]>("GET", "/api/admin/schedule-requests");
    if (res.ok && Array.isArray(res.data)) {
      const normalized = res.data.map(normalizeScheduleRequest);
      setScheduleRequests((prev) => (JSON.stringify(prev) === JSON.stringify(normalized) ? prev : normalized));
    }
  }, [request]);

  useEffect(() => {
    loadScheduleRequests();
    const syncIfIdle = () => {
      if (document.visibilityState === "visible" && !editing && !attendanceFor) {
        loadScheduleRequests();
      }
    };
    const interval = window.setInterval(syncIfIdle, 15000);
    window.addEventListener("focus", syncIfIdle);
    document.addEventListener("visibilitychange", syncIfIdle);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncIfIdle);
      document.removeEventListener("visibilitychange", syncIfIdle);
    };
  }, [loadScheduleRequests, editing, attendanceFor]);

  const handleScheduleRequestAction = async (
    reqItem: ScheduleRequest,
    action: "approve" | "reject",
    slotIndex?: number
  ) => {
    let adminNote = "";
    const slotLabel = typeof slotIndex === "number" ? `Sesi ${slotIndex + 1} (${formatDate(reqItem.slots[slotIndex].date)})` : `${reqItem.slots.length} sesi`;
    if (action === "reject") {
      const promptNote = window.prompt(
        `Masukkan alasan penolakan / saran jadwal pengganti untuk ${reqItem.studentName} - ${slotLabel}:`,
        "Mohon pilih jam/tanggal lain karena slot tersebut sudah terisi."
      );
      if (promptNote === null) return;
      adminNote = promptNote.trim();
    }
    const loadKey = typeof slotIndex === "number" ? `${reqItem.id}-${slotIndex}` : reqItem.id;
    setReqActionLoading(loadKey);
    const res = await request<{ scheduleRequest: ScheduleRequest }>(
      "PATCH",
      `/api/admin/schedule-requests/${reqItem.id}`,
      { action, adminNote, slotIndex }
    );
    setReqActionLoading(null);
    if (!res.ok) {
      return notify("error", res.error || "Gagal memproses pengajuan jadwal.");
    }
    const updatedReq = res.data?.scheduleRequest || reqItem;
    setApprovedReqFollowUp(updatedReq);
    if (action === "approve") {
      notify(
        "success",
        `${slotLabel} milik ${reqItem.studentName} disetujui & masuk daftar Jadwal & Absensi.`
      );
      await Promise.all([reload(), loadScheduleRequests()]);
    } else {
      notify("success", `${slotLabel} milik ${reqItem.studentName} ditolak (kuota dikembalikan untuk dijadwalkan ulang).`);
      await loadScheduleRequests();
    }
  };

    const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reload(), loadScheduleRequests(), reloadStudents()]);
      notify("success", "Data jadwal & pengajuan berhasil dimuat ulang.");
    } finally {
      setRefreshing(false);
    }
  };

  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const coachById = useMemo(() => new Map(coaches.map((c) => [c.id, c])), [coaches]);
  const locationById = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const isPaymentVerified = (student: Student) => {
    const status = paymentStatusByStudentId.get(student.id) ?? student.activePaymentStatus;
    return status ? status === "verified" : !student.activeRegistrationId;
  };
  const sessionIsInStudentCycle = (session: TrainingSession, student: Student) => {
    const activeRegistrationId = String(student.activeCycleRegistrationId || student.activeRegistrationId || "");
    const sessionRegistrationId = String(session.registrationId || "");
    if (activeRegistrationId && sessionRegistrationId) {
      return activeRegistrationId === sessionRegistrationId;
    }
    const cycleStart = safeDateString(student.cycleStartedAt);
    if (!cycleStart) return true;
    const createdAt = safeDateString(session.createdAt);
    const sessionDate = safeDateString(session.date, true);
    return createdAt ? createdAt >= cycleStart : sessionDate >= cycleStart.slice(0, 10);
  };
  const getOpenScheduledCount = (student: Student) =>
    sessions.filter((s) => (s.status === "scheduled" || s.status === "pending_guardian") && Array.isArray(s.studentIds) && s.studentIds.includes(student.id) && sessionIsInStudentCycle(s, student)).length;
  const getSchedulableSlots = (student: Student) =>
    Math.max(0, Number(student.remainingSessions || 0) - getOpenScheduledCount(student));
  const canScheduleStudent = (student: Student) =>
    isPaymentVerified(student) && getSchedulableSlots(student) > 0;

  const filtered = useMemo(() => {
    const sessionList = Array.isArray(sessions) ? sessions : [];
    return sessionList
      .map(normalizeTrainingSession)
      .filter((session) => ["scheduled", "pending_guardian", "completed"].includes(session.status))
      .map((session) => ({
        ...session,
        studentIds: (Array.isArray(session.studentIds) ? session.studentIds : [])
          .filter((studentId) => studentById.has(studentId)),
      }))
      .filter((session) => session.studentIds.length > 0)
      .filter((session) => statusFilter === "all" || session.status === statusFilter);
  }, [sessions, statusFilter, studentById]);

  const today = todayLocal();
  const upcoming = useMemo(
    () =>
      filtered
        .filter((s) => safeDateString(s.date, true) >= today)
        .sort((a, b) => safeDateString(a.date, true).localeCompare(safeDateString(b.date, true)) ||
          safeString(a.startTime).localeCompare(safeString(b.startTime))),
    [filtered, today]
  );
  const past = useMemo(
    () =>
      filtered
        .filter((s) => safeDateString(s.date, true) < today)
        .sort((a, b) => safeDateString(b.date, true).localeCompare(safeDateString(a.date, true)) ||
          safeString(b.startTime).localeCompare(safeString(a.startTime))),
    [filtered, today]
  );

  const pickable = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const effectiveProgramFilter = lockedProgramFilter ?? pickerProgram;
    return students.filter((s) => {
      if (s.status !== "active" && !form?.studentIds.includes(s.id)) return false;
      if (effectiveProgramFilter !== "all" && !matchesProgramFilter(s.program, effectiveProgramFilter)) {
        return false;
      }
      if ((groupMode === "level" || groupMode === "both") && pickerLevel !== "all") {
        if ((s.level || "Belum Ditentukan") !== pickerLevel) return false;
      }
      if ((groupMode === "age" || groupMode === "both") && pickerAgeGroup !== "all") {
        if (getAgeBracketLabel(Number(s.age) || 0) !== pickerAgeGroup) return false;
      }
      if (!q) return true;
      return s.fullName.toLowerCase().includes(q);
    });
  }, [students, pickerQuery, pickerProgram, lockedProgramFilter, groupMode, pickerLevel, pickerAgeGroup, form?.studentIds]);

  const openForm = (target: "new" | TrainingSession, presetStudentId?: string) => {
    setFormError(null);
    setPickerQuery("");
    setGroupMode("level");
    setPickerLevel("all");
    setPickerAgeGroup("all");
    if (target === "new") {
      const presetStudent = presetStudentId ? studentById.get(presetStudentId) : undefined;
      if (presetStudent) {
        const lockedProgram = normalizeStudentProgram(presetStudent.program);
        setLockedProgramFilter(lockedProgram);
        setPickerProgram(lockedProgram);
        setEditing("new");
        setForm({
          title: "",
          date: todayLocal(),
          startTime: "08:00",
          endTime: addMinutesToTime("08:00", getDurationForProgram(lockedProgram)),
          locationId: locations.find((l) => l.isActive)?.id || "",
          coachId: coaches.find((c) => c.isActive)?.id || "",
          program: lockedProgram as TrainingSession["program"],
          status: "pending_guardian",
          notes: "",
          studentIds: canScheduleStudent(presetStudent) ? [presetStudent.id] : [],
        });
      } else {
        const defaultProgram: OfficialProgram = "Reguler 4 Pertemuan";
        setLockedProgramFilter(null);
        setPickerProgram("all");
        setEditing("new");
        setForm({
          title: "",
          date: todayLocal(),
          startTime: "08:00",
          endTime: addMinutesToTime("08:00", getDurationForProgram(defaultProgram)),
          locationId: locations.find((l) => l.isActive)?.id || "",
          coachId: coaches.find((c) => c.isActive)?.id || "",
          program: defaultProgram as TrainingSession["program"],
          status: "pending_guardian",
          notes: "",
          studentIds: [],
        });
      }
    } else {
      setLockedProgramFilter(null);
      setPickerProgram("all");
      setEditing(target);
      setForm({
        title: target.title,
        date: target.date,
        startTime: target.startTime,
        endTime: target.endTime,
        locationId: target.locationId,
        coachId: target.coachId,
        program: normalizeStudentProgram(target.program),
        status: target.status,
        notes: target.notes || "",
        studentIds: [...target.studentIds],
      });
    }
  };

  const set = <K extends keyof SessionForm>(key: K, value: SessionForm[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const toggleStudent = (id: string) =>
    setForm((f) => {
      if (!f) return f;
      const st = studentById.get(id);
      const exists = f.studentIds.includes(id);
      if (!exists && editing === "new" && (!st || !canScheduleStudent(st))) return f;
      const maxCap = getMaxParticipantsForProgram(f.program);
      if (!exists && f.studentIds.length >= maxCap) {
        notify("error", `Kapasitas maksimal program ${f.program} adalah ${maxCap} murid per sesi.`);
        return f;
      }
      return { ...f, studentIds: exists ? f.studentIds.filter((x) => x !== id) : [...f.studentIds, id] };
    });

  const save = async () => {
    if (!form || !editing) return;
    setSaving(true);
    setFormError(null);
    const isNew = editing === "new";
    const res = await request<TrainingSession>(
      isNew ? "POST" : "PATCH",
      isNew ? "/api/admin/sessions" : `/api/admin/sessions/${editing.id}`,
      form
    );
    setSaving(false);
    if (!res.ok) return setFormError(res.error || "Gagal menyimpan jadwal.");
    setEditing(null);
    setLockedProgramFilter(null);
    notify("success", isNew ? "Jadwal latihan dibuat." : "Perubahan jadwal disimpan.");
    if (isNew && res.data && Array.isArray(res.data.studentIds) && res.data.studentIds.length > 0) {
      setFollowUpSession(normalizeTrainingSession(res.data));
    }
    await Promise.all([reload(), reloadStudents()]);
  };

  const describeChanges = (changes: SessionBalanceChange[]) =>
    changes
      .map((c) => {
        const name = studentById.get(c.studentId)?.fullName || c.studentId;
        const delta = c.to - c.from;
        return `${name} (${delta >= 0 ? "+" : ""}${delta} → ${c.to} sesi)`;
      })
      .join(", ");

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await request("DELETE", `/api/admin/sessions/${deleting.id}`);
    setDeleteLoading(false);
    if (!res.ok) return notify("error", res.error || "Gagal menghapus jadwal.");
    const changes = Array.isArray(res.body?.balanceChanges)
      ? res.body.balanceChanges as SessionBalanceChange[]
      : [];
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
          {s.status === "completed" ? (
            <div
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-slate-100 border border-slate-300 text-slate-600 text-xs font-extrabold cursor-not-allowed select-none"
              title="Absensi sudah selesai diisi dan terkunci"
              data-testid="session-attendance-locked"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" /> Absensi Selesai (Terkunci)
            </div>
          ) : (
            <button
              type="button"
              className={`${btn.primary} flex-1 bg-teal-600 hover:bg-teal-700`}
              onClick={() => setAttendanceFor(s)}
              disabled={s.status === "cancelled" || s.status === "pending_guardian" || s.studentIds.length === 0}
              data-testid="session-attendance-button"
            >
              <ClipboardCheck className="w-4 h-4" /> Isi Absensi
            </button>
          )}
          {(s.status === "scheduled" || s.status === "pending_guardian") && s.studentIds.length > 0 && (<button type="button" className={btn.wa} onClick={() => setFollowUpSession(s)} title="Kirim info jadwal ke WhatsApp orang tua/wali" data-testid="session-wa-followup-button"><MessageCircle className="w-4 h-4" /> Kirim WA</button>)}<button type="button" className={btn.icon} onClick={() => openForm(s)} aria-label="Edit jadwal" data-testid="session-edit-button">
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
          <input type="text" value={sessionStudentQuery} onChange={(e) => setSessionStudentQuery(e.target.value)} placeholder="Cari siswa / wali..." className={`${inputClass} w-48 sm:w-56`} data-testid="session-student-search" />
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
                Status Pengajuan Jadwal {approvedReqFollowUp.studentName} Diperbarui!
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Jadwal yang disetujui sudah masuk ke daftar di bawah (siap diisi absensinya). Klik tombol di bawah untuk mengirim pesan WhatsApp follow-up ke orang tua/wali:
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
            const portalUrl = gd?.portalToken ? `\n\nCek detail jadwal & absensi di Portal Wali:\n${origin}/wali/${gd.portalToken}` : "";
            const approvedList = approvedReqFollowUp.slots
              .map((sl, idx) => ({ sl, idx, st: sl.status || approvedReqFollowUp.status }))
              .filter((x) => x.st === "approved");
            const rejectedList = approvedReqFollowUp.slots
              .map((sl, idx) => ({ sl, idx, st: sl.status || approvedReqFollowUp.status }))
              .filter((x) => x.st === "rejected");

            let detailText = "";
            if (approvedList.length > 0) {
              detailText +=
                "\n*Jadwal DISETUJUI:*\n" +
                approvedList
                  .map((x) => `- ${formatDate(x.sl.date)} | Pukul ${x.sl.startTime} - ${x.sl.endTime} WIB | Kolam: ${x.sl.locationName}`)
                  .join("\n");
            }
            if (rejectedList.length > 0) {
              detailText +=
                "\n\n*Jadwal Perlu Penyesuaian (Ditolak):*\n" +
                rejectedList
                  .map(
                    (x) =>
                      `- ${formatDate(x.sl.date)} (${x.sl.startTime}-${x.sl.endTime}) — Alasan: ${x.sl.adminNote || approvedReqFollowUp.adminNote || "Silakan ajukan ulang di jam/hari lain"}`
                  )
                  .join("\n");
            }

            const msg =
              `Halo Bapak/Ibu ${approvedReqFollowUp.guardianName}, Admin Bougenville Swimming Club telah memproses pengajuan jadwal latihan untuk ananda ${approvedReqFollowUp.studentName}:\n` +
              detailText +
              portalUrl +
              `\n\nUntuk jadwal yang disetujui, mohon hadir tepat waktu sesuai lokasi kolam. Terima kasih!`;
            return (
              <a
                href={waLink(approvedReqFollowUp.guardianPhone, msg)}
                target="_blank"
                rel="noopener noreferrer"
                className={btn.wa}
              >
                <MessageCircle className="w-4 h-4" /> Kirim WhatsApp Konfirmasi ke {approvedReqFollowUp.guardianName}
              </a>
            );
          })()}
        </div>
      )}

            {(() => {
        const guardianRescheduledSessions = sessions.filter(
          (s) =>
            s.status === "cancelled" &&
            (s.notes || "").includes("[RESCHEDULE WALI:") &&
            isSessionWithin48Hours(undefined, undefined, s.updatedAt)
        );
        if (guardianRescheduledSessions.length === 0) return null;
        return (
          <div className="rounded-2xl border border-rose-300 bg-rose-50/90 p-4 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-rose-950 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" /> Balasan &amp; Usulan Reschedule dari Orang Tua/Wali ({guardianRescheduledSessions.length})
              </h3>
              <span className="text-[11px] font-medium text-rose-800">Kuota sesi otomatis pulih</span>
            </div>
            <div className="space-y-2">
              {guardianRescheduledSessions.map((gs) => {
                const waliNote = (gs.notes || "").split("[RESCHEDULE WALI:")[1]?.replace(/\]$/, "") || gs.notes;
                return (
                  <div key={gs.id} className="rounded-xl bg-white border border-rose-200 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">
                        {gs.title} — Jadwal Awal: {formatDate(gs.date)} ({gs.startTime}-{gs.endTime} WIB)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                        Ditolak / Minta Reschedule Wali
                      </span>
                    </div>
                    <p className="text-slate-700 font-medium">{waliNote}</p>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
{(() => {
        const pendingReqs = scheduleRequests.filter(
          (r) =>
            r.slots.some((sl) => (sl.status || r.status) === "pending") &&
            isSessionWithin48Hours(undefined, undefined, r.createdAt)
        );
        if (pendingReqs.length === 0) return null;
        return (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Pengajuan Jadwal dari Orang Tua/Wali ({pendingReqs.length})
              </h3>
              <span className="text-[11px] font-medium text-amber-800">Setujui atau tolak per sesi</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {pendingReqs.map((reqItem) => {
                const st = studentById.get(reqItem.studentId);
                return (
                  <div key={reqItem.id} className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{reqItem.studentName}</p>
                        <p className="text-xs text-slate-500">
                          Wali: <strong className="text-slate-700">{reqItem.guardianName}</strong> • Sisa kuota murid:{" "}
                          <strong className="text-brand-700">{st?.remainingSessions ?? "-"} sesi</strong>
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                        {reqItem.slots.length} Sesi
                      </span>
                    </div>
                    <ul className="text-xs text-slate-700 space-y-2">
                      {reqItem.slots.map((sl, idx) => {
                        const slotStatus = sl.status || reqItem.status;
                        const busy = reqActionLoading === `${reqItem.id}-${idx}` || reqActionLoading === reqItem.id;
                        return (
                          <li key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-medium">
                                <strong>Sesi {idx + 1}:</strong> {formatDate(sl.date)} •{" "}
                                <strong>{sl.startTime}-{sl.endTime} WIB</strong> • {sl.locationName}
                              </div>
                              {slotStatus !== "pending" && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    slotStatus === "approved"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-rose-100 text-rose-800"
                                  }`}
                                >
                                  {slotStatus === "approved" ? "Disetujui" : "Ditolak"}
                                </span>
                              )}
                            </div>
                            {slotStatus === "pending" && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleScheduleRequestAction(reqItem, "approve", idx)}
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition flex-1"
                                >
                                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />} Setujui Sesi {idx + 1}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleScheduleRequestAction(reqItem, "reject", idx)}
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-bold text-[11px] transition"
                                >
                                  Tolak Sesi {idx + 1}
                                </button>
                              </div>
                            )}
                            {slotStatus === "rejected" && sl.adminNote && (
                              <p className="text-[11px] text-rose-700">Alasan: {sl.adminNote}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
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
            {(Array.isArray(followUpSession.studentIds) ? followUpSession.studentIds : []).map((sid) => {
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
        empty={false}
        emptyTitle={sessions.length ? "Tidak ada jadwal dengan status ini" : "Belum ada jadwal latihan"}
        emptyText={sessions.length ? "Ubah filter status." : "Buat jadwal pertama: pilih tanggal, jam, kolam, pelatih, dan peserta."}
        onRetry={reload}
      >
                <div className="space-y-4" data-testid="sessions-by-student-grid">
          {(() => {
                        const q = sessionStudentQuery.trim().toLowerCase();
            const visibleStudents = students.filter((st) => {
              const gd = guardianById.get(st.guardianId);
              const matchQ =
                !q ||
                st.fullName.toLowerCase().includes(q) ||
                (st.nickname || "").toLowerCase().includes(q) ||
                (gd?.fullName || "").toLowerCase().includes(q);
              if (!matchQ) return false;
              const stSessions = filtered.filter(
                (s) =>
                  Array.isArray(s.studentIds) &&
                  s.studentIds.includes(st.id) &&
                  sessionIsInStudentCycle(s, st) &&
                  (statusFilter === "all" || s.status === statusFilter)
              );
              if (statusFilter === "all") return true;
              return stSessions.length > 0;
            });

            if (visibleStudents.length === 0) {
              return (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                  Tidak ada kartu siswa yang cocok dengan filter atau pencarian saat ini.
                </div>
              );
            }

            const activeStudents = visibleStudents.filter((student) => {
              const ownSessions = filtered.filter((session) =>
                Array.isArray(session.studentIds) &&
                session.studentIds.includes(student.id) &&
                sessionIsInStudentCycle(session, student)
              );
              const hasOpenSessions = ownSessions.some((session) =>
                session.status === "scheduled" || session.status === "pending_guardian"
              );
              return (student.remainingSessions ?? 0) > 0 || hasOpenSessions || !isPaymentVerified(student);
            });
            const historyGroups = visibleStudents.flatMap((student) => {
              const ownSessions = filtered.filter((session) =>
                Array.isArray(session.studentIds) && session.studentIds.includes(student.id)
              );
              const openCurrentCycle = ownSessions.some((session) =>
                sessionIsInStudentCycle(session, student) &&
                (session.status === "scheduled" || session.status === "pending_guardian")
              );
              const completedCurrentCycle =
                (student.remainingSessions ?? 0) <= 0 && !openCurrentCycle && isPaymentVerified(student);
              const groups = new Map<string, TrainingSession[]>();
              for (const session of ownSessions) {
                const isCurrentCycle = sessionIsInStudentCycle(session, student);
                if (isCurrentCycle && !completedCurrentCycle) continue;
                const cycleKey = isCurrentCycle
                  ? `completed-${student.activeCycleRegistrationId || student.activeRegistrationId || student.cycleStartedAt || student.id}`
                  : `archived-${session.registrationId || "legacy"}`;
                const group = groups.get(cycleKey) || [];
                group.push(session);
                groups.set(cycleKey, group);
              }
              return Array.from(groups.entries()).map(([cycleKey, sessionsInCycle]) => ({
                student,
                cycleKey,
                sessions: sessionsInCycle.sort((a, b) =>
                  safeDateString(a.date, true).localeCompare(safeDateString(b.date, true)) ||
                  safeString(a.startTime).localeCompare(safeString(b.startTime))
                ),
              }));
            });

            return (
              <div className="space-y-7">
              <section className="space-y-3" aria-labelledby="active-schedule-cycles">
                <h3 id="active-schedule-cycles" className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
                  Jadwal &amp; Absensi Siklus Aktif
                </h3>
                {activeStudents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeStudents.map((st) => {
                  const gd = guardianById.get(st.guardianId);
                  const studentSessions = filtered
                    .filter(
                      (s) =>
                        Array.isArray(s.studentIds) &&
                        s.studentIds.includes(st.id) &&
                        sessionIsInStudentCycle(s, st) &&
                        (statusFilter === "all" || s.status === statusFilter)
                    )
                    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

return (
                    <div
                      key={st.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5 shadow-sm flex flex-col justify-between"
                      data-testid={`session-student-card-${st.id}`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-extrabold text-slate-900 truncate">{st.fullName}</h3>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              Wali: <strong className="text-slate-700">{gd?.fullName || "-"}</strong> • {st.program} ({st.level})
                            </p>
                            {!isPaymentVerified(st) && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                                <Lock className="w-3 h-3" /> Menunggu Pelunasan Perpanjangan
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                              (st.remainingSessions ?? 0) <= 0
                                ? "bg-rose-100 text-rose-700 border border-rose-200"
                                : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            Sisa {st.remainingSessions ?? 0} Sesi
                          </span>
                        </div>

                        {studentSessions.length > 0 ? (
                          <ul className="space-y-2.5 max-h-96 overflow-y-auto pr-0.5">
                            {studentSessions.map(renderCard)}
                          </ul>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-500 text-center">
                            Belum ada jadwal latihan pada filter ini untuk {st.fullName}.
                          </div>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {studentSessions.length} sesi tampil
                        </span>
                          {(() => {
                            const paymentVerified = isPaymentVerified(st);
                            const schedulableSlots = getSchedulableSlots(st);
                            const hasQuota = schedulableSlots > 0;
                            const canAddSession = paymentVerified && hasQuota;
                            return (
                              <div className="flex items-center gap-2">
                                {!paymentVerified && (
                                  <button
                                    type="button"
                                    onClick={onOpenFinance}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50"
                                    data-testid={`open-finance-for-student-${st.id}`}
                                  >
                                    <Lock className="w-3 h-3" /> Keuangan &amp; Bayar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!canAddSession}
                                  title={!paymentVerified ? "Lunasi perpanjangan paket di Keuangan & Bayar untuk buat jadwal" : undefined}
                                  onClick={() => openForm("new", st.id)}
                                  className={`${btn.secondary} py-1.5 px-3 text-xs ${!canAddSession ? "opacity-50 cursor-not-allowed" : ""}`}
                                  data-testid={`add-session-for-student-${st.id}`}
                                >
                                  {paymentVerified ? <PlusCircle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                  {paymentVerified ? (hasQuota ? "+ Jadwal" : ((st.remainingSessions ?? 0) <= 0 ? "Kuota Habis" : "Jadwal Penuh")) : "Belum Lunas"}
                                </button>
                              </div>
                            );
                          })()}
                      </div>
                    </div>
                  );
                })}
                </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
                    Tidak ada siklus aktif yang cocok dengan filter saat ini.
                  </div>
                )}
              </section>
              {historyGroups.length > 0 && (
                <section className="space-y-3" aria-labelledby="completed-schedule-cycles">
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5">
                    <h3 id="completed-schedule-cycles" className="text-sm font-extrabold uppercase tracking-wide text-slate-600">
                      Selesai Latihan (Histori Siklus)
                    </h3>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
                      Arsip permanen
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {historyGroups.map(({ student, cycleKey, sessions: cycleSessions }) => {
                      const guardian = guardianById.get(student.guardianId);
                      return (
                        <div key={`${student.id}-${cycleKey}`} className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5 space-y-3.5 shadow-sm" data-testid={`session-history-card-${student.id}-${cycleKey}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-emerald-100 pb-3">
                            <div className="min-w-0">
                              <h4 className="truncate text-base font-extrabold text-slate-900">{student.fullName}</h4>
                              <p className="mt-0.5 truncate text-xs text-slate-500">
                                Wali: <strong className="text-slate-700">{guardian?.fullName || "-"}</strong> • {student.program}
                              </p>
                            </div>
                            <span className="rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-800">Selesai</span>
                          </div>
                          <ul className="space-y-2.5 max-h-96 overflow-y-auto pr-0.5">
                            {cycleSessions.map(renderCard)}
                          </ul>
                          <p className="border-t border-emerald-100 pt-2 text-[11px] text-slate-500">{cycleSessions.length} sesi tersimpan di arsip siklus.</p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
              </div>
            );
          })()}
        </div>
      </StateBlock>

      {editing && form && (
        <Modal
          title={editing === "new" ? "Buat Jadwal Latihan" : `Edit Jadwal — ${editing.title}`}
          onClose={() => {
            setEditing(null);
            setLockedProgramFilter(null);
          }}
          testId="session-form-modal"
          footer={
            <>
              <button
                type="button"
                className={btn.secondary}
                onClick={() => {
                  setEditing(null);
                  setLockedProgramFilter(null);
                }}
                disabled={saving}
              >
                Batal
              </button>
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
              <input type="time" className={inputClass} value={form.startTime} onChange={(e) => { const nextStart = e.target.value; setForm((prev) => prev ? { ...prev, startTime: nextStart, endTime: addMinutesToTime(nextStart, getDurationForProgram(prev.program)) } : prev); }} data-testid="session-form-start-input" />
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
              <select
                className={`${inputClass} ${lockedProgramFilter ? "bg-slate-100 text-slate-700 cursor-not-allowed" : ""}`}
                value={form.program}
                disabled={Boolean(lockedProgramFilter)}
                onChange={(e) => {
                  if (lockedProgramFilter) return;
                  const nextProgram = e.target.value as TrainingSession["program"];
                  const maxCap = getMaxParticipantsForProgram(nextProgram);
                  setForm((prev) => {
                    if (!prev) return prev;
                    return {
                      ...prev,
                      program: nextProgram,
                      endTime: addMinutesToTime(prev.startTime, getDurationForProgram(nextProgram)),
                      studentIds: prev.studentIds.slice(0, maxCap),
                    };
                  });
                  if (nextProgram.toLowerCase().includes("reguler") || nextProgram.toLowerCase().includes("private")) {
                    setPickerProgram(nextProgram);
                  }
                }}
                data-testid="session-form-program-select"
              >
                {(lockedProgramFilter ? [lockedProgramFilter] : OFFICIAL_PROGRAMS).map((p) => (
                  <option key={p} value={p}>
                    {p} {p.toLowerCase().includes("reguler") ? "(90 Menit • Maks. 4 Murid)" : "(60 Menit • 1 Murid)"}
                  </option>
                ))}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                Peserta ({form.studentIds.length} / {getMaxParticipantsForProgram(form.program)} murid) • Durasi {getDurationForProgram(form.program)} Menit
              </span>
              <button
                type="button"
                className="text-xs font-bold text-brand-700 hover:underline min-h-[32px]"
                onClick={() => {
                  const maxCap = getMaxParticipantsForProgram(form.program);
                  const eligible = pickable.filter((s) => editing !== "new" || canScheduleStudent(s)).map((s) => s.id);
                  set("studentIds", Array.from(new Set([...form.studentIds, ...eligible])).slice(0, maxCap));
                }}
                data-testid="session-form-select-all-button"
              >
                Isi slot otomatis (maks. {getMaxParticipantsForProgram(form.program)})
              </button>
            </div>

            {form.program.toLowerCase().includes("reguler") && (
              <div className="rounded-xl bg-sky-50/80 border border-sky-200 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-extrabold text-sky-900 uppercase tracking-wide">
                    Opsi Pengelompokan Reguler (Maks. 4 Murid):
                  </span>
                  <div className="inline-flex rounded-lg bg-white p-0.5 border border-sky-200">
                    {[
                      { id: "level", label: "1. Jalur Kelas" },
                      { id: "age", label: "2. Kategori Usia" },
                      { id: "both", label: "3. Usia + Jalur" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGroupMode(opt.id as "level" | "age" | "both")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                          groupMode === opt.id ? "bg-sky-600 text-white" : "text-slate-600 hover:text-sky-700"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(groupMode === "level" || groupMode === "both") && (
                    <select className={inputClass} value={pickerLevel} onChange={(e) => setPickerLevel(e.target.value)}>
                      <option value="all">Semua Jalur Kelas</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced / Achievement Program">Advanced / Achievement Program</option>
                      <option value="Belum Ditentukan">Belum Ditentukan (Asesmen)</option>
                    </select>
                  )}
                  {(groupMode === "age" || groupMode === "both") && (
                    <select className={inputClass} value={pickerAgeGroup} onChange={(e) => setPickerAgeGroup(e.target.value)}>
                      <option value="all">Semua Kategori Usia</option>
                      <option value="Usia Dini (3-5 th)">Usia Dini (3–5 th)</option>
                      <option value="Anak (6-12 th)">Anak (6–12 th)</option>
                      <option value="Remaja (13-17 th)">Remaja (13–17 th)</option>
                      <option value="Dewasa (18+ th)">Dewasa (18+ th)</option>
                    </select>
                  )}
                </div>
              </div>
            )}

            {lockedProgramFilter && (
              <div
                className="rounded-xl bg-brand-50/80 border border-brand-200 px-3 py-2 text-[11px] font-semibold text-brand-800 flex items-center gap-2"
                data-testid="session-form-program-context-notice"
              >
                <Lock className="w-3.5 h-3.5 shrink-0 text-brand-600" />
                <span>
                  Daftar peserta difilter khusus program <strong>{lockedProgramFilter}</strong> sesuai kartu siswa yang dipilih.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input className={`${inputClass} pl-9`} placeholder="Cari murid..." value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} data-testid="session-form-student-search" />
              </div>
              {lockedProgramFilter ? (
                <div
                  className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                  data-testid="session-form-student-program-locked"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">Khusus: {lockedProgramFilter}</span>
                </div>
              ) : (
                <select className={inputClass} value={pickerProgram} onChange={(e) => setPickerProgram(e.target.value)} data-testid="session-form-student-program-filter">
                  <option value="all">Semua Program</option>
                  {OFFICIAL_PROGRAMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              )}
            </div>
            <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-100">
              {pickable.length === 0 && <li className="p-3 text-xs text-slate-500 text-center">Tidak ada murid aktif yang cocok.</li>}
              {pickable.map((s) => {
                const checked = form.studentIds.includes(s.id);
                return (
                  <li key={s.id}>
                    {(() => {
                      const unpaid = editing === "new" && !isPaymentVerified(s);
                      const outOfQuota = editing === "new" && getSchedulableSlots(s) <= 0;
                      const ineligible = unpaid || outOfQuota;
                      const isChecked = !ineligible && checked;
                      return (
                        <label className={`flex items-center gap-3 px-3 min-h-[48px] ${ineligible ? "opacity-50 cursor-not-allowed bg-slate-50/80" : "cursor-pointer"} ${isChecked ? "bg-brand-50" : !ineligible ? "hover:bg-slate-50" : ""}`}>
                          <input type="checkbox" disabled={ineligible} className="w-5 h-5 accent-brand-600" checked={isChecked} onChange={() => toggleStudent(s.id)} data-testid={`session-form-student-checkbox-${s.id}`} />
                          <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800 truncate">{s.fullName}</span>
                          <span className="text-[11px] text-slate-500 text-right">{s.program} • {s.level || "Belum Ditentukan"} ({s.age} th)</span>
                          <span className={`text-[11px] font-bold ${unpaid ? "text-amber-700" : getSchedulableSlots(s) <= 0 ? "text-rose-600" : getSchedulableSlots(s) <= 1 ? "text-amber-700" : "text-slate-500"}`}>
                            {unpaid ? "Belum Lunas" : s.remainingSessions <= 0 ? "0 sesi (habis)" : getSchedulableSlots(s) <= 0 ? `${s.remainingSessions} sesi (sudah terjadwal semua)` : `${getSchedulableSlots(s)} slot tersedia (${s.remainingSessions} sesi)`}
                          </span>
                        </label>
                      );
                    })()}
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
            const attendance = Array.isArray(result.attendance) ? result.attendance : [];
            const balanceChanges = Array.isArray(result.balanceChanges) ? result.balanceChanges : [];
            const exhausted = Array.isArray(result.quotaExhausted) ? result.quotaExhausted.length : 0;
            notify(
              "success",
              `Absensi tersimpan (${attendance.filter((a) => a.status === "present").length} hadir). ${
                describeChanges(balanceChanges) || "Tidak ada perubahan kuota"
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
      const attendance = Array.isArray(res.data.attendance) ? res.data.attendance : [];
      for (const a of attendance) {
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

  const studentIds = Array.isArray(session.studentIds) ? session.studentIds : [];
  const markedCount = studentIds.filter((id) => marks[id]).length;

  const save = async () => {
    const records = studentIds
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
          <button type="button" className={`${btn.primary} bg-teal-600 hover:bg-teal-700`} onClick={save} disabled={saving || loading || !!loadError || session.status === "completed"} data-testid="attendance-save-button">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Absensi ({markedCount}/{studentIds.length})
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>{formatDate(session.date)} • {session.startTime}–{session.endTime}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold"
          onClick={() => setMarks((m) => ({ ...m, ...Object.fromEntries(studentIds.map((id) => [id, "present" as const])) }))}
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
          {studentIds.map((id) => {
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
