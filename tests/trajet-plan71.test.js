// Partie réelle enregistrée sur le plan 71 (vérifié sur la carte ouverte en jeu) : l'outil proposait 77, 78 ou 80.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { analyserMinimap, TAILLE_SALLE_REF } from '../src/lib/salle-depart.js';
import { preparerRef, echantillonnerMinimap, localiser, RAYON_DISQUE } from '../src/lib/localisation.js';

test('trajet réel : le plan 71 colle mieux que tous les autres à l\'échelle du cercle', () => {
  const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/trajet-plan71.json.gz', import.meta.url))));
  const vues = f.images
    .map((im) => analyserMinimap(new Uint8Array(Buffer.from(im.rgba, 'base64')), im.w, im.h, { rayon: f.rayon, centreAttendu: { x: 123, y: 104 } }))
    .filter((mm) => mm && mm.centre && Math.hypot(mm.centre.x - 123, mm.centre.y - 104) < 14);
  assert.ok(vues.length >= 8, `${vues.length} images utiles`);
  const rayon = Math.round(RAYON_DISQUE * TAILLE_SALLE_REF);
  const scores = f.refs.map((r) => {
    const ref = preparerRef(new Uint8Array(Buffer.from(r.masque, 'base64')), r.largeur, r.hauteur, rayon + 2);
    let total = 0;
    for (const mm of vues) {
      const res = localiser(echantillonnerMinimap(mm.plein, mm.w, mm.h, mm.centre, TAILLE_SALLE_REF / f.rayon, rayon, 2), ref, { pas: 3 });
      total += res ? Math.max(0, res.corr) : 0;
    }
    return { numero: r.numero, score: total / vues.length };
  }).sort((a, b) => b.score - a.score);
  assert.equal(scores[0].numero, 71, JSON.stringify(scores.slice(0, 3)));
});
