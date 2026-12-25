import Link from "next/link";
import { acknowledgeOperationalAlertAction } from "@/app/actions";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import { getCurrentSession, isDemoSteamSession } from "@/lib/auth/session";
import type { OperationalAlert } from "@/lib/domain";
import { formatIst } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";
import { getAlertDeliveryChannelLabel, getAlertDeliveryStatusCounts, getAlertDeliveryStatusLabel } from "@/lib/services/alert-delivery";
import {
  getOperationalAlertAudienceLabel,
  getOperationalAlertSeverityLabel,
  getOperationalAlertStatusLabel,
} from "@/lib/services/operational-alerts";
import { isDemoSteamLoginEnabled } from "@/lib/runtime-config";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await getCurrentSession();
  const demoLoginEnabled = isDemoSteamLoginEnabled();
  if (!session) {
    return (
      <main className="hud-grid min-h-screen">
        <div className="mx-auto grid max-w-3xl gap-5 px-4 py-6">
          <Panel tone="danger">
            <h1 className="text-2xl font-semibold text-[#ecfdf5]">Steam login required</h1>
            <p className="mt-2 text-sm leading-6 text-[#ffaaa5]">Alerts are scoped to the signed-in Steam account.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]"
                href="/seller/setup"
              >
                Connect Steam
              </Link>
              {demoLoginEnabled ? (
                <Link
                  className="inline-flex min-h-10 items-center rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]"
                  href="/api/auth/buyer/demo"
                >
                  Demo buyer
                </Link>
              ) : null}
            </div>
          </Panel>
        </div>
      </main>
    );
  }

  const operationalAlerts = await getRepository().getOperationalAlertsForSession(session);
  const isAdmin = session.role === "ADMIN";
  const isDemo = isDemoSteamSession(session);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-[#ecfdf5]">{isAdmin ? "Operational alerts" : "Your alerts"}</h1>
              <p className="mt-2 text-sm text-[#c9d8cf]">
                {isAdmin
                  ? "Open alerts across payment proof, disputes, protection windows, and representative sessions."
                  : `Open alerts for ${session.displayName} (${session.role.toLowerCase()}).`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isDemo ? <Badge tone="info">Demo session</Badge> : null}
              <Badge tone={operationalAlerts.length > 0 ? "warn" : "safe"}>{operationalAlerts.length} open</Badge>
            </div>
          </div>
        </Panel>

        <section className="grid gap-3">
          {operationalAlerts.length === 0 ? (
            <Panel>
              <div className="text-sm text-[#96a79d]">No open operational alerts.</div>
            </Panel>
          ) : (
            operationalAlerts.map((alert) => <NotificationAlertCard key={alert.id} alert={alert} />)
          )}
        </section>
      </div>
    </main>
  );
}

function NotificationAlertCard({ alert }: { alert: OperationalAlert }) {
  const tone = alert.severity === "RISK" ? "risk" : alert.severity === "ACTION" ? "warn" : "info";

  return (
    <div className="grid gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#ecfdf5]">{alert.title}</span>
            <Badge tone={tone}>{getOperationalAlertSeverityLabel(alert.severity)}</Badge>
            <Badge tone="neutral">{getOperationalAlertAudienceLabel(alert.audience)}</Badge>
          </div>
          <div className="mt-2 text-sm leading-6 text-[#c9d8cf]">{alert.body}</div>
          <div className="mt-2 text-xs text-[#96a79d]">
            {alert.entityType}: {alert.entityId} / {getOperationalAlertStatusLabel(alert.status)} / {formatIst(alert.createdAt)}
          </div>
          <AlertDeliverySummary alert={alert} />
        </div>
        <div className="flex flex-wrap gap-2">
          {alert.actionHref ? (
            <Link
              className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]"
              href={alert.actionHref}
            >
              Open
            </Link>
          ) : null}
          <form action={acknowledgeOperationalAlertAction}>
            <input name="alertId" type="hidden" value={alert.id} />
            <ActionButton tone="secondary">Acknowledge</ActionButton>
          </form>
        </div>
      </div>
    </div>
  );
}

function AlertDeliverySummary({ alert }: { alert: OperationalAlert }) {
  const counts = getAlertDeliveryStatusCounts(alert.deliveries);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-[#96a79d]">Delivery:</span>
      <Badge tone={counts.failed > 0 ? "risk" : counts.pending > 0 ? "warn" : "info"}>
        {counts.sent} sent / {counts.pending} pending / {counts.failed} failed / {counts.skipped} skipped
      </Badge>
      {alert.deliveries.map((delivery) => (
        <span key={delivery.id} className="rounded-md border border-[#1f2a23] bg-[#090d0b] px-2 py-1 text-xs text-[#96a79d]">
          {getAlertDeliveryChannelLabel(delivery.channel)} {getAlertDeliveryStatusLabel(delivery.status).toLowerCase()}
        </span>
      ))}
    </div>
  );
}
