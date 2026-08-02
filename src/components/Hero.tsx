import React from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Download } from 'lucide-react';
import { SITE_DATA } from '../data/site';

export const Hero = () => (
  <section id="top" className="pt-24 pb-14 sm:pt-28 sm:pb-20 px-5 sm:px-6 bg-zinc-50 dark:bg-zinc-950 transition-colors">
    <div className="max-w-6xl mx-auto">
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)] gap-12 lg:gap-16 items-start">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <p className="mb-5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.24em] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {SITE_DATA.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-serif leading-[1.02] lg:leading-[0.98] mb-5 sm:mb-7 text-zinc-950 dark:text-zinc-50">
            {SITE_DATA.heroHeadline}
          </h1>
          <p className="text-base sm:text-lg lg:text-xl text-zinc-600 dark:text-zinc-400 mb-7 sm:mb-10 leading-relaxed max-w-3xl">
            {SITE_DATA.philosophy}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 mb-7 sm:mb-10 overflow-hidden rounded-lg border border-zinc-200 bg-white divide-y sm:divide-x sm:divide-y-0 divide-zinc-200 dark:border-zinc-800 dark:bg-zinc-900/50 dark:divide-zinc-800">
            {SITE_DATA.proofStrip.map((proof) => (
              <div
                key={proof.title}
                className="grid grid-cols-[0.9fr_1.1fr] gap-4 p-4 sm:block sm:p-5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <p className="text-xs sm:text-sm font-semibold leading-relaxed text-zinc-950 dark:text-zinc-50 sm:mb-2">
                  {proof.title}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {proof.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            <a href="#work" className="inline-flex items-center gap-2 bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 px-6 py-3 rounded-lg font-medium transition-colors hover:bg-zinc-800 dark:hover:bg-white shadow-sm">
              <Briefcase className="w-4 h-4" /> View Selected Work
            </a>
            <a href={SITE_DATA.cv} className="inline-flex items-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 px-6 py-3 rounded-lg font-medium transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800">
              <Download className="w-4 h-4" /> Download Resume
            </a>
          </div>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="quiet-pulse hidden lg:block w-full overflow-hidden bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-sm"
        >
          <div className="bg-zinc-50 dark:bg-zinc-950/70 border-b border-zinc-200 dark:border-zinc-800 p-3">
            <img
              src="/assets/hero-systems-map.svg"
              alt="Diagram of Mohsin Dingankar's product leadership system connecting user signals, product logic, partner APIs, and launch proof"
              className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white"
              loading="eager"
            />
          </div>
          <div className="px-6 py-5 border-b border-zinc-200 dark:border-zinc-800">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-zinc-400 dark:text-zinc-500 mb-2">Now</p>
            <h2 className="text-xl font-bold font-serif text-zinc-950 dark:text-zinc-50 mb-2">BankKaro + great.cards</h2>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              Cards, loans, recommendations, partner APIs, and whitelabel launches.
            </p>
          </div>
          <p className="px-6 py-5 text-sm font-serif italic text-zinc-600 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800">
            "{SITE_DATA.microLine}"
          </p>
        </motion.aside>
      </div>
    </div>
  </section>
);
