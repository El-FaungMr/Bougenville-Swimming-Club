"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import { CLUB_INFO } from "@/lib/constants";
import { Menu, X, Waves, ArrowRight } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("/");

  useEffect(() => {
    if (pathname !== "/") {
      setActiveHref(pathname || "/");
      return;
    }

    const updateActiveFromScroll = () => {
      const hash = window.location.hash;
      const sectionIds = ["tentang-bsc", "program-bsc", "pelatih-bsc", "galeri-bsc", "kontak-bsc"];
      const scrollPos = window.scrollY + 140;
      let matched = "";

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            matched = "/#" + id;
            break;
          }
        }
      }

      if (matched) {
        setActiveHref(matched);
      } else if (window.scrollY < 260) {
        setActiveHref("/");
      } else if (hash) {
        setActiveHref("/" + hash);
      }
    };

    updateActiveFromScroll();
    window.addEventListener("scroll", updateActiveFromScroll, { passive: true });
    window.addEventListener("hashchange", updateActiveFromScroll);
    return () => {
      window.removeEventListener("scroll", updateActiveFromScroll);
      window.removeEventListener("hashchange", updateActiveFromScroll);
    };
  }, [pathname]);

  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/wali") ||
    pathname?.startsWith("/rapor") ||
    pathname?.startsWith("/aktivasi-wali")
  ) {
    return null;
  }

  const navLinks = [
    { label: "Beranda", href: "/" },
    { label: "Tentang Kami", href: "/#tentang-bsc" },
    { label: "Program", href: "/#program-bsc" },
    { label: "Pelatih", href: "/#pelatih-bsc" },
    { label: "Galeri", href: "/#galeri-bsc" },
    { label: "Kontak", href: "/#kontak-bsc" },
  ];

  return (
    <>
      <div className="bg-navy text-slate-200 text-xs py-2 px-4 border-b border-white/10 hidden sm:block">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-sky-200 font-medium">
              <Waves className="w-3.5 h-3.5 text-sky-300" /> Bougenville Swimming Club — Karawang
            </span>
            <span className="text-white/30">•</span>
            <span className="text-slate-200">Jadwal via Appointment Admin</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={CLUB_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sky-200 transition-colors"
            >
              Instagram: {CLUB_INFO.instagramHandle}
            </a>
            <span className="text-white/30">•</span>
            <a
              href={CLUB_INFO.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-200 hover:text-white transition-colors font-semibold"
            >
              WhatsApp: {CLUB_INFO.whatsappDisplay}
            </a>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Logo size="md" />

            <nav className="hidden lg:flex items-center gap-7" aria-label="Navigasi Utama">
              {navLinks.map((link) => {
                const isActive = activeHref === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setActiveHref(link.href)}
                    className={`text-sm font-semibold transition-colors duration-200 py-1 border-b-2 ${
                      isActive
                        ? "text-navy border-magenta"
                        : "text-slate-700 hover:text-ocean border-transparent"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden lg:flex items-center gap-3">
              <Link
                href="/daftar"
                className="inline-flex items-center gap-2 bg-gradient-to-r from-navy to-ocean hover:opacity-95 text-white px-5 py-2.5 rounded-full text-xs xl:text-sm font-extrabold tracking-wide shadow-md transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean"
              >
                <span>DAFTAR SEKARANG</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:hidden flex items-center">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2.5 rounded-xl text-navy hover:bg-ocean-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean"
                aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-6 py-6 shadow-xl">
            <div className="flex flex-col gap-2">
              {navLinks.map((link) => {
                const isActive = activeHref === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => {
                      setActiveHref(link.href);
                      setMobileMenuOpen(false);
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center justify-between text-base py-2.5 px-3.5 rounded-xl transition-colors ${
                      isActive
                        ? "bg-ocean-50 text-navy font-extrabold border-l-4 border-magenta"
                        : "font-semibold text-slate-800 hover:bg-ocean-50 hover:text-navy"
                    }`}
                  >
                    <span>{link.label}</span>
                    {isActive && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-navy text-white">
                        Sedang dibuka
                      </span>
                    )}
                  </Link>
                );
              })}
              <div className="pt-4 mt-2 border-t border-slate-100">
                <Link
                  href="/daftar"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-navy to-ocean text-white py-3.5 rounded-xl font-extrabold text-sm tracking-wide shadow-md"
                >
                  <span>DAFTAR SEKARANG</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
