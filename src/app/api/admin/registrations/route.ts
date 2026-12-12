import { NextRequest, NextResponse } from "next/server";
import {
  getAllRegistrations,
  updateRegistrationById,
  deleteRegistrationById,
  getRegistrationById,
} from "@/lib/server-db";
import { writeAuditLog, diffChanges } from "@/lib/audit-log";
import { REGISTRATION_STATUSES } from "@/lib/constants";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { AcademyError, verifyRenewalPayment } from "@/lib/academy-service";

// GET: Mengambil daftar semua registrasi atlet (admin only)
export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const records = await getAllRegistrations();
    return NextResponse.json({ success: true, data: records });
  } catch (error: any) {
    console.error("GET /api/admin/registrations error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data pendaftaran." },
      { status: 500 }
    );
  }
}

// PATCH: Memperbarui status, jadwal yang disepakati, atau catatan internal (admin only)
export async function PATCH(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const { id, status, agreedSchedule, adminNotes, paymentStatus, paymentAdminNote, estimatedPrice, paymentMethod, selectedBankName } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID pendaftaran tidak valid." }, { status: 400 });
    }

    const updates: Record<string, any> = {};

    if (status) {
      if (!REGISTRATION_STATUSES.includes(status)) {
        return NextResponse.json({ error: "Status pendaftaran tidak valid." }, { status: 400 });
      }
      updates.status = status;
    }

    if (typeof agreedSchedule === "string") {
      updates.agreedSchedule = agreedSchedule.trim();
    }

    if (typeof adminNotes === "string") {
      updates.adminNotes = adminNotes.trim();
    }

    if (typeof paymentStatus === "string" && ["pending_verification", "cash_pending", "verified", "rejected"].includes(paymentStatus)) {
      updates.paymentStatus = paymentStatus;
      if (paymentStatus === "verified") {
        const now = new Date();
        updates.paymentVerifiedAt = now.toISOString();
        const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
        const suffix = id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || Math.floor(1000 + Math.random() * 9000);
        updates.invoiceNumber = `INV/BSC/${ym}/${suffix}`;
      }
    }

    if (typeof paymentAdminNote === "string") {
      updates.paymentAdminNote = paymentAdminNote.trim();
    }

    if (typeof estimatedPrice === "number" && Number.isFinite(estimatedPrice) && estimatedPrice >= 0) {
      updates.estimatedPrice = Math.round(estimatedPrice);
      updates.priceDisplay = `Rp ${Math.round(estimatedPrice).toLocaleString("id-ID")} (4 Pertemuan)`;
    }

    if (typeof paymentMethod === "string" && ["qris", "bank_transfer", "cash"].includes(paymentMethod)) {
      updates.paymentMethod = paymentMethod;
    }

    if (typeof selectedBankName === "string") {
      updates.selectedBankName = selectedBankName.trim();
    }

    // Data sebelum perubahan (untuk audit log); kegagalan baca tidak menghentikan update
    const before = await getRegistrationById(id);

    let updated = false;
    if (before?.isRenewal === true && updates.paymentStatus === "verified") {
      await verifyRenewalPayment(id, updates);
      updated = true;
    } else {
      updated = await updateRegistrationById(id, updates);
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan atau gagal diperbarui." },
        { status: 404 }
      );
    }

    // Audit log (fail-safe: tidak pernah menggagalkan respons utama)
    await writeAuditLog({
      actorEmail: auth.email || "unknown",
      action: "registration.update",
      targetCollection: "registrations",
      targetId: id,
      changes: diffChanges(before as Record<string, unknown> | null, updates),
    });

    return NextResponse.json({
      success: true,
      message: "Data pendaftaran berhasil diperbarui.",
    });
  } catch (error: any) {
    if (error instanceof AcademyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("PATCH /api/admin/registrations error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data pendaftaran." },
      { status: 500 }
    );
  }
}

// DELETE: Menghapus pendaftaran (admin only)
export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID pendaftaran wajib disertakan." }, { status: 400 });
    }

    // Ringkasan non-sensitif sebelum dihapus (tanpa nama/kontak demi hak penghapusan data)
    const before = await getRegistrationById(id);

    const deleted = await deleteRegistrationById(id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Pendaftaran tidak ditemukan atau gagal dihapus." },
        { status: 404 }
      );
    }

    // Audit log (fail-safe: tidak pernah menggagalkan respons utama)
    await writeAuditLog({
      actorEmail: auth.email || "unknown",
      action: "registration.delete",
      targetCollection: "registrations",
      targetId: id,
      changes: {
        deleted: true,
        snapshot: before
          ? {
              program: before.program,
              status: before.status,
              createdAt: before.createdAt,
            }
          : null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Pendaftaran berhasil dihapus secara permanen.",
    });
  } catch (error: any) {
    console.error("DELETE /api/admin/registrations error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus pendaftaran." },
      { status: 500 }
    );
  }
}
