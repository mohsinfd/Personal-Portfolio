import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/primitives";

export function TrustLoadout({ badges }: { badges: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {badges.map((badge) => (
        <Badge key={badge} tone={badge.includes("Suspended") || badge.includes("Rollback") ? "risk" : badge.includes("UPI") ? "warn" : "safe"}>
          <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
          {badge}
        </Badge>
      ))}
    </div>
  );
}
