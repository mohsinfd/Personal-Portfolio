import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { WORK_DATA } from "../data/work";
import { WorkEvidence } from "./WorkEvidence";
import { MissingPage } from "./MissingPage";

export function WorkPage() {
  const { id } = useParams();
  const work = WORK_DATA.find((item) => item.id === id);
  if (!work) return <MissingPage />;
  const next = WORK_DATA.find((item) => item.id !== id)!;

  return (
    <article className={`case-page case-${work.id}`}>
      <header className="case-header page-width">
        <Link className="quiet-link" to="/#work">
          <ArrowLeft size={16} aria-hidden="true" />
          Selected work
        </Link>
        <div className="case-category">
          <span>{work.category}</span>
          <span>{work.period}</span>
        </div>
        <p className="case-company">{work.company}</p>
        <h1>{work.headline}</h1>
        <p className="case-intro">{work.summary}</p>
        <div className="case-role">
          <span>My role</span>
          <strong>{work.role}</strong>
        </div>
      </header>
      <div className="case-evidence page-width">
        <WorkEvidence id={work.id} eager />
      </div>
      <div className="case-body page-width">
        <section className="case-chapter">
          <h2>The problem</h2>
          <p>{work.context}</p>
        </section>
        <section className="case-chapter">
          <h2>My part</h2>
          <p>{work.scope}</p>
        </section>
        <section className="case-chapter">
          <h2>The decisions</h2>
          <div className="case-decisions">
            {work.decisions.map((decision, index) => (
              <div key={decision.title}>
                <span className="decision-number">0{index + 1}</span>
                <div>
                  <h3>{decision.title}</h3>
                  <p>{decision.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="case-chapter">
          <h2>What changed</h2>
          <div>
            <dl className="case-outcomes">
              {work.outcomes.map((outcome) => (
                <div key={outcome.value}>
                  <dt>{outcome.value}</dt>
                  <dd>
                    <strong>{outcome.label}</strong>
                    <span>{outcome.detail}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p>{work.conclusion}</p>
          </div>
        </section>
        {work.links.length > 0 && (
          <div className="case-external-links">
            {work.links.map((link) => (
              <a
                key={link.href}
                className="text-link"
                href={link.href}
                target="_blank"
                rel="noreferrer"
              >
                {link.label}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="next-case page-width">
        <span>Next / {next.company}</span>
        <Link to={`/work/${next.id}`}>
          {next.headline}
          <ArrowRight size={24} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
