"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight, ChevronDown, MoreVertical, Lock, Users, Phone } from "lucide-react";
import { CLUB_INFO } from "@/lib/constants";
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
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [portalModal, setPortalModal] = useState<"guardian" | "admin" | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [activeHash, setActiveHash] = useState<string>("");
  const pathname = usePathname();
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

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
    setMoreMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreMenuOpen(false);
        setPortalModal(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const openPortalModal = (target: "guardian" | "admin") => {
    setMoreMenuOpen(false);
    setIsOpen(false);
    setPortalModal(target);
  };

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
    <>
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
          <div className="hidden lg:flex items-center gap-2.5">
            <Link
              href="/daftar"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white bg-gradient-to-r from-navy via-ocean to-ocean-dark hover:shadow-lg hover:shadow-ocean/25 transition-all duration-200 active:scale-[0.98]"
            >
              <span>DAFTAR SEKARANG</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setMoreMenuOpen((prev) => !prev)}
                className="p-2.5 rounded-full text-slate-600 hover:text-navy hover:bg-slate-100 border border-slate-200/80 transition-colors focus:outline-none"
                aria-label="Menu Portal & Lainnya"
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                data-testid="navbar-more-button"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50"
                  data-testid="navbar-more-dropdown"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openPortalModal("guardian")}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-navy transition-colors"
                    data-testid="navbar-portal-guardian-item"
                  >
                    <Users className="w-4 h-4 text-ocean shrink-0" />
                    <span>Portal Orang Tua</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openPortalModal("admin")}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-navy transition-colors"
                    data-testid="navbar-portal-admin-item"
                  >
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Portal Admin</span>
                  </button>
                </div>
              )}
            </div>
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

          <div className="pt-2 border-t border-slate-100 space-y-1">
            <button
              type="button"
              onClick={() => openPortalModal("guardian")}
              className="w-full flex items-center gap-2.5 text-[15px] py-2.5 px-3.5 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition-colors text-left"
              data-testid="navbar-mobile-portal-guardian-item"
            >
              <Users className="w-4 h-4 text-ocean shrink-0" />
              <span>Portal Orang Tua</span>
            </button>
            <button
              type="button"
              onClick={() => openPortalModal("admin")}
              className="w-full flex items-center gap-2.5 text-[15px] py-2.5 px-3.5 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition-colors text-left"
              data-testid="navbar-mobile-portal-admin-item"
            >
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Portal Admin</span>
            </button>
          </div>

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

      {portalModal === "guardian" && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-guardian-modal-title"
          onClick={() => setPortalModal(null)}
          data-testid="navbar-portal-guardian-modal"
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-ocean border border-sky-200 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="portal-guardian-modal-title" className="text-lg font-extrabold text-slate-900">
                    Portal Orang Tua
                  </h3>
                  <p className="text-xs font-semibold text-ocean">
                    Bougenville Swimming Club Karawang
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPortalModal(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">
              <p>
                <strong>Portal Orang Tua</strong> disediakan khusus bagi wali murid aktif untuk memantau jadwal latihan, absensi, invoice resmi, dan rapor perkembangan anak.
              </p>
              <p className="text-slate-600">
                Silakan lakukan pendaftaran terlebih dahulu melalui tombol <strong>&ldquo;Daftar Sekarang&rdquo;</strong>, lalu hubungi admin setelah pendaftaran terverifikasi untuk mendapatkan tautan portal pribadi Anda.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/daftar"
                onClick={() => setPortalModal(null)}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-navy via-ocean to-ocean-dark text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
                data-testid="portal-guardian-modal-register"
              >
                <span>Daftar Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={`https://wa.me/${CLUB_INFO.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
                data-testid="portal-guardian-modal-wa"
              >
                <Phone className="w-4 h-4" />
                <span>Hubungi Admin via WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setPortalModal(null)}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs sm:text-sm transition"
                data-testid="portal-guardian-modal-close"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {portalModal === "admin" && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-admin-modal-title"
          onClick={() => setPortalModal(null)}
          data-testid="navbar-portal-admin-modal"
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 id="portal-admin-modal-title" className="text-lg font-extrabold text-slate-900">
                Portal Admin Terkunci
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Portal ini khusus diperuntukkan bagi Administrator dan Tim Resmi Bougenville Swimming Club Karawang. Akses publik tidak diizinkan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPortalModal(null)}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition"
              data-testid="portal-admin-modal-close"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export { Navbar };
