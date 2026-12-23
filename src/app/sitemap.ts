import type { MetadataRoute } from "next";

const BASE_URL = "https://bougenville-swimming-club.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    { path: "", priority: 1.0, changeFrequency: "weekly" as const },
    { path: "/program", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/daftar", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/tentang", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/informasi", priority: 0.7, changeFrequency: "weekly" as const },
    { path: "/kontak", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/kebijakan-privasi", priority: 0.3, changeFrequency: "yearly" as const },
  ];

  return routes.map((r) => ({
    url: `${BASE_URL}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}