import { useState } from 'react';
import { nomFr, libelleBloc, couperTexte } from '../lib/moteur.js';

const COULEURS = {
  Farmland: '#2f7d42', Woodland: '#14532d', Mine: '#7c6f3a', Well: '#1d4ed8',
  'Heat Furnace': '#ea580c', 'Cooling Unit': '#0891b2', Sunlamp: '#ca8a04',
  'Storage Unit': '#64748b', 'Crackle Generator': '#b91c1c', 'Crackle Power Pole': '#9f1239',
};
const AUTRE = '#5b4b93';                              // ateliers et autres installations
const POLICE = 0.45;                                  // hauteur du texte, en cases

/** Plan à l'échelle (1 unité = 1 case) : chaque bloc porte ce qu'on y produit. */
export default function PlanParcelles({ carte, produits }) {
  const [choix, setChoix] = useState(0);             // 0 = tout ce qui est occupé
  const [type, setType] = useState(null);            // installation mise en évidence
  const [bloc, setBloc] = useState(null);            // bloc touché
  const parcelle = carte.plots.find((p) => p.n === choix);
  const cadre = parcelle
    ? [parcelle.x, parcelle.y, parcelle.x + parcelle.w, parcelle.y + parcelle.h]
    : [
      Math.min(...carte.items.map((b) => b.x)) - 1, Math.min(...carte.items.map((b) => b.y)) - 1,
      Math.max(...carte.items.map((b) => b.x + b.w)) + 1, Math.max(...carte.items.map((b) => b.y + b.h)) + 1,
    ];
  const [x0, y0, x1, y1] = cadre;
  const types = [...new Set(carte.items.map((b) => b.facility))];
  const touche = carte.items.find((b) => b.id === bloc);
  const bouton = (actif) => `px-2 py-1 rounded border text-xs ${actif ? 'bg-amber-500 text-slate-900 border-amber-400 font-bold' : 'bg-slate-900 border-slate-600'}`;

  return (
    <section className="bg-slate-800 p-4 rounded-2xl border border-slate-700">
      <h3 className="font-bold text-lg">Plan de placement</h3>
      <p className="text-slate-400 text-sm mb-3">
        Choisissez une parcelle pour l’agrandir. Touchez un bloc pour son détail, ou un nom ci-dessous pour voir où il va.
      </p>
      <div className="flex flex-wrap gap-2 mb-2">
        <button type="button" onClick={() => setChoix(0)} className={bouton(!parcelle)}>Vue d’ensemble</button>
        {carte.plots
          .filter((p) => carte.items.some((b) => b.x < p.x + p.w && b.x + b.w > p.x && b.y < p.y + p.h && b.y + b.h > p.y))
          .sort((a, b) => a.n - b.n)
          .map((p) => <button type="button" key={p.n} onClick={() => setChoix(p.n)} className={bouton(choix === p.n)}>Parcelle {p.n}</button>)}
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {types.map((f) => (
          <button type="button" key={f} onClick={() => setType(type === f ? null : f)} className={`${bouton(type === f)} flex items-center gap-1`}>
            <span className="inline-block w-3 h-3 rounded" style={{ background: COULEURS[f] || AUTRE }} />
            {nomFr(f)} × {carte.items.filter((b) => b.facility === f).length}
          </button>
        ))}
      </div>
      <p role="status" className="text-sm mb-2 min-h-5">
        {touche && <strong>{libelleBloc(touche, produits).detail}</strong>}
        {touche && ` — case ${Math.floor(touche.x % 20) + 1} depuis la gauche, ${Math.floor(touche.y % 15) + 1} depuis le haut de sa parcelle`}
      </p>
      <div className="rounded-xl border border-slate-700 bg-slate-900">
        <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="block w-full max-h-[80vh]" role="img" aria-label="Plan des parcelles">
          <defs>
            <pattern id="cases" width="1" height="1" patternUnits="userSpaceOnUse">
              <path d="M1 0H0V1" fill="none" stroke="#1e293b" strokeWidth="0.04" />
            </pattern>
          </defs>
          <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="url(#cases)" />
          {carte.plots.map((p) => (
            <g key={p.n}>
              <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="none" stroke="#94a3b8" strokeWidth="0.12" strokeDasharray="0.6 0.4" />
            </g>
          ))}
          {carte.items.map((b) => {
            const { texte, detail } = libelleBloc(b, produits);
            // Un bloc d'une case est trop petit pour du texte : couleur et détail au clic.
            const lignes = b.w >= 1.5 ? couperTexte(texte, Math.floor(b.w / (POLICE * 0.55)), Math.floor(b.h / POLICE)) : [];
            return (
              <g key={b.id} onClick={() => setBloc(b.id)} opacity={type && type !== b.facility ? 0.15 : 1} className="cursor-pointer">
                <title>{detail}</title>
                <rect x={b.x + 0.05} y={b.y + 0.05} width={b.w - 0.1} height={b.h - 0.1} rx="0.2" fill={COULEURS[b.facility] || AUTRE}
                  stroke={bloc === b.id ? '#fbbf24' : 'none'} strokeWidth="0.2" />
                {lignes.map((l, i) => (
                  <text key={i} x={b.x + b.w / 2} y={b.y + b.h / 2 + (i - (lignes.length - 1) / 2) * POLICE} fontSize={POLICE}
                    fill="#f8fafc" textAnchor="middle" dominantBaseline="middle">{l}</text>
                ))}
              </g>
            );
          })}
          {/* Zone d'un appareil : ses parcelles restent serrées pour y tenir. */}
          {carte.items.filter((b) => b.type === 'device').map((b) => (
            <rect key={b.id} x={b.area.x} y={b.area.y} width={b.area.w} height={b.area.h} fill="none" stroke="#fbbf24" strokeWidth="0.12" strokeDasharray="0.5 0.3" pointerEvents="none" />
          ))}
          {/* Numéros dessinés en dernier : ils restent lisibles sur les blocs. */}
          {carte.plots.map((p) => (
            <text key={p.n} x={p.x + 0.3} y={p.y + 0.9} fontSize="0.7" fontWeight="bold" fill="#f8fafc" stroke="#0f172a" strokeWidth="0.18" paintOrder="stroke" pointerEvents="none">
              Parcelle {p.n}
            </text>
          ))}
        </svg>
      </div>
    </section>
  );
}
