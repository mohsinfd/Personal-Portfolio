import { randomUUID } from "node:crypto";

export const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";
export const STEAM_OPENID_PROVIDER = "https://steamcommunity.com/openid/";

const claimedIdPattern = /^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17,25})$/;

export function createSteamOpenIdState() {
  return randomUUID();
}

export function getAppOrigin(requestUrl: URL) {
  return process.env.APP_URL ?? requestUrl.origin;
}

export function buildSteamOpenIdUrl(origin: string, state: string) {
  const returnTo = new URL("/api/auth/steam/callback", origin);
  returnTo.searchParams.set("state", state);

  const url = new URL(STEAM_OPENID_ENDPOINT);
  url.searchParams.set("openid.ns", "http://specs.openid.net/auth/2.0");
  url.searchParams.set("openid.mode", "checkid_setup");
  url.searchParams.set("openid.return_to", returnTo.toString());
  url.searchParams.set("openid.realm", origin);
  url.searchParams.set("openid.identity", "http://specs.openid.net/auth/2.0/identifier_select");
  url.searchParams.set("openid.claimed_id", "http://specs.openid.net/auth/2.0/identifier_select");
  return url;
}

export function extractSteamIdFromClaimedId(claimedId: string | null) {
  const match = claimedId?.match(claimedIdPattern);
  return match?.[1] ?? null;
}

export function assertSteamOpenIdCallback(params: URLSearchParams, origin: string) {
  if (params.get("openid.mode") !== "id_res") {
    throw new Error("Steam OpenID callback did not return an identity response.");
  }

  const opEndpoint = params.get("openid.op_endpoint");
  if (opEndpoint && opEndpoint !== STEAM_OPENID_ENDPOINT) {
    throw new Error("Steam OpenID provider endpoint mismatch.");
  }

  const claimedId = params.get("openid.claimed_id");
  const identity = params.get("openid.identity");
  const steamId64 = extractSteamIdFromClaimedId(claimedId);
  const identitySteamId = extractSteamIdFromClaimedId(identity);
  if (!steamId64 || steamId64 !== identitySteamId) {
    throw new Error("Steam OpenID claimed identity is invalid.");
  }

  const returnTo = params.get("openid.return_to");
  if (!returnTo?.startsWith(new URL("/api/auth/steam/callback", origin).toString())) {
    throw new Error("Steam OpenID return URL mismatch.");
  }

  return steamId64;
}

export function buildSteamOpenIdVerificationBody(params: URLSearchParams) {
  const body = new URLSearchParams();

  for (const [key, value] of params.entries()) {
    if (key.startsWith("openid.")) {
      body.set(key, value);
    }
  }

  body.set("openid.mode", "check_authentication");
  return body;
}

export async function verifySteamOpenIdAssertion(params: URLSearchParams, fetcher: typeof fetch = fetch) {
  const response = await fetcher(STEAM_OPENID_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: buildSteamOpenIdVerificationBody(params),
  });

  if (!response.ok) {
    throw new Error(`Steam OpenID verification failed with ${response.status}.`);
  }

  const text = await response.text();
  return /^is_valid\s*:\s*true$/m.test(text);
}
