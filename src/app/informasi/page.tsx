"use client";

import React, { useEffect, useState } from "react";
import InformationSwipeBanner from "@/components/public/InformationSwipeBanner";
import ParentInformationSection from "@/components/parent/ParentInformationSection";
import type { InformationItem } from "@/types/information";

export default function PublicInformationPage() {
  const [items, setItems] = useState<InformationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    let active = true;
    async function loadPublicInfo() {
      try {
        const res = await fetch("/api/information/public", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Gagal memuat informasi");
        if (active) setItems(Array.isArray(data?.items) ? data.items : []);
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPublicInfo();
    return () => { active = false; };
  }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      {!loading && !errorMsg && items.length > 0 && (
        <InformationSwipeBanner items={items} showAllLink={false} />
      )}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Informasi & Pengumuman BSC</h1>
        <p className="text-sm text-slate-600">Update resmi, promo kelas, jadwal latihan, dan dokumen publik Bougenville Swimming Club.</p>
      </div>
      {loading && <p className="text-sm text-slate-500">Memuat informasi...</p>}
      {errorMsg && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>}
      {!loading && !errorMsg && <ParentInformationSection items={items} mode="public" />}
    </main>
  );
}
