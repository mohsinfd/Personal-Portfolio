import { beforeEach, describe, expect, it } from "vitest";
import { createSteamSession } from "../../src/lib/auth/session";
import {
  getDealActorContextForSession,
  getOfferActorContextForSession,
  requireDealActorRole,
  requireOfferActorRole,
} from "../../src/lib/auth/guards";
import { resetDemoStoreForTests } from "../../src/lib/demo-store";
import { demoRepository } from "../../src/lib/repositories/demo-repository";

describe("deal authorization guards", () => {
  beforeEach(() => {
    resetDemoStoreForTests();
  });

  it("recognizes the buyer, seller, and admin for a deal", async () => {
    const buyer = await actorFor("76561199000000001", "BUYER");
    const seller = await actorFor("76561199000000002", "SELLER");
    const admin = await actorFor("76561199000000003", "ADMIN");

    expect(buyer).toMatchObject({ isBuyer: true, isSeller: false, isAdmin: false });
    expect(seller).toMatchObject({ isBuyer: false, isSeller: true, isAdmin: false });
    expect(admin).toMatchObject({ isBuyer: false, isSeller: false, isAdmin: true });
  });

  it("rejects a connected user who is not part of the deal", async () => {
    const outsider = createSteamSession("76561199000000004", "SELLER", "demo");

    await expect(getDealActorContextForSession(outsider, "deal-demo-live", demoRepository)).rejects.toThrow(
      "You are not part of this deal.",
    );
  });

  it("enforces action-specific actor roles", async () => {
    const buyer = await actorFor("76561199000000001", "BUYER");
    const seller = await actorFor("76561199000000002", "SELLER");

    expect(requireDealActorRole(buyer, "BUYER")).toBe(buyer);
    expect(() => requireDealActorRole(buyer, "SELLER")).toThrow("seller role");
    expect(requireDealActorRole(seller, "SELLER")).toBe(seller);
  });
});

describe("offer authorization guards", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("scopes offer actions to the matching buyer and seller", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    const buyer = await getOfferActorContextForSession(
      createSteamSession("76561199000000001", "BUYER", "demo"),
      offer.id,
      demoRepository,
    );
    const seller = await getOfferActorContextForSession(
      createSteamSession("76561199000000002", "SELLER", "demo"),
      offer.id,
      demoRepository,
    );

    expect(requireOfferActorRole(buyer, "BUYER")).toBe(buyer);
    expect(() => requireOfferActorRole(buyer, "SELLER")).toThrow("seller role");
    expect(requireOfferActorRole(seller, "SELLER")).toBe(seller);
  });

  it("rejects admins and unrelated connected accounts from an offer", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    const admin = createSteamSession("76561199000000003", "ADMIN", "demo");

    await expect(getOfferActorContextForSession(admin, offer.id, demoRepository)).rejects.toThrow(
      "You are not part of this offer.",
    );
  });
});

function actorFor(steamId64: string, role: "BUYER" | "SELLER" | "ADMIN") {
  const session = createSteamSession(steamId64, role, "demo");
  return getDealActorContextForSession(session, "deal-demo-live", demoRepository);
}
