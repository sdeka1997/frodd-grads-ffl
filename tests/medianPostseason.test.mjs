import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, Module } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Load the existing TS utility with its JSON imports using the project's compiler.
const filename = fileURLToPath(new URL('../src/utils/medianScoring.ts', import.meta.url));
const compiled = new Module(filename);
compiled.filename = filename;
compiled.require = createRequire(filename);
compiled._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true },
}).outputText, filename);
const { get2026MedianStandings, getAllMedianWhatIfs } = compiled.exports;
const source = JSON.parse(readFileSync(new URL('../src/data/matchups/2026_sleeper.json', import.meta.url), 'utf8'));

function through(week) {
  const file = structuredClone(source);
  file.settings.lastScoredWeek = week;
  file.matchups = file.matchups.filter(m => m.period <= 15);
  if (week >= 16) {
    // Synthetic week 16 scores for every team; these are not production results.
    const managers = Object.values(file.mappings.teams).map(t => t.managerName);
    for (let i = 0; i < managers.length; i += 2) {
      file.matchups.push({ period: 16, isPlayoff: true,
        home: { manager: managers[i], points: 200 - i },
        away: { manager: managers[i + 1], points: 199 - i } });
    }
  }
  return file;
}

test('week 15: completed opening rounds and pending week 16; no invented outcomes', () => {
  const { postseason: p, standings } = get2026MedianStandings(through(15));
  assert.equal(p.games.filter(g => g.bracket === 'playoff').length, 4);
  assert.equal(p.games.filter(g => g.bracket === 'sacko').length, 2);
  assert.equal(p.pendingGames.filter(g => g.bracket === 'playoff').length, 2);
  assert.equal(p.pendingGames.filter(g => g.bracket === 'sacko').length, 1);
  assert.ok(p.pendingGames.every(g => g.week === 16 && g.winner === null && g.a.points === null && g.b.points === null));
  assert.equal(p.champion, '');
  assert.equal(p.sacko, '');
  assert.deepEqual(p.finish, {});
  assert.ok(standings.every(r => r.wins + r.losses === 28));
});

test('week 16: Sacko completes while the championship stays pending', () => {
  const { postseason: p } = get2026MedianStandings(through(16));
  const final = p.games.find(g => g.round === 'Sacko Bowl');
  assert.ok(final);
  assert.equal(p.sacko, final.a.points < final.b.points ? final.a.manager : final.b.manager);
  assert.equal(p.finish[p.sacko], 12);
  assert.equal(Object.keys(p.finish).length, 4);
  assert.equal(p.champion, '');
  assert.ok(p.pendingGames.some(g => g.round === 'Championship' && g.week === 17));
  assert.ok(p.pendingGames.every(g => g.week === 17 && g.winner === null));
  for (const game of p.games) {
    const expected = game.a.points > game.b.points ? game.a.manager : game.b.manager;
    assert.equal(game.winner, expected);
  }
});

test('unfinalized future scores cannot affect the replay', () => {
  const file = through(16);
  file.settings.lastScoredWeek = 15;
  assert.deepEqual(get2026MedianStandings(file), get2026MedianStandings(through(15)));
});

test('missing finalized-week scores leave affected games pending, never zero-filled', () => {
  const file = through(16);
  const pending = get2026MedianStandings(through(15)).postseason.pendingGames.find(g => g.bracket === 'sacko');
  file.matchups = file.matchups.filter(m => m.period !== 16 || (m.home.manager !== pending.a.manager && m.away.manager !== pending.a.manager));
  const { postseason: p } = get2026MedianStandings(file);
  assert.equal(p.sacko, '');
  assert.ok(p.pendingGames.some(g => g.round === 'Sacko Bowl'));
  assert.ok(!p.warnings.some(w => w.includes('counted as 0')));
});

test('in-progress 2026 stays out of historical title and finish summaries', () => {
  const seasons = getAllMedianWhatIfs();
  assert.equal(seasons.length, 7);
  assert.ok(seasons.every(s => s.year !== '2026' && s.medianResult.finish.length === 12));
});


test('week 17: completed scores resolve all finishes and the champion', () => {
  const file = through(16);
  file.settings.lastScoredWeek = 17;
  file.matchups.push(...file.matchups.filter(m => m.period === 16).map(m => ({ ...structuredClone(m), period: 17 })));
  const { postseason: p } = get2026MedianStandings(file);
  assert.ok(p.champion);
  assert.ok(p.sacko);
  assert.equal(p.finish[p.champion], 1);
  assert.equal(Object.keys(p.finish).length, 12);
  assert.equal(new Set(Object.values(p.finish)).size, 12);
  assert.deepEqual(p.pendingGames, []);
});
