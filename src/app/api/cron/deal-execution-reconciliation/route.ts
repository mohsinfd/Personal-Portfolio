import type { NextRequest } from "next/server";
import { getRepository } from "@/lib/repositories/repository";
import { authorizeCronRequest } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = authorizeCronRequest(request);
  if (unauthorized) return unauthorized;

  const result = await getRepository().runDealExecutionReconciliationJob();
  return Response.json({ ok: true, ...result });
}
