/**
 * Portes de la minimap : reconnues par le dessin de l'icône (forme + couleurs), puis par la forme des salles autour.
 * Logique pure (sans canvas), testée par `npm test`.
 */
import { echantillonnerMinimap, localiser, RAYON_DISQUE } from './localisation.js';

export const TAILLES_ICONE = [0.3, 0.34, 0.38, 0.42, 0.46]; // côté de l'icône, en rayons de minimap
export const SEUIL_ICONE = 0.52; // relevé sur des enregistrements : vraies portes 0,52 à 0,58

const TEINTES = {
  orange: (r, g, b) => r > 140 && r - b > 45 && g - b > 10 && r - g > 15,
  bleu: (r, g, b) => b > 150 && b - r > 50 && b - g > 15,
};

/** Réduit le dessin RGBA (carré `n`) au côté `cote` : points opaques centrés et réduits, pour la corrélation. */
function preparerModele({ rgba, n }, cote) {
  const pts = [];
  for (let y = 0; y < cote; y += 2) {
    for (let x = 0; x < cote; x += 2) {
      const i = (Math.floor(((y + 0.5) * n) / cote) * n + Math.floor(((x + 0.5) * n) / cote)) * 4;
      if (rgba[i + 3] > 200) pts.push([x, y, rgba[i], rgba[i + 1], rgba[i + 2]]);
    }
  }
  const moy = [2, 3, 4].map((c) => pts.reduce((s, p) => s + p[c], 0) / pts.length);
  let norme = 0;
  for (const p of pts) for (let c = 0; c < 3; c++) { p[c + 2] -= moy[c]; norme += p[c + 2] ** 2; }
  return { pts, norme: Math.sqrt(norme) || 1, cote };
}

function correler(rgba, w, h, m, x0, y0) {
  if (x0 < 0 || y0 < 0 || x0 + m.cote > w || y0 + m.cote > h) return -1;
  let sr = 0, sg = 0, sb = 0, q = 0, num = 0;
  for (const [x, y, mr, mg, mb] of m.pts) {
    const i = ((y0 + y) * w + x0 + x) * 4;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    sr += r; sg += g; sb += b; q += r * r + g * g + b * b;
    num += r * mr + g * mg + b * mb;
  }
  const v = q - (sr * sr + sg * sg + sb * sb) / m.pts.length;
  return v > 0 ? num / (Math.sqrt(v) * m.norme) : -1;
}

/** Meilleure position d'une icône de la couleur `couleur` : { x, y (centre), score } ou null. */
export function chercherIcone(rgba, w, h, modele, couleur, rayon, centre = null, plein = null) {
  // Une porte n'est affichée que dans le cercle de la minimap, centré sur la flèche du joueur.
  const dehors = (x, y) => centre && Math.hypot(x - centre.x, y - centre.y) > 0.95 * rayon;
  // Écartés : la flèche du joueur elle-même, et le décor hors du sol de la carte (une icône est posée dessus).
  const refuse = (x, y, cote) => {
    if (dehors(x, y) || (centre && Math.hypot(x - centre.x, y - centre.y) < 0.15 * rayon)) return true;
    if (!plein) return false;
    let sol = 0;
    for (let j = -2; j <= 2; j++) {
      for (let i = -2; i <= 2; i++) sol += plein[Math.round(y + (j * cote) / 4) * w + Math.round(x + (i * cote) / 4)] || 0;
    }
    return sol < 12;
  };
  const teinte = TEINTES[couleur];
  // On n'essaie que les cellules qui contiennent un peu de la couleur attendue.
  const cellule = 6, vus = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (dehors(x, y) || rgba[i + 3] < 128 || !teinte(rgba[i], rgba[i + 1], rgba[i + 2])) continue;
      const k = Math.floor(y / cellule) * 10000 + Math.floor(x / cellule);
      vus.set(k, (vus.get(k) || 0) + 1);
    }
  }
  const cellules = [...vus].filter(([, n]) => n >= 4).map(([k]) => [(k % 10000) * cellule + 3, Math.floor(k / 10000) * cellule + 3]);
  if (cellules.length > 250) return null; // la couleur est partout : décor, pas une icône
  let best = null;
  for (const t of TAILLES_ICONE) {
    const m = preparerModele(modele, Math.round(t * rayon));
    for (const [cx, cy] of cellules) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = Math.round(cx + dx - m.cote / 2), y = Math.round(cy + dy - m.cote / 2);
          if (refuse(x + m.cote / 2, y + m.cote / 2, m.cote)) continue;
          const score = correler(rgba, w, h, m, x, y);
          if (!best || score > best.score) best = { x: x + m.cote / 2, y: y + m.cote / 2, score };
        }
      }
    }
  }
  return best;
}

/** { orange, bleu } : chaque porte vue ({x, y, score}) ou null. `modeles` : { orange, bleu } = { rgba, n }. */
export function detecterPortes(rgba, w, h, rayon, modeles, { centre = null, plein = null, seuil = SEUIL_ICONE } = {}) {
  const porte = (c) => {
    const p = chercherIcone(rgba, w, h, modeles[c], c, rayon, centre, plein);
    return p && p.score >= seuil ? p : null;
  };
  return { orange: porte('orange'), bleu: porte('bleu') };
}

/**
 * Classe les plans par la forme des salles autour d'une porte vue : on suppose que l'icône est la porte du plan, ce qui
 * donne la position du joueur, puis on mesure si la minimap s'y superpose. `tailleMM` : salle de départ en pixels de minimap.
 */
export function classerParPorte(mm, couleur, refs, tailleMM) {
  const porte = mm.portes?.[couleur];
  if (!porte || !mm.centre || !tailleMM) return [];
  const champ = couleur === 'orange' ? 'porteOrange' : 'porteBleue';
  return refs.filter((r) => r.refPad && r[champ]).map((r) => {
    let score = -1;
    for (const k of [0.94, 1, 1.06]) {
      const e = (r.taille / tailleMM) * k;
      const ech = echantillonnerMinimap(mm.plein, mm.w, mm.h, mm.centre, e, RAYON_DISQUE * r.taille, 2);
      const autour = { x: r[champ].x + (mm.centre.x - porte.x) * e, y: r[champ].y + (mm.centre.y - porte.y) * e };
      const res = localiser(ech, r.refPad, { autour, rayon: 4, pas: 1 });
      if (res && res.corr > score) score = res.corr;
    }
    return { id: r.id, score };
  }).sort((a, b) => b.score - a.score);
}

/**
 * Cumule les observations de portes d'une partie (`cumul` est modifié) et renvoie le plan qui se détache, sinon null :
 * au moins 3 observations nettes, et une moyenne devant toutes les autres d'au moins `marge`. Une vue isolée hésite souvent
 * entre deux plans aux salles proches ; les suivantes les départagent.
 */
export function cumulerPortes(cumul, classement, { marge = 0.05 } = {}) {
  if (!classement.length || classement[0].score < 0.6) return null; // vue inexploitable
  cumul.n = (cumul.n || 0) + 1;
  cumul.somme = cumul.somme || {};
  for (const { id, score } of classement) cumul.somme[id] = (cumul.somme[id] || 0) + score;
  const [a, b] = classement.map(({ id }) => ({ id, moy: cumul.somme[id] / cumul.n })).sort((x, y) => y.moy - x.moy);
  return cumul.n >= 3 && a.moy >= 0.7 && a.moy - (b ? b.moy : 0) >= marge ? a.id : null;
}
