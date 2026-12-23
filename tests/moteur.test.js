import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { NIVEAU_MAX, lireReglages, entreesMoteur, competencesEquipe, competencesManquantes, delaiHeures, nomFr, produitFr, travailFr, postes, avertissementFr, aniimoNecessaires, libelleBloc, couperTexte } from '../src/lib/moteur.js';

const require = createRequire(import.meta.url);
const D = require('../public/moteur/data.js');
const P = require('../public/moteur/planner.js');
const H = require('../public/moteur/homemap.js');
const base = { niveau: 11, objectif: 'pieces', mesAniimo: false, electrique: true, temperature: true };

test('réglages illisibles : défauts au niveau actuel', () => {
  const attendu = { niveau: 12, objectif: 'pieces', mesAniimo: false, electrique: true, temperature: true };
  assert.deepEqual(lireReglages(null, 12), attendu);
  assert.deepEqual(lireReglages('{oups', 12), attendu);
  assert.deepEqual(lireReglages('null', 12), attendu);
});
test('niveau borné entre 1 et le maximum des données', () => {
  assert.equal(NIVEAU_MAX, P.maxRv(D));
  assert.equal(lireReglages('{"niveau":40}', 5).niveau, NIVEAU_MAX);
  assert.equal(lireReglages('{"niveau":0}', 5).niveau, 1);
});
test('entrées : tout ce que le niveau autorise', () => {
  const e = entreesMoteur(D, P, base, 0);
  assert.equal(e.rv, 11);
  assert.equal(e.cap, D.rvCaps[11]);
  assert.ok(e.facilities.Farmland.count > 0);
  assert.equal(e.fastRv, null);
  assert.equal(entreesMoteur(D, P, { ...base, objectif: 'niveau' }, 0).fastRv, 12);
});
test('dernier niveau : « niveau suivant » retombe sur les pièces', () => {
  assert.equal(entreesMoteur(D, P, { ...base, niveau: NIVEAU_MAX, objectif: 'niveau' }, 0).fastRv, null);
});
test('options : électricité et température', () => {
  const e = entreesMoteur(D, P, { ...base, electrique: false, temperature: false }, 0);
  assert.equal(e.power, false);
  assert.equal(e.devices, false);
});
test('compétences de mon équipe : meilleur niveau par compétence', () => {
  const db = [{ nom: 'A', capacite: 'Porter', nivMax: 2, elements: ['Feu'] }, { nom: 'B', capacite: 'Aucune', nivMax: 3, elements: ['Feu'] }];
  assert.deepEqual(competencesEquipe(['A', 'B'], db, {}), { Fire: 3, Hauling: 2 });
  assert.deepEqual(competencesEquipe([], db, {}), {});
});
test('équipe incomplète : les compétences manquantes sont nommées', () => {
  const besoins = { 'Fire 3+': 1, 'Water 1+': 2, 'Leisure 3+ Iris family': 1 };
  assert.deepEqual(competencesManquantes(besoins, { Fire: 2, Water: 1 }), ['Feu niv. 3', 'Loisir niv. 3 (famille Iris, à vérifier)']);
});
test('délai : total connu, sinon rythme, sinon inconnu', () => {
  assert.equal(delaiHeures({ totalHours: 5 }, 0.01), 5);
  assert.equal(delaiHeures({ totalHours: null }, 0.25), 4);
  assert.equal(delaiHeures(null, null), null);
});
test('nom sans traduction : anglais', () => {
  assert.equal(nomFr('Wheat'), 'Blé');
  assert.equal(nomFr('Farmland'), 'Ferme');
  assert.equal(nomFr('Inconnu X'), 'Inconnu X');
});
test('chaque installation et chaque produit déjà connu de l’outil a son nom français', () => {
  const lire = (f) => JSON.parse(readFileSync(new URL('../src/data/' + f, import.meta.url), 'utf8'));
  const fr = lire('noms_fr.json');
  assert.deepEqual(Object.keys(D.facilities).filter((n) => !fr[n]), []);
  const connus = new Set(lire('recettes.json').flatMap((r) => Object.keys(r.output)));
  const traduits = new Set(Object.values(fr));
  // « Argile » et les autres noms de l'outil doivent tous être la traduction d'un nom du moteur.
  assert.deepEqual([...connus].filter((n) => !traduits.has(n) && !['Bois', 'Capitaine Patate', 'Planche', 'Cône sucré', 'Vin de riz sucré premium'].includes(n)), []);
});
test('moteur : niveau 11, un plan et un placement sans chevauchement', () => {
  const plan = P.plan(D, entreesMoteur(D, P, base, 0));
  assert.equal(plan.status, 'optimal');
  assert.ok(plan.lines.length > 0 && plan.coinPerHour > 0);
  const carte = H.buildMap(D, plan, { fast: true });
  const b = carte.items;
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    const [p, q] = [b[i], b[j]];
    assert.ok(!(p.x < q.x + q.w - 1e-9 && q.x < p.x + p.w - 1e-9 && p.y < q.y + q.h - 1e-9 && q.y < p.y + p.h - 1e-9), `${p.id}/${q.id}`);
  }
});
test('niveau 1 : aucun poste mais un avertissement, pas d’erreur', () => {
  const plan = P.plan(D, entreesMoteur(D, P, { ...base, niveau: 1 }, 0));
  assert.equal(plan.lines.length, 0);
  assert.ok(plan.warnings.length > 0);
});

