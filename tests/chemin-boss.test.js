import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indicePinBoss, cheminVersBoss } from '../src/lib/chemin-boss.js';

const PLAN_SANS_BOSS = { id: '1', ratio: 1, pins: [{ type: 'door-main', x: 10, y: 10 }], boss: null };

const PLAN_BOSS = {
  id: '20075',
  ratio: 1,
  pins: [
    { type: 'door-main', x: 0, y: 0 },
    { type: 'boss', x: 90, y: 90, nom: 'Turbulaine orageux Alpha' },
  ],
  boss: {
    nom: 'Turbulaine orageux Alpha',
    x: 90,
    y: 90,
    chemins: [
      {
        k: 'door',
        i: 0,
        x: 0,
        y: 0,
        segments: [[[0, 0], [50, 0], [50, 50], [90, 90]]],
      },
      {
        k: 'key',
        i: 1,
        x: 10,
        y: 80,
        segments: [
          [[10, 80], [20, 80]],
          [[70, 80], [90, 90]],
        ],
      },
    ],
  },
};

test('indicePinBoss : trouve le pin boss ou renvoie -1', () => {
  assert.equal(indicePinBoss(PLAN_SANS_BOSS), -1);
  assert.equal(indicePinBoss(PLAN_BOSS), 1);
});

test('cheminVersBoss : null sans boss', () => {
  assert.equal(cheminVersBoss(PLAN_SANS_BOSS), null);
});

test('cheminVersBoss : sans position joueur, renvoie la route de la porte principale', () => {
  const c = cheminVersBoss(PLAN_BOSS);
  assert.deepEqual(c.segments, PLAN_BOSS.boss.chemins[0].segments);
});

test('cheminVersBoss : tronque la partie déjà parcourue derrière le joueur', () => {
  const c = cheminVersBoss(PLAN_BOSS, { x: 50, y: 25 });
  assert.equal(c.segments.length, 1);
  const seg = c.segments[0];
  assert.ok(Math.abs(seg[0][0] - 50) < 0.01 && Math.abs(seg[0][1] - 25) < 0.01);
  assert.deepEqual(seg.at(-1), [90, 90]);
  assert.equal(seg.length, 3); // [50,25] -> [50,50] -> [90,90]
});

test('cheminVersBoss : bascule sur l\'aile du joueur et conserve le second segment après portail', () => {
  const c = cheminVersBoss(PLAN_BOSS, { x: 12, y: 80 });
  assert.equal(c.segments.length, 2);
  assert.ok(Math.abs(c.segments[0][0][0] - 12) < 0.01);
  assert.deepEqual(c.segments[1], [[70, 80], [90, 90]]);
});
