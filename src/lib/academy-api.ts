import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "./admin-auth";
import { logAdminAudit, diffChanges, type AuditAction } from "./audit-log";
import {
  AcademyError,
  createEntity,
  createStudentWithOptionalGuardian,
  deleteEntity,
  listEntities,
  parseListFilters,
  updateEntity,
} from "./academy-service";
import { ACADEMY_COLLECTIONS, type AcademyEntity } from "@/types/academy";

/**
 * Factory handler API admin Academy (Fase 2).
 * Setiap handler: verifyAdminRequest (Bearer token + allowlist) -> service -> audit log (fail-safe).
 */

type RouteContext = { params: { id: string } };

const AUDIT_PREFIX: Record<AcademyEntity, "guardian" | "student" | "coach" | "location"> = {
  guardians: "guardian",
  students: "student",
  coaches: "coach",
  locations: "location",
  informationItems: "location",
};

/** Field non-pribadi yang aman disalin ke audit log (nama/kontak/catatan tidak disimpan). */
const AUDIT_SAFE_FIELDS: Record<AcademyEntity, string[]> = {
  guardians: [],
  students: ["guardianId", "program", "level", "status", "remainingSessions", "sourceRegistrationId"],
  coaches: ["role", "bio", "photoUrl", "specialization", "isActive"],
  locations: ["name", "city", "isActive"],
  informationItems: [],
};

function pickSafe(entity: AcademyEntity, record: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of AUDIT_SAFE_FIELDS[entity]) if (f in record) out[f] = record[f];
  return out;
}

function redactDiff(entity: AcademyEntity, diff: Record<string, { from: unknown; to: unknown }>) {
  const safe = new Set(AUDIT_SAFE_FIELDS[entity]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(diff)) {
    out[k] = safe.has(k) ? v : { changed: true };
  }
  return out;
}

export function errorResponse(error: unknown, context: string) {
  if (error instanceof AcademyError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "Body permintaan bukan JSON yang valid." }, { status: 400 });
  }
  const code = (error as { code?: unknown })?.code;
  console.error(`${context} error:`, error);
  if (code === 9 || code === "failed-precondition") {
    return NextResponse.json(
      { error: "Indeks Firestore belum tersedia untuk query ini. Deploy firestore.indexes.json terlebih dahulu." },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
}

async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) return {};
  return JSON.parse(text);
}

export function createCollectionHandlers(entity: AcademyEntity) {
  const label = `/api/admin/${entity}`;

  async function GET(request: NextRequest) {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    try {
      const filters = parseListFilters(entity, new URL(request.url).searchParams);
      const data = await listEntities(entity, filters);
      return NextResponse.json({ success: true, data });
    } catch (error) {
      return errorResponse(error, `GET ${label}`);
    }
  }

  async function POST(request: NextRequest) {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    try {
      const body = await readJson(request);
      let record: { id: string };
      let createdGuardian: { id: string } | undefined;
      if (entity === "students") {
        const result = await createStudentWithOptionalGuardian(body);
        record = result.student;
        createdGuardian = result.guardian;
      } else {
        record = (await createEntity(entity, body)) as { id: string };
      }
      if (createdGuardian) {
        await logAdminAudit({
          actorEmail: auth.email || "unknown",
          action: "guardian.create",
          targetCollection: ACADEMY_COLLECTIONS.guardians,
          targetId: createdGuardian.id,
          changes: { created: true, viaStudentForm: true },
        });
      }
      await logAdminAudit({
        actorEmail: auth.email || "unknown",
        action: `${AUDIT_PREFIX[entity]}.create` as AuditAction,
        targetCollection: ACADEMY_COLLECTIONS[entity],
        targetId: record.id,
        changes: { created: true, ...pickSafe(entity, record as unknown as Record<string, unknown>) },
      });
      return NextResponse.json(
        { success: true, data: record, ...(createdGuardian ? { guardian: createdGuardian } : {}) },
        { status: 201 }
      );
    } catch (error) {
      return errorResponse(error, `POST ${label}`);
    }
  }

  return { GET, POST };
}

export function createItemHandlers(entity: AcademyEntity) {
  const label = `/api/admin/${entity}/[id]`;

  async function PATCH(request: NextRequest, { params }: RouteContext) {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    try {
      const body = await readJson(request);
      const { before, after, updates } = await updateEntity(entity, params.id, body);
      await logAdminAudit({
        actorEmail: auth.email || "unknown",
        action: `${AUDIT_PREFIX[entity]}.update` as AuditAction,
        targetCollection: ACADEMY_COLLECTIONS[entity],
        targetId: params.id,
        changes: redactDiff(entity, diffChanges(before as unknown as Record<string, unknown>, updates)),
      });
      return NextResponse.json({ success: true, data: after });
    } catch (error) {
      return errorResponse(error, `PATCH ${label}`);
    }
  }

  async function DELETE(request: NextRequest, { params }: RouteContext) {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    try {
      const deleted = await deleteEntity(entity, params.id);
      await logAdminAudit({
        actorEmail: auth.email || "unknown",
        action: `${AUDIT_PREFIX[entity]}.delete` as AuditAction,
        targetCollection: ACADEMY_COLLECTIONS[entity],
        targetId: params.id,
        changes: { deleted: true, snapshot: pickSafe(entity, deleted as unknown as Record<string, unknown>) },
      });
      return NextResponse.json({ success: true, message: "Data berhasil dihapus secara permanen." });
    } catch (error) {
      return errorResponse(error, `DELETE ${label}`);
    }
  }

  return { PATCH, DELETE };
}
