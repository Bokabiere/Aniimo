// Ordre dans lequel poser les blocs d'une parcelle : d'abord ce dont dépend le reste.
export const ETAPES = ['Énergie', 'Entrepôts', 'Chaud, froid et soleil', 'Dans les zones', 'Le reste'];

export const cleBloc = (b) => `${b.facility}|${b.recipeId || ''}|${b.x}|${b.y}`;

const dansZone = (zone, b) => {
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  return x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h;
};

/** Blocs triés, chacun avec son étape. `zones` : zones des appareils de toute la carte. */
export function ordrePose(items, zones = items.filter((b) => b.type === 'device').map((b) => b.area)) {
  const etape = (b) => {
    if (b.facility === 'Crackle Generator' || b.facility === 'Crackle Power Pole') return 0;
    if (b.facility === 'Storage Unit') return 1;
    if (b.type === 'device') return 2;
    return zones.some((z) => dansZone(z, b)) ? 3 : 4;
  };
  return items.map((bloc) => ({ bloc, etape: etape(bloc) }))
    .sort((a, b) => a.etape - b.etape || a.bloc.y - b.bloc.y || a.bloc.x - b.bloc.x);
}
