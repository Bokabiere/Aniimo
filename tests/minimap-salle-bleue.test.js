// Capture réelle en jeu : salle d'arrivée à sol bleu, devant un portail.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { analyserMinimap, rayonCercleMinimap } from '../src/lib/salle-depart.js';

const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/minimap-salle-bleue.json.gz', import.meta.url))));
const rgba = new Uint8Array(Buffer.from(f.rgba, 'base64'));
const rayon = rayonCercleMinimap(f.video.w, f.video.h);
const mm = analyserMinimap(rgba, f.w, f.h, { rayon });

test('minimap réelle : seul l\'intérieur du cercle est lu', () => {
  assert.ok(mm && mm.centre);
  for (let y = 0; y < f.h; y++) {
    for (let x = 0; x < f.w; x++) {
      if (mm.plein[y * f.w + x]) assert.ok(Math.hypot(x - mm.centre.x, y - mm.centre.y) <= rayon, `sol hors du cercle en ${x},${y}`);
    }
  }
  assert.equal(mm.portes.bleu, null); // l'icône du coéquipier 1P n'est pas une porte
});

test('minimap réelle : le sol bleu de la salle compte comme du sol', () => {
  // Pixel (160, 105) de la capture : sol bleu au nord-ouest du joueur.
  assert.equal(mm.plein[105 * f.w + 160], 1);
});
