import { describe, expect, it, vi } from "vitest";
import {
  assertSteamOpenIdCallback,
  buildSteamOpenIdUrl,
  buildSteamOpenIdVerificationBody,
  extractSteamIdFromClaimedId,
  verifySteamOpenIdAssertion,
} from "../../src/lib/auth/steam-openid";

describe("Steam OpenID", () => {
  it("builds a Steam OpenID login URL without asking for credentials", () => {
    const url = buildSteamOpenIdUrl("http://127.0.0.1:3000", "state-123");

    expect(url.origin).toBe("https://steamcommunity.com");
    expect(url.searchParams.get("openid.mode")).toBe("checkid_setup");
    expect(url.searchParams.get("openid.identity")).toBe("http://specs.openid.net/auth/2.0/identifier_select");
    expect(url.searchParams.get("openid.return_to")).toBe("http://127.0.0.1:3000/api/auth/steam/callback?state=state-123");
    expect(url.toString()).not.toContain("password");
    expect(url.toString()).not.toContain("api_key");
  });

  it("extracts SteamID64 from the claimed OpenID", () => {
    expect(extractSteamIdFromClaimedId("https://steamcommunity.com/openid/id/76561199000000002")).toBe("76561199000000002");
  });

  it("validates callback shape before trusting SteamID64", () => {
    const params = new URLSearchParams({
      "openid.mode": "id_res",
      "openid.op_endpoint": "https://steamcommunity.com/openid/login",
      "openid.claimed_id": "https://steamcommunity.com/openid/id/76561199000000002",
      "openid.identity": "https://steamcommunity.com/openid/id/76561199000000002",
      "openid.return_to": "http://127.0.0.1:3000/api/auth/steam/callback?state=abc",
    });

    expect(assertSteamOpenIdCallback(params, "http://127.0.0.1:3000")).toBe("76561199000000002");
  });

  it("posts check_authentication back to Steam", async () => {
    const params = new URLSearchParams({
      "openid.mode": "id_res",
      "openid.claimed_id": "https://steamcommunity.com/openid/id/76561199000000002",
      ignored: "value",
    });
    const body = buildSteamOpenIdVerificationBody(params);
    expect(body.get("openid.mode")).toBe("check_authentication");
    expect(body.get("ignored")).toBeNull();

    const fetcher = vi.fn(async () => new Response("ns:http://specs.openid.net/auth/2.0\nis_valid:true\n")) as unknown as typeof fetch;
    await expect(verifySteamOpenIdAssertion(params, fetcher)).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
