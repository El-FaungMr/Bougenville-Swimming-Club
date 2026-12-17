"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AcademyEntity, AcademyEntityMap } from "@/types/academy";
import { normalizeAcademyEntity } from "@/lib/academy-normalize";

export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  body?: Record<string, unknown>;
}

export type AdminRequest = <T = unknown>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
) => Promise<ApiResult<T>>;

/**
 * Pembungkus fetch API admin: menyisipkan Bearer token, menyeragamkan error,
 * dan memanggil `onUnauthorized` (logout) bila sesi tidak valid (401/403).
 */
export function useAdminRequest(
  getAuthToken: () => Promise<string | null>,
  onUnauthorized: (message: string) => void
): AdminRequest {
  return useCallback(
    async <T,>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) => {
      const token = await getAuthToken();
      if (!token) {
        onUnauthorized("Sesi telah berakhir. Silakan masuk kembali.");
        return { ok: false, status: 401, error: "Sesi telah berakhir." } as ApiResult<T>;
      }
      try {
        const res = await fetch(path, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        const error = typeof json.error === "string" ? json.error : undefined;
        if (res.status === 401 || res.status === 403) {
          onUnauthorized(error || "Sesi tidak valid. Silakan masuk kembali.");
        }
        return {
          ok: res.ok && json.success === true,
          status: res.status,
          data: json.data as T,
          error: res.ok ? undefined : error || `Permintaan gagal (kode ${res.status}).`,
          body: json,
        };
      } catch (err) {
        return {
          ok: false,
          status: 0,
          error: err instanceof Error ? err.message : "Gagal menghubungi server.",
        } as ApiResult<T>;
      }
    },
    [getAuthToken, onUnauthorized]
  );
}

interface EntityState<T> {
  items: T[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
}

type AcademyState = { [E in AcademyEntity]: EntityState<(AcademyEntityMap & Record<string, unknown>)[E]> };

const ENTITIES: AcademyEntity[] = ["students", "guardians", "coaches", "locations"];

const initialState = (): AcademyState => ({
  students: { items: [], loading: false, error: null, loaded: false },
  guardians: { items: [], loading: false, error: null, loaded: false },
  coaches: { items: [], loading: false, error: null, loaded: false },
  locations: { items: [], loading: false, error: null, loaded: false },
  informationItems: { items: [], loading: false, error: null, loaded: false },
});

/** Memuat & menyimpan data 4 koleksi Academy dari API admin Fase 2. */
export function useAcademyData(request: AdminRequest, enabled: boolean) {
  const [state, setState] = useState<AcademyState>(initialState);

  const reload = useCallback(
    async (...entities: AcademyEntity[]) => {
      const targets = entities.length ? entities : ENTITIES;
      setState((prev) => {
        const next = { ...prev };
        for (const e of targets) next[e] = { ...prev[e], loading: true, error: null } as never;
        return next;
      });
      await Promise.all(
        targets.map(async (e) => {
          const res = await request<unknown[]>("GET", `/api/admin/${e}`);
          setState((prev) => ({
            ...prev,
            [e]: {
              items: res.ok && Array.isArray(res.data)
                ? res.data.map((item) => normalizeAcademyEntity(e, item))
                : prev[e].items,
              loading: false,
              loaded: true,
              error: res.ok ? null : res.error || "Gagal memuat data.",
            },
          }));
        })
      );
    },
    [request]
  );

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  const guardianById = useMemo(() => {
    const map = new Map<string, AcademyEntityMap["guardians"]>();
    for (const g of state.guardians.items) map.set(g.id, g);
    return map;
  }, [state.guardians.items]);

  const silentReload = useCallback(
    async (...entities: AcademyEntity[]) => {
      const targets = entities.length ? entities : ENTITIES;
      await Promise.all(
        targets.map(async (e) => {
          const res = await request<unknown[]>("GET", `/api/admin/${e}`);
          if (res.ok && Array.isArray(res.data)) {
            const items = res.data.map((item) => normalizeAcademyEntity(e, item));
            setState((prev) => {
              if (JSON.stringify(prev[e].items) === JSON.stringify(items)) {
                return prev;
              }
              return {
                ...prev,
                [e]: {
                  items,
                  loading: false,
                  loaded: true,
                  error: null,
                },
              };
            });
          }
        })
      );
    },
    [request]
  );

  return { state, reload, silentReload, guardianById };
}

export function waLink(phone: string, text?: string): string {
  const digits = (phone || "").replace(/[^0-9]/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
