import { NextRequest, NextResponse } from "next/server";
import { getRepository } from "@/lib/repositories/repository";
import { authorizeCronRequest } from "@/lib/security/cron-auth";
import { summarizeTradeProtectionReminderRun } from "@/lib/services/trade-protection-reminders";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = authorizeCronRequest(request);
  if (authResult) return authResult;

  const run = await getRepository().runTradeProtectionReminderJob(new Date());
  return NextResponse.json({
    ok: true,
    tradeProtectionReminders: summarizeTradeProtectionReminderRun(run),
  });
}
