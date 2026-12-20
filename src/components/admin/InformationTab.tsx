"use client";

import React, { useEffect, useState , useRef } from "react";
import type {
  InformationFormInput,
  InformationItem,
  InformationStatus,
  InformationTarget,
} from "@/types/information";

interface InformationTabProps {
  items?: InformationItem[];
  onSave?: (payload: InformationFormInput) => Promise<void> | void;
  getAuthToken?: () => Promise<string | null>;
}

function toLocalDateTimeInput(raw?: string | null): string {
  if (!raw) return "";
  const str = String(raw).trim();
  const dt = new Date(str);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function formatTanggalIndo(raw?: string | null): string {
  if (!raw) return "";
  const bulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw).trim());
  if (m) return `${Number(m[3])} ${bulan[Number(m[2]) - 1] || m[2]} ${m[1]}`;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  return `${dt.getDate()} ${bulan[dt.getMonth()]} ${dt.getFullYear()}`;
}

function formatBatasTayang(raw?: string | null): string {
  if (!raw) return "";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  const bulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getDate()} ${bulan[dt.getMonth()]} ${dt.getFullYear()}, ${pad(dt.getHours())}.${pad(dt.getMinutes())} WIB`;
}

const DEFAULT_FORM: InformationFormInput = {
  title: "",
  category: "Pengumuman",
  publishDate: new Date().toISOString().slice(0, 10),
  expiresAt: "",
  content: "",
  status: "published",
  target: "public",
  photoUrl: null,
  pdfUrl: null,
  pdfLabel: "",
};

export default function InformationTab({ items = [], onSave, getAuthToken }: InformationTabProps) {
  const buildAuthHeaders = async (includeJson = false): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers["Content-Type"] = "application/json";
    if (getAuthToken) {
      const token = await getAuthToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
  };
  const [form, setForm] = useState<InformationFormInput>(DEFAULT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [localList, setLocalList] = useState<InformationItem[]>(items);
  const [photoFileName, setPhotoFileName] = useState<string>("");
  const [pdfFileName, setPdfFileName] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [adminNowMs, setAdminNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAdminNowMs(adminNowMs), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchAdminItems() {
      try {
        const res = await fetch("/api/admin/information", { cache: "no-store", headers: await buildAuthHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.items)) {
          setLocalList(data.items);
        }
      } catch {
        // Biarkan daftar lokal jika belum terhubung endpoint
      }
    }
    fetchAdminItems();
    return () => {
      active = false;
    };
  }, [getAuthToken]);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setEditingId(null);
    setPhotoFileName("");
    setPdfFileName("");
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  };

  const handleEditClick = (item: InformationItem) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category || "Pengumuman",
      publishDate: item.publishDate ? String(item.publishDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      expiresAt: toLocalDateTimeInput((item as InformationItem & { expiresAt?: string | null }).expiresAt),
      content: item.content,
      status: item.status === "draft" ? "draft" : "published",
      target:
        item.target === "guardian" || item.target === "both" ? item.target : "public",
      photoUrl: item.photoUrl || null,
      pdfUrl: item.pdfUrl || null,
      pdfLabel: item.pdfLabel || "",
    });
    setPhotoFileName(item.photoUrl ? "Foto tersimpan" : "");
    setPdfFileName(item.pdfLabel || (item.pdfUrl ? "PDF tersimpan" : ""));
  };

  const handleDeleteClick = async (id: string) => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/admin/information?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: await buildAuthHeaders() });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData?.error || "Gagal menghapus informasi.");
        return;
      }
      setLocalList((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
      setSuccessMsg("Informasi berhasil dihapus.");
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghapus informasi.");
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFileName("");
      setForm((prev) => ({ ...prev, photoUrl: null }));
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg("Foto harus berformat JPG, PNG, atau WEBP.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg("Ukuran foto maksimal 3 MB.");
      return;
    }

    setPhotoFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        photoUrl: typeof reader.result === "string" ? reader.result : null,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) {
      setPdfFileName("");
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (pdfInputRef.current) pdfInputRef.current.value = "";
      setForm((prev) => ({ ...prev, pdfUrl: null }));
      return;
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMsg("Lampiran dokumen harus berformat .pdf.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg("Ukuran file PDF maksimal 8 MB.");
      return;
    }

    setPdfFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        pdfUrl: typeof reader.result === "string" ? reader.result : null,
        pdfLabel: prev.pdfLabel?.trim() ? prev.pdfLabel : file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!form.title.trim() || !form.content.trim()) {
      setErrorMsg("Judul dan isi informasi wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const cleanPayload: InformationFormInput = {
        ...form,
        title: form.title.trim(),
        content: form.content.trim(),
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        photoUrl: form.photoUrl || null,
        pdfUrl: form.pdfUrl || null,
        pdfLabel: form.pdfUrl
          ? form.pdfLabel?.trim() || pdfFileName || "Unduh Dokumen PDF"
          : null,
      };

      if (onSave) {
        await onSave(cleanPayload);
      }

      if (editingId) {
        const res = await fetch("/api/admin/information", { method: "PATCH", headers: await buildAuthHeaders(true),
          body: JSON.stringify({ id: editingId, ...cleanPayload }),
        });

        let updatedItem: InformationItem = {
          ...cleanPayload,
          id: editingId,
          updatedAt: new Date().toISOString(),
        };

        if (res.ok) {
          const data = await res.json();
          if (data?.item) updatedItem = data.item;
          setSuccessMsg("Informasi berhasil diperbarui.");
        } else {
          const errData = await res.json().catch(() => ({}));
          setErrorMsg(errData?.error || "Gagal memperbarui di server.");
        }

        setLocalList((prev) =>
          prev.map((item) => (item.id === editingId ? updatedItem : item))
        );
        resetForm();
      } else {
        const res = await fetch("/api/admin/information", { method: "POST", headers: await buildAuthHeaders(true),
          body: JSON.stringify(cleanPayload),
        });

        let savedItem: InformationItem = {
          ...cleanPayload,
          id: `${adminNowMs}`,
          createdAt: new Date().toISOString(),
        };

        if (res.ok) {
          const data = await res.json();
          if (data?.item) savedItem = data.item;
          setSuccessMsg("Informasi berhasil disimpan dan dipublikasikan.");
          setLocalList((prev) => [savedItem, ...prev.filter((it) => it.id !== savedItem.id)]);
          resetForm();
        } else {
const errData = await res.json().catch(() => ({}));
          setErrorMsg([errData?.error, errData?.detail].filter(Boolean).join(" — ") || "Gagal menyimpan informasi (maks. ukuran foto ~650 KB atau cek login admin).");
        }
      }
    } catch {
      setErrorMsg("Gagal menyimpan informasi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border p-4 bg-white">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {editingId ? "Edit Informasi BSC" : "Kelola Informasi BSC (Tanpa Coding)"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              Batal Edit
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
            {successMsg}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-sm font-medium mb-1">Target Portal</label>
            <select
              value={form.target}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, target: e.target.value as InformationTarget }))
              }
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="public">Website Umum</option>
              <option value="guardian">Portal Wali / Orang Tua</option>
              <option value="both">Website Umum & Portal Wali</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Kategori</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              placeholder="Pengumuman / Promo / Jadwal"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, status: e.target.value as InformationStatus }))
              }
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Judul Informasi</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Contoh: Jadwal Latihan & Promo Trial BSC Karawang"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Tanggal Terbit</label>
            <input
              type="date"
              value={form.publishDate}
              onChange={(e) => setForm((prev) => ({ ...prev, publishDate: e.target.value }))}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Batas Waktu Tayang (Opsional)</label>
            <input
              type="datetime-local"
              value={form.expiresAt || ""}
              onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">Kosongkan jika informasi tayang tanpa batas waktu. Jika diisi, otomatis hilang saat waktu habis.</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Isi Informasi</label>
          <textarea
            rows={4}
            value={form.content}
            onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
            placeholder="Tulis pengumuman atau informasi di sini..."
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-dashed p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium">Lampiran Foto (Opsional) <span className="text-xs font-normal text-slate-500">— maks. ~650 KB untuk simpan langsung</span></label>
              {form.photoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFileName("");
                    setForm((prev) => ({ ...prev, photoUrl: null }));
                  }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Hapus Foto
                </button>
              )}
            </div>
            <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="text-sm"
            />
            {photoFileName && <p className="text-xs text-slate-600">File: {photoFileName}</p>}
            {form.photoUrl && (
              <img
                src={form.photoUrl}
                alt="Preview lampiran"
                className="h-28 w-auto rounded-md object-cover border"
              />
            )}
          </div>

          <div className="rounded-lg border border-dashed p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium">Lampiran PDF (Opsional)</label>
              {form.pdfUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPdfFileName("");
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (pdfInputRef.current) pdfInputRef.current.value = "";
                    setForm((prev) => ({ ...prev, pdfUrl: null, pdfLabel: "" }));
                  }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Hapus PDF
                </button>
              )}
            </div>
            <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf"
              onChange={handlePdfChange}
              className="text-sm"
            />
            {pdfFileName && <p className="text-xs text-slate-600">File: {pdfFileName}</p>}
            <input
              type="text"
              value={form.pdfLabel || ""}
              onChange={(e) => setForm((prev) => ({ ...prev, pdfLabel: e.target.value }))}
              placeholder="Label tombol PDF (opsional, misal: Unduh Brosur PDF)"
              className="w-full rounded-lg border px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving
            ? "Menyimpan..."
            : editingId
            ? "Simpan Perubahan"
            : "Simpan Informasi"}
        </button>
      </form>

      <div className="space-y-3">
        <h3 className="text-base font-semibold">Daftar Informasi ({localList.length})</h3>
        {localList.map((item) => (
          <div key={item.id} className="rounded-xl border p-4 bg-white space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-blue-100 px-2 py-0.5 font-medium text-blue-800">
                  Target: {item.target}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                  {item.category}
                </span>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">
                  {item.status}
                </span>
                <span className="text-slate-500">{formatTanggalIndo(item.publishDate)}</span>
                {(item as InformationItem & { expiresAt?: string | null }).expiresAt && (
                  <span
                    className={
                      new Date(String((item as InformationItem & { expiresAt?: string | null }).expiresAt)).getTime() <= adminNowMs
                        ? "rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
                        : "rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                    }
                  >
                    {new Date(String((item as InformationItem & { expiresAt?: string | null }).expiresAt)).getTime() <= adminNowMs
                      ? `Kedaluwarsa (${formatBatasTayang((item as InformationItem & { expiresAt?: string | null }).expiresAt)})`
                      : `Batas tayang: ${formatBatasTayang((item as InformationItem & { expiresAt?: string | null }).expiresAt)}`}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleEditClick(item)}
                  className="rounded border px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteClick(item.id)}
                  className="rounded border border-red-200 px-2.5 py-1 font-medium text-red-600 hover:bg-red-50"
                >
                  Hapus
                </button>
              </div>
            </div>
            <h4 className="font-semibold">{item.title}</h4>
            <p className="text-sm whitespace-pre-line text-slate-700">{item.content}</p>
            {item.photoUrl && (
              <img
                src={item.photoUrl}
                alt={item.title}
                className="max-h-48 rounded-lg object-cover border"
              />
            )}
            {item.pdfUrl && (
              <a
                href={item.pdfUrl}
                download={item.pdfLabel || "dokumen-bsc.pdf"}
                className="inline-block rounded-lg border px-3 py-1.5 text-xs font-medium text-blue-700"
              >
                {item.pdfLabel || "Unduh PDF"}
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}