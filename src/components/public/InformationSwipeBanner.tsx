"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { InformationItem } from "@/types/information";

interface InformationSwipeBannerProps {
  items?: InformationItem[];
  showAllLink?: boolean;
  compact?: boolean;
  apiUrl?: string;
}

const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatTanggalIndo(value?: string): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (match) {
    const year = match[1];
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    const monthName = BULAN_ID[monthIdx] || match[2];
    return String(day) + " " + monthName + " " + year;
  }
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return String(dt.getDate()) + " " + BULAN_ID[dt.getMonth()] + " " + String(dt.getFullYear());
}

function sortNewestFirst(list: InformationItem[]): InformationItem[] {
  return [...list].sort((a, b) => {
    const aKey = String(a.createdAt || a.publishDate || "");
    const bKey = String(b.createdAt || b.publishDate || "");
    const cmp = bKey.localeCompare(aKey);
    if (cmp !== 0) return cmp;
    return String(b.publishDate || "").localeCompare(String(a.publishDate || ""));
  });
}

export default function InformationSwipeBanner({
  items,
  showAllLink = true,
  compact = false,
  apiUrl = "/api/information/public",
}: InformationSwipeBannerProps) {
  const [fetchedItems, setFetchedItems] = useState<InformationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(!items);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const touchStartX = useRef<number | null>(null);

  // Detak 1 detik di browser untuk langsung menyembunyikan info yang waktunya habis
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-refresh data dari API tiap 15 detik tanpa perlu reload halaman
  useEffect(() => {
    if (items) {
      setFetchedItems(items);
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      try {
        const res = await fetch(apiUrl, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.items)) {
          setFetchedItems(data.items);
        }
      } catch {
        // Abaikan jika gagal memuat sementara
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const poll = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [items, apiUrl]);

  const visibleItems = useMemo(() => {
    const activeList = fetchedItems.filter((item) => {
      const exp = (item as InformationItem & { expiresAt?: string | null }).expiresAt;
      if (!exp) return true;
      const expMs = new Date(exp).getTime();
      if (Number.isNaN(expMs)) return true;
      return expMs > nowMs;
    });
    return sortNewestFirst(activeList);
  }, [fetchedItems, nowMs]);

  useEffect(() => {
    if (activeIndex >= visibleItems.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleItems.length]);

  if (loading || visibleItems.length === 0) {
    return null;
  }

  const current = visibleItems[activeIndex] || visibleItems[0];
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < visibleItems.length - 1;
  const goPrev = () => setActiveIndex((prev) => Math.max(0, prev - 1));
  const goNext = () => setActiveIndex((prev) => Math.min(visibleItems.length - 1, prev + 1));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
  };

  const gridClass = current.photoUrl
    ? "grid gap-4 md:grid-cols-[1fr_220px] items-center"
    : "grid gap-4";
  const titleClass = compact
    ? "text-lg sm:text-xl font-bold text-slate-900"
    : "text-xl sm:text-2xl font-bold text-slate-900";
  const tglIndo = formatTanggalIndo(current.publishDate);

  return (
    <section
      aria-label="Informasi Terbaru Bougenville Swimming Club"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="w-full rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-cyan-50/70 p-4 sm:p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            Info Terbaru
          </span>
          <span className="text-xs font-medium text-slate-600">
            {(current.category || "Pengumuman") + (tglIndo ? " • " + tglIndo : "")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {visibleItems.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrev}
                disabled={!hasPrev}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-xs font-medium text-slate-600">
                {String(activeIndex + 1) + " / " + String(visibleItems.length)}
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={!hasNext}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
          {showAllLink && (
            <Link
              href="/informasi"
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              Semua Info
            </Link>
          )}
        </div>
      </div>

      <div className={gridClass}>
        <div className="space-y-2 min-w-0">
          <h2 className={titleClass}>{current.title}</h2>
          <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
            {current.content}
          </p>
          {current.pdfUrl && (
            <div className="pt-1">
              <a
                href={current.pdfUrl}
                download={current.pdfLabel || "dokumen-bsc.pdf"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                {current.pdfLabel || "Unduh Dokumen PDF"}
              </a>
            </div>
          )}
        </div>

        {current.photoUrl && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img
              src={current.photoUrl}
              alt={current.title}
              className="h-40 w-full object-cover"
            />
          </div>
        )}
      </div>

      {visibleItems.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {visibleItems.map((item, idx) => (
            <button
              key={item.id || idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={"Slide " + String(idx + 1) + ": " + item.title}
              className={idx === activeIndex ? "h-2 w-6 rounded-full bg-sky-600 transition-all" : "h-2 w-2 rounded-full bg-slate-300 hover:bg-slate-400 transition-all"}
            />
          ))}
        </div>
      )}
    </section>
  );
}