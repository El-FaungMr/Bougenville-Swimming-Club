"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Users, UserPlus, ArrowRight, Loader2, AlertCircle, ShieldCheck } from "lucide-react";

export default function AktivasiWaliPage() {
  const router = useRouter();
  const [gn, setGn] = useState("");
  const [wa, setWa] = useState("");
  const [email, setEmail] = useState("");
  const [students, setStudents] = useState<Array<{
    fullName: string;
    nickname: string;
    age: number | "";
    program: string;
    level: string;
    remainingSessions: number | "";
  }>>([
    { fullName: "", nickname: "", age: "", program: "Kids", level: "Dasar", remainingSessions: 4 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addS = () => setStudents(p => [...p, { fullName: "", nickname: "", age: "", program: "Kids", level: "Dasar", remainingSessions: 4 }]);
  const removeS = (i: number) => students.length > 1 && setStudents(p => p.filter((_, idx) => idx !== i));
  const updateS = (i: number, f: string, v: any) => setStudents(p => {
    const n = [...p];
    n[i] = { ...n[i], [f]: v };
    return n;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!gn.trim() || !wa.trim() || !students[0].fullName.trim()) {
      setError("Nama wali, WhatsApp, dan minimal 1 nama anak wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guardianName: gn.trim(),
          whatsapp: wa.trim(),
          email: email.trim(),
          students: students.map(s => ({
            fullName: s.fullName.trim(),
            nickname: s.nickname.trim(),
            age: s.age === "" ? 7 : Number(s.age),
            program: s.program,
            level: s.level,
            remainingSessions: s.remainingSessions === "" ? 0 : Number(s.remainingSessions),
          })),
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 p-4">
        <h1 className="font-bold text-center">Aktivasi Portal Wali</h1>
      </header>
      <main className="flex-1 max-w-xl mx-auto p-4 w-full space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" required placeholder="Nama Wali" value={gn} onChange={e => setGn(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <input type="text" required placeholder="WhatsApp" value={wa} onChange={e => setWa(e.target.value)} className="w-full p-2 border rounded text-sm" />
          <input type="text" required placeholder="Nama Anak" value={students[0].fullName} onChange={e => updateS(0, "fullName", e.target.value)} className="w-full p-2 border rounded text-sm" />
          <button type="submit" disabled={loading} className="w-full p-3 bg-cyan-600 text-white font-bold rounded text-sm">
            {loading ? "Memproses..." : "Simpan & Masuk ke Portal"}
          </button>
        </form>
      </main>
    </div>
  );
}

