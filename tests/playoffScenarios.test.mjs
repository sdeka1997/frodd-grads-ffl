import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlayoffScenarios } from '../src/utils/playoffScenarios.ts';

const games = [{ a: 1, b: 4, aPoints: 100, bPoints: 90 }, { a: 2, b: 3, aPoints: 110, bPoints: 100 }];
const teams = [
  { id: 1, wins: 5, ties: 0, points: 500 },
  { id: 2, wins: 3, ties: 0, points: 400 },
  { id: 3, wins: 3, ties: 0, points: 390 },
  { id: 4, wins: 0, ties: 0, points: 300 },
];

test('guaranteed clinch and elimination, with a contested final spot', () => {
  assert.deepEqual(calculatePlayoffScenarios(teams, games, 2, false), { 1: 'clinched', 2: 'contending', 3: 'contending', 4: 'eliminated' });
});

test('a final week uses the actual matchup outcomes and points-for', () => {
  assert.deepEqual(calculatePlayoffScenarios(teams, games, 2, true), { 1: 'clinched', 2: 'clinched', 3: 'eliminated', 4: 'eliminated' });
});

test('a record tie across the cutoff stays unresolved while points can change', () => {
  const tied = teams.map(t => ({ ...t, wins: 3 }));
  assert.deepEqual(calculatePlayoffScenarios(tied, games, 2, false), { 1: 'contending', 2: 'contending', 3: 'contending', 4: 'contending' });
});

test('identical final records and points at the cutoff are not decided arbitrarily', () => {
  const tied = teams.map(t => ({ ...t, wins: 3, points: 100 }));
  const finals = [{ a: 1, b: 4, aPoints: 0, bPoints: 0 }, { a: 2, b: 3, aPoints: 0, bPoints: 0 }];
  assert.deepEqual(calculatePlayoffScenarios(tied, finals, 2, true), { 1: 'contending', 2: 'contending', 3: 'contending', 4: 'contending' });
});

test('incomplete matchup data cannot silently produce a clinch', () => {
  assert.throws(() => calculatePlayoffScenarios(teams, games.slice(0, 1), 2, false), /incomplete/);
});
