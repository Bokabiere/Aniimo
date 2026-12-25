// Boss vus en jeu et absents de la source des plans. Gardés à part : extraire_sanctuaire.py réécrit sanctuaire_plans.json.
// Ajoutés en fin de liste, pour ne pas décaler les marques déjà cochées ni le chemin vers le boss fixe.
export function ajouterBossObserves(plans, observes) {
  return plans.map((p) => {
    const vus = observes[p.numero];
    if (!vus) return p;
    return {
      ...p,
      pins: [...p.pins, ...vus.map((b) => ({ type: 'boss', ...b }))],
      comptes: { ...p.comptes, boss: (p.comptes.boss || 0) + vus.length },
    };
  });
}
