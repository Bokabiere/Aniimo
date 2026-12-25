import { useState } from 'react';
import OngletsFoyer from './components/OngletsFoyer.jsx';
import CartesSanctuaire from './components/CartesSanctuaire.jsx';
import Planificateur from './components/Planificateur.jsx';

const ONGLETS = [
  { id: 'planificateur', label: 'Planificateur', icone: '🧮' },
  { id: 'cartes', label: 'Cartes', icone: '🧭' },
];

/** Niveau enregistré par les versions précédentes de l'outil : il sert de point de départ au planificateur. */
function niveauEnregistre() {
  try { return JSON.parse(localStorage.getItem('aniimo_logis')).level || 11; } catch { return 11; }
}

export default function App() {
  const [onglet, setOnglet] = useState('planificateur');
  const [niveau] = useState(niveauEnregistre);

  return (
    <div className="min-h-screen p-2 sm:p-4 lg:p-6 w-full flex flex-col items-center">
      <main className="w-full max-w-[1920px] space-y-4">
        <header className="bg-slate-800 p-5 sm:p-6 rounded-2xl shadow-lg border border-slate-700">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
            Aniimo - Foyer
          </h1>
        </header>
        <OngletsFoyer onglets={ONGLETS} actif={onglet} onSelect={setOnglet} />
        <div id="panneau-principal" role="tabpanel" aria-labelledby={`onglet-${onglet}`}>
          {onglet === 'planificateur' ? <Planificateur niveauActuel={niveau} /> : <CartesSanctuaire />}
        </div>
      </main>
    </div>
  );
}
