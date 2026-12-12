"use client";

import { useState, useMemo } from "react";

export type ClubCalendarSessionItem = {
  date: string; // YYYY-MM-DD
  label: string;
  programText?: string;
  timeText: string;
  placeText: string;
  source: string;
  isPendingApproval?: boolean;
};

type CalHolidayInfo = {
  kind: "Nasional" | "Internasional";
  title: string;
  reason: string;
  isRedDate: boolean;
};

const FIXED_HOLIDAYS: Record<string, CalHolidayInfo> = {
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

const DATED_HOLIDAYS: Record<string, CalHolidayInfo> = {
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

export function getCalendarDayInfo(isoDate: string): CalHolidayInfo | null {
  if (DATED_HOLIDAYS[isoDate]) return DATED_HOLIDAYS[isoDate];
  const mmdd = isoDate.slice(5);
  if (FIXED_HOLIDAYS[mmdd]) return FIXED_HOLIDAYS[mmdd];
  return null;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function ClubCalendarModal({
  open,
  onClose,
  titleSubtitle,
  syncedItems,
  allowPendingSessions = false,
  testId = "club-calendar-modal",
}: {
  open: boolean;
  onClose: () => void;
  titleSubtitle: string;
  syncedItems: ClubCalendarSessionItem[];
  allowPendingSessions?: boolean;
  testId?: string;
}) {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [calYear, setCalYear] = useState<number>(() => now.getFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => now.getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState<string>(() => todayIso);

  const byDateMap = useMemo(() => {
    const map = new Map<string, ClubCalendarSessionItem[]>();
    const items = Array.isArray(syncedItems) ? syncedItems : [];
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const date = String(item.date ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      const arr = map.get(date) || [];
      arr.push({
        ...item,
        date,
        label: String(item.label ?? ""),
        programText: item.programText ? String(item.programText) : "",
        timeText: String(item.timeText ?? ""),
        placeText: String(item.placeText ?? ""),
        source: String(item.source ?? ""),
      });
      map.set(date, arr);
    }
    return map;
  }, [syncedItems]);

  if (!open) return null;

  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const cells: Array<{ day: number | null; isoDate?: string }> = [];
  for (let b = 0; b < firstDayOfMonth; b++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(calMonth + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    cells.push({ day: d, isoDate: `${calYear}-${mm}-${dd}` });
  }

  const selectedSessions = byDateMap.get(selectedCalDate) || [];
  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-`;
  const monthGreenDatesCount = Array.from(byDateMap.entries()).filter(
    ([k, items]) => k.startsWith(monthPrefix) && items.some((it) => !it.isPendingApproval)
  ).length;
  const monthPendingDatesCount = Array.from(byDateMap.entries()).filter(
    ([k, items]) => k.startsWith(monthPrefix) && items.length > 0 && items.every((it) => Boolean(it.isPendingApproval))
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
      data-testid={testId}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in text-slate-900">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Kalender Jadwal Sinkron Admin
            </p>
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              {MONTH_NAMES[calMonth]} {calYear} • {titleSubtitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition"
          >
            Tutup
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[85vh] overflow-y-auto">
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
                {MONTH_NAMES.map((mName, idx) => (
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
                Hijau = Jadwal aktif / sinkron ({monthGreenDatesCount} hari)
              </span>
              {allowPendingSessions && (
                <span className="inline-flex items-center gap-1.5 text-amber-800">
                  <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
                  Kuning = Menunggu persetujuan wali ({monthPendingDatesCount} hari)
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
                Merah = Libur Nasional / Cuti Bersama
              </span>
            </div>
            {!allowPendingSessions && (
              <span className="text-slate-500">
                Menunggu persetujuan tidak masuk kalender
              </span>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {DAY_NAMES.map((dName) => (
              <div key={dName} className="text-[11px] font-bold text-slate-400 py-1">
                {dName}
              </div>
            ))}
            {cells.map((c, idx) => {
              if (!c.day || !c.isoDate) {
                return <div key={`empty-${idx}`} className="h-10 rounded-xl bg-transparent" />;
              }
              const dateItems = byDateMap.get(c.isoDate) || [];
              const hasGreen = dateItems.some((it) => !it.isPendingApproval);
              const hasPendingYellow = !hasGreen && dateItems.some((it) => Boolean(it.isPendingApproval));
              const dayInfo = getCalendarDayInfo(c.isoDate);
              const isRed = !hasGreen && !hasPendingYellow && Boolean(dayInfo?.isRedDate);
              const isIntlOnly = !hasGreen && !hasPendingYellow && Boolean(dayInfo && !dayInfo.isRedDate);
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
                      : hasPendingYellow
                      ? isSelected
                        ? "bg-amber-500 text-white border-amber-600 ring-2 ring-amber-300 shadow-sm"
                        : "bg-amber-400 hover:bg-amber-500 text-amber-950 border-amber-500 shadow-2xs"
                      : isRed
                      ? isSelected
                        ? "bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300 shadow-sm"
                        : "bg-rose-500 hover:bg-rose-600 text-white border-rose-600 shadow-2xs"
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
                  {(hasGreen || hasPendingYellow || isRed || isIntlOnly) && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                        hasGreen
                          ? isSelected ? "bg-white" : "bg-emerald-100"
                          : hasPendingYellow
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
                </div>
              );
            })()}
            {selectedSessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                Tidak ada jadwal resmi/tersinkron pada tanggal ini (jadwal yang masih menunggu persetujuan belum masuk ke kalender).
              </p>
            ) : (
              <ul className="space-y-1.5">
                {selectedSessions.map((si, i) => {
                  const isPending = Boolean(si.isPendingApproval);
                  return (
                    <li
                      key={`${si.date}-${i}`}
                      className={`rounded-xl px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 border ${
                        isPending
                          ? "bg-amber-50/95 border-amber-300 text-amber-950"
                          : "bg-emerald-50/90 border-emerald-200 text-emerald-950"
                      }`}
                    >
                      <div>
                        <span className="font-bold">{si.label}</span>
                        {si.programText && (
                          <span className="mt-1 inline-flex rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold border border-current/20">
                            {si.programText}
                          </span>
                        )}
                        {si.placeText && (
                          <span className={isPending ? "text-amber-800" : "text-emerald-800"}>
                            {" "}• {si.placeText}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-bold ${
                          isPending ? "text-amber-700" : "text-emerald-700"
                        }`}
                      >
                        {si.timeText ? `${si.timeText} • ` : ""}{si.source}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}