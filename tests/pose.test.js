import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordrePose, cleBloc } from '../src/lib/pose.js';

const b = (facility, x, y, extra = {}) => ({ facility, x, y, w: 2, h: 2, type: 'facility', ...extra });

test('ordre de pose : énergie, entrepôts, appareils, leurs cultures, puis le reste', () => {
  const items = [
    b('Loom', 10, 10),
    b('Farmland', 2, 2, { type: 'plot' }),
    b('Sunlamp', 4, 4, { type: 'device', area: { x: 0, y: 0, w: 8, h: 8 } }),
    b('Storage Unit', 12, 0),
    b('Crackle Generator', 14, 0),
  ];
  assert.deepEqual(ordrePose(items).map((e) => e.bloc.facility), ['Crackle Generator', 'Storage Unit', 'Sunlamp', 'Farmland', 'Loom']);
});

test('dans une étape : de haut en bas puis de gauche à droite', () => {
  const items = [b('Loom', 6, 4), b('Loom', 0, 4), b('Loom', 8, 0)];
  assert.deepEqual(ordrePose(items).map((e) => [e.bloc.x, e.bloc.y]), [[8, 0], [0, 4], [6, 4]]);
});

test('la clé distingue deux blocs', () => {
  assert.notEqual(cleBloc(b('Loom', 0, 0)), cleBloc(b('Loom', 2, 0)));
});
