/**
 * Chemin réel dans les couloirs vers le boss d'un plan du Sanctuaire perdu.
 *
 * Les plans ayant un boss fixe embarquent les polylignes 3D exactes (`plan.boss.chemins`, tenant compte des étages/ponts
 * et des sauts de portails en multi-segments). Sans position joueur, on retourne le chemin depuis la porte principale ;
 * avec la position du joueur, on se projette sur la route la plus proche/courte et on tronque la partie déjà parcourue.
 * Logique pure (sans React), testée par `npm test`.
 */

/** Indice du marqueur `boss` dans `plan.pins`, ou -1 s'il est absent. */
export function indicePinBoss(plan) {
  if (!plan?.pins) return -1;
  return plan.pins.findIndex((p) => p.type === 'boss');
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Calcule le tracé vers le boss sous forme `{ segments: Array<Array<[x, y]>> }` (coordonnées en % du plan),
 * ou `null` si le plan n'a pas de chemin de boss.
 */
export function cheminVersBoss(plan, joueur = null) {
  const chemins = plan?.boss?.chemins;
  if (!Array.isArray(chemins) || !chemins.length) return null;

  const depart = chemins.find((c) => c.k === 'door' && c.i === 0) || chemins[0];
  if (!joueur || !Number.isFinite(joueur.x) || !Number.isFinite(joueur.y)) {
    return depart?.segments?.length ? { segments: depart.segments } : null;
  }

  const r = plan.ratio || 1;
  const dist = (ax, ay, bx, by) => Math.hypot((ax - bx) * r, ay - by);

  let meilleur = null;

  for (const route of chemins) {
    const segs = route.segments;
    if (!Array.isArray(segs) || !segs.length) continue;

    // Longueur totale de chaque segment (pour connaître rapidement la distance restante jusqu'au boss).
    const longSeg = segs.map((seg) => {
      let total = 0;
      for (let i = 0; i < seg.length - 1; i++) {
        total += dist(seg[i][0], seg[i][1], seg[i + 1][0], seg[i + 1][1]);
      }
      return total;
    });

    for (let si = 0; si < segs.length; si++) {
      const seg = segs[si];
      if (!Array.isArray(seg) || seg.length < 2) continue;

      let apresSeg = 0;
      for (let k = si + 1; k < segs.length; k++) apresSeg += longSeg[k];

      // Longueur restante après chaque arête i du segment courant.
      const resteApresArete = new Float64Array(seg.length - 1);
      let acc = apresSeg;
      for (let i = seg.length - 2; i >= 0; i--) {
        resteApresArete[i] = acc;
        acc += dist(seg[i][0], seg[i][1], seg[i + 1][0], seg[i + 1][1]);
      }

      for (let ei = 0; ei < seg.length - 1; ei++) {
        const [ax, ay] = seg[ei];
        const [bx, by] = seg[ei + 1];
        const vx = (bx - ax) * r;
        const vy = by - ay;
        const denom = vx * vx + vy * vy;
        const t = denom > 1e-9
          ? clamp((((joueur.x - ax) * r) * vx + (joueur.y - ay) * vy) / denom, 0, 1)
          : 0;
        const px = ax + t * (bx - ax);
        const py = ay + t * (by - ay);
        const dHors = dist(joueur.x, joueur.y, px, py);
        const dRest = dist(px, py, bx, by) + resteApresArete[ei];
        const cout = 2.8 * dHors + dRest;
        if (!meilleur || cout < meilleur.cout) {
          meilleur = { cout, route, si, ei, p: [px, py], dHors };
        }
      }
    }
  }

  if (!meilleur) {
    return depart?.segments?.length ? { segments: depart.segments } : null;
  }

  const { route, si, ei, p, dHors } = meilleur;
  const segActif = route.segments[si];
  const reste = segActif.slice(ei + 1);
  const premier = dHors > 0.35 && dHors <= 10
    ? [[joueur.x, joueur.y], p, ...reste]
    : [p, ...reste];
  const segments = [premier, ...route.segments.slice(si + 1)].filter((s) => s.length >= 2);
  return segments.length ? { segments } : null;
}
