import { test } from 'node:test';
import assert from 'node:assert/strict';
import PLANS from '../src/data/sanctuaire_plans.json' with { type: 'json' };
import OBSERVES from '../src/data/boss_observes.json' with { type: 'json' };
import { ajouterBossObserves } from '../src/lib/boss-observes.js';
import { indicePinBoss } from '../src/lib/chemin-boss.js';

test('le plan 61 gagne Stellaris sans perdre le boss fixe', () => {
  const avant = PLANS.find((p) => p.numero === 61);
  const apres = ajouterBossObserves(PLANS, OBSERVES).find((p) => p.numero === 61);
  assert.equal(apres.pins.length, avant.pins.length + 1);
  assert.equal(apres.pins.at(-1).nom, 'Stellaris Alpha');
  assert.equal(indicePinBoss(apres), indicePinBoss(avant));
  assert.equal(apres.comptes.boss, 2);
});
