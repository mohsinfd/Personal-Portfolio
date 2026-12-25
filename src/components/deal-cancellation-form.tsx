import { ActionButton } from "@/components/primitives";

export function DealCancellationForm({
  action,
  isAdmin,
}: {
  action: (formData: FormData) => void | Promise<void>;
  isAdmin: boolean;
}) {
  return (
    <form action={action} className="mt-5 flex flex-wrap gap-2 border-t border-[#243027] pt-4">
      <input
        className="min-h-10 min-w-64 flex-1 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ff6159]"
        maxLength={500}
        minLength={8}
        name="reason"
        placeholder={isAdmin ? "Required admin cancellation and release reason" : "Required cancellation reason"}
        required
      />
      <ActionButton tone="danger">{isAdmin ? "Admin cancel and release item" : "Cancel and release item"}</ActionButton>
    </form>
  );
}
