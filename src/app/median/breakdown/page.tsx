import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ListOrdered } from 'lucide-react';
import { get2026MedianStandings, getAllMedianWhatIfs } from '@/utils/medianScoring';

export const metadata: Metadata = {
  title: 'Frodd FFL | Single-Season Breakdown Records',
  description: 'The best single-season all-play records in Frodd FFL history.',
};

export default function BreakdownRecordsPage() {
  const seasons = [...getAllMedianWhatIfs(), get2026MedianStandings()];
  const rows = seasons.flatMap(season => season.breakdown.map(row => ({ ...row, year: season.year })));
  const winPercentage = (row: typeof rows[number]) => (row.wins + row.ties / 2) / (row.wins + row.losses + row.ties);
  rows.sort((a, b) => winPercentage(b) - winPercentage(a) || b.pf - a.pf || a.manager.localeCompare(b.manager));

  return (
    <div className="space-y-6 md:space-y-10">
      <header className="border-b border-slate-800 pb-8">
        <Link href="/median" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-emerald-400 transition-colors mb-3"><ArrowLeft className="w-4 h-4" />What If</Link>
        <h1 className="text-3xl md:text-4xl font-extrabold flex items-center gap-3"><ListOrdered className="w-8 h-8 md:w-10 md:h-10 text-blue-400" />Single-Season Breakdown Records</h1>
        <p className="mt-4 text-sm md:text-base text-slate-400">Every team plays every other team each regular-season week. Seasons are ranked by win percentage, with ties counting as half a win.</p>
      </header>
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 md:p-8">
        <div className="overflow-x-auto -mx-6 px-6 md:mx-0 md:px-0">
          <table className="w-full text-sm min-w-[430px]">
            <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-800"><th className="py-2 pr-3 font-medium">Rank</th><th className="py-2 pr-3 font-medium">Manager</th><th className="py-2 pr-3 font-medium">Season</th><th className="py-2 pr-3 font-medium text-right">Record</th><th className="py-2 font-medium text-right">Win %</th></tr></thead>
            <tbody>{rows.map((row, i) => <tr key={`${row.year}-${row.manager}`} className="border-b border-slate-800/60"><td className="py-2.5 pr-3 font-bold tabular-nums">{i + 1}</td><td className="py-2.5 pr-3 font-medium">{row.manager}</td><td className="py-2.5 pr-3"><Link href={`/median/${row.year}`} className="text-emerald-400 hover:underline">{row.year}</Link></td><td className="py-2.5 pr-3 text-right tabular-nums">{row.wins}-{row.losses}{row.ties ? `-${row.ties}` : ''}</td><td className="py-2.5 text-right tabular-nums font-semibold">{(winPercentage(row) * 100).toFixed(1)}%</td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">Equal win percentages are ordered by total points scored.</p>
      </section>
    </div>
  );
}
