import { describe, expect, it } from "vitest";
import { createHighValueConsultationRequest, getDemoStore, resetDemoStoreForTests, updateHighValueConsultationRequest } from "../../src/lib/demo-store";
import { representativeEscrowSopChecklist, validateHighValueConsultationRequest, validateHighValueConsultationReview } from "../../src/lib/services/high-value-consultation";
import { representativeTradeSessionSteps, validateRepresentativeTradeSessionUpdate } from "../../src/lib/services/representative-trade-session";

describe("high-value consultation request", () => {
  it("accepts representative-assisted escrow consultation requests", () => {
    const request = validateHighValueConsultationRequest({
      requesterRole: "BUYER",
      requesterName: "Aarav",
      contact: "aarav@telegram",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
      itemName: "Karambit | Doppler Phase 2",
      estimatedValueInr: 125000,
      notes: "Need representative review before payment.",
    });

    expect(request.requesterRole).toBe("BUYER");
    expect(request.estimatedValueInr).toBe(125000);
  });

  it("rejects low-value requests from the concierge queue", () => {
    expect(() =>
      validateHighValueConsultationRequest({
        requesterRole: "SELLER",
        requesterName: "Rohan",
        contact: "rohan@telegram",
        itemName: "AK-47 | Redline",
        estimatedValueInr: 25000,
      }),
    ).toThrow("High-value consultation starts at INR 50,000.");
  });

  it("requires the full representative checklist before accepting a request", () => {
    expect(() =>
      validateHighValueConsultationReview({
        status: "ACCEPTED",
        adminNote: "Both sides look good but checklist is incomplete.",
        representativeName: "SkinSherpa Ops",
        serviceFeeInr: 999,
        representativeChecklist: ["identity_verified"],
      }),
    ).toThrow("Complete every required representative checklist item");
  });

  it("accepts a request after representative SOP completion", () => {
    const review = validateHighValueConsultationReview({
      status: "ACCEPTED",
      adminNote: "Both SteamIDs, asset custody scope, payment route, release sequence, cancellation rules, and fee were reviewed.",
      representativeName: "SkinSherpa Ops",
      serviceFeeInr: 999,
      representativeChecklist: representativeEscrowSopChecklist.map((item) => item.id),
    });

    expect(review.representativeChecklist).toHaveLength(representativeEscrowSopChecklist.length);
  });

  it("blocks execution-ready sessions until every representative session step is complete", () => {
    expect(() =>
      validateRepresentativeTradeSessionUpdate({
        status: "READY_TO_EXECUTE",
        paymentRoute: "Buyer pays via approved bank route after final asset recheck.",
        releasePlan: "Representative coordinates payment proof, seller trade offer, buyer receipt, and cancellation evidence in order.",
        adminNote: "Ready after review.",
        completedSteps: ["parties_confirmed"],
      }),
    ).toThrow("Complete every representative session checklist item");
  });

  it("opens a representative trade session when an accepted consultation is recorded", () => {
    resetDemoStoreForTests();
    const request = createHighValueConsultationRequest({
      requesterRole: "BUYER",
      requesterName: "Aarav",
      contact: "aarav@telegram",
      itemName: "Karambit | Doppler Phase 2",
      estimatedValueInr: 125000,
      notes: "Need representative-assisted session.",
    });

    updateHighValueConsultationRequest(request.id, {
      status: "ACCEPTED",
      adminNote: "Both SteamIDs, asset custody scope, payment route, release sequence, cancellation rules, and fee were reviewed.",
      representativeName: "SkinSherpa Ops",
      serviceFeeInr: 999,
      representativeChecklist: representativeEscrowSopChecklist.map((item) => item.id),
    });

    const session = getDemoStore().representativeTradeSessions.find((candidate) => candidate.consultationRequestId === request.id);
    const alert = getDemoStore().operationalAlerts.find((candidate) => candidate.entityId === session?.id);
    expect(session?.representativeName).toBe("SkinSherpa Ops");
    expect(alert).toMatchObject({
      audience: "REPRESENTATIVE",
      severity: "ACTION",
      status: "OPEN",
      title: "Representative session opened",
    });
    expect(session?.completedSteps).toEqual(
      expect.arrayContaining(representativeTradeSessionSteps.filter((step) => step.id !== "fee_acknowledged" && step.id !== "evidence_folder_ready").map((step) => step.id)),
    );
  });
});
