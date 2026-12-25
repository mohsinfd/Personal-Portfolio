import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ListingsError from "@/app/listings/error";
import ListingsLoading from "@/app/listings/loading";

describe("marketplace route states", () => {
  it("renders an accessible loading state", () => {
    const markup = renderToStaticMarkup(<ListingsLoading />);

    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-label="Loading verified marketplace"');
  });

  it("renders a retryable error without implying shortlist mutation", () => {
    const markup = renderToStaticMarkup(<ListingsError error={new Error("test")} reset={vi.fn()} />);

    expect(markup).toContain("Marketplace unavailable");
    expect(markup).toContain("Your shortlist has not been changed.");
    expect(markup).toContain("Retry");
  });
});
