"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Logo from "./Logo";
import { CLUB_INFO, PROGRAMS } from "@/lib/constants";
import { Mail, Phone, Instagram, MapPin, MessageSquare, ShieldCheck } from "lucide-react";

export default function Footer() {
  const pathname = usePathname();
  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/wali") ||
    pathname?.startsWith("/rapor") ||
    pathname?.startsWith("/aktivasi-wali")
  ) {
    return null;
  }

  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-navy-950 text-slate-300 pt-16 pb-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-white/10">
          <div className="lg:col-span-5 space-y-4">
            <Logo variant="light" size="md" />
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              Bougenville Swimming Club (BSC) adalah swimming academy dan layanan kursus renang di Karawang yang membina peserta secara bertahap dengan mengedepankan keselamatan air, kenyamanan belajar, dan teknik terarah.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={CLUB_INFO.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ocean hover:bg-ocean-600 text-white text-xs font-bold transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>WhatsApp Admin</span>
              </a>
              <a
                href={CLUB_INFO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-magenta text-white flex items-center justify-center transition-colors"
                aria-label="Instagram Resmi Bougenville Swimming Club"
              >
                <Instagram className="w-5 h-5" />
              </a>
              <a
                href={`mailto:${CLUB_INFO.email}`}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-ocean text-white flex items-center justify-center transition-colors"
                aria-label="Email Bougenville Swimming Club"
              >
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-white text-xs font-extrabold uppercase tracking-wider">
              Program Latihan
            </h4>
            <ul className="space-y-2.5 text-sm">
              {PROGRAMS.map((prog) => (
                <li key={prog.id}>
                  <Link
                    href={`/program#${prog.id}`}
                    className="hover:text-sky-200 transition-colors flex items-center justify-between gap-2 group"
                  >
                    <span>{prog.title}</span>
                    <span className="text-xs text-sky-200/90 font-semibold">
                      {prog.priceDisplay}
                    </span>
                  </Link>
                </li>
              ))}
              <li className="pt-2 text-xs text-slate-300/90">
                Jadwal latihan fleksibel berdasarkan appointment bersama admin.
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-white text-xs font-extrabold uppercase tracking-wider">
              Navigasi
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-sky-200 transition-colors">
                  Beranda
                </Link>
              </li>
              <li>
                <Link href="/#tentang-bsc" className="hover:text-sky-200 transition-colors">
                  Tentang Kami
                </Link>
              </li>
              <li>
                <Link href="/#program-bsc" className="hover:text-sky-200 transition-colors">
                  Program
                </Link>
              </li>
              <li>
                <Link href="/#pelatih-bsc" className="hover:text-sky-200 transition-colors">
                  Pelatih
                </Link>
              </li>
              <li>
                <Link href="/#galeri-bsc" className="hover:text-sky-200 transition-colors">
                  Galeri
                </Link>
              </li>
              <li>
                <Link href="/daftar" className="hover:text-sky-200 transition-colors font-semibold text-white">
                  Daftar Sekarang
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-white text-xs font-extrabold uppercase tracking-wider">
              Kontak &amp; Lokasi
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-sky-300 flex-shrink-0 mt-0.5" />
                <span>{CLUB_INFO.serviceArea} ({CLUB_INFO.trainingLocations})</span>
              </li>
              <li className="flex items-center gap-2">
                <Instagram className="w-4 h-4 text-magenta flex-shrink-0" />
                <a
                  href={CLUB_INFO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {CLUB_INFO.instagramHandle}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-sky-300 flex-shrink-0" />
                <a
                  href={CLUB_INFO.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {CLUB_INFO.whatsappDisplay}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-400">
          <p>© {currentYear} {CLUB_INFO.name}. Hak Cipta Dilindungi Undang-Undang.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <ShieldCheck className="w-4 h-4 text-sky-300" /> Standar Keselamatan &amp; Pembinaan Terukur
            </span>
            <span>•</span>
            <Link href="/kebijakan-privasi" className="hover:text-white underline">
              Kebijakan Privasi
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
