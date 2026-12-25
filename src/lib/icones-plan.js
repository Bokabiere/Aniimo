// Icônes du jeu pour un bloc du plan (extraites du planificateur tiers, voir sources/).
import ICONES from '../data/icones_plan.json' with { type: 'json' };

const BASE = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
const url = (nom) => `${BASE}aniimo/icones/${nom}.png`;

export function iconesBloc(bloc) {
  const installation = ICONES.installations[bloc.facility];
  const produit = ICONES.recettes[bloc.recipeId ?? bloc.recipes?.[0]];
  return {
    installation: installation ? url(`facility_${installation}`) : null,
    produit: produit ? url(`item_${produit}`) : null,
  };
}