test('libellés du moteur en français', () => {
  assert.equal(produitFr('Strawberry x26 + Wood Block x122'), 'Fraise ×26 + Bloc de bois ×122');
  assert.equal(travailFr('Earth 1+, Grass 1+, Grass 1+ (watering)'), 'Terre 1, Plante 1 (arrosage)');
  assert.equal(travailFr('E-mode'), 'Électrique');
});
test('postes : machines entières, et mes Aniimo capables', () => {
  const plan = { lines: [
    { facility: 'Farmland', makes: 'Wheat x5', count: 3.9999999, kind: 'crop', benches: null, zone: null, worker: 'Grass 1+', recipeId: 1 },
    { facility: 'Jukebox Dryer', makes: 'Dried Strawberries x1', count: 1.08, kind: 'bench', benches: 2, zone: null, worker: 'Dark 2+', recipeId: 2 },
  ] };
  const p = postes(plan, [{ nom: 'Ombre', competences: { Dark: 2 } }, { nom: 'Pousse', competences: { Grass: 1 } }]);
  assert.deepEqual(p.map((x) => [x.installation, x.nombre, x.equipe]), [['Ferme', 4, ['Pousse']], ['Séchoir jukebox', 2, ['Ombre']]]);
});

test('avertissement « aucun Aniimo » traduit, les autres gardés', () => {
  assert.equal(avertissementFr('No Aniimo left for production: cap - reserved - haulers is -2.'), 'Aucun Aniimo disponible pour produire à ce niveau.');
  assert.equal(avertissementFr('Autre'), 'Autre');
});
test('délai infini : inconnu', () => {
  assert.equal(delaiHeures({ totalHours: Infinity }, 0), null);
});

test('métier réservé à une famille : nommé, et aucun Aniimo proposé à tort', () => {
  assert.equal(travailFr('Leisure 2+ Dewy family'), 'Loisir 2 (famille Dewy)');
  const plan = { lines: [{ facility: 'Dewy House', makes: 'Pearl x1', count: 1, kind: 'dedicated', worker: 'Leisure 2+ Dewy family', recipeId: 1 }] };
  assert.deepEqual(postes(plan, [{ nom: 'Autre', competences: { Leisure: 3 } }])[0].equipe, []);
  assert.deepEqual(competencesManquantes({ 'Leisure 2+ Dewy family': 1 }, { Leisure: 3 }), ['Loisir niv. 2 (famille Dewy, à vérifier)']);
});
test('niveau enregistré abandonné quand le niveau du joueur change', () => {
  assert.equal(lireReglages('{"niveau":15,"base":8}', 8).niveau, 15);
  assert.equal(lireReglages('{"niveau":8,"base":8}', 9).niveau, 9);
});
test('délai au rythme du plan : durée des travaux incluse', () => {
  assert.equal(delaiHeures({ totalHours: Infinity, upgradeHours: 2 }, 0.25), 6);
});
test('porteurs : comptés et signalés', () => {
  assert.equal(aniimoNecessaires({ total: 17.2, haulers: 2 }), 20);
  assert.deepEqual(competencesManquantes({}, {}, 2), ['Porter']);
  assert.deepEqual(competencesManquantes({}, { Hauling: 1 }, 2), []);
});

