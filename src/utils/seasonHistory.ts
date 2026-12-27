import type { MatchupFile } from './seasons';
import type { SeasonTeam } from './dataProcessing';
import type { PlayedGame, Bye } from './medianScoring';

const rounds: Record<string, string> = {
  quarterfinal: 'Quarterfinal', semifinal: 'Semifinal', championship: 'Championship',
  sacko_semifinal: 'Sacko semifinal', sacko_final: 'Sacko Bowl',
  sacko_roundrobin: 'Round robin',
  '9th_place_final_sacko_qf': '9th place · winner safe',
  '10th_place_final_sacko_sf': '10th place · loser to Bowl',
};

/** Read recorded pairings and winners; never replay or infer historical games. */
export function getSeasonHistory(file: MatchupFile, teams: SeasonTeam[], live: boolean) {
  // Preserve the original regular-season seed through every postseason round.
  // Record, then PF matches the archived ESPN seeds and Sleeper standings.
  const seeds = new Map([...teams]
    .sort((a, b) => b.regular_season.wins - a.regular_season.wins || b.regular_season.pf - a.regular_season.pf)
    .map((team, index) => [team.owner, index + 1]));
  const seedOf = (manager: string) => {
    const seed = seeds.get(manager);
    if (seed === undefined) throw new Error(`No regular-season standing for ${manager}`);
    return seed;
  };
  const games: PlayedGame[] = [];
  for (const m of file.matchups) {
    if (!m.isPlayoff || !m.away || !rounds[m.label ?? '']) continue;
    if (m.winner !== 'HOME' && m.winner !== 'AWAY') continue;
    if (live && file.settings.lastScoredWeek !== undefined && m.period > file.settings.lastScoredWeek) continue;
    const label = m.label!;
    games.push({
      bracket: label.includes('sacko') ? 'sacko' : 'playoff',
      week: m.period, round: rounds[label],
      a: { ...m.home, seed: seedOf(m.home.manager) }, b: { ...m.away, seed: seedOf(m.away.manager) },
      winner: m.winner === 'HOME' ? m.home.manager : m.away.manager,
    });
  }
  games.sort((a, b) => a.week - b.week);

  const byes: Bye[] = [];
  for (const m of file.matchups) {
    if (!m.isPlayoff || m.away) continue;
    if (live && file.settings.lastScoredWeek !== undefined && m.period > file.settings.lastScoredWeek) continue;
    const bracket = m.label === 'quarterfinal_bye' ? 'playoff' : m.label === 'sacko_bye' ? 'sacko' : null;
    // Sacko exports also contain idle teams who are already safe. Only show a
    // waiting bye when that manager has a later recorded game in this bracket.
    if (!bracket || (bracket === 'sacko' && !games.some(g =>
      g.bracket === bracket && g.week > m.period && [g.a.manager, g.b.manager].includes(m.home.manager)))) continue;
    byes.push({ bracket, week: m.period, manager: m.home.manager, seed: seedOf(m.home.manager) });
  }

  const rrGames = games.filter(g => g.round === 'Round robin');
  const participants = new Set(rrGames.flatMap(g => [g.a.manager, g.b.manager]));
  const sackoTable = teams.filter(t => participants.has(t.owner)).map(t => {
    const played = rrGames.filter(g => [g.a.manager, g.b.manager].includes(t.owner));
    const wins = played.filter(g => g.winner === t.owner).length;
    const pf = played.reduce((total, g) => total + (g.a.manager === t.owner ? g.a.points : g.b.points), t.regular_season.pf);
    return {
      manager: t.owner, seed: seedOf(t.owner), regWins: t.regular_season.wins, regLosses: t.regular_season.losses,
      rrWins: wins, rrLosses: played.length - wins,
      wins: t.regular_season.wins + wins, losses: t.regular_season.losses + played.length - wins,
      pf: Math.round(pf * 100) / 100,
    };
  }).sort((a, b) => b.wins - a.wins || b.pf - a.pf);

  return {
    games, byes, sackoTable,
    champion: live ? undefined : teams.find(t => t.playoff_finish === '1st')?.owner,
    sacko: live ? undefined : teams.find(t => parseInt(t.playoff_finish) === teams.length)?.owner,
  };
}
