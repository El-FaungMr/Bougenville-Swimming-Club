"use client";

import { useState } from "react";
import { Edit, Loader2, MapPin, Phone, PlusCircle, Trash2, UserCheck } from "lucide-react";
import type { Coach, Location } from "@/types/academy";
import type { AdminRequest } from "./academy-client";
import { waLink } from "./academy-client";
import { Badge, btn, ConfirmDialog, Field, FormError, inputClass, Modal, StateBlock } from "./ui";

type PanelEntity = "coaches" | "locations";
type Item = (Coach | Location) & Record<string, unknown>;

interface FieldConfig {
  key: string;
  label: string;
  required?: boolean;
  type?: "text" | "tel";
  placeholder?: string;
}

const CONFIG: Record<
  PanelEntity,
  { title: string; singular: string; titleKey: string; fields: FieldConfig[]; icon: typeof UserCheck }
> = {
  coaches: {
    title: "Pelatih",
    singular: "pelatih",
    titleKey: "fullName",
    icon: UserCheck,
    fields: [
      { key: "fullName", label: "Nama pelatih", required: true },
      { key: "phone", label: "WhatsApp", required: true, type: "tel", placeholder: "0812xxxxxxx" },
      { key: "specialization", label: "Spesialisasi", placeholder: "Contoh: Baby & Kids, gaya bebas" },
      { key: "role", label: "Jabatan / Peran", placeholder: "Contoh: Founder & CEO / Head Coach" },
      { key: "bio", label: "Latar Belakang / Biografi", placeholder: "Ringkasan pendidikan, sertifikasi, dan pengalaman" },
    ],
  },
  locations: {
    title: "Lokasi Kolam",
    singular: "lokasi",
    titleKey: "name",
    icon: MapPin,
    fields: [
      { key: "name", label: "Nama kolam", required: true, placeholder: "Kolam Renang Wonderland Galuh Mas Karawang" },
      { key: "city", label: "Kota", required: true, placeholder: "Karawang" },
      { key: "address", label: "Alamat" },
    ],
  },
};

