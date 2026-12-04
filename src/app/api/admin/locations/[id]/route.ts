import { createItemHandlers } from "@/lib/academy-api";

export const dynamic = "force-dynamic";

// PATCH: perbarui sebagian field | DELETE: hapus permanen — admin only
const handlers = createItemHandlers("locations");
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
