import Link from 'next/link';
import { Trophy, Skull } from 'lucide-react';
import BracketView from './BracketView';
import { SectionHeader } from './MedianShared';
import { getSeasonHistory } from '@/utils/seasonHistory';
import { isInProgress, loadMatchups } from '@/utils/seasons';
import type { SeasonTeam } from '@/utils/dataProcessing';

export default function SeasonPostseason({ year, teams }: { year: string; teams: SeasonTeam[] }) {
  const live = isInProgress(year);
  const history = getSeasonHistory(loadMatchups(year), teams, live);
  const roundRobin = history.sackoTable.length > 0;
  return <>
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 md:p-8">
      <SectionHeader icon={Trophy} iconClass="text-yellow-400" title={`${year} Outcome`} />
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ['Champion', history.champion, Trophy, 'text-yellow-400'],
          ['Sacko', history.sacko, Skull, 'text-red-400'],
        ] as const).map(([label, manager, Icon, color]) => <div key={label} className="rounded-lg border border-slate-800 bg-slate-950/60 p-5">
          <div className={`flex items-center gap-2 text-sm ${color}`}><Icon className="h-4 w-4" />{label}</div>
          <div className="mt-2 text-xl font-bold">{manager
            ? <Link href={`/managers/${encodeURIComponent(manager)}`} className="hover:text-emerald-400">{manager}</Link>
            : <span className="text-slate-500">{live ? 'To be decided' : 'Not recorded'}</span>}</div>
        </div>)}
      </div>
      <p className="mt-4 text-sm text-slate-400">Actual matchups and scores from this season.{live && ' Completed rounds are shown below; remaining rounds will appear as results are recorded.'}</p>
    </section>
    <div className={roundRobin ? 'space-y-8' : 'grid gap-8 xl:grid-cols-2'}>
      {(['playoff', 'sacko'] as const).map(bracket => {
        const games = history.games.filter(g => g.bracket === bracket);
        const byes = history.byes.filter(b => b.bracket === bracket);
        const manager = bracket === 'playoff' ? history.champion : history.sacko;
        return <section key={bracket} className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-6 md:p-8">
          <SectionHeader icon={bracket === 'playoff' ? Trophy : Skull} iconClass={bracket === 'playoff' ? 'text-yellow-400' : 'text-red-400'} title={bracket === 'playoff' ? 'Playoff Bracket' : roundRobin ? 'Sacko Round Robin' : 'Sacko Bracket'} />
          {bracket === 'sacko' && !roundRobin && <p className="mb-4 text-sm text-slate-400">Losers advance toward the Sacko Bowl. Highlighted scores indicate game winners.</p>}
          {games.length || byes.length
            ? <BracketView games={games} byes={byes} finalMark={manager ? { manager, emoji: bracket === 'playoff' ? '🏆' : '🤡' } : undefined} />
            : <p className="text-sm text-slate-500">{live ? 'No postseason results yet.' : 'No postseason matchups recorded.'}</p>}
          {bracket === 'sacko' && roundRobin && <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead><tr className="border-b border-slate-800 text-left text-xs text-slate-400">
                <th className="py-3 pr-4">Manager</th><th className="p-3 text-right">Regular season</th><th className="p-3 text-right">Round robin</th><th className="p-3 text-right">Total</th><th className="py-3 pl-3 text-right">PF</th>
              </tr></thead>
              <tbody>{history.sackoTable.map(r => <tr key={r.manager} className={`border-b border-slate-800/60 ${r.manager === history.sacko ? 'text-red-400' : 'text-slate-300'}`}>
                <td className="py-3 pr-4 font-medium"><span className="mr-2 text-xs text-slate-500 tabular-nums" aria-label={`Seed ${r.seed}`}>{r.seed}</span>{r.manager}{r.manager === history.sacko && ' 🤡'}</td>
                <td className="p-3 text-right tabular-nums">{r.regWins}-{r.regLosses}</td><td className="p-3 text-right tabular-nums">{r.rrWins}-{r.rrLosses}</td><td className="p-3 text-right tabular-nums">{r.wins}-{r.losses}</td><td className="py-3 pl-3 text-right tabular-nums">{r.pf.toFixed(2)}</td>
              </tr>)}</tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">Worst combined record takes the Sacko; ties go to fewer total points.</p>
          </div>}
        </section>;
      })}
    </div>
  </>;
}
