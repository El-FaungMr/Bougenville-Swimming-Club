"use client";

import React, { useEffect, useState } from "react";
import type { InformationItem } from "@/types/information";

interface InformationSwipeBannerProps {
  items?: InformationItem[];
  apiUrl?: string;
  showAllLink?: boolean;
  compact?: boolean;
}

const BULAN_INDO = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatTanggalIndo(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = match[1];
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    const monthName = BULAN_INDO[monthIdx] || match[2];
    return `${day} ${monthName} ${year}`;
  }
  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return trimmed;
  return `${dt.getDate()} ${BULAN_INDO[dt.getMonth()]} ${dt.getFullYear()}`;
}

function isItemExpired(item: InformationItem & { expiresAt?: string | null }, nowMs: number): boolean {
  if (!item.expiresAt) return false;
  const expMs = new Date(String(item.expiresAt)).getTime();
  if (Number.isNaN(expMs)) return false;
  return expMs <= nowMs;
}

export default function InformationSwipeBanner({
  items,
  apiUrl = "/api/information/public",
  showAllLink = true,
  compact = false,
}: InformationSwipeBannerProps) {
  const [fetchedItems, setFetchedItems] = useState<InformationItem[]>(items || []);
  const [loading, setLoading] = useState<boolean>(!items);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lightboxPhoto, setLightboxPhoto] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPhoto(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxPhoto]);

  useEffect(() => {
    if (items) {
      setFetchedItems(items);
      setLoading(false);
      return;
    }
    let active = true;
    async function loadItems() {
      try {
        const res = await fetch(apiUrl, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.items)) {
          setFetchedItems(data.items);
        }
      } catch {
        // Biarkan data yang ada bila gagal fetch sesaat
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItems();
    const poll = setInterval(loadItems, 15000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [items, apiUrl]);

  const activeItems = fetchedItems.filter((item) => {
    const published = !item.status || item.status === "published";
    if (!published) return false;
    return !isItemExpired(item as InformationItem & { expiresAt?: string | null }, nowMs);
  });

  useEffect(() => {
    if (activeIndex >= activeItems.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, activeItems.length]);

  if (loading && activeItems.length === 0) {
    return null;
  }

  if (activeItems.length === 0) {
    return null;
  }

  const current = activeItems[activeIndex] || activeItems[0];
  const currentPhoto = (current as InformationItem & { photoUrl?: string | null }).photoUrl;
  const currentPdf = (current as InformationItem & { pdfUrl?: string | null }).pdfUrl;
  const currentPdfLabel = (current as InformationItem & { pdfLabel?: string | null }).pdfLabel || "Unduh PDF";

  return (
    <div className="w-full">
      <div className={`rounded-2xl bg-white border border-sky-200/80 shadow-sm ${compact ? "p-3.5" : "p-4 sm:p-5"} space-y-2.5`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 font-semibold text-sky-800">
              {current.category || "Informasi"}
            </span>
            <span className="text-slate-500">{formatTanggalIndo(current.publishDate)}</span>
          </div>
          {showAllLink && (
            <a
              href="/informasi"
              className="font-semibold text-sky-700 hover:text-sky-900 underline-offset-2 hover:underline"
            >
              Lihat Semua
            </a>
          )}
        </div>

        <h3 className={compact ? "text-sm sm:text-base font-bold text-slate-900" : "text-base sm:text-lg font-bold text-slate-900"}>
          {current.title}
        </h3>

        <p className={compact ? "text-xs text-slate-600 line-clamp-2 whitespace-pre-line" : "text-sm text-slate-600 whitespace-pre-line"}>
          {current.content}
        </p>

        {currentPhoto && (
          <div className="pt-1">
            <img
              src={currentPhoto}
              alt={current.title || "Foto Informasi"}
              onClick={() =>
                setLightboxPhoto({
                  src: String(currentPhoto),
                  alt: String(current.title || "Foto Informasi"),
                })
              }
              title="Klik untuk melihat foto ukuran penuh"
              className={
                compact
                  ? "h-36 w-full rounded-xl object-cover cursor-zoom-in border border-slate-200/80 transition hover:opacity-95"
                  : "max-h-64 w-full rounded-xl object-cover cursor-zoom-in border border-slate-200/80 transition hover:opacity-95"
              }
            />
          </div>
        )}

        {currentPdf && (
          <div className="pt-1">
            <a
              href={currentPdf}
              target="_blank"
              rel="noopener noreferrer"
              download={`${current.title || "lampiran"}.pdf`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition"
            >
              {currentPdfLabel}
            </a>
          </div>
        )}

        {activeItems.length > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev === 0 ? activeItems.length - 1 : prev - 1))
              }
              className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Sebelumnya
            </button>
            <span className="text-slate-500">
              {activeIndex + 1} / {activeItems.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev + 1) % activeItems.length)
              }
              className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="self-end rounded-full bg-white/90 hover:bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-md transition"
            >
              Tutup (Esc)
            </button>
            <img
              src={lightboxPhoto.src}
              alt={lightboxPhoto.alt}
              className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl bg-slate-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}