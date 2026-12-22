import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { extrapoler } from '../lib/lissage.js';

export const DOCUMENT_PIP_DISPO = typeof window !== 'undefined' && 'documentPictureInPicture' in window;
export const VIDEO_PIP_DISPO = typeof document !== 'undefined' && !!document.pictureInPictureEnabled;
export const OVERLAY_DISPO = DOCUMENT_PIP_DISPO || VIDEO_PIP_DISPO;

const ZOOM_RADAR_DEFAUT = 2.4;
const txtCourt = (o) => `${o.fleche}${o.salles !== null ? `~${o.salles}s` : ''}`;

function copierStyles(sourceDoc, cibleDoc) {
  for (const el of sourceDoc.querySelectorAll('link[rel="stylesheet"], style')) {
    try {
      const clone = cibleDoc.createElement(el.tagName);
      if (el.tagName === 'LINK') {
        clone.rel = 'stylesheet';
        clone.href = el.href;
      } else {
        clone.textContent = el.textContent;
      }
      cibleDoc.head.appendChild(clone);
    } catch { /* style non copiable (CORS, etc.) */ }
  }
}

/**
 * Contenu interactif rendu dans la fenêtre flottante Document Picture-in-Picture.
 * Gère l'écran d'attente sobre, la barre fine unique et la bascule Plan entier ↔ Radar centré à 60 FPS.
 */
