import { AlertTriangle, KeyRound, ShieldCheck } from "lucide-react";
import { Panel } from "@/components/primitives";

const sections = [
  {
    title: "What SkinSherpa verifies",
    body: "Steam identity through OpenID, public item ownership, exact asset details, seller trust history, INR fair-value signals, and deal-room evidence.",
  },
  {
    title: "What SkinSherpa does not verify",
    body: "SkinSherpa does not hold skins, hold buyer money, route seller payouts, operate a wallet, or guarantee recovery in direct UPI deals.",
  },
  {
    title: "Why direct UPI is risky",
    body: "The buyer pays the seller outside SkinSherpa. UTR and screenshots help the record, but settlement still depends on the seller confirming receipt.",
  },
  {
    title: "Steam Trade Protection",
    body: "A received item is treated as not final until the 7-day protection period plus SkinSherpa's 1-day safety buffer has expired.",
  },
  {
    title: "Disputes",
    body: "A dispute blocks finalization. Admins review payment proof, trade proof, timeline events, and seller history before taking moderation action.",
  },
  {
    title: "Future partner route",
    body: "Any future funds-held flow must use a licensed payment partner with written category approval. V1 keeps this disabled.",
  },
];

export default function TrustCenterPage() {
  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex items-center gap-2 text-[#9beef5]">
            <ShieldCheck className="h-5 w-5" />
            <h1 className="text-3xl font-semibold text-[#ecfdf5]">Trust Center</h1>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#c9d8cf]">
            SkinSherpa is a verification and advisory layer for Indian CS2 skin deals. The product is intentionally plain about what can still go wrong.
          </p>
        </Panel>

        <Panel tone="warning">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-1 h-5 w-5 text-[#f4b04f]" />
            <p className="text-sm leading-6 text-[#f3dfb6]">
              SkinSherpa never asks for Steam password, Steam Guard code, Steam API key, QR login, or recovery code. Use Steam OpenID only.
            </p>
          </div>
        </Panel>

        <div className="grid gap-4 md:grid-cols-2">
          {sections.map((section) => (
            <Panel key={section.title}>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">{section.body}</p>
            </Panel>
          ))}
        </div>

        <Panel>
          <div className="flex items-start gap-3">
            <KeyRound className="mt-1 h-5 w-5 text-[#3ee6a4]" />
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Common CS2 scam blockers</h2>
              <div className="mt-3 grid gap-2 text-sm text-[#c9d8cf]">
                <p>Never scan a login QR sent by a trader.</p>
                <p>Never share Steam API keys or recovery codes.</p>
                <p>Never trust a random middleman claiming to be SkinSherpa staff.</p>
                <p>Always verify item name, wear, float, stickers, and asset before accepting a Steam trade.</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </main>
  );
}
