import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { writeAuditLog } from "@/lib/audit-log";
import { type BankAccountSetting, type PaymentSettings } from "@/lib/payment-settings";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const qrisEnabled = body.qrisEnabled === true;
    const qrisImageUrl = typeof body.qrisImageUrl === "string" ? body.qrisImageUrl.trim() : "";
    const qrisLabel =
      typeof body.qrisLabel === "string" && body.qrisLabel.trim()
        ? body.qrisLabel.trim()
        : "QRIS Bougenville Swimming Club";

    if (qrisImageUrl.length > 750_000) {
      return NextResponse.json(
        { error: "Ukuran gambar QRIS terlalu besar. Gunakan gambar dengan resolusi lebih kecil." },
        { status: 400 }
      );
    }

    const bankTransferEnabled = body.bankTransferEnabled !== false;
    const rawBanks = Array.isArray(body.bankAccounts) ? body.bankAccounts : [];
    const bankAccounts: BankAccountSetting[] = rawBanks
      .map((item: any, idx: number) => ({
        id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `bank-${idx + 1}`,
        bankName: typeof item?.bankName === "string" ? item.bankName.trim() : "",
        accountNumber: typeof item?.accountNumber === "string" ? item.accountNumber.trim() : "",
        accountHolder: typeof item?.accountHolder === "string" ? item.accountHolder.trim() : "",
        isActive: item?.isActive !== false,
      }))
      .filter((b: BankAccountSetting) => b.bankName.length > 0);

    const cashEnabled = body.cashEnabled !== false;
    const cashInstruction =
      typeof body.cashInstruction === "string" && body.cashInstruction.trim()
        ? body.cashInstruction.trim()
        : "Pembayaran tunai (cash) dibayarkan langsung kepada pelatih di kolam renang sebelum sesi latihan pertama dimulai.";

    const payload: PaymentSettings = {
      qrisEnabled,
      qrisImageUrl,
      qrisLabel,
      bankTransferEnabled,
      bankAccounts,
      cashEnabled,
      cashInstruction,
      updatedAt: new Date().toISOString(),
    };

    const db = getAdminFirestore();
    if (!db) {
      return NextResponse.json({ error: "Database Firestore belum terkonfigurasi." }, { status: 500 });
    }
    await db.collection("settings").doc("payment").set(payload, { merge: true });

    await writeAuditLog({
      actorEmail: auth.email || "unknown",
      action: "payment_settings.update",
      targetCollection: "settings",
      targetId: "payment",
      changes: {
        qrisEnabled: { from: null, to: qrisEnabled },
        bankCount: { from: null, to: bankAccounts.length },
        cashEnabled: { from: null, to: cashEnabled },
      },
    });

    return NextResponse.json({ success: true, data: payload });
  } catch (err) {
    console.error("PUT /api/admin/payment-settings error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan pembayaran." }, { status: 500 });
  }
}
