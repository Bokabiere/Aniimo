// Capture réelle en jeu : salle d'arrivée à sol bleu, devant un portail (plan 75 ou 76, identiques à cet endroit).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { analyserMinimap, rayonCercleMinimap, taillesDepuisRayon } from '../src/lib/salle-depart.js';
import { preparerRef, RAYON_DISQUE } from '../src/lib/localisation.js';
import { recalageGlobalInitial, classerHypotheses } from '../src/lib/suivi.js';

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

test('minimap réelle : les plans 75 et 76 arrivent en tête', () => {
  const refs = f.refs.map((r) => ({
    id: r.id, numero: r.numero, taille: r.taille,
    refPad: preparerRef(new Uint8Array(Buffer.from(r.masque, 'base64')), r.largeur, r.hauteur, Math.ceil(RAYON_DISQUE * r.taille) + 2),
  }));
  const { hyps } = recalageGlobalInitial(refs, mm, mm.centre, null, taillesDepuisRayon(rayon));
  const [a, b, c] = classerHypotheses(hyps);
  const num = (h) => refs.find((r) => r.id === h.id).numero;
  assert.deepEqual([num(a), num(b)].sort(), [75, 76]);
  assert.ok(a.score >= 0.95, `score ${a.score}`);
  assert.ok(b.score - c.score >= 0.05, `écart avec le 3e : ${b.score - c.score}`);
});
