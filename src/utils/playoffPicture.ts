import { MANAGER_NAMES, SLEEPER_LEAGUE_IDS } from './sleeperStandings';
import seasons from '@/data/seasons.json';
import { calculatePlayoffScenarios, type ScenarioStatus } from './playoffScenarios';

const API = 'https://api.sleeper.app/v1';
type League = { season: string; scoring_settings: Record<string, number>; settings: { playoff_week_start: number; playoff_teams: number; leg: number; last_scored_leg: number; league_average_match?: number; playoff_seed_type?: number } };
type User = { user_id: string; display_name: string; metadata?: { team_name?: string } };
type Roster = { roster_id: number; owner_id: string };
type Matchup = { roster_id: number; matchup_id: number | null; points: number; starters?: string[]; players_points?: Record<string, number> };
export type PictureTeam = { id: number; name: string; teamName: string; wins: number; losses: number; ties: number; points: number };
export type Picture = { season: string; week: number; spots: number; teams: PictureTeam[]; games: { id: number; a: PictureTeam; b: PictureTeam; aPoints: number; bPoints: number }[]; updated: number; final: boolean; exactTies: boolean; projected?: { teams: PictureTeam[]; games: Picture['games']; exactTies: boolean }; projectionError?: string; scenarios: Record<number, ScenarioStatus> };

