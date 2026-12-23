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
  // Un niveau choisi à l'écran ne vaut que tant que le niveau du joueur n'a pas changé.
  const garde = Number.isInteger(r.niveau) && (r.base === undefined || r.base === niveauActuel);
  const niveau = garde ? r.niveau : niveauActuel;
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

/** « Leisure 2+ Dewy family, Fire 1+ » → [{ code, niveau, famille }]. */
function metiers(texte) {
  return [...(texte || '').matchAll(/(\w+) (\d)\+(?: (\w+) family)?/g)]
    .map((m) => ({ code: m[1], niveau: Number(m[2]), famille: m[3] || null }));
}

/** Aniimo à loger : postes de production et porteurs. */
export const aniimoNecessaires = (a) => Math.ceil((a.total || 0) + (a.haulers || 0) - 1e-6);

/** Compétences demandées par le plan (ex. « Fire 3+ ») que l'équipe n'a pas. */
export function competencesManquantes(besoins, competences, porteurs = 0) {
  const manques = new Set();
  for (const cle of Object.keys(besoins || {})) {
    for (const { code, niveau, famille } of metiers(cle)) {
      const nom = `${EN_FRANCAIS[code] || code} niv. ${niveau}`;
      // La famille d'un Aniimo n'est pas connue de l'outil : toujours à vérifier par le joueur.
      if (famille) manques.add(`${nom} (famille ${famille}, à vérifier)`);
      else if ((competences[code] || 0) < niveau) manques.add(nom);
    }
  }
  if (porteurs > 0 && !competences.Hauling) manques.add('Porter');
  return [...manques].sort((a, b) => a.localeCompare(b, 'fr'));
}

/** Heures avant l'amélioration : total du moteur, sinon rythme du plan (fraction par heure). */
export function delaiHeures(temps, rythme) {
  if (Number.isFinite(temps?.totalHours)) return temps.totalHours;
  return rythme > 0 ? 1 / rythme + (temps?.upgradeHours || 0) : null;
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
  const liste = [...new Set(metiers(worker).map((m) => `${EN_FRANCAIS[m.code] || m.code} ${m.niveau}${m.famille ? ` (famille ${m.famille})` : ''}`))];
  return liste.join(', ') + (arrosage ? ' (arrosage)' : '');
}

/** Une ligne par poste du plan. `equipe` : [{ nom, competences }] pour nommer ceux qui peuvent y travailler. */
export function postes(plan, equipe = []) {
  return (plan.lines || []).map((l) => {
    const demandes = metiers(l.worker).filter((m) => !m.famille);
    return {
      cle: `${l.facility}-${l.recipeId}-${l.zone}-${l.worker}`,
      installation: nomFr(l.facility),
      produit: produitFr(l.makes),
      nombre: l.kind === 'bench' && l.benches ? l.benches : Math.ceil(l.count - 1e-6),
      zone: zoneFr(l.zone),
      travail: travailFr(l.worker),
      equipe: equipe.filter((a) => demandes.some((m) => (a.competences[m.code] || 0) >= m.niveau)).map((a) => a.nom),
    };
  });
}

export const avertissementFr = (texte) => (texte.startsWith('No Aniimo left for production')
  ? 'Aucun Aniimo disponible pour produire à ce niveau.' : texte);

/** Texte d'un bloc du plan (ce qu'on y produit) et détail affiché au clic. `produits` : recipeId → libellé. */
export function libelleBloc(bloc, produits) {
  const installation = nomFr(bloc.facility);
  const produit = produits.get(bloc.recipeId ?? bloc.recipes?.[0]);
  if (!produit) return { texte: installation, detail: installation };
  return { texte: produit.split(' + ')[0].replace(/ ×[\d.]+$/, ''), detail: `${installation} : ${produit}` };
}

/** Coupe un texte en lignes d'au plus `largeur` caractères ; un mot trop long est abrégé avec un point. */
export function couperTexte(texte, largeur, maxLignes) {
  const lignes = [];
  for (const mot of texte.split(' ')) {
    const court = mot.length > largeur ? `${mot.slice(0, Math.max(1, largeur - 1))}.` : mot;
    const derniere = lignes[lignes.length - 1];
    if (derniere && derniere.length + 1 + court.length <= largeur) lignes[lignes.length - 1] = `${derniere} ${court}`;
    else lignes.push(court);
  }
  return lignes.slice(0, maxLignes);
}
