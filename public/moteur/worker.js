// Calcul du planificateur hors du fil de la page. Adapté de planner-worker.js (Aniimo Homeland Planner, MIT).
// Message : { id, inputs } -> { id, ok, result: { plan, temps, carte } } ou { id, ok: false, error }.
/* global importScripts */
self.window = self;                 // data.js et highs-wasm.js écrivent window.*
self.__highsTimeLimit = 30;
importScripts('data.js', 'lp.js', 'planner.js', 'layout.js', 'homemap.js', 'vendor/highs.js', 'vendor/highs-wasm.js');
const D = self.ANIIMO_DATA, P = self.Planner;
const pret = new Promise((resolve, reject) => {
  const texte = atob(self.HIGHS_WASM_B64), bin = new Uint8Array(texte.length);
  for (let i = 0; i < texte.length; i++) bin[i] = texte.charCodeAt(i);
  Promise.resolve(self.Module({
    instantiateWasm: (imports, fini) => {
      WebAssembly.instantiate(bin, imports).then((r) => fini(r.instance), reject);
      return {};
    },
  })).then(resolve, reject);
}).then((h) => P.useSolver(h), () => P.useSolver(null));   // sinon : solveur intégré (lp.js), plus lent

self.onmessage = (e) => {
  const { id, inputs } = e.data;
  pret.then(() => {
    try {
      const plan = P.plan(D, inputs);
      const temps = plan.status === 'optimal' && inputs.rv < P.maxRv(D) ? P.rvTime(D, plan, inputs.rv + 1, false) : null;
      let carte = null;
      if (plan.lines?.length) {
        const roster = P.roster(P.released(D, undefined), plan, false);
        carte = self.HomeMap.buildSpaced(D, plan, { roster, fast: true });
      }
      self.postMessage({ id, ok: true, result: { plan, temps, carte } });
    } catch (err) {
      self.postMessage({ id, ok: false, error: String(err?.message || err) });
    }
  });
};
