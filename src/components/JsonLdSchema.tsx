export default function JsonLdSchema() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsActivityLocation",
        "@id": "https://bougenville-swimming-club.vercel.app/#organization",
        name: "Bougenville Swimming Club",
        url: "https://bougenville-swimming-club.vercel.app",
        description:
          "Klub les renang profesional di Karawang untuk anak, pemula, hingga atlet dengan pendekatan ramah anak dan berbasis ilmu keolahragaan (PJKR).",
        areaServed: "Karawang, Jawa Barat",
        founder: {
          "@id": "https://bougenville-swimming-club.vercel.app/#founder",
        },
      },
      {
        "@type": "Person",
        "@id": "https://bougenville-swimming-club.vercel.app/#founder",
        name: "Fahd Maulana Malik Akbar",
        jobTitle: "Founder & Head Coach",
        worksFor: {
          "@id": "https://bougenville-swimming-club.vercel.app/#organization",
        },
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "Universitas Singaperbangsa Karawang",
        },
        url: "https://bougenville-swimming-club.vercel.app/#pelatih-bsc",
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}