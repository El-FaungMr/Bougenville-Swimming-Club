"use client";

import { useMemo, useState } from "react";
import { Copy, Edit, ExternalLink, Loader2, MapPin, Phone, PlusCircle, Search, Share2, Trash2, Users } from "lucide-react";
import type { Guardian, Student } from "@/types/academy";
import type { AdminRequest } from "./academy-client";
import { getAgeCategoryFromAge } from "@/lib/constants";
import { waLink } from "./academy-client";
import { btn, ConfirmDialog, Field, FormError, inputClass, Modal, StateBlock } from "./ui";

interface GuardianForm {
  fullName: string;
  relationship: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  notes: string;
}

const emptyForm = (): GuardianForm => ({ fullName: "", relationship: "Ibu", phone: "", email: "", address: "", emergencyContact: "", notes: "" });

export default function GuardiansTab({
  guardians,
  students,
  loading,
  error,
  request,
  reload,
  notify,
}: {
  guardians: Guardian[];
  students: Student[];
  loading: boolean;
  error: string | null;
  request: AdminRequest;
  reload: (...e: ("students" | "guardians")[]) => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Guardian | "new" | null>(null);
  const [form, setForm] = useState<GuardianForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Guardian | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [sharingGuardianId, setSharingGuardianId] = useState<string | null>(null);

  const getOrEnsureToken = async (g: Guardian): Promise<string | null> => {
    if (g.portalToken) return g.portalToken;
    setSharingGuardianId(g.id);
    const res = await request<{ portalToken: string; portalEnabled: boolean }>("POST", `/api/admin/guardians/${g.id}/portal-token`);
    setSharingGuardianId(null);
    if (!res.ok || !res.data?.portalToken) {
      notify("error", res.error || "Gagal membuat token portal wali.");
      return null;
    }
    await reload("guardians");
    return res.data.portalToken;
  };

  const copyPortalLink = async (g: Guardian) => {
    const token = await getOrEnsureToken(g);
    if (!token) return;
    const url = `${window.location.origin}/wali/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      notify("success", `Link Portal Orang Tua untuk ${g.fullName} berhasil disalin!`);
    } catch {
      notify("error", "Gagal menyalin ke clipboard.");
    }
  };

  const sharePortalWa = async (g: Guardian) => {
    const token = await getOrEnsureToken(g);
    if (!token) return;
    const url = `${window.location.origin}/wali/${token}`;
    const text = `Halo Bapak/Ibu ${g.fullName}, berikut adalah tautan resmi Parent Portal Bougenville Swimming Club untuk memantau jadwal latihan, sisa kuota sesi, dan laporan perkembangan anak Anda:\n\n${url}\n\nSilakan disimpan dengan baik. Terima kasih.`;
    window.open(waLink(g.phone, text), "_blank");
  };
  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);

  const studentCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) m.set(s.guardianId, (m.get(s.guardianId) || 0) + 1);
    return m;
  }, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, "");
    return guardians.filter(
      (g) =>
        !q ||
        g.fullName.toLowerCase().includes(q) ||
        (digits.length >= 3 && g.phone.includes(digits.replace(/^0/, "62")))
    );
  }, [guardians, query]);

  const set = (k: keyof GuardianForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const openEdit = (g: Guardian | "new") => {
    setForm(
      g === "new"
        ? emptyForm()
        : {
            fullName: g.fullName,
            relationship: g.relationship || "Ibu",
            phone: g.phone,
            email: g.email || "",
            address: g.address || "",
            emergencyContact: g.emergencyContact || "",
            notes: g.notes || "",
          }
    );
    setFormError(null);
    setEditing(g);
  };

  const save = async () => {
    if (!editing) return;
    if (!form.fullName.trim() || !form.phone.trim()) return setFormError("Nama dan nomor WhatsApp wali wajib diisi.");
    const body = {
      fullName: form.fullName.trim(),
      relationship: form.relationship.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      emergencyContact: form.emergencyContact.trim(),
      notes: form.notes.trim(),
    };
    setSaving(true);
    const res =
      editing === "new"
        ? await request<Guardian>("POST", "/api/admin/guardians", body)
        : await request<Guardian>("PATCH", `/api/admin/guardians/${editing.id}`, body);
    setSaving(false);
    if (!res.ok) return setFormError(res.error || "Gagal menyimpan data wali.");
    setEditing(null);
    notify("success", editing === "new" ? `Wali ${res.data?.fullName} ditambahkan.` : `Data wali ${res.data?.fullName} diperbarui.`);
    await reload("guardians");
  };

  const askDelete = (g: Guardian) => {
    const n = studentCount.get(g.id) || 0;
    setDeleteWarning(
      n > 0
        ? `Wali ini masih terhubung dengan ${n} murid. Pindahkan murid ke wali lain atau hapus data murid terlebih dahulu.`
        : null
    );
    setDeleting(g);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await request("DELETE", `/api/admin/guardians/${deleting.id}`);
    setDeleteLoading(false);
    if (res.status === 409) {
      setDeleteWarning(res.error || "Wali masih terhubung dengan data murid.");
      return;
    }
    if (!res.ok) return notify("error", res.error || "Gagal menghapus wali.");
    notify("success", `Wali ${deleting.fullName} dihapus.`);
    setDeleting(null);
    await reload("guardians");
  };

  return (
    <section className="space-y-4" data-testid="guardians-tab">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Orang Tua / Wali</h2>
          <p className="text-xs text-slate-500 mt-0.5">{guardians.length} wali terdaftar</p>
        </div>
        <button type="button" onClick={() => openEdit("new")} className={btn.primary} data-testid="guardian-add-button">
          <PlusCircle className="w-4 h-4" /> Tambah Wali
        </button>
      </div>

      <div className="relative bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
        <Search className="w-4 h-4 text-slate-400 absolute left-7 sm:left-8 top-1/2 -translate-y-1/2" />
        <input
          className={`${inputClass} pl-10`}
          placeholder="Cari nama atau nomor WhatsApp..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="guardian-search-input"
        />
      </div>

      <StateBlock
        loading={loading}
        error={error}
        empty={filtered.length === 0}
        emptyTitle={guardians.length ? "Tidak ada wali yang cocok" : "Belum ada data wali"}
        emptyText={guardians.length ? "Ubah kata kunci pencarian." : "Wali dibuat otomatis saat pendaftar diterima, atau tambahkan manual."}
        onRetry={() => reload("guardians")}
      >
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="guardian-list">
          {filtered.map((g) => {
            const n = studentCount.get(g.id) || 0;
            return (
              <li key={g.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3" data-testid={`guardian-row-${g.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-slate-900 truncate" data-testid="guardian-name">{g.fullName}</h3>
                    <p className="text-xs font-mono text-slate-500" data-testid="guardian-phone">{g.phone}</p>
                    {g.email && <p className="text-xs text-slate-500 truncate">{g.email}</p>}
                    {(() => {
                      const linked = students.filter((s) => s.guardianId === g.id);
                      if (linked.length === 0) return null;
                      const summary = linked
                        .map((s) => {
                          const cat = s.ageCategory || (typeof s.age === "number" ? getAgeCategoryFromAge(s.age) : s.program);
                          return `${s.fullName} (${cat})`;
                        })
                        .join(" • ");
                      return (
                        <p className="text-[11px] text-slate-600 mt-1 truncate" data-testid="guardian-student-summary">
                          Program / Kategori: <strong className="text-slate-800">{summary}</strong>
                        </p>
                      );
                    })()}
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 text-brand-800 text-[11px] font-bold border border-brand-200 flex-shrink-0" data-testid="guardian-student-count">
                    <Users className="w-3.5 h-3.5" /> {n} murid
                  </span>
                </div>
                {(g.address || g.notes) && (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 space-y-1">
                    {g.address && (
                      <p className="flex gap-1.5"><MapPin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-slate-400" /> {g.address}</p>
                    )}
                    {g.notes && <p className="italic">{g.notes}</p>}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyPortalLink(g)}
                    disabled={sharingGuardianId === g.id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300 transition shadow-sm"
                    data-testid="copy-portal-link-btn"
                  >
                    {sharingGuardianId === g.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    Salin Link Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => sharePortalWa(g)}
                    disabled={sharingGuardianId === g.id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
                    data-testid="share-portal-wa-btn"
                  >
                    {sharingGuardianId === g.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                    Kirim Link ke WA
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={waLink(g.phone, `Halo Bapak/Ibu ${g.fullName}, kami dari admin Bougenville Swimming Club.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btn.wa} flex-1`}
                    data-testid="guardian-wa-link"
                  >
                    <Phone className="w-3.5 h-3.5" /> Chat WA
                  </a>
                  <button type="button" className={btn.icon} onClick={() => openEdit(g)} aria-label="Edit wali" data-testid="guardian-edit-button">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button type="button" className={`${btn.icon} hover:text-rose-600 hover:border-rose-200`} onClick={() => askDelete(g)} aria-label="Hapus wali" data-testid="guardian-delete-button">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </StateBlock>

      {editing && (
        <Modal
          title={editing === "new" ? "Tambah Wali" : `Edit Wali — ${editing.fullName}`}
          onClose={() => setEditing(null)}
          testId="guardian-form-modal"
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setEditing(null)} disabled={saving}>Batal</button>
              <button type="button" className={btn.primary} onClick={save} disabled={saving} data-testid="guardian-form-submit-button">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <FormError message={formError} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nama lengkap" required>
              <input className={inputClass} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} data-testid="guardian-form-name-input" />
            </Field>
            <Field label="WhatsApp" required hint="Disimpan otomatis dalam format 62xxxxxxxxxx.">
              <input type="tel" inputMode="tel" placeholder="0812xxxxxxx" className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} data-testid="guardian-form-phone-input" />
            </Field>
            <Field label="Email">
              <input type="email" className={inputClass} value={form.email} onChange={(e) => set("email", e.target.value)} data-testid="guardian-form-email-input" />
            </Field>
            <Field label="Alamat">
              <input className={inputClass} value={form.address} onChange={(e) => set("address", e.target.value)} data-testid="guardian-form-address-input" />
            </Field>
          </div>
          <Field label="Catatan">
            <textarea rows={3} className={inputClass} value={form.notes} onChange={(e) => set("notes", e.target.value)} data-testid="guardian-form-notes-input" />
          </Field>
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Hapus Wali"
          message={<>Hapus data wali <strong>{deleting.fullName}</strong> secara permanen?</>}
          warning={deleteWarning}
          loading={deleteLoading}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  );
}
