import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { STRUCTURE_UNLOCK_LEVELS } from '../src/lib/structures.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const RECETTES = load('recettes.json');
const ANIIMO = load('aniimo_db.json');
const ROLES = load('aniimo_roles.json');
const NIVEAUX = load('niveaux.json');
const GRAINES = load('graines_db.json');
const SANCTUAIRE_PLANS = load('sanctuaire_plans.json');

const ELEMENTS = ['Feu', 'Eau', 'Plante', 'Terre', 'Vent', 'Foudre', 'Glace', 'Obscurité', 'Lumière'];
const CAPACITES = ['Porter', 'Artisanat', 'Loisir', 'Parfumerie'];
const CAPACITES_OU_AUCUNE = [...CAPACITES, 'Aucune'];

// ---------- recettes ----------
test('recettes : identifiants uniques', () => {
  const ids = RECETTES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('recettes : champs obligatoires et dimensions 1..5', () => {
  for (const r of RECETTES) {
    assert.ok(r.id && r.nom && r.structure, `${r.id}: id/nom/structure manquant`);
    assert.ok(Number.isInteger(r.w) && r.w >= 1 && r.w <= 5, `${r.id}: largeur invalide`);
    assert.ok(Number.isInteger(r.h) && r.h >= 1 && r.h <= 5, `${r.id}: hauteur invalide`);
    assert.ok(r.tempsMin > 0, `${r.id}: tempsMin <= 0`);
    assert.ok(r.profit >= 0, `${r.id}: profit négatif`);
    assert.equal(typeof r.input, 'object', `${r.id}: input manquant`);
  }
});

test('recettes : quantités entières positives en entrée et en sortie', () => {
  for (const r of RECETTES) {
    for (const [nom, q] of [...Object.entries(r.input), ...Object.entries(r.output || {})]) {
      assert.ok(Number.isFinite(q) && q > 0, `${r.id}: quantité invalide pour « ${nom} »`);
    }
  }
});

test('recettes : une sortie est requise, sauf pour les installations d\'aura ou de repos', () => {
  for (const r of RECETTES) {
    const sansSortie = !r.output || Object.keys(r.output).length === 0;
    if (sansSortie) {
      assert.ok(r.providesAura || ['Repos', 'Chaleur'].includes(r.capacite), `${r.id} « ${r.nom} » n'a aucune sortie`);
    }
  }
});

test('recettes : auras valides', () => {
  for (const r of RECETTES) {
    if (r.needsAura) assert.ok(['Frais', 'Chaud'].includes(r.needsAura), `${r.id}: needsAura « ${r.needsAura} »`);
    if (r.providesAura) {
      assert.ok(['Frais', 'Chaud'].includes(r.providesAura.type), `${r.id}: providesAura invalide`);
      assert.ok(r.providesAura.range > 0);
    }
  }
});

test('recettes : pas de doublon nom + structure', () => {
  const keys = RECETTES.map((r) => `${r.nom}|${r.structure}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('recettes : chaque structure a un palier de déblocage exact', () => {
  const known = new Set(Object.keys(STRUCTURE_UNLOCK_LEVELS).map((k) => k.toLowerCase()));
  const unknown = [...new Set(RECETTES.map((r) => r.structure))].filter((s) => !known.has(s.toLowerCase()));
  assert.deepEqual(unknown, []);
});

test('recettes : valeurs vérifiées en ligne le 2026-10-03', () => {
  const byId = Object.fromEntries(RECETTES.map((r) => [r.id, r]));
  assert.deepEqual(byId.r1.output, { Blé: 42 });
  assert.equal(byId.r1.tempsMin, 20);
  assert.deepEqual(byId.r2.output, { Fraise: 26 });
  assert.equal(byId.r2.tempsMin, 40);
  assert.deepEqual(byId.r4.output, { 'Pomme de terre': 46 });
  assert.equal(byId.r4.tempsMin, 40);
});

test('recettes : pas de gabarits (1×1, 30 min, profit 0) issus de l\'import automatique', () => {
  const gabarits = RECETTES.filter((r) => /^r\d{3}$/.test(r.id) && r.w === 1 && r.h === 1 && r.tempsMin === 30 && r.profit === 0 && r.structure !== 'Machine à Aniipod');
  assert.equal(gabarits.length, 0, `${gabarits.length} gabarits restants`);
});

test('recettes : structures sans rôle d\'Aniimo', () => {
  const sansRole = [...new Set(RECETTES.map((r) => r.structure))].filter((s) => !ROLES[s]);
  assert.deepEqual(sansRole, ['Zone de coupe']);
});

test('recettes : pas de recette « Pain » dans un four (le pain se fait à l\'Attrape-popote)', () => {
  assert.ok(!RECETTES.some((r) => r.id === 'r14' || r.structure === 'Four à cheminée'));
});

// ---------- aniimo ----------
test('aniimo : noms uniques, capacité et élément valides', () => {
  assert.equal(new Set(ANIIMO.map((a) => a.nom)).size, ANIIMO.length);
  for (const a of ANIIMO) {
    assert.ok(CAPACITES_OU_AUCUNE.includes(a.capacite), `${a.nom}: capacité « ${a.capacite} »`);
    assert.ok(Array.isArray(a.elements) && a.elements.includes(a.element), `${a.nom}: elements doit contenir element`);
    for (const e of a.elements) assert.ok(ELEMENTS.includes(e), `${a.nom}: élément « ${e} »`);
    assert.ok(ELEMENTS.includes(a.element), `${a.nom}: élément « ${a.element} »`);
    assert.ok(a.capacite === 'Aucune' ? a.nivMax >= 1 && a.nivMax <= 4 : [3, 4].includes(a.nivMax), `${a.nom}: nivMax ${a.nivMax}`);
    assert.equal(a.score, a.nivMax, `${a.nom}: score ≠ nivMax`);
  }
});

test('aniimo : répartition des capacités conforme à la source (38 / 20 / 18 / 2)', () => {
  const count = (c) => ANIIMO.filter((a) => a.capacite === c).length;
  assert.deepEqual([count('Porter'), count('Artisanat'), count('Loisir'), count('Parfumerie')], [38, 20, 18, 2]);
});

test('aniimo : compétences d\'élément multiples et ajouts du 2026-10-03', () => {
  const parNom = Object.fromEntries(ANIIMO.map((a) => [a.nom, a]));
  assert.deepEqual(parNom.Givrotus.elements, ['Eau', 'Glace']);
  assert.equal(parNom.Mandibouille.element, 'Vent');
  assert.equal(ANIIMO.filter((a) => a.capacite === 'Aucune').length, 9);
  assert.equal(ANIIMO.length, 87);
});

test('aniimo : éléments corrigés le 2026-10-03', () => {
  const el = Object.fromEntries(ANIIMO.map((a) => [a.nom, a.element]));
  assert.equal(el.Bastiroc, 'Terre');
  assert.equal(el.Loufeuteau, 'Feu');
  assert.equal(el.Lunara, 'Lumière');
  assert.equal(el.Iris, 'Plante');
  assert.equal(el.Eko, 'Vent');
  assert.equal(el.Luminelle, 'Foudre');
});

test('rôles : chaque entrée est un élément ou une capacité connue', () => {
  const valides = [...ELEMENTS, ...CAPACITES.filter((c) => c !== 'Porter')];
  for (const [structure, role] of Object.entries(ROLES)) {
    for (const e of role.elements) assert.ok(valides.includes(e), `${structure}: « ${e} »`);
  }
});

// ---------- niveaux ----------
test('niveaux : de 2 à 20, sans trou, valeurs strictement croissantes', () => {
  assert.deepEqual(NIVEAUX.map((n) => n.niveau), Array.from({ length: 19 }, (_, i) => i + 2));
  for (let i = 1; i < NIVEAUX.length; i++) {
    assert.ok(NIVEAUX[i].aniimo > NIVEAUX[i - 1].aniimo, `niveau ${NIVEAUX[i].niveau}: aniimo`);
    assert.ok(NIVEAUX[i].pieces > NIVEAUX[i - 1].pieces, `niveau ${NIVEAUX[i].niveau}: pièces`);
    assert.ok(NIVEAUX[i].dureeMin > NIVEAUX[i - 1].dureeMin, `niveau ${NIVEAUX[i].niveau}: durée`);
  }
});

test('niveaux : matériaux détaillés de 7 à 20', () => {
  for (const n of NIVEAUX.filter((x) => x.niveau >= 7)) {
    assert.equal(n.materiaux?.length, 2, `niveau ${n.niveau}`);
    for (const m of n.materiaux) assert.ok(m.nom && m.qte > 0);
  }
});

test('niveaux : coût du niveau 20 vérifié en ligne (20 800 000)', () => {
  assert.equal(NIVEAUX.at(-1).pieces, 20800000);
});

// ---------- graines ----------
test('graines : champs complets et niveaux dans 1..20', () => {
  for (const g of GRAINES) {
    assert.ok(g.culture && g.graine && g.structure && g.raw_text);
    assert.ok(['Ferme', 'Pépinière'].includes(g.structure), `${g.culture}: structure`);
    assert.ok(Number.isInteger(g.niveau_requis) && g.niveau_requis >= 1 && g.niveau_requis <= 20);
    assert.ok(g.minutes > 0 && g.pieces > 0 && g.pieces_h > 0);
    assert.ok(g.bois_h >= 0);
  }
});

test('graines : un palier plus rentable ne se débloque pas plus tôt que le palier inférieur', () => {
  const parCulture = {};
  for (const g of GRAINES) (parCulture[`${g.culture}|${g.structure}`] ??= []).push(g);
  for (const [cle, lignes] of Object.entries(parCulture)) {
    const tri = [...lignes].sort((a, b) => a.pieces - b.pieces);
    for (let i = 1; i < tri.length; i++) {
      assert.ok(tri[i].niveau_requis >= tri[i - 1].niveau_requis, `${cle}: niveaux incohérents`);
    }
  }
});

test('graines : niveaux requis vérifiés en ligne le 2026-10-03', () => {
  const niveau = (prefixe) => GRAINES.find((g) => g.raw_text.startsWith(prefixe)).niveau_requis;
  assert.equal(niveau('Fraise×26'), 17);
  assert.equal(niveau('Fraise×8'), 9);
  assert.equal(niveau('Riz×79'), 12);
  assert.equal(niveau('Riz×18'), 5);
  assert.equal(niveau('Pomme de terre×46'), 8);
  assert.equal(niveau('Pomme de terre×2'), 2);
  assert.equal(niveau('Blé×42'), 3);
  assert.equal(niveau('Blé×5'), 1);
});

test('recettes : ingrédients conformes au relevé aniimotools.dev', () => {
  const txt = readFileSync(new URL('../scripts/reference/recettes_ingredients_site.txt', import.meta.url), 'utf8');
  let station = null;
  let verifiees = 0;
  const ecarts = [];
  for (const brut of txt.split(/\r?\n/)) {
    const l = brut.trim();
    if (l.startsWith('## ')) { station = l.slice(3); continue; }
    if (!l || l.startsWith('#')) continue;
    const [nom, ing] = l.split(' | ');
    const attendu = Object.fromEntries(ing.split(', ').map((a) => { const i = a.lastIndexOf('×'); return [a.slice(0, i), Number(a.slice(i + 1))]; }));
    const r = RECETTES.find((x) => x.structure === station && x.nom === nom);
    if (!r) { ecarts.push(`${station} / ${nom} : recette absente`); continue; }
    verifiees++;
    if (JSON.stringify(Object.entries(r.input).sort()) !== JSON.stringify(Object.entries(attendu).sort())) ecarts.push(`${r.id} ${nom}`);
  }
  assert.ok(verifiees >= 149, `${verifiees} recettes vérifiées`);
  assert.deepEqual(ecarts, []);
});

// ---------- sanctuaire ----------
test('sanctuaire : plans complets, portes présentes et miniatures existantes', () => {
  assert.ok(SANCTUAIRE_PLANS.length >= 30, `${SANCTUAIRE_PLANS.length} plans`);
  assert.equal(new Set(SANCTUAIRE_PLANS.map((p) => p.id)).size, SANCTUAIRE_PLANS.length);
  assert.equal(new Set(SANCTUAIRE_PLANS.map((p) => p.numero)).size, SANCTUAIRE_PLANS.length);

  const diffsValides = new Set(['cauchemar-chaos', 'difficile', 'debutant']);
  const dirsValides = new Set(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
  for (const p of SANCTUAIRE_PLANS) {
    assert.ok(diffsValides.has(p.difficulte), `Plan ${p.numero}: difficulté invalide « ${p.difficulte} »`);
    assert.ok(dirsValides.has(p.direction), `Plan ${p.numero}: direction invalide « ${p.direction} »`);
    assert.ok(typeof p.ratio === 'number' && p.ratio > 0, `Plan ${p.numero}: ratio invalide`);
    assert.ok(p.depart && p.depart.x >= 0 && p.depart.x <= 100 && p.depart.y >= 0 && p.depart.y <= 100, `Plan ${p.numero}: depart invalide`);
    const typesPins = new Set((p.pins || []).map((pin) => pin.type));
    assert.ok(typesPins.has('door-main') && typesPins.has('door-side'), `Plan ${p.numero}: portes manquantes`);
    assert.ok(p.comptes && Object.keys(p.comptes).length > 0, `Plan ${p.numero}: comptes vides`);
    assert.ok(existsSync(new URL(`../public/${p.image}`, import.meta.url)), `Plan ${p.numero}: image absente (${p.image})`);

    const pinsBoss = (p.pins || []).filter((pin) => pin.type === 'boss');
    if (p.boss) {
      assert.ok(p.boss.nom && typeof p.boss.nom === 'string', `Plan ${p.numero}: nom de boss manquant`);
      assert.ok(p.boss.x >= 0 && p.boss.x <= 100 && p.boss.y >= 0 && p.boss.y <= 100, `Plan ${p.numero}: coordonnées boss invalides`);
      assert.equal(pinsBoss.length, 1, `Plan ${p.numero}: pin boss attendu`);
      assert.equal(pinsBoss[0].nom, p.boss.nom, `Plan ${p.numero}: nom du pin boss incohérent`);
      assert.equal(p.comptes.boss, 1, `Plan ${p.numero}: comptes.boss attendu = 1`);
      assert.ok(Array.isArray(p.boss.chemins) && p.boss.chemins.length >= 15, `Plan ${p.numero}: chemins boss manquants`);
      assert.ok(p.boss.chemins.some((c) => c.k === 'door' && c.i === 0), `Plan ${p.numero}: chemin porte principale absent`);
      for (const c of p.boss.chemins) {
        const fin = c.segments.at(-1).at(-1);
        assert.ok(Math.hypot(fin[0] - p.boss.x, fin[1] - p.boss.y) <= 2, `Plan ${p.numero}: chemin ne termine pas au boss`);
      }
    } else {
      assert.equal(pinsBoss.length, 0, `Plan ${p.numero}: pin boss inattendu`);
    }
  }
  assert.ok(existsSync(new URL('../public/aniimo/sanctuaire/marks/boss.webp', import.meta.url)), 'Icône boss.webp absente');
  assert.equal(SANCTUAIRE_PLANS.filter((p) => p.boss).length, 13, '13 plans avec boss attendus');

  const avecPortails = SANCTUAIRE_PLANS.filter((p) => p.portails);
  assert.deepEqual(avecPortails.map((p) => p.numero), [71, 72, 73, 74, 75, 76, 77, 78, 79, 80]);
  for (const p of avecPortails) {
    assert.ok(Array.isArray(p.portails.entrees) && p.portails.entrees.length >= 5, `Plan ${p.numero}: entrees portails`);
    assert.equal(p.portails.sorties.length, 2, `Plan ${p.numero}: 2 sorties de portails attendues`);
    for (const pt of [...p.portails.entrees, ...p.portails.sorties]) {
      assert.ok(pt.x >= 0 && pt.x <= 100 && pt.y >= 0 && pt.y <= 100, `Plan ${p.numero}: coordonnée portail hors bornes`);
    }
  }
  for (const p of SANCTUAIRE_PLANS.filter((x) => !x.portails)) {
    assert.equal(p.portails, null, `Plan ${p.numero}: portails doit être null`);
  }
});
