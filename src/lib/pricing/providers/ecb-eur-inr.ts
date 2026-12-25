export type EurInrReferenceRate = {
  rate: number;
  observedAt: Date;
  source: "ECB";
};

export type UsdInrReferenceRate = {
  rate: number;
  observedAt: Date;
  source: "ECB cross-rate";
  eurInrRate: number;
  eurUsdRate: number;
};

type EcbRateOptions = {
  fetchImpl?: typeof fetch;
};

const ecbEurInrUrl =
  "https://data-api.ecb.europa.eu/service/data/EXR/D.INR.EUR.SP00.A?lastNObservations=1&format=csvdata&detail=dataonly";
const ecbEurUsdUrl =
  "https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?lastNObservations=1&format=csvdata&detail=dataonly";

export async function fetchEcbEurInrRate(options: EcbRateOptions = {}): Promise<EurInrReferenceRate> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchWithTimeout(fetchImpl, ecbEurInrUrl, {
    headers: { Accept: "text/csv" },
  });
  if (!response.ok) throw new Error(`ECB EUR/INR request failed with HTTP ${response.status}.`);
  return parseEcbEurInrCsv(await response.text());
}

export function parseEcbEurInrCsv(csv: string): EurInrReferenceRate {
  const observation = parseEcbReferenceCsv(csv, "INR", 1_000);
  return { rate: observation.rate, observedAt: observation.observedAt, source: "ECB" };
}

export async function fetchEcbUsdInrRate(options: EcbRateOptions = {}): Promise<UsdInrReferenceRate> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const [eurInrResponse, eurUsdResponse] = await Promise.all([
    fetchWithTimeout(fetchImpl, ecbEurInrUrl, { headers: { Accept: "text/csv" } }),
    fetchWithTimeout(fetchImpl, ecbEurUsdUrl, { headers: { Accept: "text/csv" } }),
  ]);
  if (!eurInrResponse.ok) throw new Error(`ECB EUR/INR request failed with HTTP ${eurInrResponse.status}.`);
  if (!eurUsdResponse.ok) throw new Error(`ECB EUR/USD request failed with HTTP ${eurUsdResponse.status}.`);

  const [eurInr, eurUsd] = await Promise.all([eurInrResponse.text(), eurUsdResponse.text()]);
  return deriveUsdInrRate(parseEcbEurInrCsv(eurInr), parseEcbEurUsdCsv(eurUsd));
}

export function parseEcbEurUsdCsv(csv: string) {
  return parseEcbReferenceCsv(csv, "USD", 10);
}

export function deriveUsdInrRate(
  eurInr: Pick<EurInrReferenceRate, "rate" | "observedAt">,
  eurUsd: { rate: number; observedAt: Date },
): UsdInrReferenceRate {
  const rate = eurInr.rate / eurUsd.rate;
  if (!Number.isFinite(rate) || rate <= 0 || rate >= 1_000) {
    throw new Error("ECB USD/INR cross-rate was outside a plausible range.");
  }
  return {
    rate,
    observedAt: eurInr.observedAt < eurUsd.observedAt ? eurInr.observedAt : eurUsd.observedAt,
    source: "ECB cross-rate",
    eurInrRate: eurInr.rate,
    eurUsdRate: eurUsd.rate,
  };
}

function parseEcbReferenceCsv(csv: string, expectedCurrency: string, maximumRate: number) {
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map(parseCsvRow);
  if (rows.length < 2) throw new Error(`ECB EUR/${expectedCurrency} response did not contain an observation.`);

  const headers = rows[0];
  const values = rows[1];
  const date = values[headers.indexOf("TIME_PERIOD")];
  const rate = Number.parseFloat(values[headers.indexOf("OBS_VALUE")] ?? "");
  const currency = values[headers.indexOf("CURRENCY")];
  const denominator = values[headers.indexOf("CURRENCY_DENOM")];

  if (currency !== expectedCurrency || denominator !== "EUR" || !date || !Number.isFinite(rate) || rate <= 0 || rate >= maximumRate) {
    throw new Error(`ECB EUR/${expectedCurrency} response was malformed or outside a plausible range.`);
  }

  const observedAt = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(observedAt.getTime())) throw new Error(`ECB EUR/${expectedCurrency} observation date was invalid.`);
  return { rate, observedAt };
}

function parseCsvRow(row: string) {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];
    if (character === '"') {
      if (quoted && row[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      values.push(value);
      value = "";
    } else {
      value += character;
    }
  }
  values.push(value);
  return values;
}

async function fetchWithTimeout(fetchImpl: typeof fetch, url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timeout);
  }
}
