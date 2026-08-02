import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Briefcase, Building2, Gamepad2 } from 'lucide-react';
import { WORK_DATA } from '../data/work';
import { SectionHeader } from './ui';

const getCardVisuals = (id: string) => {
  switch (id) {
    case 'bankkaro': return { Icon: Building2, accent: 'text-blue-600 dark:text-blue-400', accentBar: 'bg-blue-500', tag: 'Consumer fintech / platform', period: 'Jun 2024 - now' };
    case 'fanclash': return { Icon: Gamepad2, accent: 'text-violet-600 dark:text-violet-400', accentBar: 'bg-violet-500', tag: 'Live gaming / retention', period: 'Jul 2022 - Aug 2023' };
    default: return { Icon: Briefcase, accent: 'text-zinc-600 dark:text-zinc-400', accentBar: 'bg-zinc-500', tag: 'Selected work', period: '' };
  }
};

export const SelectedWorkSection = () => (
  <section id="work" className="py-16 md:py-24 bg-white dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 transition-colors relative">
    <div className="max-w-6xl mx-auto px-6 relative z-10">
      <div className="max-w-3xl">
        <SectionHeader
          icon={Briefcase}
          title="Selected Work"
          eyebrow="01 / Work"
        />
      </div>

      <div className="space-y-5">
        {WORK_DATA.map((cs, index) => {
          const { Icon, accent, accentBar, tag, period } = getCardVisuals(cs.id || '');
          return (
            <motion.article
              key={cs.id}
              className="group relative grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-0 border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 overflow-hidden transition-colors hover:border-zinc-300 dark:hover:border-zinc-700"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.42, delay: index * 0.04, ease: 'easeOut' }}
            >
              <span className={`absolute left-0 top-0 h-1 w-full lg:h-full lg:w-1 ${accentBar}`} />
              <div className="flex flex-col border-b border-zinc-200 bg-zinc-50 p-5 transition-colors duration-300 group-hover:bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-900/50 dark:group-hover:bg-zinc-900/80 lg:border-b-0 lg:border-r lg:p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400 dark:text-zinc-500">
                    <span className="mr-2 font-mono">{String(index + 1).padStart(2, '0')}</span>
                    {tag}
                  </p>
                  <Icon className={`h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5 ${accent}`} />
                </div>
                <h3 className="text-2xl font-bold font-serif text-zinc-950 dark:text-zinc-50 leading-tight">{cs.title}</h3>
                {cs.links && cs.links.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {cs.links.map((link) => (
                      <a key={link.label} href={link.href} target="_blank" rel="noreferrer" aria-label={`Open ${link.label}`} className="group/link inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white">
                        {link.label} <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" />
                      </a>
                    ))}
                  </div>
                )}
                {period && (
                  <p className="mt-auto hidden border-t border-zinc-200 pt-5 font-mono text-[10px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500 lg:block">
                    {period}
                  </p>
                )}
              </div>

              <div className="p-5 lg:p-7">
                <p className="text-sm sm:text-base leading-relaxed text-zinc-700 dark:text-zinc-300 max-w-2xl">
                  {cs.rootProblem}
                </p>
                <div className="mt-5 lg:mt-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500 mb-3">What I built</p>
                    <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
                      {cs.built?.map((item) => (
                        <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                          <span className="mt-2 h-1 w-1 rounded-full bg-zinc-400 dark:bg-zinc-600 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-5 border-t border-zinc-200 pt-4 text-sm leading-relaxed font-medium text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500">Result: </span>
                    {cs.whyItMattered}
                  </p>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  </section>
);
