import { ArrowUpRight } from "lucide-react";
import { SITE_DATA } from "../data/site";
import { EARLIER_WORK } from "../data/experience";

export const ExperienceTimeline = () => (
  <section id="background" className="background-section section-band">
    <div className="page-width">
      <span id="experience" className="anchor-target" />
      <div className="section-heading">
        <h2>Before that</h2>
        <span>02 / Background</span>
      </div>
      <div className="background-grid">
        <div>
          <div className="chapter-label">
            <span>2016 - 2022</span>
            <h3>Product management</h3>
          </div>
          <dl className="earlier-work">
            {EARLIER_WORK.map((item) => (
              <div key={item.company}>
                <dt>{item.company}</dt>
                <dd>{item.work}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="founder-chapter">
          <div className="chapter-label">
            <span>2013 - 2016</span>
            <h3>Co-founder &amp; CPO</h3>
          </div>
          <h4>HotelsAroundYou</h4>
          <p>
            A seed-funded, last-minute hotel platform. I worked across product,
            supply, commercial decisions, and post-sales operations.
          </p>
          <p className="founder-proof">
            We grew the supply network to <strong>200+ hotels</strong> across
            Western India.
          </p>
          <a
            href={SITE_DATA.linkedin}
            className="text-link"
            target="_blank"
            rel="noreferrer"
          >
            Full experience on LinkedIn
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="education-line">
        <span>Education</span>
        <p>
          M.A. International Relations, UC San Diego{" "}
          <span aria-hidden="true">/</span> B.E. Electronics Engineering,
          University of Mumbai
        </p>
      </div>
    </div>
  </section>
);
