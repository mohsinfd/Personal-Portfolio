import Link from "next/link";
import { AlertTriangle, Headset, ShieldCheck } from "lucide-react";
import { requestHighValueConsultationAction } from "@/app/actions";
import { HighValueConsultationForm } from "@/components/high-value-consultation-form";
import { Badge, Panel } from "@/components/primitives";

export const dynamic = "force-dynamic";

export default async function ConciergePage({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#9beef5]">
                <Headset className="h-5 w-5" />
                <h1 className="text-3xl font-semibold text-[#ecfdf5]">High-value concierge</h1>
              </div>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-[#c9d8cf]">
                For rare knives, gloves, high-sticker crafts, and deals that exceed normal direct-P2P comfort, request a representative-assisted review before proceeding.
              </p>
            </div>
            <Badge tone="warn">Ops reviewed</Badge>
          </div>
          {params.requested ? (
            <div className="mt-4 rounded-lg border border-[#3ee6a4]/30 bg-[#102019] p-3 text-sm text-[#8ff0ca]">
              Request received. A representative review is now in the admin queue.
            </div>
          ) : null}
        </Panel>

        <HighValueConsultationForm action={requestHighValueConsultationAction} />

        <Panel tone="warning">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-1 h-5 w-5 text-[#ffd58d]" />
            <div className="text-sm leading-6 text-[#f3dfb6]">
              Representative-assisted escrow is not automatic. Ops must approve the request, verify both parties, set the trade plan, and confirm the compliant payment/escrow route before any custodial handling.
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-5 w-5 text-[#3ee6a4]" />
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">What the representative checks</h2>
              <div className="mt-3 grid gap-2 text-sm text-[#c9d8cf]">
                <div>Exact Steam asset, inspect link, tradability, and counterparty SteamIDs.</div>
                <div>Seller tier, active exposure, past disputes, and rollback reports.</div>
                <div>Payment route, UPI/bank proof expectations, and whether manual escrow support is allowed for the case.</div>
              </div>
              <Link className="mt-4 inline-flex text-sm font-semibold text-[#9beef5]" href="/trust-center">
                Review trust model
              </Link>
            </div>
          </div>
        </Panel>
      </div>
    </main>
  );
}
