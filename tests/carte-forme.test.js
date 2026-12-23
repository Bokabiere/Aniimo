// Carte plein écran réelle (partie sur le plan 71), comparée aux masques des miniatures.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { observerForme, classerForme, planSur } from '../src/lib/carte-forme.js';
import { preparerRef } from '../src/lib/localisation.js';

const lire = (n) => zlib.gunzipSync(fs.readFileSync(new URL(`./fixtures/${n}`, import.meta.url)));

test('carte plein écran : le plan 71 est reconnu sans ambiguïté', () => {
  const obs = observerForme(new Uint8Array(lire('carte-plan71.rgba.gz')), 1280, 720);
  assert.ok(obs);
  const { refs } = JSON.parse(lire('trajet-plan71.json.gz'));
  const prets = refs.map((r) => ({ id: r.numero, refPad: preparerRef(new Uint8Array(Buffer.from(r.masque, 'base64')), r.largeur, r.hauteur, 40) }));
  assert.equal(planSur(classerForme(obs, prets))?.id, 71);
});

test('un écran clair (inventaire) n\'est pas pris pour la carte', () => {
  assert.equal(observerForme(new Uint8Array(640 * 360 * 4).fill(220), 640, 360), null);
});
