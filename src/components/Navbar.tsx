"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight, ChevronDown } from "lucide-react";
import Logo from "./Logo";

interface SubNavItem {
  label: string;
  subtitle: string;
  href: string;
  hash: string;
}

interface MobileNavItem {
  label: string;
  href: string;
  children?: SubNavItem[];
}

const DESKTOP_NAV_LINKS = [
  { label: "Beranda", href: "/" },
  { label: "Tentang Kami", href: "/#tentang-bsc" },
  { label: "Program", href: "/#program-bsc" },
  { label: "Pelatih", href: "/#pelatih-bsc" },
  { label: "Galeri", href: "/#galeri-bsc" },
  { label: "Kontak", href: "/#kontak-bsc" },
];

const ABOUT_SUB_ITEMS: SubNavItem[] = [
  {
    label: "Tentang Bougenville Swimming Club",
    subtitle: "Layanan Kursus & Pelatihan Renang di Karawang dengan Standar Akademi",
    href: "/#tentang-bsc",
    hash: "#tentang-bsc",
  },
  {
    label: "Keunggulan BSC",
    subtitle: "Mengapa Orang Tua Memilih Bougenville Swimming Club?",
    href: "/#keunggulan-bsc",
    hash: "#keunggulan-bsc",
  },
  {
    label: "Sistem Pengelolaan",
    subtitle: "Pengalaman Digital & Pelayanan Terorganisasi bagi Orang Tua",
    href: "/#sistem-pengelolaan-bsc",
    hash: "#sistem-pengelolaan-bsc",
  },
  {
    label: "Pengalaman Nyata Orang Tua",
    subtitle: "Apa Kata Orang Tua Atlet?",
    href: "/#testimoni-bsc",
    hash: "#testimoni-bsc",
  },
];

const MOBILE_NAV_ITEMS: MobileNavItem[] = [
  { label: "Beranda", href: "/" },
  { label: "Tentang Kami", href: "/#tentang-bsc", children: ABOUT_SUB_ITEMS },
  { label: "Program", href: "/#program-bsc" },
  { label: "Pelatih", href: "/#pelatih-bsc" },
  { label: "Galeri", href: "/#galeri-bsc" },
  { label: "FAQ", href: "/#faq-bsc" },
  { label: "Kontak", href: "/#kontak-bsc" },
];

const TRACKED_SECTIONS = [
  "tentang-bsc",
  "keunggulan-bsc",
  "program-bsc",
  "pelatih-bsc",
  "sistem-pengelolaan-bsc",
  "galeri-bsc",
  "testimoni-bsc",
  "faq-bsc",
  "kontak-bsc",
];

