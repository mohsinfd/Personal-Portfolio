import { authorizeCronRequest } from "@/lib/security/cron-auth";
import { getRepository } from "@/lib/repositories/repository";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = authorizeCronRequest(request);
  if (unauthorized) return unauthorized;

  const result = await getRepository().markExpiredListingOwnerships();
  return Response.json({
    ok: true,
    runAt: result.runAt,
    staleAfter: result.staleAfter,
    staleListings: result.staleListingIds.length,
    staleListingIds: result.staleListingIds,
  });
}
