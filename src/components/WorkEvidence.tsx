import { ArrowRight } from "lucide-react";
import { ImagePreview } from "./ImagePreview";

export function WorkEvidence({
  id,
  eager = false,
}: {
  id: string;
  eager?: boolean;
}) {
  if (id === "bankkaro")
    return (
      <figure className="product-evidence">
        <div className="evidence-caption">
          <span className="live-indicator" />
          great.cards<span>Beat My Card</span>
        </div>
        <ImagePreview
          src="/assets/great-cards-product.png"
          alt="The great.cards card-selection product, showing bank filters, search, and credit-card options"
          eager={eager}
        />
      </figure>
    );

  return (
    <figure
      className="fanclash-evidence"
      aria-label="FanClash outcomes: daily active users increased from 3,000 to over 40,000 in six months, and month-on-month retention increased from 25 to 40 percent."
    >
      <div className="evidence-caption">
        <span className="fanclash-mark" aria-hidden="true">
          F
        </span>
        FanClash<span>2022 - 2023</span>
      </div>
      <div className="comparison-chart">
        <div className="chart-heading">
          <p>Daily active users</p>
          <span>In six months</span>
        </div>
        <div className="comparison-row">
          <span>Before</span>
          <div className="bar-track">
            <div className="chart-bar before" style={{ width: "7.5%" }} />
          </div>
          <strong>3K</strong>
        </div>
        <div className="comparison-row">
          <span>After</span>
          <div className="bar-track">
            <div className="chart-bar after" />
          </div>
          <strong>40K+</strong>
        </div>
        <div className="retention-proof">
          <span>Month-on-month retention</span>
          <div>
            <strong>25%</strong>
            <ArrowRight size={20} aria-hidden="true" />
            <strong>40%</strong>
          </div>
        </div>
      </div>
      <figcaption>Product and analytics / 12-person team</figcaption>
    </figure>
  );
}
