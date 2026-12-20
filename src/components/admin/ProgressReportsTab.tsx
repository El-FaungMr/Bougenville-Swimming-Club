"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  FileText,
  Search,
  PlusCircle,
  MessageCircle,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  PROGRESS_SKILLS,
  type Student,
  type Guardian,
  type Coach,
  type TrainingSession,
  type ProgressReport,
} from "@/types/academy";
import type { AdminRequest } from "./academy-client";
import { waLink } from "./academy-client";
import { btn, Field, FormError, inputClass, Modal, StateBlock } from "./ui";
import { progressReportMessage } from "./SessionsTab";
import { printProgressReportPdf, downloadProgressReportPdf } from "@/lib/progress-report-pdf";
import { normalizeProgressReport, normalizeTrainingSession, safeDateString } from "@/lib/academy-normalize";

function formatJalurKelasDisplay(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "Beginner";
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


function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function useProgressReports(request: AdminRequest, enabled: boolean) {
  const [reports, setReports] = useState<ProgressReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const res = await request<ProgressReport[]>("GET", "/api/admin/progress-reports");
    setLoading(false);
    if (res.ok && Array.isArray(res.data)) {
      setReports(res.data.map(normalizeProgressReport));
      setError(null);
    } else {
      setError(res.error || "Gagal memuat laporan perkembangan.");
    }
  }, [request]);

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  return { reports, loading, error, reload };
}


