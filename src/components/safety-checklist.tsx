import type { ComponentProps } from "react";
import { AlertTriangle, EyeOff, Landmark } from "lucide-react";
import { ActionButton, Panel } from "@/components/primitives";

export function SafetyChecklist({
  accepted,
  upiMasked,
  upiFull,
  acceptAction,
  canAccept,
}: {
  accepted: boolean;
  upiMasked: string;
  upiFull: string;
  acceptAction: ComponentProps<"form">["action"];
  canAccept: boolean;
}) {
  const checklist = [
    "I understand SkinSherpa is not escrow.",
    "I understand Steam trades can be protected during the window.",
    "I will verify item name, wear, float, and stickers before accepting.",
    "I will not click external login links or share Steam credentials.",
  ];

  return (
    <Panel tone={accepted ? "strong" : "warning"}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-1 h-5 w-5 text-[#f4b04f]" />
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Direct UPI risk acknowledgement</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#c9d8cf]">
            This is a direct UPI P2P deal. SkinSherpa does not hold your money or the seller&apos;s skin. If the seller reverses the Steam trade during the protection window, SkinSherpa cannot automatically recover your money.
          </p>
        </div>
      </div>
      {accepted ? (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {checklist.map((item) => (
              <label key={item} className="flex items-center gap-2 rounded-lg border border-[#3b321f] bg-[#120f0a] p-3 text-sm text-[#f3dfb6]">
                <input checked readOnly className="accent-[#f4b04f]" type="checkbox" />
                {item}
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
            <div className="flex items-center gap-3">
              <Landmark className="h-5 w-5 text-[#3ee6a4]" />
              <div>
                <div className="text-sm font-semibold text-[#ecfdf5]">Seller UPI</div>
                <div className="font-mono text-sm text-[#c9d8cf]">{upiFull}</div>
              </div>
            </div>
          </div>
        </>
      ) : canAccept ? (
        <form action={acceptAction}>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {checklist.map((item, index) => (
              <label key={item} className="flex items-center gap-2 rounded-lg border border-[#3b321f] bg-[#120f0a] p-3 text-sm text-[#f3dfb6]">
                <input className="accent-[#f4b04f]" name={`ack-${index}`} required type="checkbox" />
                {item}
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
            <div className="flex items-center gap-3">
              <EyeOff className="h-5 w-5 text-[#f4b04f]" />
              <div>
                <div className="text-sm font-semibold text-[#ecfdf5]">Seller UPI</div>
                <div className="font-mono text-sm text-[#c9d8cf]">{upiMasked}</div>
              </div>
            </div>
            <ActionButton>Accept risk and reveal</ActionButton>
          </div>
        </form>
      ) : (
        <div className="mt-4 rounded-lg border border-[#3b321f] bg-[#120f0a] p-3 text-sm text-[#f3dfb6]">
          Waiting for the buyer to accept the direct UPI risk acknowledgement. Payment details remain masked.
          <div className="mt-2 font-mono text-[#c9d8cf]">{upiMasked}</div>
        </div>
      )}
    </Panel>
  );
}
