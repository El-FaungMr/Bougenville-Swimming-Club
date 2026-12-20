"use client";

import { useState } from "react";
import { Trash2, CheckCircle2, MessageCircle, Send } from "lucide-react";
import { calculateAge, getAgeCategory } from "@/types/academy";

export default function AktivasiWaliPage() {
  const [gn, setGn] = useState("");
  const [rel, setRel] = useState("Ibu");
  const [wa, setWa] = useState("");
  const [email, setEmail] = useState("");
  const [addr, setAddr] = useState("");
  const [emergency, setEmergency] = useState("");
  const [students, setStudents] = useState([{
    fullName: "", nickname: "", gender: "Laki-laki", birthDate: "", age: "" as any, ageCategory: "", sameAddress: true, address: "", preferredPool: "Kolam Renang Wonderland Galuh Mas Karawang", program: "Private (1-on-1)", level: "Beginner", remainingSessions: 0 as any, medicalNotes: ""
  }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    registrations: Array<{ id: string; studentName: string; createdAt: string }>;
    guardianName: string;
    whatsapp: string;
  } | null>(null);

  const addS = () => setStudents(p => [...p, { fullName: "", nickname: "", gender: "Laki-laki", birthDate: "", age: "", ageCategory: "", sameAddress: true, address: "", preferredPool: "Kolam Renang Wonderland Galuh Mas Karawang", program: "Private (1-on-1)", level: "Beginner", remainingSessions: 0, medicalNotes: "" }]);
  const removeS = (i: number) => students.length > 1 && setStudents(p => p.filter((_, idx) => idx !== i));
  const updateS = (i: number, f: string, v: any) => setStudents(p => {
    const n: any = [...p];
    n[i][f] = v;
    if (f === "birthDate") {
      const a = calculateAge(v);
      n[i].age = a !== null ? a : "";
      n[i].ageCategory = a !== null ? getAgeCategory(a) : "";
    }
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
            fullName: s.fullName.trim(), nickname: s.nickname.trim(), gender: s.gender, birthDate: s.birthDate, age: s.age === "" ? 7 : Number(s.age), ageCategory: s.ageCategory || getAgeCategory(s.age === "" ? 7 : Number(s.age)), address: s.sameAddress ? addr.trim() : s.address.trim(), preferredPool: s.preferredPool, program: s.program, level: s.level, remainingSessions: 0, medicalNotes: s.medicalNotes.trim()
          }))
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Gagal memproses pendataan.");
      setSubmittedData({
        registrations: data.registrations || [],
        guardianName: gn.trim(),
        whatsapp: wa.trim(),
      });
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const formatDateFull = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return isoStr;
    }
  };

  if (submittedData) {
    const studentNamesStr = submittedData.registrations.map(r => r.studentName).join(", ");
    const regListText = submittedData.registrations.map(r => `• ${r.studentName}: *${r.id}*`).join("\n");
    const waText = encodeURIComponent(
      `Halo Admin Bougenville Swimming Club, saya ${submittedData.guardianName} (Wali Murid Lama) telah mengirimkan data pendataan ulang untuk anak: ${studentNamesStr}.\n\nID Pendaftaran:\n${submittedData.registrations.map(r => `• ${r.studentName}: *${r.id}*`).join("\n")}\n\nMohon bantuannya untuk diperiksa dan di-ACC agar murid terdaftar dan Portal Wali diaktifkan. Terima kasih!`
    );

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col p-4 max-w-2xl mx-auto space-y-6 justify-center">
        <div className="bg-white p-6 rounded-3xl border border-emerald-200 shadow-sm space-y-6 text-center">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-slate-900">Kartu Konfirmasi Pendataan Berhasil</h1>
            <p className="text-sm text-slate-600">
              Data Anda telah masuk ke sistem pendaftaran Bougenville Swimming Club. Silakan lakukan konfirmasi kepada Admin agar data segera diperiksa, di-ACC sebagai murid terdaftar, dan link Portal Wali pribadi Anda diaktifkan.
            </p>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border text-left space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Daftar Pengajuan Anak:</h3>
            {submittedData.registrations.map((reg, idx) => (
              <div key={idx} className="bg-white p-3 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-800">{reg.studentName}</p>
                  <p className="text-xs text-slate-500">Tanggal Pengajuan: {formatDateFull(reg.createdAt)}</p>
                </div>
                <div className="bg-cyan-50 border border-cyan-200 px-3 py-1 rounded-lg text-cyan-800 text-xs font-mono font-bold">
                  {reg.id}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-2">
            <a
              href={`https://wa.me/6285135630305?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-4 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 text-sm transition-all"
            >
              <MessageCircle className="w-5 h-5" />
              💬 Konfirmasi & Follow-Up ke Admin via WhatsApp
            </a>

            <button
              type="button"
              onClick={() => {
                setSubmittedData(null);
                setStudents([{
                  fullName: "", nickname: "", gender: "Laki-laki", birthDate: "", age: "", ageCategory: "", sameAddress: true, address: "", preferredPool: "Kolam Renang Wonderland Galuh Mas Karawang", program: "Private (1-on-1)", level: "Beginner", remainingSessions: 0, medicalNotes: ""
                }]);
              }}
              className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-all"
            >
              + Kirim Data Anak Lainnya
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-lg font-bold text-center">Formulir Pendataan Lengkap Siswa & Portal Wali</h1>
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-white p-4 rounded-xl border space-y-3">
          <h2 className="font-bold text-sm text-brand-700">1. Data Orang Tua / Wali</h2>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Nama Lengkap Wali</label>
            <input type="text" required placeholder="Nama Lengkap Wali" value={gn} onChange={e => setGn(e.target.value)} className="w-full p-2 border rounded text-sm" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Hubungan dengan Anak</label>
            <select value={rel} onChange={e => setRel(e.target.value)} className="w-full p-2 border rounded text-sm">
              <option value="Ibu">Ibu</option>
              <option value="Ayah">Ayah</option>
              <option value="Wali">Wali</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Nomor WhatsApp Wali</label>
            <input type="text" required placeholder="WhatsApp Wali" value={wa} onChange={e => setWa(e.target.value)} className="w-full p-2 border rounded text-sm" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Email Wali (Opsional)</label>
            <input type="email" placeholder="Email Wali" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-2 border rounded text-sm" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Alamat Domisili Lengkap</label>
            <textarea required placeholder="Alamat Domisili" rows={2} value={addr} onChange={e => setAddr(e.target.value)} className="w-full p-2 border rounded text-sm" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Kontak Darurat (Opsional)</label>
            <input type="text" placeholder="Kontak Darurat" value={emergency} onChange={e => setEmergency(e.target.value)} className="w-full p-2 border rounded text-sm" />
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center"><h2 className="font-bold text-sm text-brand-700">2. Biodata Siswa</h2><button type="button" onClick={addS} className="px-3 py-1 bg-cyan-50 text-cyan-700 rounded text-xs font-bold">+ Tambah Anak</button></div>
          {students.map((s, i) => (
            <div key={i} className="bg-white p-4 rounded-xl border space-y-3 relative">
              {students.length > 1 && <button type="button" onClick={() => removeS(i)} className="absolute top-3 right-3 text-rose-600"><Trash2 className="w-4 h-4" /></button>}
              <p className="text-xs font-bold text-slate-800">Anak ke-{i + 1}</p>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Nama Lengkap Anak</label>
                <input type="text" required placeholder="Nama Lengkap Anak" value={s.fullName} onChange={e => updateS(i, "fullName", e.target.value)} className="w-full p-2 border rounded text-sm" />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Nama Panggilan</label>
                <input type="text" required placeholder="Nama Panggilan" value={s.nickname} onChange={e => updateS(i, "nickname", e.target.value)} className="w-full p-2 border rounded text-sm" />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
                <select value={s.gender} onChange={e => updateS(i, "gender", e.target.value)} className="w-full p-2 border rounded text-sm">
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Tanggal Lahir</label>
                <input type="date" required value={s.birthDate} onChange={e => updateS(i, "birthDate", e.target.value)} className="w-full p-2 border rounded text-sm" />
                {s.age !== "" && s.ageCategory && (
                  <div className="p-2 bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs rounded font-medium flex items-center justify-between mt-1">
                    <span>Usia: {s.age} tahun</span>
                    <span>•</span>
                    <span>Kategori Usia Otomatis: <strong className="font-bold">{s.ageCategory}</strong></span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs pt-1">
                <input type="checkbox" checked={s.sameAddress} onChange={e => updateS(i, "sameAddress", e.target.checked)} />
                <span>Alamat sama dengan wali</span>
              </div>

              {!s.sameAddress && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Alamat Siswa</label>
                  <textarea placeholder="Alamat siswa" rows={2} value={s.address} onChange={e => updateS(i, "address", e.target.value)} className="w-full p-2 border rounded text-sm" />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Preferensi Lokasi Kolam Latihan</label>
                <select value={s.preferredPool} onChange={e => updateS(i, "preferredPool", e.target.value)} className="w-full p-2 border rounded text-sm">
                  <option value="Kolam Renang Wonderland Galuh Mas Karawang">Kolam Renang Wonderland Galuh Mas Karawang</option>
                  <option value="Olaa Waterland Karawang">Olaa Waterland Karawang</option>
                  <option value="Kolam Renang Warung Bambu">Kolam Renang Warung Bambu</option>
                  <option value="Sesuai Rekomendasi Pelatih / Lainnya">Sesuai Rekomendasi Pelatih / Lainnya</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Program / Paket</label>
                <select value={s.program} onChange={e => updateS(i, "program", e.target.value)} className="w-full p-2 border rounded text-sm">
                  <option value="Private (1-on-1)">Private (1-on-1)</option>
                  <option value="Reguler 4 Pertemuan">Reguler 4 Pertemuan</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Jalur Kelas</label>
                <select value={s.level} onChange={e => updateS(i, "level", e.target.value)} className="w-full p-2 border rounded text-sm">
                  <option value="Belum Ditentukan">Belum tahu (Perlu asesmen / rekomendasi dari pelatih)</option>
                  <option value="Preschool (Adaptasi Air)">Preschool (Adaptasi Air)</option>`r`n                <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced / Achievement Program">Advanced / Achievement Program</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Riwayat Kesehatan / Alergi / Catatan di Air</label>
                <textarea placeholder="Riwayat Kesehatan / Alergi / Catatan di Air" rows={2} value={s.medicalNotes} onChange={e => updateS(i, "medicalNotes", e.target.value)} className="w-full p-2 border rounded text-sm" />
              </div>
            </div>
          ))}
        </div>
        <button type="submit" disabled={loading} className="w-full p-3 bg-cyan-600 text-white font-bold rounded text-sm">{loading ? "Memproses..." : "Kirim Data Pendataan Wali Lama →"}</button>
      </form>
    </div>
  );
}