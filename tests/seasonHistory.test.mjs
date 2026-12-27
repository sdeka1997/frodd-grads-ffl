import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSeasonHistory } from '../src/utils/seasonHistory.ts';

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const registry = json('../src/data/seasons.json');
const league = json('../src/data/ffl_data.json');
const load = season => json(`../src/data/matchups/${season.year}_${season.platform}.json`);

for (const season of registry.seasons) {
  test(`${season.year}: actual postseason games and outcomes agree with the archive`, () => {
    const file = load(season);
    const live = season.status === 'in_progress';
    const teams = league.seasons[season.year];
    const history = getSeasonHistory(file, teams, live);
    if (season.platform === 'espn') {
      const archivedSeeds = new Map(Object.values(file.mappings.teams).map(t => [t.managerName, t.playoffSeed]));
      for (const side of [...history.games.flatMap(g => [g.a, g.b]), ...history.byes, ...history.sackoTable]) {
        assert.equal(side.seed, archivedSeeds.get(side.manager), `${side.manager}'s original seed`);
      }
    }
    assert.ok(history.games.length > 0);
    for (const game of history.games) {
      const archived = file.matchups.find(m => m.period === game.week && m.home.manager === game.a.manager && m.away?.manager === game.b.manager);
      assert.ok(archived);
      assert.equal(game.a.points, archived.home.points);
      assert.equal(game.b.points, archived.away.points);
      assert.equal(game.winner, archived.winner === 'HOME' ? archived.home.manager : archived.away.manager);
    }
    assert.ok(history.games.every(g => !g.round.includes('5th') && !g.round.includes('7th')));
    if (live) {
      assert.equal(history.champion, undefined);
      assert.equal(history.sacko, undefined);
      assert.ok(history.games.every(g => g.week <= file.settings.lastScoredWeek));
    } else {
      const final = history.games.find(g => g.round === 'Championship');
      assert.equal(final.winner, history.champion);
      const sackoFinal = history.games.find(g => g.round === 'Sacko Bowl');
      if (sackoFinal) {
        assert.equal(sackoFinal.winner === sackoFinal.a.manager ? sackoFinal.b.manager : sackoFinal.a.manager, history.sacko);
      } else {
        assert.equal(history.sackoTable.length, 4);
        assert.equal(history.sackoTable.at(-1).manager, history.sacko);
        assert.ok(history.sackoTable.every(r => r.rrWins + r.rrLosses === 3));
        assert.equal(history.sackoTable.reduce((sum, r) => sum + r.rrWins, 0), 6);
      }
    }
  });
}

test('Sleeper seeds use standings rather than the legacy mapping field containing win counts', () => {
  const expected = {
    2025: ['Shrey', 'Palanki', 'Asad', 'Nikhil', 'Swapnav', 'Smeet', 'Arun', 'Ro K', 'Ameesh', 'Manuj', 'Ro B', 'Sai'],
    2026: ['Palanki', 'Asad', 'Smeet', 'Swapnav', 'Manuj', 'Ro K', 'Arun', 'Shrey', 'Ro B', 'Nikhil', 'Ameesh', 'Sai'],
  };
  for (const [year, managers] of Object.entries(expected)) {
    const season = registry.seasons.find(s => String(s.year) === year);
    const history = getSeasonHistory(load(season), league.seasons[year], season.status === 'in_progress');
    for (const side of history.games.flatMap(g => [g.a, g.b])) {
      assert.equal(side.seed, managers.indexOf(side.manager) + 1, `${year}: ${side.manager}`);
    }
  }
});

test('2019 playoff byes and 2024 ladder waiting byes exclude safe idle teams', () => {
  const history = year => {
    const season = registry.seasons.find(s => s.year === year);
    return getSeasonHistory(load(season), league.seasons[year], false);
  };
  assert.deepEqual(history(2019).byes.filter(b => b.bracket === 'playoff').map(b => b.manager).sort(), ['Palanki', 'Ro K']);
  assert.deepEqual(history(2024).byes.filter(b => b.bracket === 'sacko').map(b => [b.manager, b.week]), [['Manuj', 16]]);
});

test('unplayed and future games cannot award outcomes or appear as completed rounds', () => {
  const season = registry.seasons.find(s => s.year === 2026);
  const file = structuredClone(load(season));
  const game = file.matchups.find(m => m.isPlayoff && m.away);
  file.matchups.push({ ...game, period: 16, label: 'semifinal' });
  file.matchups.push({ ...game, period: 16, label: 'quarterfinal_bye', away: null });
  file.matchups.push({ ...game, period: 15, label: 'championship', winner: 'UNDECIDED' });
  const result = getSeasonHistory(file, league.seasons[2026], true);
  assert.ok(result.games.every(g => g.week <= 15 && g.round !== 'Championship'));
  assert.ok(result.byes.every(b => b.week <= 15));
  assert.equal(result.champion, undefined);
  assert.equal(result.sacko, undefined);
});
