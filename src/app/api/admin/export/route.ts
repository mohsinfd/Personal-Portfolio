import { NextRequest, NextResponse } from "next/server";
import { getAdminFilters } from "@/lib/admin/filters";
import { adminRowsToCsv, buildAdminExportRows, getAdminExportFileName } from "@/lib/admin/export";
import { getCurrentAdminSession } from "@/lib/auth/session";
import { getRepository } from "@/lib/repositories/repository";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const admin = await getCurrentAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Admin access is required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const filters = getAdminFilters({
    q: url.searchParams.get("q") ?? undefined,
    queue: url.searchParams.get("queue") ?? undefined,
  });
  const snapshot = await getRepository().getAdminSnapshot();
  const rows = buildAdminExportRows(snapshot, filters);
  const csv = adminRowsToCsv(rows);

  return new NextResponse(csv, {
    headers: {
      "content-disposition": `attachment; filename="${getAdminExportFileName(filters.queue)}"`,
      "content-type": "text/csv; charset=utf-8",
    },
  });
}
