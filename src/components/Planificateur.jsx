import { useEffect, useMemo, useState } from 'react';
import {
  NIVEAU_MAX, CLE_REGLAGES, lireReglages, entreesMoteur, competencesEquipe, competencesManquantes,
  delaiHeures, postes, nomFr, produitFr, zoneFr, avertissementFr, aniimoNecessaires,
} from '../lib/moteur.js';
import { niveauxAniimo } from '../lib/optimisation.js';
import { formatDuration } from '../lib/progression.js';
import PlanParcelles from './PlanParcelles.jsx';

const MOTEUR = `${import.meta.env.BASE_URL}moteur/`;
let donnees;                                          // data.js, chargé une fois
function chargerMoteur() {
  const script = (src) => new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = MOTEUR + src;
    s.onload = ok;
    s.onerror = () => ko(new Error(`Fichier introuvable : ${src}`));
    document.head.appendChild(s);
  });
  donnees ||= script('data.js').then(() => script('planner.js')).then(() => ({ D: window.ANIIMO_DATA, P: window.Planner }))
    .catch((e) => { donnees = null; throw e; });
  return donnees;
}

function lire() {
  try { return localStorage.getItem(CLE_REGLAGES); } catch { return null; }
}

const champ = 'bg-slate-900 border border-slate-600 rounded px-2 py-1';