function ContenuOverlay({
  plan, joueur, faits, oeuf, cle, boss, cheminBoss,
  estVerrouille, verrouAuto, onConfirmer, onRejeter, onDeverrouiller,
  placement, onBasculerPlacement, autoCocher, onBasculerAutoCocher,
  onBasculerFait, onPlacer, enPause, nbCandidats, CarteComposant,
}) {
  const [zoom, setZoom] = useState(1);
  const cadreRef = useRef(null);
  const joueurRef = useRef(joueur);
  const zoomRef = useRef(zoom);
  joueurRef.current = joueur;
  zoomRef.current = zoom;

  const radar = zoom > 1.05 && !!joueur;

  useEffect(() => {
    let raf = 0;
    let ax = joueurRef.current?.x ?? 50;
    let ay = joueurRef.current?.y ?? 50;
    let dernier = performance.now();
    const boucle = (now) => {
      const el = cadreRef.current;
      const z = zoomRef.current;
      const j = joueurRef.current;
      if (el) {
        if (z > 1.05 && j) {
          const c = extrapoler({ x: j.x, y: j.y, vx: j.vx || 0, vy: j.vy || 0 }, (now - (j.t ?? now)) / 1000);
          const k = 1 - Math.exp(-Math.max(0, now - dernier) / 1000 / 0.08);
          ax += (c.x - ax) * k;
          ay += (c.y - ay) * k;
          el.style.transformOrigin = '50% 50%';
          el.style.transform = `translate(${(50 - ax) * z}%, ${(50 - ay) * z}%) scale(${z})`;
        } else {
          el.style.transform = 'none';
        }
      }
      dernier = now;
      raf = requestAnimationFrame(boucle);
    };
    raf = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!plan) {
    return (
      <div className="h-screen w-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center p-4 text-center select-none">
        <div className="text-lg font-bold mb-1">🧭 En attente du plan…</div>
        <div className="text-xs text-slate-400">
          {enPause
            ? '⏸ Minimap masquée'
            : nbCandidats > 0
              ? `${nbCandidats} plan${nbCandidats > 1 ? 's' : ''} en lice`
              : 'Avancez ou ouvrez la carte (M)'}
        </div>
      </div>
    );
  }

  const ajusterZoom = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((z) => {
      const next = Math.max(1, Math.min(4, Math.round((z + delta) * 4) / 4));
      return next <= 1.05 ? 1 : next;
    });
  };
  const basculerRadar = () => setZoom((z) => (z > 1.05 ? 1 : ZOOM_RADAR_DEFAUT));

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-white overflow-hidden select-none">
      <div className="px-2 py-1 bg-slate-900/95 border-b border-slate-800 flex items-center gap-1.5 text-[11px] shrink-0">
        <b className="whitespace-nowrap">Plan {plan.numero}</b>
        {!estVerrouille ? (
          <>
            <button type="button" onClick={() => onConfirmer(plan.id)} title="Valider ce plan (affiche le chemin du boss)"
              className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold leading-none">✓</button>
            <button type="button" onClick={() => onRejeter(plan.id)} title="Écarter ce plan"
              className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-red-700 text-white font-bold leading-none">✗</button>
          </>
        ) : (
          <button type="button" onClick={onDeverrouiller} title={verrouAuto ? 'Verrouillé automatiquement — cliquer pour déverrouiller' : 'Plan validé — cliquer pour déverrouiller'}
            className="px-1 py-0.5 rounded bg-emerald-900/60 border border-emerald-500/50 text-emerald-200 leading-none">🔒</button>
        )}
        <div className="truncate text-slate-200 min-w-0">
          {oeuf && <>🥚<b>{txtCourt(oeuf)}</b>{' '}</>}
          {cle && <>🔑<b>{txtCourt(cle)}</b>{' '}</>}
          {boss && <>👹<b>{txtCourt(boss)}</b></>}
        </div>
        <div className="ml-auto flex items-center gap-1 shrink-0">
          <button type="button" onClick={basculerRadar} title="Basculer Plan entier / Radar centré (ou molette)"
            className={`px-1.5 py-0.5 rounded font-bold leading-none ${radar ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}>
            🔍{radar ? ` ${zoom.toFixed(1)}×` : ''}
          </button>
          <button type="button" onClick={onBasculerPlacement} title="Cliquer sur la carte pour placer ma position"
            className={`px-1.5 py-0.5 rounded leading-none ${placement ? 'bg-sky-500 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'}`}>
            🎯
          </button>
          <button type="button" onClick={onBasculerAutoCocher} title="Auto-cocher les objectifs quand je passe dessus"
            className={`px-1.5 py-0.5 rounded leading-none ${autoCocher ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'}`}>
            ⚡
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden p-1" onWheel={ajusterZoom}>
        <div ref={cadreRef} style={{ width: `min(100%, calc((100vh - 2.6rem) * ${plan.ratio || 1.5}))`, willChange: 'transform' }}>
          <CarteComposant
            plan={plan}
            joueur={joueur}
            faits={faits}
            cible={oeuf ? oeuf.i : null}
            cheminBoss={cheminBoss}
            afficherPortails
            onBasculer={(i) => onBasculerFait(plan.id, i)}
            onPlacer={placement ? (x, y) => onPlacer(plan.id, x, y) : null}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Gère l'overlay Picture-in-Picture par-dessus le jeu :
 * - Mode principal : Document Picture-in-Picture (Chrome/Edge/Brave/Opera) avec portail React interactif.
 * - Mode secours : Canvas + Video Picture-in-Picture (Firefox, etc.).
 */
export default function OverlaySanctuaire({
  ouvert, onFermer, plan, joueur, faits, oeuf, cle, boss, cheminBoss,
  estVerrouille, verrouAuto, onConfirmer, onRejeter, onDeverrouiller,
  placement, onBasculerPlacement, autoCocher, onBasculerAutoCocher,
  onBasculerFait, onPlacer, enPause, nbCandidats, CarteComposant, imgFn,
}) {
  const [conteneur, setConteneur] = useState(null);
  const pipWinRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const cacheImgRef = useRef(new Map());
  const propsRef = useRef({});
  propsRef.current = { plan, joueur, faits, oeuf, cle, boss, cheminBoss, enPause, nbCandidats, imgFn };

  useEffect(() => {
    if (!ouvert) {
      if (pipWinRef.current) {
        try { pipWinRef.current.close(); } catch { /* déjà fermé */ }
        pipWinRef.current = null;
      }
      setConteneur(null);
      if (typeof document !== 'undefined' && document.pictureInPictureElement && document.pictureInPictureElement === videoRef.current) {
        document.exitPictureInPicture().catch(() => {});
      }
      return undefined;
    }

    let annule = false;

    const ouvrir = async () => {
      if (DOCUMENT_PIP_DISPO) {
        try {
          const pipWin = await window.documentPictureInPicture.requestWindow({ width: 390, height: 330 });
          if (annule) { pipWin.close(); return; }
          pipWinRef.current = pipWin;
          pipWin.document.title = 'Sanctuaire perdu — Overlay';
          copierStyles(document, pipWin.document);
          pipWin.document.body.className = 'bg-slate-950 text-white m-0 overflow-hidden select-none';
          const racine = pipWin.document.createElement('div');
          pipWin.document.body.appendChild(racine);
          setConteneur(racine);
          pipWin.addEventListener('pagehide', () => {
            pipWinRef.current = null;
            setConteneur(null);
            onFermer?.();
          });
          return;
        } catch {
          // Repli sur Video PiP si Document PiP échoue.
        }
      }
      if (VIDEO_PIP_DISPO && canvasRef.current && videoRef.current) {
        try {
          const stream = canvasRef.current.captureStream(15);
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          await videoRef.current.requestPictureInPicture();
        } catch {
          onFermer?.();
        }
      } else {
        onFermer?.();
      }
    };

    ouvrir();
    return () => {
      annule = true;
      if (pipWinRef.current) {
        try { pipWinRef.current.close(); } catch { /* ignoré */ }
        pipWinRef.current = null;
      }
    };
  }, [ouvert, onFermer]);

  // Boucle de dessin pour le repli Video PiP.
  useEffect(() => {
    if (!ouvert || DOCUMENT_PIP_DISPO || !VIDEO_PIP_DISPO) return undefined;
    const video = videoRef.current;
    const surSortie = () => onFermer?.();
    video?.addEventListener('leavepictureinpicture', surSortie);

    const charger = (src) => {
      const cache = cacheImgRef.current;
      if (cache.has(src)) return cache.get(src);
      const im = new Image();
      im.src = src;
      cache.set(src, im);
      return im;
    };

    const timer = setInterval(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height;
      const { plan: p, joueur: j, faits: f, oeuf: o, cle: c, boss: b, cheminBoss: ch, enPause: pause, nbCandidats: nb, imgFn: getImg } = propsRef.current;
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, W, H);
      if (!p) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧭 En attente du plan…', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '13px sans-serif';
        ctx.fillText(pause ? '⏸ Minimap masquée' : nb > 0 ? `${nb} plan${nb > 1 ? 's' : ''} en lice` : 'Avancez ou ouvrez la carte (M)', W / 2, H / 2 + 18);
        return;
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, 30);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      const resume = [o ? `🥚${txtCourt(o)}` : '', c ? `🔑${txtCourt(c)}` : '', b ? `👹${txtCourt(b)}` : ''].filter(Boolean).join('  ');
      ctx.fillText(`Plan ${p.numero}  ${resume}`, 10, 20);

      const ratio = p.ratio || 1.5;
      const zoneH = H - 38;
      let dw = W - 12, dh = dw / ratio;
      if (dh > zoneH) { dh = zoneH; dw = dh * ratio; }
      const ox = (W - dw) / 2, oy = 34 + (zoneH - dh) / 2;

      const imPlan = charger(getImg(p.image));
      if (imPlan.complete && imPlan.naturalWidth) ctx.drawImage(imPlan, ox, oy, dw, dh);

      if (ch?.segments?.length) {
        for (const seg of ch.segments) {
          ctx.beginPath();
          seg.forEach(([px, py], idx) => {
            const x = ox + (px / 100) * dw, y = oy + (py / 100) * dh;
            if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = 'rgba(54,12,10,0.85)';
          ctx.lineWidth = 5;
          ctx.setLineDash([]);
          ctx.stroke();
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 4]);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      if (p.pins) {
        p.pins.forEach((pin, idx) => {
          const imPin = charger(getImg(`aniimo/sanctuaire/marks/${pin.type}.webp`));
          if (!imPin.complete || !imPin.naturalWidth) return;
          const sz = pin.type.startsWith('door') ? 18 : pin.type === 'boss' ? 17 : 13;
          ctx.globalAlpha = f && f.has(idx) ? 0.3 : 1;
          ctx.drawImage(imPin, ox + (pin.x / 100) * dw - sz / 2, oy + (pin.y / 100) * dh - sz / 2, sz, sz);
        });
        ctx.globalAlpha = 1;
      }

      if (j && j.id === p.id) {
        const jx = ox + (j.x / 100) * dw, jy = oy + (j.y / 100) * dh;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(jx, jy, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }, 67);

    return () => {
      clearInterval(timer);
      video?.removeEventListener('leavepictureinpicture', surSortie);
    };
  }, [ouvert, onFermer]);

  return (
    <>
      {conteneur && createPortal(
        <ContenuOverlay
          plan={plan} joueur={joueur} faits={faits} oeuf={oeuf} cle={cle} boss={boss} cheminBoss={cheminBoss}
          estVerrouille={estVerrouille} verrouAuto={verrouAuto}
          onConfirmer={onConfirmer} onRejeter={onRejeter} onDeverrouiller={onDeverrouiller}
          placement={placement} onBasculerPlacement={onBasculerPlacement}
          autoCocher={autoCocher} onBasculerAutoCocher={onBasculerAutoCocher}
          onBasculerFait={onBasculerFait} onPlacer={onPlacer}
          enPause={enPause} nbCandidats={nbCandidats} CarteComposant={CarteComposant}
        />,
        conteneur,
      )}
      {!DOCUMENT_PIP_DISPO && VIDEO_PIP_DISPO && (
        <div className="hidden" aria-hidden="true">
          <canvas ref={canvasRef} width={460} height={360} />
          <video ref={videoRef} muted playsInline />
        </div>
      )}
    </>
  );
}
