import { describe, expect, it } from "vitest";
import { createSteamSession, isAdminSession, isDemoSteamSession, resolveSteamLoginRole, signSession, verifySessionCookie } from "../../src/lib/auth/session";

describe("Steam session source", () => {
  it("marks explicit demo Steam sessions as demo", () => {
    const session = createSteamSession("76561199000000002", "SELLER", "demo");

    expect(isDemoSteamSession(session)).toBe(true);
  });

  it("marks real OpenID sessions as non-demo", () => {
    const session = createSteamSession("76561198012345678", "SELLER", "steam-openid");

    expect(isDemoSteamSession(session)).toBe(false);
  });

  it("treats legacy seeded demo cookies as demo", () => {
    const legacyCookie = signSession({
      steamId64: "76561199000000002",
      displayName: "RohanSkins",
      profileUrl: "https://steamcommunity.com/profiles/76561199000000002",
      role: "SELLER",
      authSource: undefined as unknown as "demo",
      issuedAt: Date.now(),
    });

    const verified = verifySessionCookie(legacyCookie);

    expect(verified?.authSource).toBe("demo");
    expect(verified ? isDemoSteamSession(verified) : false).toBe(true);
  });

  it("promotes allowlisted SteamIDs to admin", () => {
    process.env.ADMIN_STEAM_IDS = "76561199000000003,76561198012345678";

    expect(resolveSteamLoginRole("76561199000000003")).toBe("ADMIN");
    expect(resolveSteamLoginRole("76561199000000002")).toBe("SELLER");
  });

  it("recognizes admin sessions by role", () => {
    expect(isAdminSession(createSteamSession("76561199000000003", "ADMIN", "demo"))).toBe(true);
    expect(isAdminSession(createSteamSession("76561199000000002", "SELLER", "demo"))).toBe(false);
  });
});
