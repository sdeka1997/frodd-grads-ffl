'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, Radio, RefreshCw, Sparkles, Trophy, Zap } from 'lucide-react';
import { fetchPlayoffPicture, type Picture, type PictureTeam } from '@/utils/playoffPicture';
import type { ScenarioStatus } from '@/utils/playoffScenarios';

function TeamName({ team }: { team: PictureTeam }) {
  return <div className="min-w-0"><div className="font-bold text-white leading-tight break-words">{team.teamName || team.name}</div>{team.teamName && <div className="mt-1 text-xs font-normal text-slate-400">{team.name}</div>}</div>;
}

function Standings({ teams, spots, scenarios }: { teams: PictureTeam[]; spots: number; scenarios: Record<number, ScenarioStatus> }) {
  const previous = useRef(new Map<number, number>());
  const rows = useRef(new Map<number, HTMLDivElement>());
  const [moves, setMoves] = useState<Record<number, number>>({});
  const order = teams.map(t => t.id).join(',');
  useLayoutEffect(() => {
    const old = previous.current;
    const next = new Map<number, number>();
    const changes: Record<number, number> = {};
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const movements: { element: HTMLDivElement; distance: number }[] = [];
    teams.forEach((team, index) => {
      const element = rows.current.get(team.id);
      if (!element) return;
      // Cancel any unfinished movement before measuring the new, untransformed layout.
      element.getAnimations().forEach(animation => animation.cancel());
      const oldIndex = old.get(team.id);
      const previousTop = element.dataset.previousTop === undefined ? NaN : Number(element.dataset.previousTop);
      const top = element.getBoundingClientRect().top + window.scrollY;
      element.dataset.previousTop = String(top);
      next.set(team.id, index);
      if (oldIndex !== undefined && oldIndex !== index) {
        changes[team.id] = oldIndex - index;
        if (Number.isFinite(previousTop)) movements.push({ element, distance: previousTop - top });
      }
    });
    if (!reduceMotion) movements.forEach(({ element, distance }) => element.animate(
      [{ transform: `translateY(${distance}px)`, boxShadow: '0 0 24px rgba(52,211,153,.22)' }, { transform: 'translateY(0)', boxShadow: '0 0 0 rgba(52,211,153,0)' }],
      { duration: 700, easing: 'cubic-bezier(.2,.75,.25,1)' },
    ));
    previous.current = next;
    if (Object.keys(changes).length) {
      const start = setTimeout(() => setMoves(changes), 0);
      const end = setTimeout(() => setMoves({}), 4500);
      return () => { clearTimeout(start); clearTimeout(end); };
    }
  // Only animate when order changes, not every score refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);
  return <div className="space-y-1.5">{teams.map((team, i) => <div key={team.id} ref={el => { if (el) rows.current.set(team.id, el); else rows.current.delete(team.id); }} className={`relative grid grid-cols-[2rem_minmax(0,1fr)_4rem_4.7rem] sm:grid-cols-[3rem_minmax(0,1fr)_6rem_7rem] items-center gap-2 rounded-xl border px-3 py-3 sm:px-5 ${i < spots ? 'border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 to-slate-900/80' : 'border-slate-800 bg-slate-900/65'} ${i === spots ? 'mt-7 before:absolute before:-top-4 before:left-2 before:right-2 before:border-t before:border-dashed before:border-rose-400/60' : ''}`}>
    <span className={`text-lg font-black tabular-nums ${i < spots ? 'text-emerald-400' : 'text-slate-500'}`}>{String(i + 1).padStart(2, '0')}</span>
    <div className="flex flex-wrap items-center gap-2"><TeamName team={team} />{scenarios[team.id] !== 'contending' && <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${scenarios[team.id] === 'clinched' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/10 text-rose-300'}`}>{scenarios[team.id] === 'clinched' ? 'Clinched' : 'Eliminated'}</span>}{moves[team.id] !== undefined && <span className={`flex shrink-0 items-center text-xs font-bold ${moves[team.id] > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{moves[team.id] > 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}{Math.abs(moves[team.id])}</span>}</div>
    <span className="text-right text-sm font-bold tabular-nums text-slate-100">{team.wins}-{team.losses}{team.ties ? `-${team.ties}` : ''}</span><span className="text-right text-xs sm:text-sm tabular-nums text-slate-400">{team.points.toFixed(2)}</span>
  </div>)}</div>;
}

export default function PlayoffPicturePage() {
  const [data, setData] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const requestInFlight = useRef(false);
  const [mode, setMode] = useState<'current' | 'projected'>('current');
  const refresh = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setLoading(true);
    try { setData(await fetchPlayoffPicture()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not reach Sleeper.'); }
    finally { requestInFlight.current = false; setLoading(false); }
  }, []);
  useEffect(() => { const start = setTimeout(refresh, 0); const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 15000); return () => { clearTimeout(start); clearInterval(timer); }; }, [refresh]);
  const projected = mode === 'projected' && !!data?.projected;
  const view = projected ? data?.projected : data;
  const clinched = data ? Object.values(data.scenarios).filter(status => status === 'clinched').length : 0;
  return <div className="max-w-6xl mx-auto space-y-8 pb-10">
    <header className="relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-emerald-950 via-slate-900 to-indigo-950 p-6 sm:p-10">
      <div aria-hidden="true" className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-emerald-400/15 blur-3xl" /><div aria-hidden="true" className="absolute right-8 -bottom-28 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="relative"><div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-bold uppercase tracking-[.16em] text-emerald-300"><Radio size={13} /> The race is on</span>{data && <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">{data.season} · Week {data.week}</span>}</div>
        <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-6xl">Playoff <span className="text-emerald-400">Picture.</span></h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">The final week. The playoff line. Every point can change the picture.</p>
        {data && <div className="mt-6 flex flex-wrap items-center gap-3"><span className="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2 text-sm font-semibold text-white"><Trophy size={15} className="mr-2 inline text-amber-400" />{clinched} clinched · up to {data.spots - clinched} spots open</span><span className="text-xs text-slate-400">Updated {new Date(data.updated).toLocaleTimeString()} · checks every 15 seconds</span></div>}
      </div>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-4"><div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-1" role="group" aria-label="Score view">{(['current', 'projected'] as const).map(option => <button key={option} onClick={() => setMode(option)} disabled={option === 'projected' && !data?.projected} aria-pressed={(projected ? 'projected' : 'current') === option} className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${(projected ? 'projected' : 'current') === option ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'} disabled:opacity-40`}>{option === 'current' ? 'Live scores' : 'Projected final'}</button>)}</div><button onClick={refresh} disabled={loading} className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-emerald-400 hover:text-white disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button></div>
    {error && <p role="alert" className="rounded-xl border border-amber-700 bg-amber-950/30 p-4 text-amber-200">{error}{data && ' Showing the last successful update.'}</p>}
    {!data && !error && <p className="text-slate-400">Loading scores from Sleeper…</p>}
    {data && view && <>
      {data.projectionError && <p className="text-sm text-amber-300">Projected view unavailable: {data.projectionError}</p>}
      <div className="flex gap-3 rounded-2xl border border-indigo-400/20 bg-indigo-400/5 p-4 text-sm leading-relaxed text-indigo-100"><Sparkles className="mt-0.5 shrink-0 text-indigo-300" size={17} /><p>{projected ? 'Projected final scores are estimates using live points, player projections and the game clock. Kicker projections are approximate; players without projections keep their current score. Results can differ from Sleeper.' : data.final ? 'Sleeper has marked the regular season as scored.' : 'Standings reflect the scores right now: current leaders are treated as winners, and tied matchups as ties.'} Teams are ranked by record, then points scored. {view.exactTies && 'Teams with identical records and points are displayed in arbitrary order; confirm their seeding in Sleeper.'}</p></div>
      <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-8"><section><div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald-400">The standings</p><h2 className="mt-1 text-2xl font-black">{projected ? 'Projected field' : 'If scores hold'}</h2></div><span className="text-xs text-slate-400">Top {data.spots} advance</span></div><div className="grid grid-cols-[2rem_minmax(0,1fr)_4rem_4.7rem] sm:grid-cols-[3rem_minmax(0,1fr)_6rem_7rem] gap-2 px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:px-5"><span>Seed</span><span>Team</span><span className="text-right">Record</span><span className="text-right">Points</span></div><Standings teams={view.teams} spots={data.spots} scenarios={data.scenarios} /><p className="mt-3 flex items-center gap-2 text-xs text-slate-400"><span className="w-5 border-t border-dashed border-rose-400" /> Playoff cutoff</p><p className="mt-2 text-xs leading-relaxed text-slate-500">Clinch and elimination are guaranteed across all final-week results. Before the week is finalized, tied records are treated as potentially finishing in either order, so the number of open spots is an upper bound.</p></section>
      <section><div className="mb-4"><p className="text-xs font-bold uppercase tracking-widest text-amber-400">Every point matters</p><h2 className="mt-1 text-2xl font-black">Week {data.week} matchups</h2></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{view.games.map((g, index) => <div key={g.id} className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-800/90 to-slate-900 p-4"><div className="mb-3 flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500"><span className="flex items-center gap-1.5"><Zap size={12} className="text-amber-400" /> Matchup {String(index + 1).padStart(2, '0')}</span><span>{projected ? 'Projected' : 'Current'}</span></div>{[{ team: g.a, points: g.aPoints, lead: g.aPoints > g.bPoints }, { team: g.b, points: g.bPoints, lead: g.bPoints > g.aPoints }].map(({ team, points, lead }, i) => <div key={team.id} className={`flex items-center justify-between gap-3 py-3 ${i ? 'border-t border-slate-700/70' : ''}`}><TeamName team={team} /><span className={`shrink-0 text-xl font-black tabular-nums ${lead ? 'text-emerald-400' : 'text-slate-400'}`}>{points.toFixed(2)}</span></div>)}</div>)}</div><p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Activity size={14} /> Checks for score updates every 15 seconds while this tab is open.</p></section></div>
    </>}
  </div>;
}
