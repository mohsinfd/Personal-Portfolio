import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gamepad2 } from 'lucide-react';
import { PERSONAL_DATA, CS_SKINS_DATA } from '../data/personal';

export const CS2Collection = () => {
  const featuredSkins = CS_SKINS_DATA.slice(0, 3);

  return (
    <section id="personal" className="py-16 md:py-20 bg-zinc-950 text-zinc-50 border-t border-zinc-900">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500">
          <span>05 / Personal</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.9fr] gap-10 lg:gap-16 border-y border-zinc-800 py-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500 mb-3">Outside work</p>
            <h2 className="text-3xl font-serif font-bold mb-4">A little more personal</h2>
            <p className="text-base text-zinc-300 leading-relaxed max-w-xl">{PERSONAL_DATA.bio}</p>
          </div>

          <div className="lg:border-l lg:border-zinc-800 lg:pl-12">
            <div className="flex items-center gap-3 mb-4">
              <Gamepad2 className="w-5 h-5 text-zinc-500" />
              <h3 className="text-xl font-serif font-bold">CS2 collection</h3>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed mb-6">{PERSONAL_DATA.csSkinsDescription}</p>
            <div className="flex items-center gap-4">
              <div className="flex -space-x-3">
                {featuredSkins.map((skin) => (
                  <img
                    key={skin.id}
                    src={skin.imageUrl}
                    alt={skin.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="h-14 w-14 rounded-lg border border-zinc-800 bg-zinc-950 object-contain p-1 shadow-sm"
                  />
                ))}
              </div>
              <Link to="/cs2-collection" className="inline-flex items-center gap-2 text-sm font-bold text-zinc-200 hover:text-white transition-colors">
                View collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
