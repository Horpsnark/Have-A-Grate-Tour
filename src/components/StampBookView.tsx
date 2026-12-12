import React from 'react';
import { Stamp } from '../types/game';

interface StampBookViewProps {
  stamps: Stamp[];
}

export const StampBookView: React.FC<StampBookViewProps> = ({ stamps }) => {
  if (!stamps.length) {
    return (
      <section className="rounded-2xl border border-[#35234A] bg-[#1C1226] p-6">
        <h2 className="font-display text-xl font-bold text-[#F8F4FC]">Stamp Book</h2>
        <p className="mt-2 text-sm text-[#C4B5D6]">
          Empty so far. Get inside a show to earn your first ticket stub stamp. Every 5th stamp grants bonus vibes, and every 10th earns a free future ticket.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#35234A] bg-[#1C1226] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-[#F8F4FC]">
          Stamp Book · <span className="font-mono-num text-[#F59E0B]">{stamps.length}</span>
        </h2>
        <span className="text-xs text-[#C4B5D6]">One stamp per show attended · Tap any stop for its setlist</span>
      </div>

      <div className="mt-4 divide-y divide-[#35234A]">
        {stamps
          .slice()
          .reverse()
          .map((s) => (
            <details key={`${s.i}-${s.y}`} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-1 text-sm font-medium text-[#F8F4FC] hover:text-[#F59E0B]">
                <span>
                  <span className="font-mono-num text-[#F59E0B]">{s.y}</span>
                  <span className="mx-2 text-[#6F5A8C]">·</span>
                  <span>{s.v}</span>
                  {s.real && <span className="ml-2 text-xs text-[#10B981]">Real setlist</span>}
                </span>
                <span className="font-mono-num shrink-0 text-xs text-[#C4B5D6]">
                  {s.all.length} songs · {s.nw.length} new
                </span>
              </summary>
              {s.d && <p className="mt-1 text-xs text-[#C4B5D6]">{s.d}</p>}
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-relaxed">
                {s.all.map((song, idx) => {
                  const isNew = s.nw.includes(song);
                  return (
                    <span
                      key={`${song}-${idx}`}
                      className={isNew ? 'font-semibold text-[#10B981]' : 'text-[#C4B5D6]'}
                    >
                      {isNew ? `★ ${song}` : song}
                    </span>
                  );
                })}
              </div>
            </details>
          ))}
      </div>
    </section>
  );
};
