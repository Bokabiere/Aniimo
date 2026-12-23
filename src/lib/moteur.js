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
  if (temps?.totalHours != null) return temps.totalHours;
  return rythme > 0 ? 1 / rythme : null;
}
