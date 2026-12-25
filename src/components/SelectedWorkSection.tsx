import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { WORK_DATA } from "../data/work";
import { WorkEvidence } from "./WorkEvidence";

export const SelectedWorkSection = () => (
  <section id="work" className="work-section page-width">
    <div className="section-heading">
      <h2>Selected work</h2>
      <span>01 / Product leadership</span>
    </div>
    {WORK_DATA.map((work, index) => (
      <article key={work.id} className={`work-story work-story-${work.id}`}>
        <div className="work-visual">
          <WorkEvidence id={work.id} eager={index === 0} />
        </div>
        <div className="work-copy">
          <div className="work-meta">
            <span>{work.category}</span>
            <span>{work.period}</span>
          </div>
          <h3>{work.company}</h3>
          <p className="work-headline">{work.headline}</p>
          <p className="work-summary">{work.summary}</p>
          <p className="work-proof">{work.proof}</p>
          <div className="work-links">
            <Link to={`/work/${work.id}`} className="text-link">
              Read the work <ArrowRight size={16} aria-hidden="true" />
              <span className="sr-only"> at {work.company}</span>
            </Link>
            {work.links[0] && (
              <a
                className="quiet-link"
                href={work.links[0].href}
                target="_blank"
                rel="noreferrer"
              >
                {work.links[0].label}
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </article>
    ))}
  </section>
);
