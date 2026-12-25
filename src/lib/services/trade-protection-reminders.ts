import type { OperationalAlert } from "@/lib/domain";
import type { DealContext } from "@/lib/repositories/types";
import type { OperationalAlertInput } from "@/lib/services/operational-alerts";

const oneDayMs = 24 * 60 * 60 * 1000;

export function buildTradeProtectionReminderAlerts(context: DealContext, now = new Date()): OperationalAlertInput[] {
  const { deal, listing, seller, buyer } = context;
  if (deal.status !== "RECEIVED_TRADE_PROTECTED" || !deal.finalizationAvailableAt) return [];

  const remainingMs = deal.finalizationAvailableAt.getTime() - now.getTime();
  const itemName = listing.item.marketHashName;
  const actionHref = `/deal/${deal.id}`;

  if (remainingMs <= 0) {
    return [
      {
        audience: "ADMIN",
        entityType: "Deal",
        entityId: deal.id,
        title: "Trade Protection window expired",
        body: `${deal.publicCode} for ${itemName} is ready for finalization review. Confirm no rollback or dispute before closing.`,
        severity: "ACTION",
        actionHref,
      },
      {
        audience: "SELLER",
        userId: seller.userId,
        entityType: "Deal",
        entityId: deal.id,
        title: "Deal ready to finalize",
        body: `${deal.publicCode} has cleared the 8-day Trade Protection window. Check the room and finalize only if there is no rollback or dispute.`,
        severity: "ACTION",
        actionHref,
      },
      {
        audience: "BUYER",
        userId: buyer.id,
        entityType: "Deal",
        entityId: deal.id,
        title: "Deal ready for final confirmation",
        body: `${deal.publicCode} has cleared the 8-day Trade Protection window. Raise a dispute before finalization if the trade was reversed.`,
        severity: "ACTION",
        actionHref,
      },
    ];
  }

  if (remainingMs <= oneDayMs) {
    const remaining = formatRemainingProtectionTime(remainingMs);
    return [
      {
        audience: "BUYER",
        userId: buyer.id,
        entityType: "Deal",
        entityId: deal.id,
        title: "Trade Protection check-in due",
        body: `${deal.publicCode} for ${itemName} exits the 8-day protection window in ${remaining}. Raise a dispute immediately if the trade was reversed.`,
        severity: "INFO",
        actionHref,
      },
      {
        audience: "SELLER",
        userId: seller.userId,
        entityType: "Deal",
        entityId: deal.id,
        title: "Trade Protection check-in due",
        body: `${deal.publicCode} for ${itemName} exits the 8-day protection window in ${remaining}. Do not request finalization if a rollback or dispute is unresolved.`,
        severity: "INFO",
        actionHref,
      },
    ];
  }

  return [];
}

export function summarizeTradeProtectionReminderRun(run: {
  runAt: Date;
  scannedDeals: number;
  eligibleDeals: number;
  ensuredAlerts: OperationalAlert[];
}) {
  return {
    runAt: run.runAt.toISOString(),
    scannedDeals: run.scannedDeals,
    eligibleDeals: run.eligibleDeals,
    ensuredAlerts: run.ensuredAlerts.length,
  };
}

function formatRemainingProtectionTime(ms: number) {
  const hours = Math.max(1, Math.ceil(ms / (60 * 60 * 1000)));
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}