export default function ProgressReportsTab({
  students,
  guardians,
  guardianById,
  coaches,
  sessions,
  request,
  notify,
  targetStudentId,
  clearTargetStudentId,
  onReportsCountChange,
}: {
  students: Student[];
  guardians: Guardian[];
  guardianById: Map<string, Guardian>;
  coaches: Coach[];
  sessions: TrainingSession[];
  request: AdminRequest;
  notify: (type: "success" | "error", message: string) => void;
  targetStudentId?: string | null;
  clearTargetStudentId?: () => void;
  onReportsCountChange?: (count: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [filterExhausted, setFilterExhausted] = useState<boolean | null>(null);
  const [reportsByStudent, setReportsByStudent] = useState<Record<string, ProgressReport[]>>({});
  const [loadingReports, setLoadingReports] = useState(true);

  const [activeStudentForModal, setActiveStudentForModal] = useState<Student | null>(null);
  const [editingReport, setEditingReport] = useState<ProgressReport | null>(null);
  const [formSessionId, setFormSessionId] = useState("");
  const [formCoachId, setFormCoachId] = useState("");
  const [formSessionDate, setFormSessionDate] = useState(todayLocal());
  const [formFocusSkill, setFormFocusSkill] = useState<string>(PROGRESS_SKILLS[0]);
  const [formLevelNote, setFormLevelNote] = useState("Beginner");
  const [formCoachFeedback, setFormCoachFeedback] = useState("");
  const [formParentSummary, setFormParentSummary] = useState("");
  const [formReportPdfUrl, setFormReportPdfUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [polishing, setPolishing] = useState(false);

  const fetchAllReports = useCallback(async () => {
    setLoadingReports(true);
    const res = await request<ProgressReport[]>("GET", "/api/admin/progress-reports");
    setLoadingReports(false);
    if (res.ok && Array.isArray(res.data)) {
      const map: Record<string, ProgressReport[]> = {};
      for (const r of res.data.map(normalizeProgressReport)) {
        if (!map[r.studentId]) map[r.studentId] = [];
        map[r.studentId].push(r);
      }
      setReportsByStudent(map);
    } else {
      notify("error", res.error || "Gagal memuat laporan perkembangan.");
    }
  }, [request, notify]);

  useEffect(() => {
    fetchAllReports();
  }, [fetchAllReports]);

  useEffect(() => {
    if (!onReportsCountChange) return;
    const activeStudentIds = new Set(students.map((s) => s.id));
    let count = 0;
    for (const [studentId, reports] of Object.entries(reportsByStudent)) {
      if (activeStudentIds.has(studentId) && Array.isArray(reports)) {
        count += reports.length;
      }
    }
    onReportsCountChange(count);
  }, [reportsByStudent, students, onReportsCountChange]);

  useEffect(() => {
    if (targetStudentId && students.length > 0) {
      const target = students.find((s) => s.id === targetStudentId);
      if (target) {
        openCreateModal(target);
        clearTargetStudentId?.();
      }
    }
  }, [targetStudentId, students]);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const g = guardianById.get(s.guardianId);
      const matchQ =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        (s.nickname || "").toLowerCase().includes(q) ||
        (g?.fullName || "").toLowerCase().includes(q);
      const isExhausted = (s.remainingSessions ?? 0) === 0;
      const matchExhausted = filterExhausted === null || (filterExhausted ? isExhausted : !isExhausted);
      return matchQ && matchExhausted;
    });
  }, [students, guardianById, query, filterExhausted]);

  const coachNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of coaches) m.set(c.id, c.fullName);
    return m;
  }, [coaches]);

  const reportIsInCurrentCycle = useCallback((report: ProgressReport, student: Student) => {
    const activeRegistrationId = String(student.activeCycleRegistrationId || student.activeRegistrationId || "");
    const reportRegistrationId = String(report.registrationId || "");
    if (activeRegistrationId && reportRegistrationId) {
      return activeRegistrationId === reportRegistrationId;
    }
    const cycleStart = safeDateString(student.cycleStartedAt);
    if (!cycleStart) return true;
    const reportCreatedAt = safeDateString(report.createdAt);
    if (reportCreatedAt && reportCreatedAt.includes("T")) {
      const reportTime = Date.parse(reportCreatedAt);
      const cycleTime = Date.parse(cycleStart);
      return Number.isFinite(reportTime) && Number.isFinite(cycleTime) && reportTime >= cycleTime;
    }
    const reportDate = safeDateString(report.sessionDate || report.createdAt, true);
    return Boolean(reportDate) && reportDate >= cycleStart.slice(0, 10);
  }, []);

  const getCurrentCycleReports = useCallback(
    (student: Student) => (reportsByStudent[student.id] || []).filter((report) =>
      reportIsInCurrentCycle(report, student)
    ),
    [reportsByStudent, reportIsInCurrentCycle]
  );

  const sessionIsInCurrentCycle = useCallback((session: TrainingSession, student: Student) => {
    const activeRegistrationId = String(student.activeCycleRegistrationId || student.activeRegistrationId || "");
    const sessionRegistrationId = String(session.registrationId || "");
    if (activeRegistrationId && sessionRegistrationId) {
      return activeRegistrationId === sessionRegistrationId;
    }
    const cycleStart = safeDateString(student.cycleStartedAt);
    if (!cycleStart) return true;
    const createdAt = safeDateString(session.createdAt);
    if (createdAt && createdAt.includes("T")) {
      const sessionTime = Date.parse(createdAt);
      const cycleTime = Date.parse(cycleStart);
      return Number.isFinite(sessionTime) && Number.isFinite(cycleTime) && sessionTime >= cycleTime;
    }
    const sessionDate = safeDateString(session.date, true);
    return Boolean(sessionDate) && sessionDate >= cycleStart.slice(0, 10);
  }, []);

  const getCompletedSessionsForStudent = useCallback(
    (studentId: string, currentReport?: ProgressReport | null) => {
      const allCompleted = (Array.isArray(sessions) ? sessions : [])
        .map(normalizeTrainingSession)
        .filter((s) => Array.isArray(s.studentIds) && s.studentIds.includes(studentId) && s.status === "completed")
        .sort((a, b) =>
          safeDateString(a.date, true).localeCompare(safeDateString(b.date, true)) ||
          String(a.startTime ?? "").localeCompare(String(b.startTime ?? ""))
        );

      const studentReports = [...(reportsByStudent[studentId] || [])].sort((a, b) =>
        safeDateString(a.createdAt || a.sessionDate).localeCompare(safeDateString(b.createdAt || b.sessionDate))
      );

      let filtered = allCompleted;

      if (currentReport) {
        const idx = studentReports.findIndex((r) => r.id === currentReport.id);
        const prevReport = idx > 0 ? studentReports[idx - 1] : null;
        const prevCutoffDate = safeDateString(prevReport?.sessionDate || prevReport?.createdAt, true);
        const currCutoffDate = safeDateString(currentReport.sessionDate || currentReport.createdAt, true);

        filtered = allCompleted.filter((s) => {
          const afterPrev = !prevCutoffDate || s.date > prevCutoffDate;
          const beforeOrAtCurr = !currCutoffDate || s.date <= currCutoffDate;
          return afterPrev && beforeOrAtCurr;
        });
      } else if (studentReports.length > 0) {
        const lastReport = studentReports[studentReports.length - 1];
        const lastCutoffDate = safeDateString(lastReport.sessionDate || lastReport.createdAt, true);
        if (lastCutoffDate) {
          filtered = allCompleted.filter((s) => s.date > lastCutoffDate);
        }
      }

      return filtered.map((s) => ({
        id: s.id,
        title: s.title,
        date: s.date,
        startTime: s.startTime,
        endTime: s.endTime,
        locationName: (s as any).locationName || "Kolam Renang",
        coachName: coachNameById.get(s.coachId) || "Fahd Maulana Malik Akbar",
      }));
    },
    [sessions, coachNameById, reportsByStudent]
  );

  const studentCanCreateReport = useCallback(
    (student: Student) => {
      const remaining = student.remainingSessions ?? 0;
      const cycleSessions = (Array.isArray(sessions) ? sessions : [])
        .map(normalizeTrainingSession)
        .filter((session) =>
          Array.isArray(session.studentIds) &&
          session.studentIds.includes(student.id) &&
          sessionIsInCurrentCycle(session, student)
        );
      const hasOpenSessions = cycleSessions.some(
        (session) => session.status === "scheduled" || session.status === "pending_guardian"
      );
      if (remaining > 0 || hasOpenSessions) return false;

      const studentReports = getCurrentCycleReports(student);
      if (studentReports.length === 0) return true;

      const completedForStudent = cycleSessions.filter((session) => session.status === "completed");
      const currentCompletedCount = completedForStudent.length;
      const maxCovered = Math.max(...studentReports.map(r => r.coveredSessionCount || (r.sessionsIncluded ? r.sessionsIncluded.length : 1)));

      return currentCompletedCount > maxCovered;
    },
    [sessions, getCurrentCycleReports, sessionIsInCurrentCycle]
  );

  const getReportStatusText = useCallback(
    (student: Student) => {
      const remaining = student.remainingSessions ?? 0;
      const cycleSessions = (Array.isArray(sessions) ? sessions : [])
        .map(normalizeTrainingSession)
        .filter((session) =>
          Array.isArray(session.studentIds) &&
          session.studentIds.includes(student.id) &&
          sessionIsInCurrentCycle(session, student)
        );
      const hasOpenSessions = cycleSessions.some(
        (session) => session.status === "scheduled" || session.status === "pending_guardian"
      );
      if (remaining > 0) return `Terkunci: Masih ada sisa ${remaining} sesi aktif`;
      if (hasOpenSessions) return `Terkunci: Masih ada sesi terjadwal/menunggu wali`;

      const studentReports = getCurrentCycleReports(student);
      if (studentReports.length === 0) return "Semua sesi selesai • Siap buat laporan!";

      const completedForStudent = cycleSessions.filter((session) => session.status === "completed");
      const currentCompletedCount = completedForStudent.length;
      const maxCovered = Math.max(...studentReports.map(r => r.coveredSessionCount || (r.sessionsIncluded ? r.sessionsIncluded.length : 1)));

      if (currentCompletedCount <= maxCovered) {
        return `Terkunci: Laporan sudah dibuat (${maxCovered} sesi). Tambah sesi baru & selesaikan untuk laporan baru.`;
      }
      return `Sesi baru selesai (${currentCompletedCount} sesi) • Siap buat laporan baru!`;
    },
    [sessions, getCurrentCycleReports, sessionIsInCurrentCycle]
  );

  const openCreateModal = (student: Student) => {
    setActiveStudentForModal(student);
    setEditingReport(null);
    setFormSessionId(sessions[0]?.id || "manual_session");
    setFormCoachId(coaches[0]?.id || "");
    setFormSessionDate(todayLocal());
    setFormFocusSkill(PROGRESS_SKILLS[0]);
    setFormLevelNote(formatJalurKelasDisplay(student.level));
    setFormCoachFeedback("");
    setFormParentSummary("");
    setFormReportPdfUrl("");
    setFormError(null);
  };

  const openEditModal = (student: Student, report: ProgressReport) => {
    setActiveStudentForModal(student);
    setEditingReport(report);
    setFormSessionId(report.sessionId || "");
    setFormCoachId(report.coachId || coaches[0]?.id || "");
    setFormSessionDate(report.sessionDate || todayLocal());
    setFormFocusSkill(report.focusSkill || PROGRESS_SKILLS[0]);
    setFormLevelNote(formatJalurKelasDisplay(report.levelNote));
    setFormCoachFeedback(report.coachFeedback || "");
    setFormParentSummary(report.parentSummary || "");
    setFormReportPdfUrl(report.reportPdfUrl || "");
    setFormError(null);
  };

  const handleSaveReport = async () => {
    if (!activeStudentForModal) return;
    if (!formFocusSkill.trim()) return setFormError("Fokus latihan wajib diisi.");
    if (!formCoachId) return setFormError("Pilih pelatih penanggung jawab.");

    setSaving(true);
    setFormError(null);
    const body = {
      sessionId: formSessionId || `session_${Date.now()}`,
      studentId: activeStudentForModal.id,
      coachId: formCoachId,
      sessionDate: formSessionDate,
      focusSkill: formFocusSkill.trim(),
      levelNote: formLevelNote.trim() || "Beginner",
      coachFeedback: formCoachFeedback.trim(),
      parentSummary: formParentSummary.trim(),
      reportPdfUrl: formReportPdfUrl.trim(),
    };

    let res;
    if (editingReport) {
      res = await request<ProgressReport>("PUT", `/api/admin/progress-reports/${editingReport.id}`, body);
    } else {
      res = await request<ProgressReport>("POST", "/api/admin/progress-reports", body);
    }

    setSaving(false);
    if (!res.ok) {
      return setFormError(res.error || "Gagal menyimpan laporan perkembangan.");
    }

    notify("success", `Laporan perkembangan untuk ${activeStudentForModal.fullName} berhasil ${editingReport ? "diperbarui" : "disimpan"}.`);
    setActiveStudentForModal(null);
    setEditingReport(null);
    fetchAllReports();
  };

  const handleDeleteReport = async (reportId: string, studentName: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus laporan perkembangan untuk ${studentName}?`)) {
      return;
    }
    const res = await request<{ success: boolean }>("DELETE", `/api/admin/progress-reports/${reportId}`);
    if (!res.ok) {
      return notify("error", res.error || "Gagal menghapus laporan perkembangan.");
    }
    notify("success", "Laporan perkembangan berhasil dihapus.");
    fetchAllReports();
  };

  const handleWhatsAppSend = (student: Student, report: ProgressReport) => {
    const guardian = guardianById.get(student.guardianId);
    if (!guardian || !guardian.phone) {
      return notify("error", `Wali untuk ${student.fullName} tidak memiliki nomor WhatsApp.`);
    }
    const msg = progressReportMessage(guardian, student, {} as TrainingSession, {
      focusSkill: report.focusSkill,
      levelNote: report.levelNote,
      coachFeedback: report.coachFeedback,
      parentSummary: report.parentSummary,
      sessionDate: report.sessionDate,
    });
    window.open(waLink(guardian.phone, msg), "_blank");
  };

  const handlePolishWithAI = async () => {
    setPolishing(true);
    const res = await request<{ coachFeedback: string; parentSummary: string }>("POST", "/api/admin/progress-reports/polish", {
      coachFeedback: formCoachFeedback,
      parentSummary: formParentSummary,
      studentName: activeStudentForModal?.fullName || "",
      focusSkill: formFocusSkill,
    });
    setPolishing(false);
    if (res.ok && res.data) {
      setFormCoachFeedback(res.data.coachFeedback);
      setFormParentSummary(res.data.parentSummary);
      notify("success", "Bahasa berhasil dirapikan dengan AI.");
    } else {
      notify("error", res.error || "Gagal merapikan bahasa.");
    }
  };

  const activeCycleStudents = filteredStudents.filter(
    (student) => getCurrentCycleReports(student).length === 0
  );
  const archiveEntries = students
    .filter((student) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const guardian = guardianById.get(student.guardianId);
      return student.fullName.toLowerCase().includes(q) ||
        (student.nickname || "").toLowerCase().includes(q) ||
        (guardian?.fullName || "").toLowerCase().includes(q);
    })
    .flatMap((student) =>
      (reportsByStudent[student.id] || []).map((report) => ({ student, report }))
    );

  return (
    <div className="space-y-6" data-testid="progress-reports-tab">
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-brand-600" /> Laporan Perkembangan Per Siswa
          </h2>
          <button
            type="button"
            onClick={fetchAllReports}
            className={`${btn.secondary} flex items-center gap-1.5`}
            data-testid="refresh-progress-reports"
          >
            <RefreshCw className="w-4 h-4" /> Muat Ulang
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between pt-2 border-t border-slate-100">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama murid atau wali..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${inputClass} pl-9`}
              data-testid="progress-report-search"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setFilterExhausted(null)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterExhausted === null ? "bg-brand-600 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterExhausted(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterExhausted === true ? "bg-rose-600 text-white shadow-sm" : "bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              Siap Dievaluasi / Sisa 0 Sesi ({students.filter((s) => (s.remainingSessions ?? 0) === 0).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterExhausted(false)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterExhausted === false ? "bg-emerald-600 text-white shadow-sm" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              Sesi Aktif ({students.filter((s) => (s.remainingSessions ?? 0) > 0).length})
            </button>
          </div>
        </div>
      </div>

      <StateBlock
        loading={loadingReports}
        error={null}
        empty={activeCycleStudents.length === 0}
        emptyTitle="Tidak ada evaluasi siklus berjalan"
        emptyText="Semua murid yang cocok sudah memiliki laporan pada siklus aktif atau tidak cocok dengan filter."
        onRetry={fetchAllReports}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="student-progress-cards-grid">
          {activeCycleStudents.map((student) => {
            const guardian = guardianById.get(student.guardianId);
            const reports = getCurrentCycleReports(student);
            const remaining = student.remainingSessions ?? 0;
            const isExhausted = remaining === 0;
            const readyToEvaluate = studentCanCreateReport(student);

            return (
              <div
                key={student.id}
                className={`bg-white rounded-2xl border p-5 space-y-4 shadow-sm flex flex-col justify-between ${
                  isExhausted ? "border-rose-300 ring-2 ring-rose-100" : "border-slate-200"
                }`}
                data-testid={`student-progress-card-${student.id}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{student.fullName}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Wali: <strong className="text-slate-700">{guardian?.fullName || "-"}</strong> {guardian?.phone && `(${guardian.phone})`}
                      </p>
                    </div>
                    <div>
                      {isExhausted ? (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${readyToEvaluate ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-amber-100 text-amber-800 border-amber-200"}`} data-testid={`badge-exhausted-${student.id}`}>
                          {readyToEvaluate ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                          {readyToEvaluate ? "Siap Dievaluasi" : "Menunggu Sesi Siklus Selesai"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200" data-testid={`badge-active-${student.id}`}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sisa {remaining} Sesi Aktif
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                    <span>Program: <strong className="text-slate-800">{student.program}</strong></span>
                    <span>•</span>
                    <span>Jalur Kelas: <strong className="text-slate-800">{formatJalurKelasDisplay(student.level)}</strong></span>
                    <span>•</span>
                    <span>Laporan: <strong className="text-brand-700">{reports.length}</strong></span>
                  </div>

                </div>

                <div className="pt-1 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600">{getReportStatusText(student)}</span>
                  <button
                    type="button"
                    disabled={!studentCanCreateReport(student)}
                    onClick={() => openCreateModal(student)}
                    className={`${btn.primary} disabled:opacity-50 disabled:cursor-not-allowed`}
                    data-testid={`create-report-btn-${student.id}`}
                  >
                    <PlusCircle className="w-4 h-4" /> {studentCanCreateReport(student) ? "Buat Laporan" : "Terkunci"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </StateBlock>

      {archiveEntries.length > 0 && (
        <section className="space-y-3" aria-labelledby="completed-progress-reports">
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5">
            <h3 id="completed-progress-reports" className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
              Selesai Membuat Laporan
            </h3>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
              Arsip permanen • {archiveEntries.length} laporan
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="completed-progress-reports-grid">
            {archiveEntries.map(({ student, report }) => {
              const guardian = guardianById.get(student.guardianId);
              return (
                <article key={report.id} className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3" data-testid={`completed-progress-report-${report.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">{student.fullName}</h4>
                      <p className="text-xs text-slate-500">{student.program} • {report.sessionDate}</p>
                    </div>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
                      Selesai Membuat Laporan
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1 text-brand-700"><Calendar className="w-3.5 h-3.5" /> {report.sessionDate}</span>
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] text-brand-700">{formatJalurKelasDisplay(report.levelNote)}</span>
                    </div>
                    <p className="text-xs text-slate-600">🎯 <strong className="text-slate-800">Fokus:</strong> {report.focusSkill}</p>
                    {report.coachFeedback && <p className="rounded-lg border border-slate-200/60 bg-white p-2 text-xs text-slate-500">💬 {report.coachFeedback}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadProgressReportPdf(student, report, guardian, coaches.find((coach) => coach.id === report.coachId), getCompletedSessionsForStudent(student.id, report))}
                        className="rounded bg-brand-600 px-2 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-brand-700"
                        data-testid={`download-pdf-${report.id}`}
                      >
                        📄 Buka / Simpan PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => window.open(`/rapor/${report.id}`, "_blank")}
                        className="rounded bg-slate-700 px-2 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-slate-800"
                        data-testid={`print-pdf-${report.id}`}
                      >
                        🖨️ Cetak PDF
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {guardian?.phone && (
                        <button type="button" onClick={() => handleWhatsAppSend(student, report)} className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700" data-testid={`wa-report-${report.id}`}>
                          <MessageCircle className="w-3 h-3" /> WA
                        </button>
                      )}
                      <button type="button" onClick={() => openEditModal(student, report)} className="rounded bg-amber-500 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-600" data-testid={`edit-report-${report.id}`}>Edit</button>
                      <button type="button" onClick={() => handleDeleteReport(report.id, student.fullName)} className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700" data-testid={`delete-report-${report.id}`}>Hapus</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {activeStudentForModal && (
        <Modal
          title={`${editingReport ? "Edit" : "Buat"} Laporan Perkembangan — ${activeStudentForModal.fullName}`}
          onClose={() => {
            setActiveStudentForModal(null);
            setEditingReport(null);
          }}
        >
          <div className="space-y-4">
            <FormError message={formError} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Tanggal Sesi" required>
                <input
                  type="date"
                  value={formSessionDate}
                  onChange={(e) => setFormSessionDate(e.target.value)}
                  className={inputClass}
                  data-testid="report-session-date-input"
                />
              </Field>
              <Field label="Pelatih Penanggung Jawab" required>
                <select
                  value={formCoachId}
                  onChange={(e) => setFormCoachId(e.target.value)}
                  className={inputClass}
                  data-testid="report-coach-select"
                >
                  <option value="">Pilih Pelatih</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Fokus Keterampilan (Focus Skill)" required>
              <select
                value={formFocusSkill}
                onChange={(e) => setFormFocusSkill(e.target.value)}
                className={inputClass}
                data-testid="report-focus-skill-select"
              >
                {PROGRESS_SKILLS.map((skill) => (
                  <option key={skill} value={skill}>
                    {skill}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Catatan Level (Level Note)">
              <input
                type="text"
                value={formLevelNote}
                onChange={(e) => setFormLevelNote(e.target.value)}
                placeholder="Contoh: Beginner / Intermediate / Advanced / Achievement Program"
                className={inputClass}
                data-testid="report-level-note-input"
              />
            </Field>

            <Field label="Feedback Pelatih (Coach Feedback)">
              <textarea
                value={formCoachFeedback}
                onChange={(e) => setFormCoachFeedback(e.target.value)}
                rows={3}
                placeholder="Catatan detail performa renang anak..."
                className={inputClass}
                data-testid="report-coach-feedback-textarea"
              />
            </Field>

            <Field label="Ringkasan untuk Orang Tua (Parent Summary)">
              <textarea
                value={formParentSummary}
                onChange={(e) => setFormParentSummary(e.target.value)}
                rows={3}
                placeholder="Ringkasan ramah yang dikirim ke wali..."
                className={inputClass}
                data-testid="report-parent-summary-textarea"
              />
            </Field>

            <Field label="Link PDF Rapor (Google Drive) — Opsional">
              <input
                type="url"
                value={formReportPdfUrl}
                onChange={(e) => setFormReportPdfUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className={inputClass}
                data-testid="report-pdf-url-input"
              />
            </Field>

            <div className="flex items-center justify-end gap-3 pt-1 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setActiveStudentForModal(null);
                  setEditingReport(null);
                }}
                className={btn.secondary}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveReport}
                disabled={saving}
                className={btn.primary}
                data-testid="save-progress-report-submit"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editingReport ? "Simpan Perubahan" : "Simpan Laporan"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
