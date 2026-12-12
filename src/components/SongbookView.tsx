import React, { useMemo, useState } from 'react';
import { SONGS } from '../data/tourData';

interface SongbookViewProps {
  heard: Record<string, 1>;
}

type SongFilter = 'all' | 'heard' | 'unheard' | 'rare';

export const SongbookView: React.FC<SongbookViewProps> = ({ heard }) => {
  const [filter, setFilter] = useState<SongFilter>('all');
  const [query, setQuery] = useState('');

  const heardCount = Object.keys(heard).length;
  const pct = Math.round((heardCount / SONGS.length) * 100);

  const visibleSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SONGS.filter((song) => {
      const isHeard = Boolean(heard[song.n]);
      if (filter === 'heard' && !isHeard) return false;
      if (filter === 'unheard' && isHeard) return false;
      if (filter === 'rare' && song.t !== 3) return false;
      if (q && isHeard && !song.n.toLowerCase().includes(q)) return false;
      if (q && !isHeard) return false;
      return true;
    });
  }, [heard, filter, query]);

  return (
    <section className="rounded-2xl border border-[#35234A] bg-[#1C1226] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-[#F8F4FC]">
          Songbook · <span className="font-mono-num text-[#10B981]">{heardCount}</span>
          <span className="font-mono-num text-[#C4B5D6]">/{SONGS.length}</span>
          {heardCount >= SONGS.length ? ' 🏆 Complete' : ''}
        </h2>
        <span className="font-mono-num text-xs text-[#C4B5D6]">{pct}% heard</span>
      </div>

      <p className="mt-1 text-sm text-[#C4B5D6]">
        Second goal: hear every original and cover on the road. Rare songs (★) show up more often when your vibes are high.
      </p>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#2E1E42]">
        <div
          className="h-full bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#10B981] transition-all duration-300"
          style={{ width: `${(heardCount / SONGS.length) * 100}%` }}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#35234A] bg-[#140C1C] p-1">
          {(
            [
              ['all', 'All'],
              ['heard', 'Heard'],
              ['unheard', 'Unheard'],
              ['rare', 'Rare (★)'],
            ] as [SongFilter, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === val
                  ? 'bg-[#2E1E42] text-[#F8F4FC]'
                  : 'text-[#C4B5D6] hover:text-[#F8F4FC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search heard songs..."
          className="h-9 w-full rounded-lg border border-[#35234A] bg-[#140C1C] px-3 text-sm text-[#F8F4FC] placeholder-[#7C6899] focus:border-[#F59E0B] focus:outline-none sm:w-56"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2 md:grid-cols-3">
        {visibleSongs.map((song) => {
          const isHeard = Boolean(heard[song.n]);
          return (
            <div
              key={song.n}
              className={`flex items-center justify-between border-b border-[#291B3A] py-1 text-xs ${
                isHeard ? 'font-medium text-[#10B981]' : 'text-[#7C6899]'
              }`}
            >
              <span className="truncate">
                {song.t === 3 ? '★ ' : ''}
                {isHeard ? song.n : '???'}
              </span>
              <span className="font-mono-num ml-2 shrink-0 text-[11px] opacity-75">
                {isHeard ? song.y : ''}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
