import { useEffect, useState } from 'react';
import { ordrePose, cleBloc, ETAPES } from '../lib/pose.js';
import { nomFr, libelleBloc, couperTexte } from '../lib/moteur.js';

const COULEURS = {
  Farmland: '#2f7d42', Woodland: '#14532d', Mine: '#7c6f3a', Well: '#1d4ed8',
  'Heat Furnace': '#ea580c', 'Cooling Unit': '#0891b2', Sunlamp: '#ca8a04',
  'Storage Unit': '#64748b', 'Crackle Generator': '#b91c1c', 'Crackle Power Pole': '#9f1239',
};
const AUTRE = '#5b4b93';                              // ateliers et autres installations
const POLICE = 0.6;                                   // hauteur du texte, en cases
const CATEGORIES = [
  ['Cultures et récolte', ['Farmland', 'Woodland', 'Mine', 'Well']],
  ['Température et énergie', ['Heat Furnace', 'Cooling Unit', 'Sunlamp', 'Crackle Generator', 'Crackle Power Pole']],
  ['Entrepôts', ['Storage Unit']],
];
const categorie = (f) => CATEGORIES.find(([, liste]) => liste.includes(f))?.[0] || 'Ateliers et autres';

/** Blocs voisins qui produisent la même chose : ils reçoivent une seule étiquette. */
function grouper(items, cleDe) {
  const groupes = [];
  const proches = (a, b) => a.x <= b.x + b.w + 1.2 && b.x <= a.x + a.w + 1.2 && a.y <= b.y + b.h + 1.2 && b.y <= a.y + a.h + 1.2;
  for (const b of items) {
    const cle = cleDe(b);
    const voisins = groupes.filter((g) => g.cle === cle && g.blocs.some((a) => proches(a, b)));
    const g = { cle, blocs: [b] };
    for (const v of voisins) { g.blocs.push(...v.blocs); groupes.splice(groupes.indexOf(v), 1); }
    groupes.push(g);
  }
  return groupes;
}

/** Parcelle qui contient le centre du bloc (chaque bloc n'est compté qu'une fois). */
const parcelleDe = (plots, b) => plots.find((p) => b.x + b.w / 2 >= p.x && b.x + b.w / 2 < p.x + p.w && b.y + b.h / 2 >= p.y && b.y + b.h / 2 < p.y + p.h);

const MEMOIRE = 'aniimo_pose';
const MEMOIRE_COURANT = 'aniimo_courant_manuel';
const ELECTRIQUES = ['Crackle Generator', 'Crackle Power Pole'];
function posesEnregistrees() {
  try { return new Set(JSON.parse(localStorage.getItem(MEMOIRE)) || []); } catch { return new Set(); }
}

