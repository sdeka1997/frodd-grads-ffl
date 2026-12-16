'use client';

import { useState } from 'react';
import Link from 'next/link';

export interface BreakdownRecord {
  manager: string;
  year: string;
  wins: number;
  losses: number;
  ties: number;
  champion: boolean;
}

export default function BreakdownRecordsTable({ rows }: { rows: BreakdownRecord[] }) {
  const [onePerSeason, setOnePerSeason] = useState(false);
  const seen = new Set<string>();
  const visible = rows.map((row, index) => ({ ...row, rank: index + 1 })).filter(row => {
    if (!onePerSeason) return true;
    if (seen.has(row.year)) return false;
    seen.add(row.year);
    return true;
  });

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 md:p-8">
      <label className="inline-flex items-center gap-2 mb-5 text-sm text-slate-300 cursor-pointer">
        <input type="checkbox" checked={onePerSeason} onChange={event => setOnePerSeason(event.target.checked)} className="accent-emerald-500" />
        Show only the best team from each season
      </label>
      <div className="overflow-x-auto -mx-6 px-6 md:mx-0 md:px-0">
        <table className="w-full text-sm min-w-[430px]">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-800"><th className="py-2 pr-3 font-medium">Rank</th><th className="py-2 pr-3 font-medium">Manager</th><th className="py-2 pr-3 font-medium">Season</th><th className="py-2 pr-3 font-medium text-right">Record</th><th className="py-2 font-medium text-right">Win %</th></tr></thead>
          <tbody>{visible.map(row => <tr key={`${row.year}-${row.manager}`} className="border-b border-slate-800/60"><td className="py-2.5 pr-3 font-bold tabular-nums">{row.rank}</td><td className="py-2.5 pr-3 font-medium">{row.manager}{row.champion && <span className="ml-1.5" role="img" aria-label="Season champion">🏆</span>}</td><td className="py-2.5 pr-3"><Link href={`/median/${row.year}`} className="text-emerald-400 hover:underline">{row.year}</Link></td><td className="py-2.5 pr-3 text-right tabular-nums">{row.wins}-{row.losses}{row.ties ? `-${row.ties}` : ''}</td><td className="py-2.5 text-right tabular-nums font-semibold">{(((row.wins + row.ties / 2) / (row.wins + row.losses + row.ties)) * 100).toFixed(1)}%</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">🏆 Season champion. Equal win percentages are ordered by total points scored. Ranks refer to the full leaderboard.</p>
    </section>
  );
}
