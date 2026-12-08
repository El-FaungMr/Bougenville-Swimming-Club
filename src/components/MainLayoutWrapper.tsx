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

  return (
    <>
      {!isRapor && !isWali && !isAktivasi && <Navbar />}
      <div className="flex-1">{children}</div>
      {!isRapor && !isWali && !isAktivasi && <Footer />}
      {!isRapor && !isWali && !isAktivasi && <FloatingWhatsApp />}
    </>
  );
}
