import React from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Github, Lock, Terminal } from 'lucide-react';
import { DEMOS_DATA } from '../data/demos';
import { SITE_DATA } from '../data/site';

export const EngineeringDemos = () => {
  return (
    <section id="demos" className="py-16 md:py-24 bg-zinc-950 text-white transition-colors">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6 lg:gap-16 mb-10 md:mb-14"
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div>
            <div className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500">
              <span>04 / Projects</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="flex items-center gap-3">
              <Terminal className="w-5 h-5 text-zinc-400" />
              <h2 className="text-4xl md:text-5xl font-bold font-serif">Recent builds</h2>
            </div>
          </div>
          <div className="lg:pt-12">
            <p className="text-zinc-400 text-base md:text-lg leading-relaxed mb-5">
              A live product and two personal builds.
            </p>
            <a
              href={SITE_DATA.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-3 border border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30 text-white px-5 py-3 rounded-lg font-bold transition-colors text-sm"
            >
              <Github className="w-4 h-4" /> See public repositories
            </a>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10">
          {DEMOS_DATA.map((project) => (
            <article key={project.title} className="group flex flex-col bg-zinc-950 transition-colors duration-300 hover:bg-zinc-900/70 hover:shadow-[0_0_0_1px_rgba(129,140,248,0.12)]">
              <div className="relative aspect-[16/9] overflow-hidden border-b border-white/10 bg-zinc-900">
                <img
                  src={project.imageUrl}
                  alt={project.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
                <span className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" aria-hidden="true" />
              </div>

              <div className="p-5 md:p-6 flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
                    {project.artifactType}
                  </span>
                  <span className="flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                    {project.output === 'Live' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />}
                    {project.output}
                  </span>
                </div>

                <h3 className="text-xl font-bold font-serif text-zinc-50 mb-2">{project.title}</h3>
                <p className="mb-4 text-xs text-zinc-500">{project.subtitle}</p>
                <p className="text-sm text-zinc-400 leading-relaxed mb-7">{project.description}</p>

                <div className="mt-auto border-t border-white/10 pt-4">
                  {project.repoUrl && project.cta ? (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${project.cta}: ${project.title}`}
                      className="group/link inline-flex items-center gap-2 text-sm font-bold text-zinc-200 transition-colors hover:text-white"
                    >
                      {project.cta} <ExternalLink className="h-4 w-4 transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-zinc-500">
                      <Lock className="h-4 w-4" aria-hidden="true" /> Private repository
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
