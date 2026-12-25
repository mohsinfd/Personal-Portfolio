import { ArrowDown, ArrowUpRight, Download } from "lucide-react";
import { SITE_DATA } from "../data/site";

export const Hero = () => (
  <section id="top" className="hero page-width">
    <div className="hero-content">
      <div className="hero-topline">
        <span>Product leader</span>
        <span>India</span>
      </div>
      <h1>
        Mohsin Dingankar<span className="name-period">.</span>
      </h1>
      <div className="hero-introduction">
        <p className="hero-lead">
          I lead product at{" "}
          <a href="https://bankkaro.com" target="_blank" rel="noreferrer">
            BankKaro
          </a>{" "}
          and{" "}
          <a href="https://great.cards" target="_blank" rel="noreferrer">
            great.cards
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          .
        </p>
        <p className="hero-context">
          Previously Head of Product at FanClash and co-founder of
          HotelsAroundYou. I work on financial products, APIs, and
          recommendations. I still build things myself.
        </p>
      </div>
      <div className="hero-actions">
        <a href="#work" className="button-primary">
          Selected work <ArrowDown size={16} aria-hidden="true" />
        </a>
        <a href={SITE_DATA.cv} className="text-link">
          <Download size={16} aria-hidden="true" /> Resume{" "}
          <span className="file-label">PDF</span>
        </a>
      </div>
    </div>
  </section>
);
