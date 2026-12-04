import { NextRequest, NextResponse } from "next/server";
import {
  getAllRegistrations,
  updateRegistrationById,
  deleteRegistrationById,
} from "@/lib/server-db";
import { REGISTRATION_STATUSES } from "@/lib/constants";
import { verifyAdminRequest } from "@/lib/admin-auth";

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
    const { id, status, agreedSchedule, adminNotes } = body;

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

    const updated = await updateRegistrationById(id, updates);

    if (!updated) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan atau gagal diperbarui." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Data pendaftaran berhasil diperbarui.",
    });
  } catch (error: any) {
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

    const deleted = await deleteRegistrationById(id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Pendaftaran tidak ditemukan atau gagal dihapus." },
        { status: 404 }
      );
    }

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
