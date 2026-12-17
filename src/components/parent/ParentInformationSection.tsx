"use client";

import React from "react";
import type { InformationItem } from "@/types/information";

interface ParentInformationSectionProps {
  items: InformationItem[];
  mode: "public" | "guardian";
}

export default function ParentInformationSection({
  items,
  mode,
}: ParentInformationSectionProps) {
  const filtered = items.filter((item) => {
    if (item.status !== "published") return false;
    if (mode === "public") {
      return item.target === "public" || item.target === "both";
    }
    return item.target === "guardian" || item.target === "both";
  });

  if (filtered.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        {mode === "public"
          ? "Belum ada informasi publik terbaru."
          : "Belum ada informasi khusus wali murid."}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {filtered.map((item) => (
        <article key={item.id} className="rounded-xl border p-4 bg-white space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-medium text-blue-700">{item.category}</span>
            <span>{item.publishDate}</span>
          </div>
          <h3 className="text-base font-semibold">{item.title}</h3>
          <p className="text-sm whitespace-pre-line text-slate-700">{item.content}</p>
          {item.photoUrl && (
            <img
              src={item.photoUrl}
              alt={item.title}
              className="max-h-60 w-auto rounded-lg object-cover border"
            />
          )}
          {item.pdfUrl && (
            <a
              href={item.pdfUrl}
              download={item.pdfLabel || "dokumen-bsc.pdf"}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              {item.pdfLabel || "Lihat / Unduh PDF"}
            </a>
          )}
        </article>
      ))}
    </div>
  );
}