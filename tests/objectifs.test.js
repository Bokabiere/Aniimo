import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fleche, plusProche, estOeuf, estCle, estBoss, detecterProximiteObjectifs } from '../src/lib/objectifs.js';

const plan = { pins: [
  { type: 'nest', x: 80, y: 50 }, { type: 'nest', x: 30, y: 50 }, { type: 'key-gold', x: 50, y: 90 }, { type: 'door-main', x: 50, y: 50 }, { type: 'boss', x: 10, y: 50, nom: 'Boulabée Alpha' },
] };
const dim = { largeur: 200, hauteur: 100, taille: 20 };

test('fleche : 8 directions', () => {
  assert.equal(fleche(1, 0), '→'); assert.equal(fleche(0, 1), '↓'); assert.equal(fleche(-1, 0), '←');
  assert.equal(fleche(0, -1), '↑'); assert.equal(fleche(1, 1), '↘'); assert.equal(fleche(-1, -1), '↖');
});

test('plusProche : œuf le plus proche, distance en salles, éléments faits ignorés', () => {
  const j = { x: 40, y: 50 };
  const o = plusProche(plan, j, new Set(), dim, estOeuf);
  assert.equal(o.i, 1); assert.equal(o.fleche, '←'); assert.equal(o.salles, 1); // 10 % de 200 px = 20 px = 1 salle
  const o2 = plusProche(plan, j, new Set([1]), dim, estOeuf);
  assert.equal(o2.i, 0);
  assert.equal(plusProche(plan, j, new Set([0, 1]), dim, estOeuf), null);
  assert.equal(plusProche(plan, j, new Set(), dim, estCle).i, 2);
  assert.equal(plusProche(plan, j, new Set(), dim, estBoss).i, 4);
  assert.equal(plusProche(plan, j, new Set([4]), dim, estBoss), null);
  assert.equal(plusProche(plan, null, new Set(), dim, estOeuf), null);
});

test('detecterProximiteObjectifs : délai 1,4 s, source fiable requise et reset si éloignement', () => {
  const prox = new Map();
  const faits = new Set();
  const surOeuf = { x: 30, y: 50, source: 'minimap', rayon: 2 };
  const loin = { x: 70, y: 50, source: 'minimap', rayon: 2 };
  const estimee = { x: 30, y: 50, source: 'estimee', rayon: 2 };

  // Mesure non fiable ignorée
  assert.deepEqual(detecterProximiteObjectifs(plan, estimee, faits, dim, prox, 0), []);
  // Trop tôt avant 1,4 s
  assert.deepEqual(detecterProximiteObjectifs(plan, surOeuf, faits, dim, prox, 1.0), []);
  assert.deepEqual(detecterProximiteObjectifs(plan, surOeuf, faits, dim, prox, 2.0), []);
  // S'éloigne avant la fin : compteur réinitialisé
  assert.deepEqual(detecterProximiteObjectifs(plan, loin, faits, dim, prox, 2.2), []);
  // Revient et reste >= 1,4 s : coché automatiquement
  assert.deepEqual(detecterProximiteObjectifs(plan, surOeuf, faits, dim, prox, 3.0), []);
  assert.deepEqual(detecterProximiteObjectifs(plan, surOeuf, faits, dim, prox, 4.5), [1]);
});
