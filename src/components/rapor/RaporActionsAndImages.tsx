"use client";

import React, { useState } from "react";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5"
    >
      🖨️ Cetak Rapor
    </button>
  );
}

export function LogoImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [hasError, setHasError] = useState(false);
  return (
    <img
      src={hasError ? "/logo.jpeg" : src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
    />
  );
}

export function SignatureImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [hasError, setHasError] = useState(false);
  return (
    <div className="h-20 flex flex-col items-center justify-center relative">
      {!hasError ? (
        <img
          src={src}
          alt={alt}
          className={className}
          onError={() => setHasError(true)}
        />
      ) : (
        <span className="text-[10px] text-red-500 mt-1" data-testid="img-error-indicator">
          Path error: {src} gagal dimuat
        </span>
      )}
    </div>
  );
}