/** Plan à l'échelle (1 unité = 1 case) : chaque bloc porte ce qu'on y produit. */
export default function PlanParcelles({ carte: complete, produits }) {
  const [manuel, setManuel] = useState(() => {       // électricité posée à la main
    try { return localStorage.getItem(MEMOIRE_COURANT) === '1'; } catch { return false; }
  });
  const carte = manuel ? { ...complete, items: complete.items.filter((b) => !ELECTRIQUES.includes(b.facility)) } : complete;
  const changerCourant = (oui) => {
    setManuel(oui);
    try { localStorage.setItem(MEMOIRE_COURANT, oui ? '1' : '0'); } catch { /* stockage refusé */ }
  };
  const [choix, setChoix] = useState(0);             // 0 = tout ce qui est occupé
  const [type, setType] = useState(null);            // installation mise en évidence
  const [bloc, setBloc] = useState(null);            // bloc touché
  const [faits, setFaits] = useState(posesEnregistrees); // blocs déjà posés en jeu
  useEffect(() => {
    try { localStorage.setItem(MEMOIRE, JSON.stringify([...faits])); } catch { /* stockage refusé : rien à faire */ }
  }, [faits]);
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
  const groupes = grouper(carte.items, (b) => `${b.facility}|${libelleBloc(b, produits).texte}`);
  const categories = [...new Set(types.map(categorie))];
  const occupees = carte.plots.filter((p) => carte.items.some((b) => parcelleDe(carte.plots, b) === p)).sort((a, b) => a.n - b.n);
  const zones = carte.items.filter((b) => b.type === 'device').map((b) => b.area);
  const pose = ordrePose(parcelle ? carte.items.filter((x) => parcelleDe(carte.plots, x) === parcelle) : [], zones);
  const restants = pose.filter((e) => !faits.has(cleBloc(e.bloc)));
  const courant = restants[0];
  const nomBloc = (b) => {
    const { texte } = libelleBloc(b, produits);
    return texte === nomFr(b.facility) ? texte : `${nomFr(b.facility)} : ${texte}`;
  };
  const place = (b) => `case ${Math.floor(b.x % 20) + 1} depuis la gauche, ${Math.floor(b.y % 15) + 1} depuis le haut`;
  const poser = () => setFaits(new Set(faits).add(cleBloc(courant.bloc)));
  const annuler = () => {
    const cles = new Set(pose.map((e) => cleBloc(e.bloc)));
    const derniere = [...faits].reverse().find((c) => cles.has(c));
    setFaits(new Set([...faits].filter((c) => c !== derniere)));
  };
  const recommencer = () => {
    const cles = new Set(pose.map((e) => cleBloc(e.bloc)));
    setFaits(new Set([...faits].filter((c) => !cles.has(c))));
  };
  const bouton = (actif) => `px-2 py-1 rounded border text-xs ${actif ? 'bg-amber-500 text-slate-900 border-amber-400 font-bold' : 'bg-slate-900 border-slate-600'}`;

  return (
    <section className="bg-slate-800 p-4 rounded-2xl border border-slate-700">
      <h3 className="font-bold text-lg">Plan de placement</h3>
      <p className="text-slate-400 text-sm mb-3">
        Choisissez une parcelle pour voir quoi y poser. Touchez un bloc pour son détail.
      </p>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={manuel} onChange={(e) => changerCourant(e.target.checked)} />
        Je gère l’électricité moi-même (sans générateurs ni poteaux sur le plan)
      </label>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <button type="button" onClick={() => setChoix(0)} className={bouton(!parcelle)}>Vue d’ensemble</button>
        {occupees.map((p) => (
          <button type="button" key={p.n} onClick={() => setChoix(p.n)} aria-label={`Parcelle ${p.n}`} className={`${bouton(choix === p.n)} min-w-[32px]`}>{p.n}</button>
        ))}
      </div>
      <details className="mb-3 text-sm">
        <summary className="cursor-pointer text-slate-300">Mettre une installation en évidence</summary>
        {categories.map((c) => (
          <div key={c} className="mt-2">
            <div className="text-slate-400 text-xs mb-1">{c}</div>
            <div className="flex flex-wrap gap-2">
              {types.filter((f) => categorie(f) === c).map((f) => (
                <button type="button" key={f} onClick={() => setType(type === f ? null : f)} className={`${bouton(type === f)} flex items-center gap-1`}>
                  <span className="inline-block w-3 h-3 rounded" style={{ background: COULEURS[f] || AUTRE }} />
                  {nomFr(f)} × {carte.items.filter((b) => b.facility === f).length}
                </button>
              ))}
            </div>
          </div>
        ))}
      </details>
      {parcelle && (
        <div className="mb-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
          <h4 className="font-bold text-sm mb-1">
            À poser sur la parcelle {parcelle.n} : {pose.length - restants.length} / {pose.length}
          </h4>
          {courant ? (
            <>
              <p className="text-slate-400 text-xs">{ETAPES[courant.etape]}</p>
              <p className="text-lg font-bold text-amber-300">{nomBloc(courant.bloc)}</p>
              <p className="text-sm mb-2">{place(courant.bloc)} (encadré en jaune sur le plan)</p>
            </>
          ) : <p className="text-emerald-300 font-bold mb-2">Parcelle terminée.</p>}
          <div className="flex flex-wrap gap-2">
            {courant && <button type="button" onClick={poser} className={bouton(true)}>Posé, suivant</button>}
            {restants.length < pose.length && <button type="button" onClick={annuler} className={bouton(false)}>Annuler le dernier</button>}
            {restants.length < pose.length && <button type="button" onClick={recommencer} className={bouton(false)}>Recommencer la parcelle</button>}
          </div>
          {restants.length > 1 && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-slate-300">Ensuite ({restants.length - 1})</summary>
              <ol className="list-decimal list-inside">
                {restants.slice(1).map((e) => <li key={cleBloc(e.bloc)}>{nomBloc(e.bloc)} — {place(e.bloc)}</li>)}
              </ol>
            </details>
          )}
        </div>
      )}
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
          {carte.items.map((b) => (
            <g key={b.id} onClick={() => setBloc(b.id)} opacity={type && type !== b.facility ? 0.15 : parcelle && faits.has(cleBloc(b)) ? 0.35 : 1} className="cursor-pointer">
              <title>{libelleBloc(b, produits).detail}</title>
              <rect x={b.x + 0.05} y={b.y + 0.05} width={b.w - 0.1} height={b.h - 0.1} rx="0.2" fill={COULEURS[b.facility] || AUTRE}
                stroke={bloc === b.id ? '#fbbf24' : 'none'} strokeWidth="0.2" />
            </g>
          ))}
          {/* Une étiquette par groupe de blocs identiques. */}
          {groupes.map((g) => {
            const premier = g.blocs[0];
            const gw = Math.max(...g.blocs.map((b) => b.x + b.w)) - Math.min(...g.blocs.map((b) => b.x));
            if (gw < 1.5 || premier.type === 'device') return null; // petits blocs et appareils : couleur, détail au clic
            // L'étiquette se pose sur le bloc le plus central du groupe, jamais dans le vide.
            const mx = g.blocs.reduce((t, b) => t + b.x + b.w / 2, 0) / g.blocs.length;
            const my = g.blocs.reduce((t, b) => t + b.y + b.h / 2, 0) / g.blocs.length;
            const ecart = (b) => Math.hypot(b.x + b.w / 2 - mx, b.y + b.h / 2 - my);
            const porteur = g.blocs.reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
            const nombre = g.blocs.length > 1 ? ` ×${g.blocs.length}` : '';
            const police = parcelle ? POLICE * 0.75 : POLICE;
            const lignes = couperTexte(`${libelleBloc(premier, produits).texte}${nombre}`, Math.max(8, Math.floor(porteur.w / (police * 0.55))), Math.max(2, Math.floor(porteur.h / police)));
            return (
              <g key={premier.id} pointerEvents="none" opacity={type && type !== premier.facility ? 0.15 : 1}>
                {lignes.map((l, i) => (
                  <text key={i} x={porteur.x + porteur.w / 2} y={porteur.y + porteur.h / 2 + (i - (lignes.length - 1) / 2) * police} fontSize={police} fontWeight="bold"
                    fill="#f8fafc" stroke="#0f172a" strokeWidth="0.14" paintOrder="stroke" textAnchor="middle" dominantBaseline="middle">{l}</text>
                ))}
              </g>
            );
          })}
          {/* Zone d'un appareil : ses parcelles restent serrées pour y tenir. */}
          {carte.items.filter((b) => b.type === 'device').map((b) => (
            <rect key={b.id} x={b.area.x} y={b.area.y} width={b.area.w} height={b.area.h} fill="none" stroke="#fbbf24" strokeWidth="0.12" strokeDasharray="0.5 0.3" pointerEvents="none" />
          ))}
          {courant && (
            <rect x={courant.bloc.x} y={courant.bloc.y} width={courant.bloc.w} height={courant.bloc.h} rx="0.2" fill="none" stroke="#facc15" strokeWidth="0.35" pointerEvents="none" />
          )}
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