export default function Planificateur({ niveauActuel, equipe, db, niveauxDb }) {
  const [reglages, setReglages] = useState(() => lireReglages(lire(), niveauActuel));
  const [etat, setEtat] = useState({ cle: null, resultat: null, erreur: null });
  const membres = useMemo(
    () => db.filter((a) => equipe.includes(a.nom)).map((a) => ({
      nom: a.nom, competences: competencesEquipe([a.nom], db, niveauxDb),
    })),
    [db, equipe, niveauxDb],
  );
  const mesCompetences = useMemo(() => competencesEquipe(equipe, db, niveauxDb), [equipe, db, niveauxDb]);
  const cle = JSON.stringify([reglages, reglages.mesAniimo ? mesCompetences : null]);

  const changer = (k, v) => setReglages((r) => ({ ...r, [k]: v }));
  useEffect(() => {
    try { localStorage.setItem(CLE_REGLAGES, JSON.stringify({ ...reglages, base: niveauActuel })); } catch { /* stockage indisponible */ }
  }, [reglages, niveauActuel]);

  useEffect(() => {
    let annule = false;
    const ouvrier = new Worker(`${MOTEUR}worker.js`);
    const echec = (message) => { if (!annule) setEtat({ cle, resultat: null, erreur: message }); };
    ouvrier.onerror = (e) => echec(e.message || 'Le moteur de calcul n’a pas démarré.');
    ouvrier.onmessage = (e) => {
      if (annule) return;
      if (e.data.ok) setEtat({ cle, resultat: e.data.result, erreur: null });
      else echec(e.data.error);
    };
    chargerMoteur().then(({ D, P }) => {
      if (annule) return;
      // Sans équipe saisie, « Les miens » ne limite pas le calcul : tout est alors signalé manquant.
      const limite = reglages.mesAniimo && Object.keys(mesCompetences).length ? mesCompetences : null;
      ouvrier.postMessage({ id: 1, inputs: entreesMoteur(D, P, reglages, Math.floor(Date.now() / 1000), limite) });
    }).catch((e) => echec(e.message));
    return () => { annule = true; ouvrier.terminate(); };
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  const enCours = etat.cle !== cle;
  const { resultat, erreur } = etat;
  const plan = resultat?.plan;
  const liste = useMemo(() => (plan ? postes(plan, reglages.mesAniimo ? membres : []) : []), [plan, membres, reglages.mesAniimo]);
  const manquantes = plan && reglages.mesAniimo ? competencesManquantes(plan.abilityNeeds, mesCompetences, plan.aniimo?.haulers) : [];
  const dernier = reglages.niveau >= NIVEAU_MAX;
  const delai = resultat && !dernier ? delaiHeures(resultat.temps, reglages.objectif === 'niveau' ? plan.rvRate : null) : null;

  return (
    <div className="space-y-4">
      <section className="bg-slate-800 p-4 rounded-2xl border border-slate-700 flex flex-wrap items-center gap-4 text-sm">
        <label>Mon niveau{' '}
          <select value={reglages.niveau} onChange={(e) => changer('niveau', Number(e.target.value))} className={champ}>
            {Array.from({ length: NIVEAU_MAX }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>Objectif{' '}
          <select value={reglages.objectif} onChange={(e) => changer('objectif', e.target.value)} className={champ}>
            <option value="pieces">Gagner le plus de pièces</option>
            <option value="niveau">Atteindre le niveau suivant</option>
          </select>
        </label>
        <label>Aniimo{' '}
          <select value={reglages.mesAniimo ? 'miens' : 'meilleurs'} onChange={(e) => changer('mesAniimo', e.target.value === 'miens')} className={champ}>
            <option value="meilleurs">Les meilleurs</option>
            <option value="miens">Les miens (onglet Équipe)</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={reglages.electrique} onChange={(e) => changer('electrique', e.target.checked)} />
          Mode électrique
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={reglages.temperature} onChange={(e) => changer('temperature', e.target.checked)} />
          Cultures à température
        </label>
        <p className="basis-full text-slate-400 text-xs">
          Données du jeu jusqu’au niveau {NIVEAU_MAX} : les niveaux 23 à 25 ne sont pas encore couverts.
        </p>
      </section>

      {enCours && <p role="status" className="text-slate-300">Calcul du plan… (quelques secondes, parfois plus d’une minute)</p>}
      {erreur && !enCours && <p role="alert" className="text-red-300">Plan impossible : {erreur}</p>}

      {plan && !enCours && (
        <>
          {plan.status !== 'optimal' && <p role="alert" className="text-amber-300">Aucun plan trouvé : {plan.status}</p>}
          {plan.warnings?.length > 0 && <ul className="text-amber-300 text-sm">{plan.warnings.map((w) => <li key={w}>{avertissementFr(w)}</li>)}</ul>}
          {!liste.length && <p className="text-slate-300">Rien à produire à ce niveau.</p>}
          {reglages.mesAniimo && !equipe.length && <p className="text-amber-300">Votre équipe est vide : ajoutez vos Aniimo dans l’onglet Équipe.</p>}
          {manquantes.length > 0 && <p className="text-amber-300">Compétences manquantes ou à vérifier dans votre équipe : {manquantes.join(', ')}. Les chiffres supposent que vous les trouverez.</p>}

          {liste.length > 0 && (
            <>
              <section className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Pièces par heure', Math.round(plan.coinPerHour || 0).toLocaleString('fr-FR')],
                  ['Aniimo nécessaires', plan.aniimo ? `${aniimoNecessaires(plan.aniimo)} / ${plan.aniimo.cap}` : '—'],
                  [dernier ? 'Niveau suivant' : `Avant le niveau ${reglages.niveau + 1}`,
                    dernier ? 'Dernier niveau couvert' : delai == null ? 'Non estimable' : formatDuration(delai)],
                ].map(([titre, valeur]) => (
                  <div key={titre} className="bg-slate-800 p-4 rounded-2xl border border-slate-700">
                    <div className="text-slate-400 text-xs">{titre}</div>
                    <div className="text-2xl font-bold">{valeur}</div>
                  </div>
                ))}
              </section>

              <section className="bg-slate-800 p-4 rounded-2xl border border-slate-700 overflow-x-auto">
                <h3 className="font-bold text-lg mb-2">Quoi installer et produire</h3>
                <table className="w-full text-sm">
                  <thead className="text-slate-400 text-left">
                    <tr><th className="py-1 pr-3">Installation</th><th className="pr-3">Nombre</th><th className="pr-3">Production</th><th className="pr-3">Compétences</th>{reglages.mesAniimo && <th>Mes Aniimo</th>}</tr>
                  </thead>
                  <tbody>
                    {liste.map((p) => (
                      <tr key={p.cle} className="border-t border-slate-700 align-top">
                        <td className="py-1 pr-3">{p.installation}{p.zone && <span className="text-slate-400"> · {p.zone}</span>}</td>
                        <td className="pr-3">{p.nombre}</td>
                        <td className="pr-3">{p.produit}</td>
                        <td className="pr-3">{p.travail}</td>
                        {reglages.mesAniimo && <td>{p.equipe.join(', ') || '—'}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {plan.devices?.length > 0 && (
                  <p className="text-sm text-slate-300 mt-2">
                    Température : {plan.devices.map((d) => `${d.count} × ${zoneFr(d.facility) || nomFr(d.facility)}`).join(', ')}.
                  </p>
                )}
                {plan.power?.generators > 0 && <p className="text-sm text-slate-300">Générateurs électriques : {plan.power.generators}.</p>}
              </section>
            </>
          )}

          {resultat.carte && (
            <>
              {resultat.carte.unplaced?.length > 0 && (
                <p role="alert" className="text-amber-300">
                  Ne tiennent pas sur vos parcelles : {resultat.carte.unplaced.map((u) => `${u.count || 1} × ${nomFr(u.facility)}`).join(', ')}.
                </p>
              )}
              {resultat.carte.unpowered?.length > 0 && <p className="text-amber-300">{resultat.carte.unpowered.length} installation(s) électrique(s) hors réseau.</p>}
              <PlanParcelles carte={resultat.carte} produits={new Map(plan.lines.map((l) => [l.recipeId, produitFr(l.makes)]))} />
            </>
          )}
        </>
      )}
      <p className="text-slate-500 text-xs">
        Calcul et placement : Aniimo Homeland Planner de Shinumino (licence MIT). Temps et revenus sont des estimations.
      </p>
    </div>
  );
}
