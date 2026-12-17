"use client";

import React, { useEffect, useState } from "react";
import ParentInformationSection from "@/components/parent/ParentInformationSection";
import type { InformationItem } from "@/types/information";

export default function PortalGuardianInformation() {
  const [items, setItems] = useState<InformationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    let active = true;
    async function loadGuardianInfo() {
      try {
        const res = await fetch("/api/portal/information", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Gagal memuat informasi wali murid");
        }
        if (active) {
          setItems(Array.isArray(data?.items) ? data.items : []);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadGuardianInfo();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500">Memuat informasi wali murid...</p>;
  }

  if (errorMsg) {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {errorMsg}
      </div>
    );
  }

  return <ParentInformationSection items={items} mode="guardian" />;
}