const ABOUT_HASHES = new Set(ABOUT_SUB_ITEMS.map((item) => item.hash));

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [aboutExpandedMobile, setAboutExpandedMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHash, setActiveHash] = useState<string>("");
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);

      if (pathname === "/") {
        const scrollPosition = window.scrollY + 180;
        let current = "";
        for (const id of TRACKED_SECTIONS) {
          const el = document.getElementById(id);
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY;
            if (top <= scrollPosition) {
              current = `#${id}`;
            }
          }
        }
        setActiveHash(current);
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

  useEffect(() => {
    const handleOpenMobileDrawer = () => {
      setIsOpen(true);
    };
    window.addEventListener("bsc:open-mobile-nav", handleOpenMobileDrawer);
    return () => window.removeEventListener("bsc:open-mobile-nav", handleOpenMobileDrawer);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash) {
      setActiveHash(window.location.hash);
    }
  }, [pathname]);

  const isDesktopActive = (href: string) => {
    if (href === "/") return pathname === "/" && !activeHash;
    if (href === "/#tentang-bsc") {
      return pathname === "/tentang" || (pathname === "/" && ABOUT_HASHES.has(activeHash));
    }
    if (href.startsWith("/#")) {
      return pathname === "/" && activeHash === href.replace("/", "");
    }
    return pathname === href;
  };

  const isMobileActive = (item: MobileNavItem) => {
    if (item.children) {
      return pathname === "/tentang" || (pathname === "/" && ABOUT_HASHES.has(activeHash));
    }
    if (item.href === "/") return pathname === "/" && !activeHash;
    if (item.href.startsWith("/#")) {
      return pathname === "/" && activeHash === item.href.replace("/", "");
    }
    return pathname === item.href;
  };

  const handleJump = (href: string) => {
    setIsOpen(false);
    if (href.startsWith("/#")) {
      setActiveHash(href.replace("/", ""));
    } else if (href === "/") {
      setActiveHash("");
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-slate-100"
          : "bg-white/90 backdrop-blur-sm border-b border-slate-100/80"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 md:h-20">
          {/* Brand Logo */}
          <Link
            href="/"
            className="flex-shrink-0 focus:outline-none"
            onClick={() => handleJump("/")}
          >
            <Logo />
          </Link>

          {/* Desktop Navigation — Tetap bersih dan ringkas untuk layar laptop/MacBook */}
          <nav className="hidden lg:flex items-center gap-7">
            {DESKTOP_NAV_LINKS.map((link) => {
              const active = isDesktopActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => handleJump(link.href)}
                  className={`text-sm font-semibold transition-colors relative py-1 ${
                    active ? "text-ocean" : "text-slate-600 hover:text-navy"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-ocean to-magenta rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Action */}
          <div className="hidden lg:flex items-center gap-3">
            <Link
              href="/daftar"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white bg-gradient-to-r from-navy via-ocean to-ocean-dark hover:shadow-lg hover:shadow-ocean/25 transition-all duration-200 active:scale-[0.98]"
            >
              <span>DAFTAR SEKARANG</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 rounded-xl text-navy hover:bg-slate-100 transition-colors focus:outline-none"
              aria-label="Toggle Menu"
              aria-expanded={isOpen}
            >
              {isOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu — Dilengkapi sub-menu Tentang Kami & akses cepat FAQ khusus seluler */}
      {isOpen && (
        <div className="lg:hidden bg-white border-b border-slate-100 shadow-xl px-4 pt-2 pb-6 space-y-3 max-h-[calc(100vh-4rem)] overflow-y-auto">
          <nav className="flex flex-col gap-1">
            {MOBILE_NAV_ITEMS.map((item) => {
              const active = isMobileActive(item);

              if (item.children) {
                return (
                  <div key={item.label} className="rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAboutExpandedMobile((prev) => !prev)}
                      aria-expanded={aboutExpandedMobile}
                      className={`w-full flex items-center justify-between text-[15px] py-2.5 px-3.5 rounded-xl transition-colors ${
                        active
                          ? "bg-slate-100/90 text-navy font-extrabold border-l-4 border-magenta"
                          : "text-slate-700 font-semibold hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.label}</span>
                      <div className="flex items-center gap-2">
                        {active && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-navy text-white">
                            Sedang dibuka
                          </span>
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                            aboutExpandedMobile ? "rotate-180 text-ocean" : ""
                          }`}
                        />
                      </div>
                    </button>

                    {aboutExpandedMobile && (
                      <div className="mt-1 ml-3 pl-3 border-l-2 border-ocean/25 space-y-1 py-1">
                        {item.children.map((sub) => {
                          const subActive =
                            pathname === "/" && activeHash === sub.hash;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              onClick={() => handleJump(sub.href)}
                              className={`block py-2 px-3 rounded-xl transition-colors ${
                                subActive
                                  ? "bg-ocean-50 text-navy"
                                  : "hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs font-bold leading-snug ${
                                    subActive ? "text-ocean" : "text-navy"
                                  }`}
                                >
                                  {sub.label}
                                </span>
                                {subActive && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-navy text-white flex-shrink-0">
                                    Dibuka
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                                {sub.subtitle}
                              </p>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => handleJump(item.href)}
                  className={`flex items-center justify-between text-[15px] py-2.5 px-3.5 rounded-xl transition-colors ${
                    active
                      ? "bg-slate-100/90 text-navy font-extrabold border-l-4 border-magenta"
                      : "text-slate-700 font-semibold hover:bg-slate-50"
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-navy text-white">
                      Sedang dibuka
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-slate-100">
            <Link
              href="/daftar"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-navy via-ocean to-ocean-dark shadow-md"
            >
              <span>DAFTAR SEKARANG</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export { Navbar };
