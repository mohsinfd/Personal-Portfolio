import type {
  AlertDelivery,
  AlertDeliveryChannel,
  AlertDeliveryStatus,
  OperationalAlert,
  OperationalAlertAudience,
} from "@/lib/domain";

export const alertDeliveryChannels = ["IN_APP", "EMAIL", "WHATSAPP", "TELEGRAM"] as const satisfies readonly AlertDeliveryChannel[];
export const alertDeliveryStatuses = ["PENDING", "SENT", "FAILED", "SKIPPED"] as const satisfies readonly AlertDeliveryStatus[];

export type AlertDeliveryDraft = Pick<AlertDelivery, "channel" | "destination" | "status"> &
  Partial<Pick<AlertDelivery, "attemptCount" | "lastError" | "nextAttemptAt" | "sentAt">>;

export function buildAlertDeliveryDrafts(alert: Pick<OperationalAlert, "audience" | "userId">, now = new Date()): AlertDeliveryDraft[] {
  const recipient = alert.userId ? `user:${alert.userId}` : `audience:${alert.audience.toLowerCase()}`;
  const drafts: AlertDeliveryDraft[] = [
    {
      channel: "IN_APP",
      destination: recipient,
      status: "SENT",
      sentAt: now,
    },
  ];

  for (const channel of externalChannelsForAudience(alert.audience)) {
    drafts.push({
      channel,
      destination: missingDestinationForChannel(channel),
      status: "SKIPPED",
      lastError: `No verified ${getAlertDeliveryChannelLabel(channel).toLowerCase()} destination is configured.`,
    });
  }

  return drafts;
}

export function getAlertDeliveryChannelLabel(channel: AlertDeliveryChannel) {
  if (channel === "IN_APP") return "In-app";
  if (channel === "WHATSAPP") return "WhatsApp";
  if (channel === "TELEGRAM") return "Telegram";
  return "Email";
}

export function getAlertDeliveryStatusLabel(status: AlertDeliveryStatus) {
  if (status === "PENDING") return "Pending";
  if (status === "SENT") return "Sent";
  if (status === "FAILED") return "Failed";
  return "Skipped";
}

export function getAlertDeliveryStatusCounts(deliveries: AlertDelivery[]) {
  return deliveries.reduce(
    (counts, delivery) => ({
      ...counts,
      [delivery.status.toLowerCase()]: counts[delivery.status.toLowerCase() as keyof typeof counts] + 1,
    }),
    {
      pending: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
    },
  );
}

function externalChannelsForAudience(audience: OperationalAlertAudience): AlertDeliveryChannel[] {
  if (audience === "ADMIN") return ["EMAIL", "TELEGRAM"];
  if (audience === "REPRESENTATIVE") return ["TELEGRAM", "EMAIL"];
  return ["EMAIL", "WHATSAPP"];
}

function missingDestinationForChannel(channel: AlertDeliveryChannel) {
  return `missing:${channel.toLowerCase()}`;
}
