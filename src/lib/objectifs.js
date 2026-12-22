/**
 * Objectifs proches du joueur sur un plan : œuf (nid) et clé les plus proches parmi ceux qui ne sont pas déjà faits.
 * Logique pure (sans React), testée par `npm test`.
 * Les positions (pins, joueur) sont en % du plan ; `dim` = { largeur, hauteur, taille } de la miniature en pixels,
 * `taille` = taille de la salle de départ (pour exprimer la distance en « salles »).
 */

const FLECHES = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];

/** Flèche (8 directions, y vers le bas) du vecteur (dx, dy). */
export function fleche(dx, dy) {
  const a = Math.atan2(dy, dx); // -π..π, 0 = est
  return FLECHES[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

/** Pins « objectif » : œufs (nest), clés (key-*) et boss. */
export const estOeuf = (pin) => pin.type === 'nest';
export const estCle = (pin) => pin.type.startsWith('key-');
export const estBoss = (pin) => pin.type === 'boss';

/** Le plus proche des pins retenus par `filtre` et absents de `faits` (Set d'indices) : { i, pin, salles, fleche } ou null. */
export function plusProche(plan, joueur, faits, dim, filtre) {
  if (!plan || !joueur || !dim || !dim.largeur || !dim.hauteur) return null;
  let meilleur = null;
  plan.pins.forEach((pin, i) => {
    if (!filtre(pin) || (faits && faits.has(i))) return;
    const dx = ((pin.x - joueur.x) / 100) * dim.largeur;
    const dy = ((pin.y - joueur.y) / 100) * dim.hauteur;
    const d = Math.hypot(dx, dy);
    if (!meilleur || d < meilleur.d) meilleur = { i, pin, d, dx, dy };
  });
  if (!meilleur) return null;
  const salles = dim.taille ? meilleur.d / dim.taille : null;
  return { i: meilleur.i, pin: meilleur.pin, salles: salles === null ? null : Math.round(salles * 10) / 10, fleche: fleche(meilleur.dx, meilleur.dy) };
}

const SOURCES_FIABLES = new Set(['minimap', 'carte', 'repere']);

/**
 * Détecte les objectifs (œufs, clés, boss) sur lesquels le joueur reste suffisamment longtemps avec une position fiable.
 * `etatProx` est une Map `indicePin -> tDebutSec` mise à jour sur place. Renvoie la liste des indices à cocher.
 */
export function detecterProximiteObjectifs(
  plan,
  joueur,
  faits,
  dim,
  etatProx,
  tSec,
  { rayonSalles = 0.42, delaiS = 1.4 } = {},
) {
  if (!plan?.pins || !joueur || !dim?.largeur || !dim?.hauteur || !dim?.taille || !etatProx) return [];
  const fiable = SOURCES_FIABLES.has(joueur.source)
    && (joueur.rayon == null || (joueur.rayon / 100) * dim.largeur <= 0.85 * dim.taille);
  if (!fiable) {
    for (const [k, t0] of etatProx.entries()) {
      if (tSec - t0 > 3) etatProx.delete(k);
    }
    return [];
  }
  const coches = [];
  plan.pins.forEach((pin, i) => {
    if (!(estOeuf(pin) || estCle(pin) || estBoss(pin)) || (faits && faits.has(i))) {
      etatProx.delete(i);
      return;
    }
    const dSalles = Math.hypot(
      ((pin.x - joueur.x) / 100) * dim.largeur,
      ((pin.y - joueur.y) / 100) * dim.hauteur,
    ) / dim.taille;
    if (dSalles <= rayonSalles) {
      if (!etatProx.has(i)) {
        etatProx.set(i, tSec);
      } else if (tSec - etatProx.get(i) >= delaiS) {
        etatProx.delete(i);
        coches.push(i);
      }
    } else if (dSalles > rayonSalles * 1.35) {
      etatProx.delete(i);
    }
  });
  return coches;
}
