/**
 * Lecture de la carte plein écran par sa forme seule : le sol exploré (clair) doit tomber sur le sol du plan,
 * et le noir exploré (autour des couloirs) doit tomber hors du sol. L'échelle et la position sont cherchées.
 */
import { plusGrandeTache, estJauneJoueur } from './salle-depart.js';

export function observerForme(rgba, w, h) {
  const sol = [], vide = [];
  const pas = Math.max(1, Math.round(w / 320));
  let total = 0, nSol = 0, nVide = 0;
  for (let y = 0; y < h; y += pas) {
    for (let x = Math.round(w * 0.14); x < w; x += pas) { // à gauche : titre et curseur de zoom
      const i = (y * w + x) * 4;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      const lum = (r + g + b) / 3, ecart = Math.max(r, g, b) - Math.min(r, g, b);
      total++;
      if (lum > 125 && (ecart < 55 || (b > r && g > r))) { sol.push([x, y]); nSol++; }
      else if (lum < 48 && ecart < 18) { vide.push([x, y]); nVide++; }
    }
  }
  // Une carte : beaucoup de noir exploré, des couloirs, et peu de clair. Un menu ou le jeu 3D sortent de ces bornes.
  if (nSol < total * 0.03 || nSol > total * 0.35 || nVide < total * 0.06 || nVide > total * 0.65) return null;
  // Le noir utile est celui qui borde les couloirs.
  const cle = (x, y) => Math.round(x / (pas * 4)) + ',' + Math.round(y / (pas * 4));
  const pres = new Set();
  for (const [x, y] of sol) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) pres.add(cle(x + dx * pas * 4, y + dy * pas * 4));
  const bord = vide.filter(([x, y]) => pres.has(cle(x, y)));
  if (bord.length < 100) return null;
  const reduire = (l, n) => l.filter((_, i) => i % Math.ceil(l.length / n) === 0);
  const f = plusGrandeTache(rgba, w, h, estJauneJoueur);
  const joueur = f && f.aire >= Math.max(6, w * h * 0.00004) ? { x: f.x, y: f.y } : null;
  return { largeur: w, sol: reduire(sol, 240), vide: reduire(bord, 240), joueur };
}

function evaluer(obs, ref, s, tx, ty) {
  const { data, W, w, h, marge } = ref.refPad;
  const est = (p) => {
    const x = Math.round(p[0] * s + tx), y = Math.round(p[1] * s + ty);
    return x >= 0 && y >= 0 && x < w && y < h && data[(y + marge) * W + x + marge] === 1;
  };
  let a = 0, b = 0;
  for (const p of obs.sol) if (est(p)) a++;
  for (const p of obs.vide) if (!est(p)) b++;
  return (a / obs.sol.length) + (b / obs.vide.length) - 1; // 0 = hasard, 1 = parfait
}

function chercher(obs, ref, { pasEchelle = 1.06, pas = 4 } = {}) {
  const xs = obs.sol.map((p) => p[0]), ys = obs.sol.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const { w, h } = ref.refPad;
  const court = { sol: obs.sol.filter((_, i) => i % 3 === 0), vide: obs.vide.filter((_, i) => i % 3 === 0) };
  const k = obs.largeur / 1280;
  const essais = [];
  for (let s = 0.2 / k; s <= 0.85 / k; s *= pasEchelle) {
    for (let ty = -y0 * s - 12; ty <= h - y1 * s + 12; ty += pas) {
      for (let tx = -x0 * s - 12; tx <= w - x1 * s + 12; tx += pas) {
        const v = evaluer(court, ref, s, tx, ty);
        if (essais.length < 30 || v > essais[essais.length - 1].v) {
          essais.push({ v, s, tx, ty });
          essais.sort((a, b) => b.v - a.v);
          if (essais.length > 30) essais.pop();
        }
      }
    }
  }
  let best = { score: -1 };
  for (const e of essais) {
    for (const fs of [0.98, 1, 1.02]) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          const s = e.s * fs, tx = e.tx + dx, ty = e.ty + dy;
          const score = evaluer(obs, ref, s, tx, ty);
          if (score > best.score) best = { score, s, tx, ty };
        }
      }
    }
  }
  return best;
}

const FINALISTES = 8;

/** Plans triés par ressemblance avec la carte observée. `refs` : { id, refPad }. */
export function classerForme(obs, refs) {
  const trier = (l) => l.sort((a, b) => b.score - a.score);
  // Tri grossier sur tous les plans, puis recherche complète sur les meilleurs seulement.
  const grossier = trier(refs.filter((r) => r.refPad).map((r) => ({ id: r.id, ref: r, ...chercher(obs, r, { pasEchelle: 1.09, pas: 6 }) })));
  const fins = grossier.slice(0, FINALISTES).map((g) => ({ id: g.id, ...chercher(obs, g.ref) }));
  return trier([...fins, ...grossier.slice(FINALISTES).map(({ id, score, s, tx, ty }) => ({ id, score, s, tx, ty }))]);
}

/** Plan reconnu avec certitude (net et loin devant le suivant), sinon null. */
export function planSur(classement) {
  const [a, b] = classement;
  return a && a.score >= 0.6 && a.score - (b ? b.score : 0) >= 0.15 ? a : null;
}
