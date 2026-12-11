import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { DEFAULT_PAYMENT_SETTINGS, type PaymentSettings } from "@/lib/payment-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getAdminFirestore();
    if (!db) {
      return NextResponse.json({ success: true, data: DEFAULT_PAYMENT_SETTINGS });
    }
    const snap = await db.collection("settings").doc("payment").get();
    if (!snap.exists) {
      return NextResponse.json({ success: true, data: DEFAULT_PAYMENT_SETTINGS });
    }
    const raw = snap.data() as Partial<PaymentSettings>;
    const merged: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      ...raw,
      bankAccounts: Array.isArray(raw.bankAccounts)
        ? raw.bankAccounts
        : DEFAULT_PAYMENT_SETTINGS.bankAccounts,
    };
    return NextResponse.json({ success: true, data: merged });
  } catch (err) {
    console.error("GET /api/payment-settings error:", err);
    return NextResponse.json({ success: true, data: DEFAULT_PAYMENT_SETTINGS });
  }
}
