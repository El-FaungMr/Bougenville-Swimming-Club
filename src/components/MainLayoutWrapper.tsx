"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

export default function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");
  const isRapor = pathname?.startsWith("/rapor");
  const isWali = pathname?.startsWith("/wali");
  const isAktivasi = pathname?.startsWith("/aktivasi-wali");

  const hideChrome = Boolean(isAdminRoute || isRapor || isWali || isAktivasi);

  return (
    <>
      {!hideChrome && <Navbar />}
      <div className="flex-1">{children}</div>
      {!hideChrome && <Footer />}
      {!hideChrome && <FloatingWhatsApp />}
    </>
  );
}