function EntityPanel({
  entity,
  items,
  loading,
  error,
  request,
  reload,
  notify,
}: {
  entity: PanelEntity;
  items: Item[];
  loading: boolean;
  error: string | null;
  request: AdminRequest;
  reload: (...e: PanelEntity[]) => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
}) {
  const cfg = CONFIG[entity];
  const Icon = cfg.icon;
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [formActive, setFormActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const label = (it: Item) => String(it[cfg.titleKey] || "");

  const openEdit = (it: Item | "new") => {
    const next: Record<string, string> = {};
    for (const f of cfg.fields) next[f.key] = it === "new" ? "" : String(it[f.key] ?? "");
    if (entity === "coaches") next.photoUrl = it === "new" ? "" : String(it.photoUrl ?? "");
    setForm(next);
    setFormActive(it === "new" ? true : it.isActive);
    setFormError(null);
    setEditing(it);
  };

  const compressCoachPhoto = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas tidak tersedia"));
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        };
        img.onerror = () => reject(new Error("Gagal memuat gambar"));
        img.src = String(reader.result || "");
      };
      reader.onerror = () => reject(new Error("Gagal membaca file"));
      reader.readAsDataURL(file);
    });

  const save = async () => {
    if (!editing) return;
    const missing = cfg.fields.find((f) => f.required && !form[f.key]?.trim());
    if (missing) return setFormError(`${missing.label} wajib diisi.`);
    const body: Record<string, unknown> = { isActive: formActive };
    for (const f of cfg.fields) body[f.key] = (form[f.key] || "").trim();
    if (entity === "coaches") body.photoUrl = (form.photoUrl || "").trim();
    setSaving(true);
    const res =
      editing === "new"
        ? await request<Item>("POST", `/api/admin/${entity}`, body)
        : await request<Item>("PATCH", `/api/admin/${entity}/${editing.id}`, body);
    setSaving(false);
    if (!res.ok) return setFormError(res.error || `Gagal menyimpan data ${cfg.singular}.`);
    setEditing(null);
    notify("success", `Data ${cfg.singular} ${res.data ? label(res.data) : ""} tersimpan.`);
    await reload(entity);
  };

  const toggle = async (it: Item) => {
    setToggling(it.id);
    const res = await request("PATCH", `/api/admin/${entity}/${it.id}`, { isActive: !it.isActive });
    setToggling(null);
    if (!res.ok) return notify("error", res.error || "Gagal mengubah status aktif.");
    notify("success", `${label(it)} kini ${it.isActive ? "nonaktif" : "aktif"}.`);
    await reload(entity);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await request("DELETE", `/api/admin/${entity}/${deleting.id}`);
    setDeleteLoading(false);
    if (!res.ok) return notify("error", res.error || `Gagal menghapus ${cfg.singular}.`);
    notify("success", `${label(deleting)} dihapus.`);
    setDeleting(null);
    await reload(entity);
  };

  return (
    <div className="space-y-3" data-testid={`${entity}-panel`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Icon className="w-5 h-5 text-brand-600" /> {cfg.title}
          <span className="text-xs font-bold text-slate-400">({items.length})</span>
        </h2>
        <button type="button" className={btn.primary} onClick={() => openEdit("new")} data-testid={`${entity}-add-button`}>
          <PlusCircle className="w-4 h-4" /> Tambah
        </button>
      </div>

      <StateBlock
        loading={loading}
        error={error}
        empty={items.length === 0}
        emptyTitle={`Belum ada data ${cfg.singular}`}
        emptyText={`Tambahkan ${cfg.singular} pertama melalui tombol Tambah.`}
        onRetry={() => reload(entity)}
      >
        <ul className="space-y-2.5" data-testid={`${entity}-list`}>
          {items.map((it) => (
            <li key={it.id} className={`bg-white rounded-2xl border p-4 space-y-3 ${it.isActive ? "border-slate-200" : "border-dashed border-slate-300 opacity-80"}`} data-testid={`${entity}-row-${it.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900" data-testid={`${entity}-name`}>{label(it)}</h3>
                  {entity === "coaches" ? (
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{String(it.phone)}</span>
                      {it.specialization ? <> • {String(it.specialization)}</> : null}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {String(it.city)}
                      {it.address ? <> • {String(it.address)}</> : null}
                    </p>
                  )}
                </div>
                <Badge tone={it.isActive ? "on" : "off"} testId={`${entity}-active-badge`}>{it.isActive ? "Aktif" : "Nonaktif"}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={it.isActive}
                  onClick={() => toggle(it)}
                  disabled={toggling === it.id}
                  className="flex-1 inline-flex items-center justify-between gap-3 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 disabled:opacity-50"
                  data-testid={`${entity}-active-toggle`}
                >
                  <span>{it.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                  <span className={`relative w-10 h-6 rounded-full transition-colors ${it.isActive ? "bg-emerald-500" : "bg-slate-300"}`}>
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${it.isActive ? "translate-x-5" : "translate-x-1"}`} />
                  </span>
                </button>
                {entity === "coaches" && (
                  <a href={waLink(String(it.phone))} target="_blank" rel="noopener noreferrer" className={btn.wa} data-testid="coaches-wa-link">
                    <Phone className="w-3.5 h-3.5" /> WA
                  </a>
                )}
                <button type="button" className={btn.icon} onClick={() => openEdit(it)} aria-label="Edit" data-testid={`${entity}-edit-button`}>
                  <Edit className="w-4 h-4" />
                </button>
                <button type="button" className={`${btn.icon} hover:text-rose-600 hover:border-rose-200`} onClick={() => setDeleting(it)} aria-label="Hapus" data-testid={`${entity}-delete-button`}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </StateBlock>

      {editing && (
        <Modal
          title={editing === "new" ? `Tambah ${cfg.title}` : `Edit ${cfg.title} — ${label(editing)}`}
          onClose={() => setEditing(null)}
          testId={`${entity}-form-modal`}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setEditing(null)} disabled={saving}>Batal</button>
              <button type="button" className={btn.primary} onClick={save} disabled={saving} data-testid={`${entity}-form-submit-button`}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <FormError message={formError} />
          {cfg.fields.map((f) => (
            <Field key={f.key} label={f.label} required={f.required}>
              <input
                type={f.type || "text"}
                className={inputClass}
                placeholder={f.placeholder}
                value={form[f.key] || ""}
                onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                data-testid={`${entity}-form-${f.key}-input`}
              />
            </Field>
          ))}
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="w-5 h-5 accent-brand-600" checked={formActive} onChange={(e) => setFormActive(e.target.checked)} data-testid={`${entity}-form-active-checkbox`} />
            Aktif
          </label>
          {entity === "coaches" && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-700">Foto Pelatih / Founder (Otomatis dikompres)</label>
                {form.photoUrl && (
                  <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setForm((prev) => ({ ...prev, photoUrl: "" }))}>Hapus foto</button>
                )}
              </div>
              <input type="file" accept="image/jpeg,image/png,image/webp" className={inputClass} onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) { setFormError("Ukuran file foto maksimal 5 MB sebelum dikompres."); return; }
                try {
                  setFormError(null);
                  const dataUrl = await compressCoachPhoto(file);
                  if (dataUrl.length > 900000) { setFormError("Hasil kompresi masih terlalu besar. Pilih foto beresolusi lebih kecil."); return; }
                  setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
                } catch { setFormError("Gagal memproses foto pelatih."); }
              }} />
              {form.photoUrl ? <img src={form.photoUrl} alt="Preview foto pelatih" className="h-24 w-24 rounded-xl object-cover object-top border border-slate-200" /> : null}
            </div>
          )}
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Hapus ${cfg.title}`}
          message={<>Hapus <strong>{label(deleting)}</strong> secara permanen? Pertimbangkan menonaktifkan saja bila masih ada riwayat latihan.</>}
          loading={deleteLoading}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

export default function CoachesLocationsTab(props: {
  coaches: Coach[];
  locations: Location[];
  coachesState: { loading: boolean; error: string | null };
  locationsState: { loading: boolean; error: string | null };
  request: AdminRequest;
  reload: (...e: PanelEntity[]) => Promise<void>;
  notify: (type: "success" | "error", message: string) => void;
}) {
  return (
    <section className="grid grid-cols-1 xl:grid-cols-2 gap-6" data-testid="coaches-locations-tab">
      <EntityPanel
        entity="coaches"
        items={props.coaches as Item[]}
        loading={props.coachesState.loading}
        error={props.coachesState.error}
        request={props.request}
        reload={props.reload}
        notify={props.notify}
      />
      <EntityPanel
        entity="locations"
        items={props.locations as Item[]}
        loading={props.locationsState.loading}
        error={props.locationsState.error}
        request={props.request}
        reload={props.reload}
        notify={props.notify}
      />
    </section>
  );
}
