import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://bougenvilleswimmingclub.com"
  ),
  title: {
    default: "Bougenville Swimming Club | Les & Kursus Renang Karawang",
    template: "%s | Bougenville Swimming Club",
  },
  description:
    "Les renang profesional dan ramah anak di Karawang bersama Bougenville Swimming Club. Program mulai usia 3 tahun, kurikulum bertahap, fokus water safety, dan kelas privat 1-on-1 bersama pelatih berpengalaman.",
  keywords: [
    "les renang karawang",
    "kursus renang anak karawang",
    "pelatih renang privat karawang",
    "les renang privat karawang",
    "les renang anak karawang",
    "kursus renang karawang",
    "belajar renang karawang",
    "les renang balita karawang",
    "privat renang wonderland galuh mas",
    "guru renang karawang",
    "Bougenville Swimming Club",
    "bougenville sc karawang",
    "water safety karawang",
  ],
  authors: [{ name: "Bougenville Swimming Club" }],
  creator: "Bougenville Swimming Club",
  publisher: "Bougenville Swimming Club",
  icons: {
    icon: "/logo.jpeg",
    shortcut: "/logo.jpeg",
    apple: "/logo.jpeg",
  },
  openGraph: {
    title: "Bougenville Swimming Club | Les & Kursus Renang Karawang",
    description:
      "Les renang anak dan dewasa di Karawang. Kurikulum bertahap, metode ramah anak bebas trauma, fokus water safety, dan kelas privat intensif.",
    url: "https://bougenvilleswimmingclub.com",
    siteName: "Bougenville Swimming Club",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/logo.jpeg",
        width: 800,
        height: 800,
        alt: "Logo Resmi Bougenville Swimming Club Karawang",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bougenville Swimming Club | Les Renang Karawang",
    description:
      "Les renang anak dan dewasa profesional di Karawang. Fokus keselamatan air, kurikulum terstruktur, dan bimbingan ramah anak.",
    images: ["/logo.jpeg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0284c7",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="font-sans min-h-screen flex flex-col bg-slate-50 text-slate-800">
        <Navbar />
        <div className="flex-1">{children}</div>
        <Footer />
        <FloatingWhatsApp />
      </body>
    </html>
  );
}
