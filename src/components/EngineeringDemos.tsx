import { ArrowUpRight, Github } from "lucide-react";
import { DEMOS_DATA } from "../data/demos";
import { SITE_DATA } from "../data/site";
import { ImagePreview } from "./ImagePreview";
import { CS2Collection } from "./CS2Collection";

export const EngineeringDemos = () => (
  <section id="elsewhere" className="elsewhere-section page-width">
    <span id="demos" className="anchor-target" />
    <div className="section-heading">
      <h2>Personal projects</h2>
      <span>03 / Elsewhere</span>
    </div>
    <div className="personal-projects">
      {DEMOS_DATA.map((project) => (
        <article key={project.title} className="personal-project">
          <ImagePreview src={project.imageUrl} alt={project.imageAlt} />
          <div className="project-meta">
            <span>{project.subtitle}</span>
            <span>{project.output}</span>
          </div>
          <h3>{project.title}</h3>
          <p>{project.description}</p>
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              {project.cta}
              <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only"> for {project.title}</span>
            </a>
          )}
        </article>
      ))}
    </div>
    <div className="github-row">
      <a
        href={SITE_DATA.github}
        className="quiet-link"
        target="_blank"
        rel="noreferrer"
      >
        <Github size={16} aria-hidden="true" /> More on GitHub
        <ArrowUpRight size={15} aria-hidden="true" />
      </a>
    </div>
    <CS2Collection />
  </section>
);
