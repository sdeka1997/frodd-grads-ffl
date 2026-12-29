import type { PlayedGame, GameSide, Bye, PendingGame } from '@/utils/medianScoring';

/* A bracket laid out as one column per week; works for any year's format */
export default function BracketView({ games, byes, finalMark, showSeeds = true }: {
  showSeeds?: boolean;
  games: (PlayedGame | PendingGame)[];
  byes: Bye[];
  /** Emoji shown next to this manager in the last week's games (champion or Sacko) */
  finalMark?: { manager: string; emoji: string };
}) {
  const weeks = [...new Set([...games.map(g => g.week), ...byes.map(b => b.week)])].sort((a, b) => a - b);
  const lastWeek = weeks[weeks.length - 1];

  const side = (g: PlayedGame | PendingGame, s: GameSide | PendingGame['a']) => {
    const won = s.manager === g.winner;
    return (
      <div className={`flex items-center justify-between gap-2 px-3 py-1.5 ${won || g.winner === null ? 'text-slate-100' : 'text-slate-500'}`}>
        <span className="flex items-center gap-2 min-w-0">
          {showSeeds && <span className="w-4 shrink-0 text-right text-xs text-slate-500 tabular-nums" aria-label={`Seed ${s.seed}`}>{s.seed}</span>}
          <span className={`truncate ${won ? 'font-semibold' : ''}`}>{s.manager}</span>
          {g.week === lastWeek && finalMark?.manager === s.manager && <span>{finalMark.emoji}</span>}
        </span>
        <span className={`tabular-nums text-sm ${won ? 'font-semibold' : ''}`}>{s.points?.toFixed(2) ?? '—'}</span>
      </div>
    );
  };

  return (
    <div className="overflow-x-auto -mx-6 px-6 md:mx-0 md:px-0">
      <div className="flex gap-3 min-w-max">
        {weeks.map(week => {
          const weekByes = byes.filter(b => b.week === week).sort((a, b) => a.seed - b.seed);
          return (
            <div key={week} className="w-48 flex flex-col">
              <div className="text-xs font-semibold text-slate-500 text-center mb-3">Week {week}</div>
              {weekByes.length > 0 && (
                <div className="mb-3 rounded-lg border border-dashed border-slate-700 px-3 py-2 text-xs text-slate-400">
                  <span className="uppercase tracking-wide text-[11px] text-slate-500">Bye</span>
                  {weekByes.map(b => (
                    <div key={b.manager} className="flex items-center gap-2 mt-1">
                      {showSeeds && <span className="w-4 text-right text-slate-500 tabular-nums" aria-label={`Seed ${b.seed}`}>{b.seed}</span>}
                      <span className="text-slate-300">{b.manager}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex-1 flex flex-col justify-around gap-3">
                {games.filter(g => g.week === week).map((g, i) => {
                  const [top, bottom] = [g.a, g.b].sort((a, b) => a.seed - b.seed);
                  return (
                    <div key={i} className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden text-sm">
                      <div className="px-3 pt-2 pb-0.5 text-[11px] uppercase tracking-wide text-slate-500 truncate">{g.round}{g.winner === null && ' · Pending'}</div>
                      {side(g, top)}
                      <div className="border-t border-slate-800/60" />
                      {side(g, bottom)}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
