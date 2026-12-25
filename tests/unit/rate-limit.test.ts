import { describe, expect, it } from "vitest";
import { checkRateLimit } from "../../src/lib/security/rate-limit";

describe("rate limit helper", () => {
  it("blocks requests over the window limit", () => {
    const key = `test:${Date.now()}:limit`;

    expect(checkRateLimit(key, { limit: 2, windowMs: 60_000 }).ok).toBe(true);
    expect(checkRateLimit(key, { limit: 2, windowMs: 60_000 }).ok).toBe(true);

    const blocked = checkRateLimit(key, { limit: 2, windowMs: 60_000 });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
