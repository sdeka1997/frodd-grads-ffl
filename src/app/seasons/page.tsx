"use client";

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getLeagueData, SeasonTeam } from '@/utils/dataProcessing';
import { Calendar, Medal, ArrowUpDown, Trash2, Maximize2 } from 'lucide-react';
import Link from 'next/link';
import SeasonModal from '@/components/SeasonModal';
import SeasonPostseason from '@/components/SeasonPostseason';
import { isInProgress, inProgressLabel } from '@/utils/seasons';

const parseFinish = (finish: string | undefined): number => {
  if (!finish) return 999;
  const match = finish.match(/\d+/);
  return match ? parseInt(match[0]) : 999;
};

function SeasonsContent() {
  const data = getLeagueData();
  const years = Object.keys(data.seasons).sort((a, b) => parseInt(b) - parseInt(a));
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedYear = searchParams.get('year');
  const selectedYear = requestedYear && years.includes(requestedYear) ? requestedYear : years[0];
  const [standingsView, setStandingsView] = useState<'final' | 'regular'>('final');
  type SortKey = 'playoff_finish' | 'record' | 'pf' | 'pa' | 'team' | 'owner';
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' } | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<SeasonTeam | null>(null);

  const seasonData = data.seasons[selectedYear];

  // A season in progress has no finishes yet: rank by current standings (record, then points for)
  const live = isInProgress(selectedYear);
  const currentRank: Record<string, number> = Object.fromEntries(
    [...seasonData]
      .sort((a, b) => b.regular_season.wins - a.regular_season.wins || b.regular_season.pf - a.regular_season.pf)
      .map((t, i) => [t.owner, i + 1]),
  );
  const regular = live || standingsView === 'regular';
  const finishOf = (t: SeasonTeam) => (regular ? currentRank[t.owner] : parseFinish(t.playoff_finish));

  const sortedSeason = [...seasonData].sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;
    const direction = sortConfig?.direction || 'asc';

    if (!sortConfig) {
      const aFinish = finishOf(a);
      const bFinish = finishOf(b);
      if (aFinish !== bFinish) return aFinish - bFinish;
      const aWins = a.regular_season.wins;
      const bWins = b.regular_season.wins;
      if (aWins !== bWins) return bWins - aWins;
      return b.regular_season.pf - a.regular_season.pf;
    }

    const key = sortConfig.key;
    if (key === 'playoff_finish') {
      aVal = finishOf(a);
      bVal = finishOf(b);
    } else if (key === 'record') {
      aVal = a.regular_season.wins;
      bVal = b.regular_season.wins;
    } else if (key === 'pf') {
      aVal = a.regular_season.pf;
      bVal = b.regular_season.pf;
    } else if (key === 'pa') {
      aVal = a.regular_season.pa;
      bVal = b.regular_season.pa;
    } else if (key === 'team' || key === 'owner') {
      aVal = a[key];
      bVal = b[key];
    } else {
      aVal = 0;
      bVal = 0;
    }

    if (aVal < bVal) return direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key: SortKey) => {
    if (sortConfig?.key === key) {
      return <ArrowUpDown className={`w-3 h-3 ml-1 inline-block ${sortConfig.direction === 'desc' ? 'rotate-180' : ''} text-emerald-400`} />;
    }
    return <ArrowUpDown className="w-3 h-3 ml-1 inline-block opacity-20 group-hover:opacity-100" />;
  };

  return (
    <>
      {selectedTeam && (
        <SeasonModal
          team={selectedTeam}
          year={selectedYear}
          footerHref={`/managers/${encodeURIComponent(selectedTeam.owner)}`}
          footerLabel={`View ${selectedTeam.owner}'s Profile →`}
          onClose={() => setSelectedTeam(null)}
        />
      )}
      <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <h1 className="text-4xl font-extrabold flex items-center gap-3">
          <Calendar className="w-10 h-10 text-emerald-400" />
          Season History
        </h1>
        <select
          aria-label="Season"
          value={selectedYear}
          onChange={(e) => {
            setSelectedTeam(null);
            setSortConfig(null);
            router.replace(`?year=${e.target.value}`, { scroll: false });
          }}
          className="bg-slate-900 border border-slate-700 text-white text-lg rounded-lg focus:ring-emerald-500 focus:border-emerald-500 block p-2.5 outline-none cursor-pointer"
        >
          {years.map(year => (
            <option key={year} value={year}>{year} Season{isInProgress(year) ? ' (in progress)' : ''}</option>
          ))}
        </select>
      </div>

      {live && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <span className="font-semibold">{inProgressLabel(selectedYear)}.</span>{' '}
          Ranked by current record, then points for. Final standings, the champion and the Sacko are added when the season ends.
        </div>
      )}

      <SeasonPostseason year={selectedYear} teams={seasonData} />

      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 border-b border-slate-800">
          <h2 className="text-xl font-bold">Standings</h2>
          {!live && <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950/60 p-1 text-sm">
            {([['final', 'Final'], ['regular', 'Regular season']] as const).map(([view, label]) => <button
              key={view}
              aria-pressed={standingsView === view}
              onClick={() => { setStandingsView(view); setSortConfig(null); }}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${standingsView === view ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-slate-200'}`}
            >{label}</button>)}
          </div>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 uppercase bg-slate-950/50 border-b border-slate-800">
              <tr>
                <th className="px-3 py-4 w-8"></th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('playoff_finish')}>
                  <div className="flex items-center">{regular ? (live ? 'Current Rank' : 'Rank') : 'Standing'} {getSortIcon('playoff_finish')}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('team')}>
                  <div className="flex items-center">Team Name {getSortIcon('team')}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('owner')}>
                  <div className="flex items-center">Manager {getSortIcon('owner')}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('record')}>
                  <div className="flex items-center justify-end">Record {getSortIcon('record')}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('pf')}>
                  <div className="flex items-center justify-end">Points For {getSortIcon('pf')}</div>
                </th>
                <th className="px-6 py-4 cursor-pointer group hover:bg-slate-800 transition-colors whitespace-nowrap" onClick={() => handleSort('pa')}>
                  <div className="flex items-center justify-end">Points Against {getSortIcon('pa')}</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedSeason.map((team, index) => (
                <tr
                  key={index}
                  onClick={() => setSelectedTeam(team)}
                  className="border-b border-slate-800/50 hover:bg-slate-800/50 transition-colors group cursor-pointer"
                >
                  <td className="px-3 py-4">
                    <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
                  </td>
                  <td className="px-6 py-4">
                    {regular ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-800 text-slate-300">
                        #{currentRank[team.owner]}
                      </span>
                    ) : team.playoff_finish ? (
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        team.playoff_finish.includes('1st') ? 'bg-yellow-400/10 text-yellow-400 border border-yellow-400/20' :
                        team.playoff_finish.includes('2nd') ? 'bg-slate-300/10 text-slate-300 border border-slate-300/20' :
                        team.playoff_finish.includes('3rd') ? 'bg-amber-600/10 text-amber-600 border border-amber-600/20' :
                        team.playoff_finish.includes('12th') ? 'bg-red-500/10 text-red-400 border border-red-400/20' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {(team.playoff_finish.includes('1st') || team.playoff_finish.includes('2nd') || team.playoff_finish.includes('3rd')) && <Medal className="w-3 h-3" />}
                        {team.playoff_finish.includes('12th') && <Trash2 className="w-3 h-3" />}
                        {team.playoff_finish}
                      </span>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 font-semibold text-white group-hover:text-emerald-400 transition-colors">{team.team}</td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/managers/${team.owner}`}
                      className="hover:underline decoration-emerald-500 underline-offset-4"
                      onClick={e => e.stopPropagation()}
                    >
                      {team.owner}
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-right font-medium">
                    {`${team.regular_season.wins}-${team.regular_season.losses}`}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {team.regular_season.pf.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4 text-right text-slate-400">
                    {team.regular_season.pa.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </>
  );
}

export default function SeasonsPage() {
  return <Suspense><SeasonsContent /></Suspense>;
}
