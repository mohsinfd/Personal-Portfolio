import { AlertTriangle, Ban, CheckCircle2, History, ShieldAlert, ShieldCheck } from "lucide-react";
import type { SellerProfile, TrustScoreSnapshot } from "@/lib/domain";
import { Badge, Metric, Panel } from "@/components/primitives";
import { TrustLoadout } from "@/components/trust-loadout";
import { formatInr, formatIst } from "@/lib/format";
import { evaluateSellerTrust, getTrustLabel } from "@/lib/trust/scoring";
import { getSellerTransactionLimitPolicy } from "@/lib/trust/transaction-limits";

export function SellerTrustProfile({ seller, trustScoreSnapshots = [] }: { seller: SellerProfile; trustScoreSnapshots?: TrustScoreSnapshot[] }) {
  const limitPolicy = getSellerTransactionLimitPolicy(seller);
  const currentEvaluation = evaluateSellerTrust(seller, seller.badges.includes("Item Ownership Verified"));
  const latestSnapshot = trustScoreSnapshots[0];
  const reasons = latestSnapshot?.reasons ?? currentEvaluation.reasons;

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {seller.isBanned ? <Ban className="h-5 w-5 text-[#ff6159]" /> : <ShieldCheck className="h-5 w-5 text-[#3ee6a4]" />}
            <h2 className="text-xl font-semibold text-[#ecfdf5]">{seller.displayName}</h2>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={seller.trustScore >= 70 ? "safe" : "warn"}>{getTrustLabel(seller.trustScore)}</Badge>
            <Badge tone="info">{seller.trustTier.replaceAll("_", " ")}</Badge>
            <Badge tone={limitPolicy.hasManualOverride ? "warn" : "info"}>{limitPolicy.tier.label}</Badge>
            <Badge tone={seller.upiStatus === "PARTNER_VERIFIED" || seller.upiStatus === "BUYER_CONFIRMED_MATCH" ? "safe" : seller.upiStatus === "UPI_DECLARED" ? "warn" : "neutral"}>
              {paymentIdentityBadge(seller.upiStatus)}
            </Badge>
          </div>
        </div>
        <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-center">
          <div className="font-mono text-4xl font-semibold text-[#ecfdf5]">{seller.trustScore}</div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#96a79d]">Trust score</div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        <Metric label="Single deal limit" value={formatInr(limitPolicy.maxSingleDirectP2PInr)} detail={limitPolicy.tier.code.replaceAll("_", " ")} />
        <Metric label="Exposure cap" value={formatInr(limitPolicy.maxActiveExposureInr)} detail={`${limitPolicy.maxOpenDeals} open rooms max`} />
        <Metric label="Finalized deals" value={seller.finalizedDeals} detail="Only after protection expiry" />
        <Metric label="Disputes" value={seller.disputeCount} detail="Unresolved and historic" />
        <Metric label="Rollback reports" value={seller.rollbackReports} detail="Steam protection reversals" />
      </div>
      <div className="mt-4">
        <TrustLoadout badges={seller.badges} />
      </div>
      <div className="mt-5 grid gap-4">
        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[#ecfdf5]">Why this score</h3>
            <Badge tone="neutral">{latestSnapshot?.modelVersion ?? currentEvaluation.modelVersion}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2">
            {reasons.map((reason) => (
              <div className="grid grid-cols-[20px_1fr_auto] gap-2 border-b border-[#243027] py-3" key={reason.code}>
                {reason.tone === "POSITIVE" ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#3ee6a4]" /> : reason.tone === "RISK" ? <ShieldAlert className="mt-0.5 h-4 w-4 text-[#ff7b73]" /> : <AlertTriangle className="mt-0.5 h-4 w-4 text-[#f4b04f]" />}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#ecfdf5]">{reason.label}</div>
                  <div className="mt-1 text-xs leading-5 text-[#96a79d]">{reason.detail}</div>
                </div>
                <div className={reason.points < 0 ? "font-mono text-sm text-[#ffaaa5]" : "font-mono text-sm text-[#8ff0ca]"}>
                  {reason.points > 0 ? "+" : ""}{reason.points}
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="min-w-0 border-t border-[#243027] pt-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#51d8e8]" />
            <h3 className="text-base font-semibold text-[#ecfdf5]">Score history</h3>
          </div>
          <div className="mt-3 grid gap-2">
            {trustScoreSnapshots.length === 0 ? (
              <p className="text-sm text-[#96a79d]">History begins when the versioned trust policy records its first change.</p>
            ) : trustScoreSnapshots.slice(0, 6).map((snapshot) => (
              <div className="grid grid-cols-[44px_1fr] gap-3 border-b border-[#243027] py-3" key={snapshot.id}>
                <div className="font-mono text-xl font-semibold text-[#ecfdf5]">{snapshot.score}</div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#c9d8cf]">{trustTriggerLabel(snapshot.trigger)}</div>
                  <div className="mt-1 text-xs text-[#96a79d]">{formatIst(snapshot.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Panel>
  );
}

function trustTriggerLabel(trigger: TrustScoreSnapshot["trigger"]) {
  const labels: Record<TrustScoreSnapshot["trigger"], string> = {
    SELLER_CONNECTED: "Steam seller connected",
    OWNERSHIP_VERIFIED: "Ownership evidence changed",
    DEAL_FINALIZED: "Deal finalized",
    DISPUTE_RESOLVED: "Dispute resolved",
    SELLER_BANNED: "Seller suspended",
    PAYMENT_IDENTITY_DECLARED: "UPI declared",
    LIMIT_REVIEW: "Admin review completed",
    BACKFILL: "Trust history initialized",
  };
  return labels[trigger];
}

function paymentIdentityBadge(status: SellerProfile["upiStatus"]) {
  if (status === "PARTNER_VERIFIED") return "Payment identity partner verified";
  if (status === "BUYER_CONFIRMED_MATCH") return "Payment identity buyer confirmed";
  if (status === "UPI_DECLARED") return "UPI declared, not independently verified";
  return "Payment identity not declared";
}
