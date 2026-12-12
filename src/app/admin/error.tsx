"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin dashboard error:", error);
  }, [error]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-5">
      <section className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">Halaman admin mengalami kendala</h1>
        <p className="mt-2 text-sm text-slate-600">
          Data belum dapat ditampilkan. Silakan coba muat ulang halaman. Jika masalah berlanjut,
          hubungi pengelola sistem.
        </p>
        {error?.message && (
          <pre className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            {error.message}
          </pre>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
        >
          Muat Ulang Halaman
        </button>
      </section>
    </main>
  );
}
