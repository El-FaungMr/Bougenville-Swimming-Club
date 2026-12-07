"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

export default function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isRapor = pathname?.startsWith("/rapor");
  const isWali = pathname?.startsWith("/wali");

  return (
    <>
      {!isRapor && !isWali && <Navbar />}
      <div className="flex-1">{children}</div>
      {!isRapor && !isWali && <Footer />}
      {!isRapor && !isWali && <FloatingWhatsApp />}
    </>
  );
}
