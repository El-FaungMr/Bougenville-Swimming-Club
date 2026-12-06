import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { errorResponse } from "@/lib/academy-api";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const { coachFeedback = "", parentSummary = "", studentName = "", focusSkill = "" } = body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Anda adalah asisten pelatih profesional di Bougenville Swimming Club Karawang. Tolong rapikan dan sempurnakan catatan evaluasi pelatih (coachFeedback) dan ringkasan orang tua (parentSummary) agar bahasanya sangat hangat, profesional, memotivasi, dan enak dibaca oleh orang tua atlet ${studentName || "anak"} dengan fokus latihan ${focusSkill || "renang"}.\n\nCatatan Pelatih Mentah: "${coachFeedback}"\nRingkasan Wali Mentah: "${parentSummary}"\n\nTanggapi HANYA dalam format JSON valid tanpa markdown tambahan dengan struktur: { "coachFeedback": "...", "parentSummary": "..." }`,
                    },
                  ],
                },
              ],
            }),
          }
        );
        const data = await geminiRes.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
          const parsed = JSON.parse(cleaned);
          if (parsed.coachFeedback && parsed.parentSummary) {
            return NextResponse.json({ success: true, data: parsed });
          }
        }
      } catch (geminiErr) {
        console.error("Gemini polish fallback triggered:", geminiErr);
      }
    }

    // Fallback template pedagogis lokal yang rapi & hangat
    const polishedFeedback = coachFeedback.trim()
      ? `Ananda menunjukkan perkembangan yang sangat positif pada sesi latihan ${focusSkill.toLowerCase()}. Teknik dasar dan koordinasi gerakan sudah semakin stabil dan menunjukkan antusiasme yang tinggi di kolam.`
      : `Ananda menunjukkan semangat belajar yang sangat baik dan mengikuti instruksi pelatih dengan disiplin tinggi pada sesi latihan ini.`;

    const polishedSummary = parentSummary.trim()
      ? `Bapak/Ibu, ${parentSummary} Ananda semakin percaya diri dan menikmati setiap latihan renang bersama Bougenville Swimming Club.`
      : `Bapak/Ibu, latihan hari ini berjalan sangat lancar. Ananda menunjukkan kemajuan yang membanggakan dalam penguasaan teknik renang dan kedisiplinan. Tetap dukung dan motivasi selalu!`;

    return NextResponse.json({
      success: true,
      data: {
        coachFeedback: polishedFeedback,
        parentSummary: polishedSummary,
      },
    });
  } catch (error) {
    return errorResponse(error, "POST /api/admin/progress-reports/polish");
  }
}
