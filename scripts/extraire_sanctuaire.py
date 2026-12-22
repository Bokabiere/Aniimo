"""Extrait les plans du Sanctuaire perdu (usage personnel, avec accord de l'auteur d'AniimoTools).

Source : https://aniimotools.dev/fr/map/lost-sanctum/
Produit : src/data/sanctuaire_plans.json + public/aniimo/sanctuaire/*.webp
"""
import json
import re
import urllib.request
from pathlib import Path

BASE = "https://aniimotools.dev"
URL = BASE + "/fr/map/lost-sanctum/"
RACINE = Path(__file__).resolve().parent.parent
SORTIE_JSON = RACINE / "src" / "data" / "sanctuaire_plans.json"
DOSSIER_IMG = RACINE / "public" / "aniimo" / "sanctuaire"

UA = {"User-Agent": "Mozilla/5.0 (usage personnel)"}


def telecharger(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def charger_noms(html: str) -> tuple[dict, dict]:
    m_defer = re.search(r'/_defer/[\w-]+\.json', html)
    if m_defer:
        data = json.loads(telecharger(BASE + m_defer.group(0)).decode("utf-8"))
        return data.get("units") or {}, data.get("pets") or {}
    m_payload = re.search(r'<script[^>]*data-ls-payload[^>]*>(.*?)</script>', html, re.S)
    if m_payload:
        data = json.loads(m_payload.group(1))
        return data.get("units") or {}, data.get("pets") or {}
    return {}, {}


def charger_tables_astro(html: str) -> tuple[dict[str, str], dict[str, str]]:
    m_js = re.search(r'/_astro/LostSanctumPage\.[^"]+\.js', html)
    if not m_js:
        return {}, {}
    page_js = telecharger(BASE + m_js.group(0)).decode("utf-8", "ignore")
    layouts = dict(re.findall(
        r'/src/data/lost-sanctum/layouts/(\d+)\.json":\(\)=>w\(\(\)=>import\("\./([^"]+)"\)',
        page_js,
    ))
    routes = dict(re.findall(
        r'/src/data/lost-sanctum/routes/(\d+)\.json":\(\)=>w\(\(\)=>import\("\./([^"]+)"\)',
        page_js,
    ))
    return layouts, routes


def extraire_chemins_boss(route_js: str | None) -> list[dict] | None:
    """Extrait toutes les polylignes 3D (avec ponts/portails) menant au boss depuis le module route JS."""
    if not route_js:
        return None
    rjs = telecharger(f"{BASE}/_astro/{route_js}").decode("utf-8", "ignore")
    m_exp = re.search(r'export\{([^}]+)\}', rjs)
    if not m_exp:
        return None
    exp = m_exp.group(1)
    m_pts_var = re.search(r'(\w+) as pts\b', exp)
    vpts = m_pts_var.group(1) if m_pts_var else "pts"
    m_pts = re.search(r'const ' + re.escape(vpts) + r'=(\[[^\]]+\])', rjs)
    if not m_pts:
        return None
    pts = re.findall(r'\{k:"(\w+)",i:(\d+),x:([\d.]+),y:([\d.]+)\}', m_pts.group(1))
    bidx = next((idx for idx, p in enumerate(pts) if p[0] == "boss"), None)
    if bidx is None:
        return None
    chemins = []
    for idx, (k_type, i_num, px, py) in enumerate(pts):
        if idx == bidx:
            continue
        cle = f"{min(idx, bidx)}-{max(idx, bidx)}"
        m_seg = re.search(r'"' + cle + r'":(\[\[\[.*?\]\]\])(?=,|\})', rjs)
        if not m_seg:
            continue
        segs = json.loads(m_seg.group(1))
        if idx > bidx:
            segs = [list(reversed(s)) for s in reversed(segs)]
        segs = [[[round(pt[0], 2), round(pt[1], 2)] for pt in seg] for seg in segs if len(seg) >= 2]
        if segs:
            chemins.append({
                "k": k_type,
                "i": int(i_num),
                "x": round(float(px), 2),
                "y": round(float(py), 2),
                "segments": segs,
            })
    return chemins or None


def extraire_details_layout(pid: str, layout_js: str | None, units: dict, pets: dict) -> tuple[dict | None, dict | None]:
    """Extrait depuis le module layout JS : (boss, portails)."""
    if not layout_js:
        return None, None
    ljs = telecharger(f"{BASE}/_astro/{layout_js}").decode("utf-8", "ignore")

    boss = None
    m_exp = re.search(r'export\{[^}]*\b(\w+) as boss\b', ljs)
    if m_exp:
        var = m_exp.group(1)
        matches = re.findall(
            r'(?:,|const\s+)' + re.escape(var) + r'=(\{[^;]*?\})(?=,[a-zA-Z_$][\w$]*=|;export)',
            ljs,
        )
        if matches:
            obj = matches[-1]
            m_xy = re.search(r'\bx:([\d.]+),\s*y:([\d.]+)', obj)
            if m_xy:
                m_n = re.search(r'\bn:\[([^\]]*)\]', obj)
                ids = re.findall(r'"([^"]+)"', m_n.group(1)) if m_n else []
                noms = list(dict.fromkeys(units[uid] for uid in ids if uid in units and units[uid]))
                m_pet = re.search(r'\bpet:"(\d+)"', obj)
                if noms:
                    nom = " / ".join(noms)
                elif m_pet and m_pet.group(1) in pets:
                    nom = pets[m_pet.group(1)]
                else:
                    nom = "Boss"
                boss = {"nom": nom, "x": float(m_xy.group(1)), "y": float(m_xy.group(2))}

    portails = None
    m_port = re.search(r'export\{[^}]*\b(\w+) as portals\b', ljs)
    if m_port:
        var = m_port.group(1)
        matches = re.findall(
            r'(?:,|const\s+)' + re.escape(var) + r'=(\{[^;]*?\})(?=,[a-zA-Z_$][\w$]*=|;export)',
            ljs,
        )
        if matches:
            obj = matches[-1]
            def lire_liste(cle: str) -> list[dict]:
                m_l = re.search(rf'\b{cle}:\[(.*?)\]', obj)
                if not m_l:
                    return []
                return [{"x": float(x), "y": float(y)} for x, y in re.findall(r'x:([\d.]+),\s*y:([\d.]+)', m_l.group(1))]
            entrees = lire_liste("in")
            sorties = lire_liste("out")
            if entrees or sorties:
                portails = {"entrees": entrees, "sorties": sorties}

    return boss, portails


def main():
    html = telecharger(URL).decode("utf-8")
    (DOSSIER_IMG / "maps").mkdir(parents=True, exist_ok=True)
    (DOSSIER_IMG / "marks").mkdir(parents=True, exist_ok=True)

    units, pets = charger_noms(html)
    layouts, routes = charger_tables_astro(html)

    # Galeries du site : 3 = Débutant, 4 = Difficile, 5 = Cauchemar / Chaos.
    galeries = [(g.start(), g.group(1)) for g in re.finditer(r'data-gallery="(\d+)"', html)]
    DIFFICULTE = {"3": "debutant", "4": "difficile", "5": "cauchemar-chaos"}

    plans = {}
    pos = 0
    for bloc in re.split(r'<button type="button" class="ls-card"', html)[1:]:
        pos = html.index(bloc[:200], pos)
        bloc = bloc.split("</button>")[0]
        m = re.match(r'\s*data-plan="(\d+)" data-dir="(\w+)"', bloc)
        if not m or m.group(1) in plans:
            continue
        pid, direction = m.group(1), m.group(2)
        galerie = [g for p, g in galeries if p < pos]
        difficulte = DIFFICULTE.get(galerie[-1]) if galerie else None
        if difficulte is None:
            continue
        numero = re.search(r"<b>Plan (\d+)</b>", bloc).group(1)
        libelle = re.search(r'ls-card__dir">([^<]*)<', bloc).group(1)
        rare = "plus rare" in bloc.lower() or "ls-card__rare" in bloc
        ratio = re.search(r"--r:([\d.]+)", bloc)

        pic = bloc.split('class="ls-card__plate"')[0]
        pins = []
        for t in re.finditer(
            r'<img class="ls-card__pin[^"]*" src="/assets/lost-sanctum/marks/([\w-]+)\.webp(?:\?[^"]*)?" '
            r'style="left:([\d.]+)%;top:([\d.]+)%"', pic):
            pins.append({"type": t.group(1), "x": float(t.group(2)), "y": float(t.group(3))})
        depart = re.search(r'ls-card__start" style="left:([\d.]+)%;top:([\d.]+)%', pic)

        plate = bloc.split('class="ls-card__counts"')[-1]
        comptes = {}
        for c in re.finditer(
            r'marks/([\w-]+)\.webp(?:\?[^"]*)?"[^>]*>(\d+)</span>|chest-gold\.webp(?:\?[^"]*)?"[^>]*>(\d+)</span>',
            plate,
        ):
            if c.group(1):
                comptes[c.group(1)] = int(c.group(2))
            else:
                comptes["chest-gold"] = int(c.group(3))

        boss, portails = extraire_details_layout(pid, layouts.get(pid), units, pets)
        if boss:
            boss["chemins"] = extraire_chemins_boss(routes.get(pid))
            # En fin de liste pour préserver les indices cochés dans localStorage (aniimo_pins_faits_v1).
            pins.append({"type": "boss", "x": boss["x"], "y": boss["y"], "nom": boss["nom"]})
            comptes["boss"] = 1

        plans[pid] = {
            "id": pid,
            "numero": int(numero),
            "difficulte": difficulte,
            "direction": direction,
            "libelle": libelle,
            "rare": bool(rare),
            "ratio": float(ratio.group(1)) if ratio else None,
            "image": f"aniimo/sanctuaire/maps/{pid}-thumb.webp",
            "depart": {"x": float(depart.group(1)), "y": float(depart.group(2))} if depart else None,
            "boss": boss,
            "portails": portails,
            "pins": pins,
            "comptes": comptes,
        }

    liste = sorted(plans.values(), key=lambda p: p["numero"])
    nb_boss = sum(1 for p in liste if p["boss"])
    nb_chemins = sum(1 for p in liste if p["boss"] and p["boss"].get("chemins"))
    nb_portails = sum(1 for p in liste if p["portails"])
    SORTIE_JSON.write_text(json.dumps(liste, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(liste)} plans ({nb_boss} avec boss, {nb_chemins} avec chemins boss, {nb_portails} avec portails) -> {SORTIE_JSON}")

    assets = {f"maps/{pid}-thumb.webp" for pid in plans}
    assets |= set(re.findall(r'/assets/lost-sanctum/(marks/[\w-]+\.webp)', html))
    assets |= {"chest-gold.webp", "chest-blue.webp", "chest-green.webp", "chest-purple.webp"}
    for a in sorted(assets):
        dest = DOSSIER_IMG / a
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(telecharger(f"{BASE}/assets/lost-sanctum/{a}"))
    (DOSSIER_IMG / "marks" / "boss.webp").write_bytes(telecharger(f"{BASE}/assets/lost-sanctum/mob.webp"))
    print(f"{len(assets) + 1} images -> {DOSSIER_IMG}")

    thumbs_actifs = {f"{pid}-thumb.webp" for pid in plans}
    supprimes = []
    for f in sorted((DOSSIER_IMG / "maps").glob("*-thumb.webp")):
        if f.name not in thumbs_actifs:
            f.unlink()
            supprimes.append(f.name)
    if supprimes:
        print(f"Miniatures obsolètes supprimées ({len(supprimes)}) : {', '.join(supprimes)}")


if __name__ == "__main__":
    main()
