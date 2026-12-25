import { describe, expect, it } from "vitest";
import { selectSkinportPrice } from "../src/lib/prices";

describe("Skinport quote selection", () => {
  it("uses a robust estimate instead of an extreme one-listing floor", () => {
    expect(
      selectSkinportPrice({
        min_price: 407.52,
        suggested_price: 1.85,
        median_price: 407.52,
        mean_price: 407.52,
        quantity: 1,
      }),
    ).toBe(1.85);
  });

  it("does not let a reasonable-looking one-listing floor override broader estimates", () => {
    expect(
      selectSkinportPrice({
        min_price: 0.19,
        suggested_price: 0.25,
        median_price: 0.26,
        mean_price: 0.27,
        quantity: 1,
      }),
    ).toBe(0.19);
  });

  it("keeps the listed floor for liquid markets", () => {
    expect(
      selectSkinportPrice({
        min_price: 10,
        suggested_price: 12,
        median_price: 13,
        mean_price: 14,
        quantity: 25,
      }),
    ).toBe(10);
  });
});
