import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { adminUpdateRepresentativeTradeSessionAction } from "@/app/actions";
import { ActionButton, Badge, Metric, Panel } from "@/components/primitives";
import { getCurrentAdminSession } from "@/lib/auth/session";
import { formatInr, formatIst } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";
import {
  getRepresentativeTradeSessionStatusLabel,
  representativeTradeSessionStatuses,
  representativeTradeSessionSteps,
} from "@/lib/services/representative-trade-session";

export const dynamic = "force-dynamic";

export default async function RepresentativeTradeSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdminSession();
  if (!admin) return <SessionAccessDenied />;

  const { id } = await params;
  const context = await getRepository().getRepresentativeTradeSession(id);
  if (!context) notFound();

  const { session, request, listing, seller } = context;
  const completed = new Set(session.completedSteps);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#9beef5]">
                <ClipboardCheck className="h-5 w-5" />
                <h1 className="text-3xl font-semibold text-[#ecfdf5]">Representative session</h1>
              </div>
              <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">
                {session.itemName} / {request.requesterName} / {request.contact}
              </p>
            </div>
            <Badge tone={session.status === "COMPLETED" ? "safe" : session.status === "CANCELLED" ? "risk" : "info"}>
              {getRepresentativeTradeSessionStatusLabel(session.status)}
            </Badge>
          </div>
        </Panel>

        <section className="grid gap-3 md:grid-cols-4">
          <Metric label="Estimated value" value={formatInr(session.estimatedValueInr)} />
          <Metric label="Service fee" value={session.serviceFeeInr !== undefined ? formatInr(session.serviceFeeInr) : "TBD"} />
          <Metric label="Representative" value={session.representativeName} />
          <Metric label="Opened" value={formatIst(session.openedAt)} />
        </section>

        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <Panel>
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 text-[#ffd58d]" />
              <div className="text-sm leading-6 text-[#f3dfb6]">
                Custody is not implied by this room. The representative records readiness, payment route, release sequence, and evidence requirements before any manual handling.
              </div>
            </div>
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Case links</h2>
            <div className="mt-3 grid gap-2 text-sm text-[#c9d8cf]">
              {listing ? <Link className="font-semibold text-[#9beef5]" href={`/listings/${listing.id}`}>{listing.item.marketHashName}</Link> : null}
              {seller ? <Link className="font-semibold text-[#9beef5]" href={`/seller/${seller.id}`}>{seller.displayName}</Link> : null}
              <Link className="font-semibold text-[#9beef5]" href="/admin">Admin console</Link>
            </div>
          </Panel>
        </div>

        <Panel>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Session control</h2>
          <form action={adminUpdateRepresentativeTradeSessionAction} className="mt-4 grid gap-4">
            <input name="sessionId" type="hidden" value={session.id} />
            <div className="grid gap-3 md:grid-cols-[220px_1fr]">
              <select
                className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                defaultValue={session.status}
                name="status"
              >
                {representativeTradeSessionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {getRepresentativeTradeSessionStatusLabel(status)}
                  </option>
                ))}
              </select>
              <input
                className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                defaultValue={session.paymentRoute ?? ""}
                name="paymentRoute"
                placeholder="Payment route"
              />
            </div>
            <textarea
              className="min-h-24 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 py-2 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              defaultValue={session.releasePlan ?? ""}
              name="releasePlan"
              placeholder="Release plan"
            />
            <div className="grid gap-2">
              {representativeTradeSessionSteps.map((step) => (
                <label key={step.id} className="flex items-start gap-2 rounded-md border border-[#1f2a23] bg-[#090d0b] p-2 text-sm text-[#c9d8cf]">
                  <input className="mt-1 accent-[#3ee6a4]" defaultChecked={completed.has(step.id)} name={`step-${step.id}`} type="checkbox" />
                  <span>{step.label}</span>
                </label>
              ))}
            </div>
            <textarea
              className="min-h-20 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 py-2 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              defaultValue={session.adminNote ?? ""}
              name="adminNote"
              placeholder="Representative note"
            />
            <ActionButton>
              <CheckCircle2 className="h-4 w-4" />
              Save session
            </ActionButton>
          </form>
        </Panel>
      </div>
    </main>
  );
}

function SessionAccessDenied() {
  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-3xl gap-5 px-4 py-6">
        <Panel tone="danger">
          <h1 className="text-2xl font-semibold text-[#ecfdf5]">Admin access required</h1>
          <p className="mt-2 text-sm leading-6 text-[#ffaaa5]">Representative trade sessions require an admin Steam session.</p>
          <Link className="mt-4 inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/admin">
            Go to admin
          </Link>
        </Panel>
      </div>
    </main>
  );
}
