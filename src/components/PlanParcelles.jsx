import { useState } from 'react';
import { nomFr } from '../lib/moteur.js';

const COULEURS = {
  Farmland: '#2f6b3a', Woodland: '#1f5130', 'Heat Furnace': '#b45309', 'Cooling Unit': '#1f6a7a', Sunlamp: '#a16207',
  'Storage Unit': '#475569', 'Crackle Generator': '#7c2d12', 'Crackle Power Pole': '#7c2d12', Mine: '#6b6440', Well: '#1e40af',
};

/** Parcelles ouvertes vues d'en haut, à l'échelle (1 unité = 1 case). */
export default function PlanParcelles({ carte }) {
  const [choix, setChoix] = useState(0);             // 0 = toutes
  const [zoom, setZoom] = useState(1);
  const parcelle = carte.plots.find((p) => p.n === choix);
  const zone = parcelle ? [parcelle] : carte.plots;
  const x0 = Math.min(...zone.map((p) => p.x)), y0 = Math.min(...zone.map((p) => p.y));
  const w = Math.max(...zone.map((p) => p.x + p.w)) - x0, h = Math.max(...zone.map((p) => p.y + p.h)) - y0;
  return (
    <section className="bg-slate-800 p-4 rounded-2xl border border-slate-700">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <h3 className="font-bold text-lg mr-auto">Plan de placement</h3>
        <label className="text-sm">Parcelle{' '}
          <select value={parcelle ? choix : 0} onChange={(e) => setChoix(Number(e.target.value))} className="bg-slate-900 border border-slate-600 rounded px-2 py-1">
            <option value={0}>Toutes</option>
            {[...carte.plots].sort((a, b) => a.n - b.n).map((p) => <option key={p.n} value={p.n}>{p.n}</option>)}
          </select>
        </label>
        <label className="text-sm">Zoom{' '}
          <input type="range" min="1" max="4" step="0.5" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
      </div>
      <div className="overflow-auto max-h-[75vh] rounded-xl border border-slate-700 bg-slate-900">
        <svg viewBox={`${x0} ${y0} ${w} ${h}`} style={{ width: `${zoom * 100}%` }} className="block" role="img" aria-label="Plan des parcelles">
          {carte.plots.map((p) => (
            <g key={p.n}>
              <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="none" stroke="#475569" strokeWidth="0.15" />
              <text x={p.x + 0.4} y={p.y + 1.4} fontSize="1.2" fill="#64748b">{p.n}</text>
            </g>
          ))}
          {carte.items.map((b) => (
            <g key={b.id}>
              <title>{nomFr(b.facility)} — case {Math.floor(b.x) + 1}, {Math.floor(b.y) + 1}</title>
              <rect x={b.x + 0.05} y={b.y + 0.05} width={b.w - 0.1} height={b.h - 0.1} rx="0.2" fill={COULEURS[b.facility] || '#4c3f7a'} />
              <text x={b.x + b.w / 2} y={b.y + b.h / 2} fontSize={Math.min(0.8, b.w / 3)} fill="#f8fafc" textAnchor="middle" dominantBaseline="middle">
                {nomFr(b.facility).split(/[\s'’-]+/).filter((m) => m.length > 2).slice(0, 3).map((m) => m[0].toUpperCase()).join('')}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-slate-300">
        {[...new Set(carte.items.map((b) => b.facility))].map((f) => (
          <li key={f} className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded" style={{ background: COULEURS[f] || '#4c3f7a' }} />
            {nomFr(f)} × {carte.items.filter((b) => b.facility === f).length}
          </li>
        ))}
      </ul>
    </section>
  );
}
