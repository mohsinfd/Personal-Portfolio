import { Crosshair } from "lucide-react";

export function ItemImage({
  holding,
}: {
  holding: { imageUrl: string | null; name: string };
}) {
  return (
    <div className="flex size-12 shrink-0 items-center justify-center rounded-md border border-stone-800 bg-stone-950">
      {holding.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={holding.imageUrl} alt="" className="max-h-10 max-w-10 object-contain" />
      ) : (
        <Crosshair className="size-5 text-stone-600" aria-hidden />
      )}
    </div>
  );
}
