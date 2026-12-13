/** Guaranteed qualification using record only until Sleeper finalizes the week.
 * Equal records can finish in any order, so unknown points-for can never create
 * a false clinch or elimination. Final standings use the actual points-for.
 */
export type ScenarioTeam = { id: number; wins: number; ties: number; points: number };
export type ScenarioGame = { a: number; b: number; aPoints: number; bPoints: number };
export type ScenarioStatus = 'clinched' | 'eliminated' | 'contending';

export function calculatePlayoffScenarios(teams: ScenarioTeam[], games: ScenarioGame[], spots: number, final: boolean): Record<number, ScenarioStatus> {
  const positions = new Map(teams.map((team, i) => [team.id, i]));
  if (teams.length === 0 || spots < 1 || spots > teams.length || games.length * 2 !== teams.length || new Set(games.flatMap(g => [g.a, g.b])).size !== teams.length || games.some(g => !positions.has(g.a) || !positions.has(g.b))) throw new Error('Cannot calculate scenarios from incomplete matchups.');
  const records = teams.map(t => t.wins * 2 + t.ties);
  const canQualify = teams.map(() => false);
  const canMiss = teams.map(() => false);
  function evaluate() {
    teams.forEach((team, i) => {
      let above = 0, tied = 0;
      teams.forEach((other, j) => {
        if (i === j) return;
        if (records[j] > records[i] || (final && records[j] === records[i] && other.points > team.points)) above++;
        else if (records[j] === records[i] && (!final || other.points === team.points)) tied++;
      });
      if (above < spots) canQualify[i] = true;
      if (above + tied >= spots) canMiss[i] = true;
    });
  }
  function enumerate(index: number) {
    if (index === games.length) { evaluate(); return; }
    const game = games[index], a = positions.get(game.a)!, b = positions.get(game.b)!;
    const outcomes = final ? (game.aPoints > game.bPoints ? [2] : game.aPoints < game.bPoints ? [0] : [1]) : [0, 1, 2];
    for (const aResult of outcomes) {
      records[a] += aResult; records[b] += 2 - aResult;
      enumerate(index + 1);
      records[a] -= aResult; records[b] -= 2 - aResult;
    }
  }
  enumerate(0);
  return Object.fromEntries(teams.map((t, i) => [t.id, !canMiss[i] ? 'clinched' : !canQualify[i] ? 'eliminated' : 'contending']));
}
