import type { IndependentPriceObservation } from "@/lib/pricing/observation-fair-value";

export type ProviderPriceObservation = IndependentPriceObservation & {
  metadata: Record<string, unknown>;
};

export type PriceObservationProviderResult = {
  provider: string;
  fetchedAt: Date;
  observations: ProviderPriceObservation[];
  warnings: string[];
};

export type PriceObservationProvider = {
  id: string;
  collect(input: { marketHashNames: string[]; now: Date }): Promise<PriceObservationProviderResult>;
};