test('bloc du plan : on lit la production, sinon le nom de l’installation', () => {
  const produits = new Map([[1, 'Fraise ×26'], [2, 'Noix de coco ×8 + Bloc de bois ×122']]);
  assert.deepEqual(libelleBloc({ facility: 'Farmland', recipeId: 1 }, produits), { texte: 'Fraise', detail: 'Ferme : Fraise ×26' });
  assert.equal(libelleBloc({ facility: 'Woodland', recipeId: 2 }, produits).texte, 'Noix de coco');
  assert.deepEqual(libelleBloc({ facility: 'Well' }, produits), { texte: 'Puits', detail: 'Puits' });
});
test('texte coupé pour tenir dans le bloc, sans sigle ambigu', () => {
  assert.deepEqual(couperTexte('Noix de coco', 7, 3), ['Noix de', 'coco']);
  assert.deepEqual(couperTexte('Fournaise thermique', 6, 2), ['Fourn.', 'therm.']);
});

test('placement aéré : un passage d’une case entre les installations', () => {
  for (const niveau of [5, 9, 12]) {   // au-delà, le calcul prend des minutes sans HiGHS
    const plan = P.plan(D, entreesMoteur(D, P, { ...base, niveau }, 0));
    const carte = H.buildSpaced(D, plan, { roster: P.roster(P.released(D), plan, false), fast: true });
    assert.equal(carte.gap, 1);
    assert.equal(carte.unplaced.length + carte.unpowered.length, 0);
    for (const [i, a] of carte.items.entries()) for (const b of carte.items.slice(i + 1)) {
      if (a.group && a.group === b.group) continue;   // sous un même appareil : serrées, sinon hors de sa zone
      const ecart = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
      assert.ok(ecart >= 1 - 1e-9, `RV ${niveau} : ${a.facility} / ${b.facility} écart ${ecart}`);
    }
  }
});

test('placement rangé : ateliers ensemble, et chaque type d’enclos ensemble', () => {
  for (const niveau of [5, 9, 12]) {
    const plan = P.plan(D, entreesMoteur(D, P, { ...base, niveau }, 0));
    const carte = H.buildSpaced(D, plan, { roster: P.roster(P.released(D), plan, false), fast: true });
    assert.equal(carte.unplaced.length + carte.unpowered.length, 0);
    const familles = new Map();
    for (const b of carte.items) {
      if (b.group || b.type === 'storage' || b.type === 'generator' || b.type === 'pole') continue;
      const cle = b.type === 'plot' ? `${b.facility} ${b.recipeId}` : b.type === 'facility' && !['Mine', 'Well'].includes(b.facility) ? 'Ateliers' : b.facility;
      familles.set(cle, [...(familles.get(cle) || []), b]);
    }
    for (const [cle, membres] of familles) {
      // d'un membre à l'autre par des passages d'au plus 2 cases
      const vus = [membres[0]];
      for (const a of vus) for (const b of membres) {
        if (!vus.includes(b) && Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h) <= 2 + 1e-9) vus.push(b);
      }
      assert.equal(vus.length, membres.length, `RV ${niveau} : ${cle} ${vus.length}/${membres.length} regroupés`);
    }
  }
});

test('placement rangé : les mines forment un pavé compact, pas une chaîne', () => {
  const plan = P.plan(D, entreesMoteur(D, P, { ...base, niveau: 9 }, 0));
  const mines = H.buildSpaced(D, plan, { roster: P.roster(P.released(D), plan, false), fast: true }).items.filter((b) => b.facility === 'Mine');
  const cote = (axe, taille) => Math.max(...mines.map((m) => m[axe] + m[taille])) - Math.min(...mines.map((m) => m[axe]));
  const surface = cote('x', 'w') * cote('y', 'h');
  assert.ok(surface <= 1.3 * 36 * Math.ceil(mines.length / 2) * 2, `${mines.length} mines sur ${cote('x', 'w')} x ${cote('y', 'h')}`);
});
