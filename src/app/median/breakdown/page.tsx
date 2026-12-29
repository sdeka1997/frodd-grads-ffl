import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ListOrdered } from 'lucide-react';
import { get2026MedianStandings, getAllMedianWhatIfs } from '@/utils/medianScoring';
import BreakdownRecordsTable from '@/components/BreakdownRecordsTable';

export const metadata: Metadata = {
  title: 'Frodd FFL | Single-Season Breakdown Records',
  description: 'The best single-season all-play records in Frodd FFL history.',
};

export default function BreakdownRecordsPage() {
  const seasons = [...getAllMedianWhatIfs(), get2026MedianStandings()];
  const rows = seasons.flatMap(season => season.breakdown.map(row => ({
    ...row,
    year: season.year,
    champion: 'realChampion' in season && season.realChampion === row.manager,
  })));
  const winPercentage = (row: typeof rows[number]) => (row.wins + row.ties / 2) / (row.wins + row.losses + row.ties);
  rows.sort((a, b) => winPercentage(b) - winPercentage(a) || b.pf - a.pf || a.manager.localeCompare(b.manager));

  return (
    <div className="space-y-6 md:space-y-10">
      <header className="border-b border-slate-800 pb-8">
        <Link href="/median" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-emerald-400 transition-colors mb-3"><ArrowLeft className="w-4 h-4" />What If</Link>
        <h1 className="text-3xl md:text-4xl font-extrabold flex items-center gap-3"><ListOrdered className="w-8 h-8 md:w-10 md:h-10 text-blue-400" />Single-Season Breakdown Records</h1>
        <p className="mt-4 text-sm md:text-base text-slate-400">Every team plays every other team each regular-season week. Seasons are ranked by win percentage, with ties counting as half a win.</p>
      </header>
      <BreakdownRecordsTable rows={rows} />
    </div>
  );
}
