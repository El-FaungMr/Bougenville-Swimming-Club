import JsonLdSchema from "@/components/JsonLdSchema";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import MainLayoutWrapper from "@/components/MainLayoutWrapper";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://bougenville-swimming-club.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Bougenville Swimming Club | Swimming Academy & Kursus Renang Karawang",
    template: "%s | Bougenville Swimming Club",
  },
  description:
    "Bougenville Swimming Club (BSC) adalah swimming academy, les renang, dan kursus renang di Karawang dengan pembinaan bertahap, fokus water safety, pelatih bersertifikat, serta program reguler dan private swimming Karawang.",
  keywords: [
    "Les Renang Karawang",
    "Kursus Renang Karawang",
    "Private Swimming Karawang",
    "Sekolah Renang Karawang",
    "Bougenville Swimming Club",
    "Swimming Academy Karawang",
    "les renang anak karawang",
    "belajar renang karawang",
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
    title: "Bougenville Swimming Club | Swimming Academy & Kursus Renang Karawang",
    description:
      "Building Confident Swimmers, One Stroke at a Time. Layanan les renang, kursus renang, dan private swimming di Karawang bersama Bougenville Swimming Club.",
    url: SITE_URL,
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
    title: "Bougenville Swimming Club | Swimming Academy Karawang",
    description:
      "Sekolah renang dan les renang di Karawang dengan pendekatan bertahap, aman, dan terstruktur.",
    images: ["/logo.jpeg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#022776",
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
      <body className="font-sans min-h-screen flex flex-col bg-white text-slate-800">
        <JsonLdSchema />
        <MainLayoutWrapper>{children}</MainLayoutWrapper>
      </body>
    </html>
  );
}
