"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

export default function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isRapor = pathname?.startsWith("/rapor");

  return (
    <>
      {!isRapor && <Navbar />}
      <div className="flex-1">{children}</div>
      {!isRapor && <Footer />}
      {!isRapor && <FloatingWhatsApp />}
    </>
  );
}
