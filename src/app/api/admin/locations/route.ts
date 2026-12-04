import { createCollectionHandlers } from "@/lib/academy-api";

export const dynamic = "force-dynamic";

// GET: daftar locations (filter opsional via query string) | POST: buat data baru — admin only
const handlers = createCollectionHandlers("locations");
export const GET = handlers.GET;
export const POST = handlers.POST;