const completedWeeks = new Map<string, { data: Matchup[]; fetchedAt: number }>();

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Sleeper returned ${response.status}`);
  return response.json();
}

export async function fetchPlayoffPicture(): Promise<Picture> {
  const active = seasons.seasons.find(s => s.status === 'in_progress' && s.platform === 'sleeper');
  const id = active && SLEEPER_LEAGUE_IDS[String(active.year)];
  if (!id) throw new Error('No active Sleeper season is configured.');
  const [league, users, rosters] = await Promise.all([get<League>(`/league/${id}`), get<User[]>(`/league/${id}/users`), get<Roster[]>(`/league/${id}/rosters`)]);
  const week = league.settings.playoff_week_start - 1;
  if (!week || !league.settings.playoff_teams || league.settings.leg < week) throw new Error('The final regular-season week has not started yet.');
  if (league.settings.league_average_match || league.settings.playoff_seed_type !== 0) throw new Error('This league uses a standings format this page does not support.');
  if (league.settings.last_scored_leg < week - 1) throw new Error('The prior week has not been finalized by Sleeper yet.');
  const allWeeks = await Promise.all(Array.from({ length: week }, async (_, i) => {
    const path = `/league/${id}/matchups/${i + 1}`;
    const cached = completedWeeks.get(path);
    if (i + 1 < week && cached && Date.now() - cached.fetchedAt < 300_000) return cached.data;
    const result = await get<Matchup[]>(path);
    if (i + 1 < week && result.length === rosters.length && result.every(m => m.matchup_id != null && Number.isFinite(m.points))) completedWeeks.set(path, { data: result, fetchedAt: Date.now() });
    return result;
  }));
  const byUser = new Map(users.map(u => [u.user_id, u]));
  const table = new Map<number, PictureTeam>(rosters.map(r => { const u = byUser.get(r.owner_id); return [r.roster_id, { id: r.roster_id, name: MANAGER_NAMES[r.owner_id] || u?.display_name || `Team ${r.roster_id}`, teamName: u?.metadata?.team_name || '', wins: 0, losses: 0, ties: 0, points: 0 }]; }));
  const games: Picture['games'] = [];
  let beforeFinal: PictureTeam[] = [];
  for (const [index, matchups] of allWeeks.entries()) {
    const pairs = new Map<number, Matchup[]>();
    for (const m of matchups) {
      if (m.matchup_id == null || !table.has(m.roster_id) || !Number.isFinite(m.points)) throw new Error(`Incomplete matchup data for week ${index + 1}.`);
      pairs.set(m.matchup_id, [...(pairs.get(m.matchup_id) || []), m]);
    }
    if (matchups.length !== rosters.length || new Set(matchups.map(m => m.roster_id)).size !== rosters.length || [...pairs.values()].some(p => p.length !== 2)) throw new Error(`Incomplete matchup data for week ${index + 1}.`);
    if (index === week - 1) beforeFinal = [...table.values()].map(t => ({ ...t }));
    for (const [matchupId, pair] of pairs) {
      const [a, b] = pair, ta = table.get(a.roster_id)!, tb = table.get(b.roster_id)!;
      ta.points += a.points; tb.points += b.points;
      if (a.points > b.points) { ta.wins++; tb.losses++; }
      else if (b.points > a.points) { tb.wins++; ta.losses++; }
      else { ta.ties++; tb.ties++; }
      if (index === week - 1) games.push({ id: matchupId, a: ta, b: tb, aPoints: a.points, bPoints: b.points });
    }
  }
  const teams = [...table.values()].sort((a, b) => (b.wins + b.ties / 2) - (a.wins + a.ties / 2) || b.points - a.points || a.id - b.id);
  const exactTies = teams.some((t, i) => i > 0 && t.wins + t.ties / 2 === teams[i - 1].wins + teams[i - 1].ties / 2 && Math.abs(t.points - teams[i - 1].points) < 0.00001);
  const final = league.settings.last_scored_leg >= week;
  const scenarios = calculatePlayoffScenarios(beforeFinal.map(t => ({ ...t, points: table.get(t.id)!.points })), games.map(g => ({ a: g.a.id, b: g.b.id, aPoints: g.aPoints, bPoints: g.bPoints })), league.settings.playoff_teams, final);
  let projected: Picture['projected'];
  let projectionError: string | undefined;
  try { projected = await projectPicture(league, week, beforeFinal, allWeeks[week - 1]); }
  catch (e) { projectionError = e instanceof Error ? e.message : 'Projections are unavailable.'; }
  return { season: league.season, week, spots: league.settings.playoff_teams, teams, games, updated: Date.now(), final, exactTies, projected, projectionError, scenarios };
}


type Projection = { player_id: string; team: string | null; stats?: Record<string, number>; player?: { position?: string } };
type EspnEvent = { status: { clock: number; period: number; type: { state: string } }; competitions: { competitors: { team: { abbreviation: string } }[] }[] };

// An estimate based on the live scoring pace and game clock, not a Sleeper API total.
function estimatePlayer(current: number, projection: number, secondsLeft: number, defense: boolean): number {
  const left = Math.max(0, Math.min(1, secondsLeft / 3600));
  if (defense) return projection * left + current * (1 - left);
  if (left === 0) return current;
  if (left === 1) return projection;
  const elapsedMinutes = (1 - left) * 60;
  const pace = current + current / elapsedMinutes * (secondsLeft / 60) * left;
  const ceiling = Math.max(pace, current);
  const base = Math.max(projection, current);
  return base + (1 - left) * (ceiling - base);
}

async function projectPicture(league: League, week: number, initial: PictureTeam[], matchups: Matchup[]): Promise<NonNullable<Picture['projected']>> {
  const positions = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(p => `position%5B%5D=${p}`).join('&');
  const [projectionsResponse, gamesResponse] = await Promise.all([
    fetch(`https://api.sleeper.app/projections/nfl/${league.season}/${week}?season_type=regular&${positions}&order_by=pts_ppr`, { cache: 'no-store' }),
    fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${league.season}&seasontype=2&week=${week}`, { cache: 'no-store' }),
  ]);
  if (!projectionsResponse.ok || !gamesResponse.ok) throw new Error('Could not load player projections or game clocks.');
  const projections: Projection[] = await projectionsResponse.json();
  const scoreboard: { events: EspnEvent[] } = await gamesResponse.json();
  if (!Array.isArray(projections) || !scoreboard.events?.length) throw new Error('Player projections or game clocks are incomplete.');
  const byPlayer = new Map(projections.map(p => [p.player_id, p]));
  const byTeam = new Map<string, EspnEvent['status']>();
  for (const game of scoreboard.events) for (const side of game.competitions[0]?.competitors || []) {
    const team = side.team.abbreviation === 'WSH' ? 'WAS' : side.team.abbreviation;
    byTeam.set(team, game.status);
  }
  const scores = new Map<number, number>();
  for (const matchup of matchups) {
    if (!Array.isArray(matchup.starters) || !matchup.players_points) throw new Error('Starter scores are unavailable.');
    let projected = matchup.points;
    for (const id of matchup.starters) {
      if (!id || id === '0') continue;
      const current = matchup.players_points[id];
      if (!Number.isFinite(current)) throw new Error('A starter score is unavailable.');
      const player = byPlayer.get(id);
      // Missing projections are common for injured players or bye weeks. Their current score is retained.
      if (!player?.team || !player.stats || player.stats.pts_ppr == null) continue;
      const game = byTeam.get(player.team);
      if (!game || !['pre', 'in', 'post'].includes(game.type.state)) throw new Error(`Game status is unavailable for ${player.team}.`);
      const secs = game.type.state === 'pre' ? 3600 : game.type.state === 'post' || game.period > 4 ? 0 : Math.max(0, Math.min(3600, 900 * (4 - game.period) + game.clock));
      let base = Object.entries(player.stats).reduce((sum, [key, value]) => sum + (league.scoring_settings[key] || 0) * value, 0);
      // Sleeper supplies total kicking yards, but not yards above 30; approximate the latter.
      if (player.player?.position === 'K' && league.scoring_settings.fgm_yds_over_30) {
        const made = player.stats.fgm || 0;
        const short = player.stats.fgm_20_29 || 0;
        const over30 = Math.max(0, (player.stats.fgm_yds || 0) - 30 * made + 5 * short);
        base += over30 * league.scoring_settings.fgm_yds_over_30;
      }
      projected += estimatePlayer(current, base, secs, player.player?.position === 'DEF') - current;
    }
    scores.set(matchup.roster_id, projected);
  }
  const table = new Map(initial.map(t => [t.id, { ...t }]));
  const pairs = new Map<number, Matchup[]>();
  for (const matchup of matchups) if (matchup.matchup_id != null) pairs.set(matchup.matchup_id, [...(pairs.get(matchup.matchup_id) || []), matchup]);
  const games: Picture['games'] = [];
  for (const [id, pair] of pairs) {
    if (pair.length !== 2) throw new Error('Incomplete projected matchup.');
    const [a, b] = pair, ta = table.get(a.roster_id)!, tb = table.get(b.roster_id)!;
    const ap = Math.round(scores.get(a.roster_id)! * 100) / 100, bp = Math.round(scores.get(b.roster_id)! * 100) / 100;
    ta.points += ap; tb.points += bp;
    if (ap > bp) { ta.wins++; tb.losses++; } else if (bp > ap) { tb.wins++; ta.losses++; } else { ta.ties++; tb.ties++; }
    games.push({ id, a: ta, b: tb, aPoints: ap, bPoints: bp });
  }
  const teams = [...table.values()].sort((a, b) => (b.wins + b.ties / 2) - (a.wins + a.ties / 2) || b.points - a.points || a.id - b.id);
  const exactTies = teams.some((t, i) => i > 0 && t.wins + t.ties / 2 === teams[i - 1].wins + teams[i - 1].ties / 2 && Math.abs(t.points - teams[i - 1].points) < 0.00001);
  return { teams, games, exactTies };
}
