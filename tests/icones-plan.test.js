import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import ICONES from '../src/data/icones_plan.json' with { type: 'json' };
import { iconesBloc } from '../src/lib/icones-plan.js';

test('chaque icône annoncée existe', () => {
  for (const [dossier, ids] of [['facility', ICONES.installations], ['item', ICONES.recettes]]) {
    for (const id of Object.values(ids)) assert.ok(existsSync(`public/aniimo/icones/${dossier}_${id}.png`), `${dossier}_${id}`);
  }
});

test('un bloc inconnu n’a pas d’icône', () => {
  assert.deepEqual(iconesBloc({ facility: 'Rien' }), { installation: null, produit: null });
});
