// Liaison entre l'écran « Planificateur » et le moteur tiers de public/moteur/ (licence MIT).
// Logique pure (sans React), testée par `npm test`.
import NOMS from '../data/noms_fr.json' with { type: 'json' };
import { niveauxAniimo } from './optimisation.js';

/** Dernier niveau couvert par public/moteur/data.js. */
export const NIVEAU_MAX = 22;
export const CLE_REGLAGES = 'aniimo_planificateur_v1';

const COMPETENCES = {
  Feu: 'Fire', Eau: 'Water', Plante: 'Grass', Terre: 'Earth', Vent: 'Wind', Foudre: 'Lightning',
  Glace: 'Ice', 'Obscurité': 'Dark', 'Lumière': 'Light', Porter: 'Hauling', Loisir: 'Leisure',
  Artisanat: 'Artisanship', Parfumerie: 'Perfumery',
};
const EN_FRANCAIS = Object.fromEntries(Object.entries(COMPETENCES).map(([fr, en]) => [en, fr]));

export const nomFr = (nom) => NOMS[nom] || nom;

export function lireReglages(texte, niveauActuel) {
  let r = {};
  try { r = JSON.parse(texte) || {}; } catch { /* réglages illisibles : défauts */ }
  const niveau = Number.isInteger(r.niveau) ? r.niveau : niveauActuel;
  return {
    niveau: Math.min(NIVEAU_MAX, Math.max(1, niveau)),
    objectif: r.objectif === 'niveau' ? 'niveau' : 'pieces',
    mesAniimo: r.mesAniimo === true,
    electrique: r.electrique !== false,
    temperature: r.temperature !== false,
  };
}

/** Entrées du moteur : tout ce que le niveau autorise. `maintenant` en secondes (recettes de saison). */
export function entreesMoteur(D, P, reglages, maintenant, competences = null) {
  const { niveau, objectif, electrique, temperature } = reglages;
  const limites = P.rvLimits(D, niveau);
  const facilities = {};
  for (const [nom, count] of Object.entries(limites.counts)) {
    if (count > 0 && limites.facilities[nom]) facilities[nom] = { count, level: limites.facilities[nom] };
  }
  const entrees = {
    rv: niveau, cap: D.rvCaps[niveau] || 0, facilities, modules: limites.modules, now: maintenant,
    fastRv: objectif === 'niveau' && niveau < P.maxRv(D) ? niveau + 1 : null,
    power: electrique, devices: temperature,
  };
  if (competences) entrees.abilityLevels = competences;
  return entrees;
}

/** Meilleur niveau par compétence (noms du moteur) parmi les Aniimo de l'équipe. */
export function competencesEquipe(equipe, db, niveauxDb) {
  const out = {};
  for (const a of db.filter((x) => equipe.includes(x.nom))) {
    for (const [fr, niveau] of Object.entries(niveauxAniimo(a, niveauxDb))) {
      const en = COMPETENCES[fr];
      if (en) out[en] = Math.max(out[en] || 0, niveau);
    }
  }
  return out;
}

/** Compétences demandées par le plan (ex. « Fire 3+ ») que l'équipe n'a pas. */
export function competencesManquantes(besoins, competences) {
  const manques = new Set();
  for (const cle of Object.keys(besoins || {})) {
    const m = cle.match(/^(\w+) (\d)\+/);
    if (m && (competences[m[1]] || 0) < Number(m[2])) manques.add(`${EN_FRANCAIS[m[1]] || m[1]} niv. ${m[2]}`);
  }
  return [...manques].sort((a, b) => a.localeCompare(b, 'fr'));
}

/** Heures avant l'amélioration : total du moteur, sinon rythme du plan (fraction par heure). */
export function delaiHeures(temps, rythme) {
  if (Number.isFinite(temps?.totalHours)) return temps.totalHours;
  return rythme > 0 ? 1 / rythme : null;
}

/** « Strawberry x26 + Wood Block x122 » → « Fraise ×26 + Bloc de bois ×122 ». */
export function produitFr(texte) {
  return (texte || '').split(' + ').map((p) => {
    const m = p.match(/^(.*?) x([\d.]+)$/);
    return m ? `${nomFr(m[1])} ×${m[2]}` : nomFr(p);
  }).join(' + ');
}

const ZONES = { 'Heat Furnace': 'Fournaise', 'Cooling Unit': 'Climatisation', Sunlamp: 'Lampe solaire' };
export const zoneFr = (zone) => (zone ? ZONES[zone.split(' (')[0]] || zone : null);

/** Compétences demandées par un poste, sans doublon. */
export function travailFr(worker) {
  if (worker === 'E-mode') return 'Électrique';
  const arrosage = /\(watering\)/.test(worker || '');
  const liste = [...new Set([...(worker || '').matchAll(/(\w+) (\d)\+/g)].map((m) => `${EN_FRANCAIS[m[1]] || m[1]} ${m[2]}`))];
  return liste.join(', ') + (arrosage ? ' (arrosage)' : '');
}

/** Une ligne par poste du plan. `equipe` : [{ nom, competences }] pour nommer ceux qui peuvent y travailler. */
export function postes(plan, equipe = []) {
  return (plan.lines || []).map((l) => {
    const demandes = [...(l.worker || '').matchAll(/(\w+) (\d)\+/g)];
    return {
      cle: `${l.facility}-${l.recipeId}-${l.zone}-${l.worker}`,
      installation: nomFr(l.facility),
      produit: produitFr(l.makes),
      nombre: l.kind === 'bench' && l.benches ? l.benches : Math.ceil(l.count - 1e-6),
      zone: zoneFr(l.zone),
      travail: travailFr(l.worker),
      equipe: equipe.filter((a) => demandes.some((m) => (a.competences[m[1]] || 0) >= Number(m[2]))).map((a) => a.nom),
    };
  });
}

export const avertissementFr = (texte) => (texte.startsWith('No Aniimo left for production')
  ? 'Aucun Aniimo disponible pour produire à ce niveau.' : texte);
