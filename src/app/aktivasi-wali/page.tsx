"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export default function AktivasiWaliPage() {
  const router = useRouter();
  const [gn, setGn] = useState("");
  const [rel, setRel] = useState("Ibu");
  const [wa, setWa] = useState("");
  const [email, setEmail] = useState("");
  const [addr, setAddr] = useState("");
  const [emergency, setEmergency] = useState("");
  const [students, setStudents] = useState([{
    fullName: "", nickname: "", gender: "Laki-laki", birthDate: "", age: "" as any, sameAddress: true, address: "", preferredPool: "Kolam Renang Wonderland Galuh Mas Karawang", program: "Kids", level: "Dasar", remainingSessions: 4 as any, medicalNotes: ""
  }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calcAge = (bd: string) => {
    if (!bd) return "";
    const b = new Date(bd);
    if (isNaN(b.getTime())) return "";
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    const m = t.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
    return age >= 0 ? age : "";
  };

  const addS = () => setStudents(p => [...p, { fullName: "", nickname: "", gender: "Laki-laki", birthDate: "", age: "", sameAddress: true, address: "", preferredPool: "Kolam Renang Wonderland Galuh Mas Karawang", program: "Kids", level: "Dasar", remainingSessions: 4, medicalNotes: "" }]);
  const removeS = (i: number) => students.length > 1 && setStudents(p => p.filter((_, idx) => idx !== i));
  const updateS = (i: number, f: string, v: any) => setStudents(p => {
    const n: any = [...p];
    n[i][f] = v;
    if (f === "birthDate") n[i].age = calcAge(v);
    return n;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!gn.trim() || !wa.trim() || !addr.trim()) {
      setError("Nama wali, WhatsApp, dan alamat wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guardianName: gn.trim(), relationship: rel, whatsapp: wa.trim(), email: email.trim(), address: addr.trim(), emergencyContact: emergency.trim(),
          students: students.map(s => ({
            fullName: s.fullName.trim(), nickname: s.nickname.trim(), gender: s.gender, birthDate: s.birthDate, age: s.age === "" ? 7 : Number(s.age), address: s.sameAddress ? addr.trim() : s.address.trim(), preferredPool: s.preferredPool, program: s.program, level: s.level, remainingSessions: s.remainingSessions === "" ? 0 : Number(s.remainingSessions), medicalNotes: s.medicalNotes.trim()
          }))
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Gagal mengaktifkan portal.");
      router.push(data.redirectUrl);
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-lg font-bold text-center">Formulir Pendataan Lengkap Siswa & Portal Wali</h1>
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-white p-4 rounded-xl border space-y-3">
          <h2 className="font-bold text-sm">1. Biodata Wali</h2>
          <input type="text" required placeholder="Nama Wali" value={gn} onChange={e => setGn(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <select value={rel} onChange={e => setRel(e.target.value)} className="w-full p-2 border rounded text-sm"><option value="Ibu">Ibu</option><option value="Ayah">Ayah</option><option value="Wali">Wali</option></select>
          <input type="text" required placeholder="WhatsApp" value={wa} onChange={e => setWa(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <textarea required placeholder="Alamat Domisili" rows={2} value={addr} onChange={e => setAddr(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <input type="text" placeholder="Kontak Darurat" value={emergency} onChange={e => setEmergency(e.target.value)} className="w-full p-2 border rounded text-sm" />
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center"><h2 className="font-bold text-sm">2. Biodata Siswa</h2><button type="button" onClick={addS} className="px-3 py-1 bg-cyan-50 text-cyan-700 rounded text-xs font-bold">+ Tambah Anak</button></div>
          {students.map((s, i) => (
            <div key={i} className="bg-white p-4 rounded-xl border space-y-3 relative">
              {students.length > 1 && <button type="button" onClick={() => removeS(i)} className="absolute top-3 right-3 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              <p className="text-xs font-bold">Anak ke-{i + 1}</p>
              <input type="text" required placeholder="Nama Lengkap Anak" value={s.fullName} onChange={e => updateS(i, "fullName", e.target.value)} className="w-full p-2 border rounded text-sm" />
              <input type="text" required placeholder="Panggilan" value={s.nickname} onChange={e => updateS(i, "nickname", e.target.value)} className="w-full p-2 border rounded text-sm" />
              <select value={s.gender} onChange={e => updateS(i, "gender", e.target.value)} className="w-full p-2 border rounded text-sm"><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option></select>
              <div className="flex gap-2"><input type="date" required value={s.birthDate} onChange={e => updateS(i, "birthDate", e.target.value)} className="w-full p-2 border rounded text-sm" />{s.age !== "" && <span className="p-2 bg-slate-100 text-xs font-bold rounded flex items-center">{s.age} thn</span>}</div>
              <div className="flex items-center gap-2 text-xs"><input type="checkbox" checked={s.sameAddress} onChange={e => updateS(i, "sameAddress", e.target.checked)} /> Alamat sama dengan wali</div>
              {!s.sameAddress && <textarea placeholder="Alamat siswa" rows={2} value={s.address} onChange={e => updateS(i, "address", e.target.value)} className="w-full p-2 border rounded text-sm" />}
              <select value={s.preferredPool} onChange={e => updateS(i, "preferredPool", e.target.value)} className="w-full p-2 border rounded text-sm"><option value="Kolam Renang Wonderland Galuh Mas Karawang">Kolam Renang Wonderland Galuh Mas Karawang</option><option value="Kolam Renang Pupuk Kujang">Kolam Renang Pupuk Kujang</option><option value="Kolam Renang Warung Bambu">Kolam Renang Warung Bambu</option><option value="Kolam Renang M Nuhi Lubis">Kolam Renang M Nuhi Lubis</option><option value="Sesuai Rekomendasi Pelatih / Lainnya">Sesuai Rekomendasi Pelatih / Lainnya</option></select>
              <select value={s.program} onChange={e => updateS(i, "program", e.target.value)} className="w-full p-2 border rounded text-sm"><option value="Private (1-on-1)">Private (1-on-1)</option><option value="Reguler 3 Pertemuan">Reguler 3 Pertemuan</option><option value="Reguler 4 Pertemuan">Reguler 4 Pertemuan</option><option value="Baby">Baby</option><option value="Kids">Kids</option><option value="Youth">Youth</option><option value="Adult">Adult</option></select>
              <select value={s.level} onChange={e => updateS(i, "level", e.target.value)} className="w-full p-2 border rounded text-sm"><option value="Dasar">Dasar</option><option value="Menengah">Menengah</option><option value="Lanjutan">Lanjutan</option></select>
              <input type="number" placeholder="Sisa Kuota" min={0} value={s.remainingSessions} onChange={e => updateS(i, "remainingSessions", e.target.value === "" ? "" : Number(e.target.value))} className="w-full p-2 border rounded text-sm" />
              <textarea placeholder="Riwayat Kesehatan / Alergi" rows={2} value={s.medicalNotes} onChange={e => updateS(i, "medicalNotes", e.target.value)} className="w-full p-2 border rounded text-sm" />
            </div>
          ))}
        </div>
        <button type="submit" disabled={loading} className="w-full p-3 bg-cyan-600 text-white font-bold rounded text-sm">{loading ? "Memproses..." : "Simpan & Masuk ke Portal"}</button>
      </form>
    </div>
  );
}