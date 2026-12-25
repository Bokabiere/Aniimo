import test from 'node:test';
import assert from 'node:assert/strict';
import { cumulerPortes } from '../src/lib/portes.js';

test('portes : trois vues départagent deux plans proches', () => {
  const c = {};
  assert.equal(cumulerPortes(c, [{ id: 35, score: 0.83 }, { id: 31, score: 0.81 }]), null);
  assert.equal(cumulerPortes(c, [{ id: 31, score: 0.74 }, { id: 35, score: 0.64 }]), null);
  assert.equal(cumulerPortes(c, [{ id: 31, score: 0.78 }, { id: 35, score: 0.6 }]), 31);
});

test('portes : une vue trop floue est ignorée', () => {
  const c = {};
  assert.equal(cumulerPortes(c, [{ id: 31, score: 0.3 }]), null);
  assert.equal(c.n, undefined);
});
