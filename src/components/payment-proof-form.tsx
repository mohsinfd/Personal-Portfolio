import type { ComponentProps } from "react";
import { Upload } from "lucide-react";
import { ActionButton, Panel } from "@/components/primitives";

export function PaymentProofForm({
  action,
  amountInr,
  disabled,
}: {
  action: ComponentProps<"form">["action"];
  amountInr: number;
  disabled?: boolean;
}) {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Payment proof</h2>
          <p className="mt-1 text-sm text-[#96a79d]">Screenshot alone does not prove settlement; seller must confirm receipt.</p>
        </div>
        <Upload className="h-5 w-5 text-[#51d8e8]" />
      </div>
      <form action={action} className="mt-4 grid gap-3 lg:grid-cols-[1fr_140px_1fr_1fr_auto]">
        <input
          className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
          defaultValue="612845990123"
          disabled={disabled}
          name="utr"
          placeholder="UPI UTR"
          required
        />
        <input
          className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
          defaultValue={amountInr}
          disabled={disabled}
          min={1}
          name="amountInr"
          placeholder="INR amount"
          required
          type="number"
        />
        <input
          className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
          disabled={disabled}
          name="payerName"
          placeholder="Payer name"
        />
        <input
          className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
          disabled={disabled}
          name="payerUpi"
          placeholder="payer@upi"
        />
        <input
          className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none file:mr-3 file:rounded file:border-0 file:bg-[#193326] file:px-3 file:py-1 file:text-[#d8ffec] focus:border-[#51d8e8]"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          disabled={disabled}
          name="screenshot"
          required
          type="file"
        />
        <ActionButton className="w-full lg:w-auto">Upload proof</ActionButton>
      </form>
    </Panel>
  );
}
