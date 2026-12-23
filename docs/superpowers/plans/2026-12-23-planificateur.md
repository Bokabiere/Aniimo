# Planificateur du Logis — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un onglet « Planificateur » qui, pour un niveau (1 à 25) et un objectif, indique quoi installer, quoi produire, qui travaille et où poser chaque installation.

**Architecture:** Les données MIT sont converties en un fichier unique `src/data/planificateur.json`, complété par des références saisies à la main. Deux fonctions pures (calcul, placement) l'exploitent ; un composant les affiche.

**Tech Stack:** React 19, Vite, Python 3 et `node --test`. Aucune dépendance nouvelle.

**Spec:** `docs/superpowers/specs/2026-12-23-planificateur-design.md`

## Global Constraints
- Niveaux 1 à 25. Objectifs : « Gagner le plus de pièces », « Atteindre le niveau suivant ».
- 16 parcelles de 20 × 15 cases ; portée des unités de température : 9 × 9.
- Cultures à température désactivées par défaut ; mode électrique à partir du niveau 12.
- Licence MIT des sources recopiée dans le dépôt ; aucune image du jeu importée ; aniiland et aniimotools.dev = contrôle ponctuel seulement.
- Toute valeur issue d'une seule source porte `"aVerifier": true` et s'affiche comme telle.
- Textes en français ; un nom sans traduction s'affiche en anglais.
- Grille, Équipe, Cartes et clés `localStorage` existantes inchangées.

## Review Focus
1. Niveau 1 (presque rien de débloqué) : un résultat, pas d'écran vide ni d'erreur (Tâche 3).
2. « Les miens » avec une équipe vide ou incomplète : postes signalés non couverts, pas de plantage (Tâche 3).
3. Parcelles trop pleines : les installations qui ne tiennent pas sont listées (Tâche 4).
4. Niveau 25 (rien après) : « Niveau suivant » bascule sur « pièces » avec un message (Tâche 3).
5. Taille ou traduction manquante : valeur signalée, le reste s'affiche (Tâche 2).

---

### Task 1: Récupérer les sources
**Files:** Create `../sources/shinumino/` (hors dépôt), `THIRD_PARTY_LICENSES.md`
**Interfaces:** Produces: `data.js`, `planner.js`, `LICENSE`, `README.md` en local.
- [ ] L'utilisateur télécharge le ZIP de https://github.com/Shinumino/aniimo-homeland-planner (Code → Download ZIP) et le décompresse dans `C:\IA\Projets\Aniimo\sources\shinumino\` (le shell n'a pas accès à GitHub).
- [ ] Vérifier que `data.js` contient `"build":"3846247"` ou plus récent.
- [ ] Recopier le texte de `LICENSE` dans `THIRD_PARTY_LICENSES.md`.
- [ ] Commit : `git add THIRD_PARTY_LICENSES.md && git commit -m "Licences des données tierces"`

### Task 2: Données normalisées
**Files:** Create `scripts/importer_planificateur.py`, `scripts/reference/{tailles,noms_fr,niveaux_23_25}.json`, `src/data/planificateur.json`; Test `tests/planificateur-data.test.js`
**Interfaces:** Produces `planificateur.json` :
```
{ build, niveaux:[{niveau, pieces, secondes, materiaux:[{objet,qte}], aniimoMax, aVerifier}],
  installations:[{id, nom, max:[25 entiers], paliers:[{palier,niveau}], w, h, aVerifier}],
  recettes:[{id, installation, palier, secondes, entrees:[{objet,qte}], sorties:[{objet,qte}],
             cout, competences:[{competence,niveau}], temperature, lumiere, aVerifier}],
  objets:{id:{nom, prix}}, aniimo:[{nom, competences:{nom:niveau}}] }
```
- [ ] Tests : `niveaux.length === 25` ; chaque `max` a 25 valeurs ; chaque recette référence une installation et des objets existants ; niveau 25 = 152 970 000 pièces ; une installation sans taille a `w === null` et `aVerifier`.
- [ ] `npm test` : échec (fichier absent).
- [ ] Écrire l'importateur (`data.js` = JSON enveloppé, niveaux 1 à 22). La formule durée = f(`wl`, débit) est reprise de `planner.js` ; la contrôler sur trois recettes déjà vérifiées de `recettes_overrides.json`.
- [ ] Saisir les niveaux 23 à 25 (coûts, limites, recettes) depuis la note de version du jeu et une seconde source, contrôlés sur aniimotools.dev, avec `source` et `date`.
- [ ] Saisir les tailles en cases. Contrôler sur aniiland, aniimotools.dev et une capture du jeu ; désaccord ou source unique → `aVerifier`.
- [ ] `noms_fr.json` : reprendre les noms de `recettes.json` et `aniimo_db.json`.
- [ ] `npm test` : réussite. Commit : `git commit -m "Données du planificateur (niveaux 1 à 25)"`

### Task 3: Calcul du plan
**Files:** Create `src/lib/simplexe.js`, `src/lib/planificateur.js`; Test `tests/planificateur.test.js`
**Interfaces:**
- Consumes: `planificateur.json`.
- Produces: `maximiser(c:number[], A:number[][], b:number[]): {x:number[], valeur:number}` (contraintes `Ax ≤ b`, `b ≥ 0`, `x ≥ 0`, règle de Bland).
- `planifier(donnees, {niveau, objectif:'pieces'|'niveau', equipe:string[]|null, electrique, temperature}) → {postes:[{installation, recette, nombre, aniimo:string[], electrique}], nonCouverts:string[], piecesParHeure, heuresAvantNiveau:number|null, bloquant:string|null, message:string|null}`
- [ ] Tests : `maximiser([3,2],[[1,1],[1,3]],[4,6])` donne `valeur 12`, `x [4,0]` ; niveau 1 → au moins un poste ; `equipe: []` → `postes` non vide et `nonCouverts` non vide ; niveau 25 avec `objectif:'niveau'` → `heuresAvantNiveau null` et `message` renseigné ; jamais plus de postes que `max[niveau-1]` ni d'Aniimo que `aniimoMax` ; chaque entrée consommée est produite en quantité suffisante ; `electrique` sans effet sous le niveau 12.
- [ ] `npm test` : échec.
- [ ] Implémenter. Variables = machines par recette ; contraintes = limites, bilans d'ingrédients, Aniimo. Arrondi à l'entier inférieur puis ajout glouton des machines restantes tant que les bilans tiennent ; les chiffres affichés viennent du plan arrondi. « Niveau » : maximiser t = 1/durée sous « production × durée ≥ besoin ». Électrique : pas d'Aniimo sur la machine, vitesse × 1,2, un Aniimo Foudre au générateur ; limite de puissance selon `planner.js`.
- [ ] `npm test` : réussite. Commit : `git commit -m "Calcul du plan de production"`

### Task 4: Placement
**Files:** Create `src/lib/placement.js`; Test `tests/placement.test.js`
**Interfaces:**
- Consumes: `planifier(...).postes`, `installations[].w/h`.
- Produces: `placer(postes, installations, niveau) → {parcelles:[{numero, blocs:[{x,y,w,h,installation,recette,aVerifier}]}], nonPlaces:[{installation, raison:'place'|'taille'}]}` ; `couvert(unite, bloc): boolean` (recouvrement d'au moins une partie avec le carré 9 × 9 centré).
- [ ] Tests : aucun chevauchement ; tout bloc dans 0..20 × 0..15 ; parcelles ouvertes = `min(niveau, 16)` ; chaque culture à température est `couvert` par une unité du bon type ; 500 postes au niveau 1 → `nonPlaces` non vide, total placé + non placé conservé ; taille `null` → `raison:'taille'`.
- [ ] `npm test` : échec.
- [ ] Implémenter : unités de température et leurs cultures d'abord, puis par chaîne de production, en remplissant ligne par ligne. L'ordre d'ouverture (parcelle n au niveau n) est à contrôler en jeu.
- [ ] `npm test` : réussite. Commit : `git commit -m "Placement automatique sur les parcelles"`

### Task 5: Écran « Planificateur »
**Files:** Create `src/components/Planificateur.jsx`, `src/components/PlanParcelles.jsx`, `src/lib/reglages-planificateur.js`; Modify `src/App.jsx` (`ONGLETS`, onglet par défaut); Test `tests/reglages-planificateur.test.js`
**Interfaces:**
- Consumes: `planifier`, `placer`, `monEquipe`, `logis.level`.
- Produces: `lireReglages(texte, niveauActuel) → {niveau, objectif, mesAniimo, electrique, temperature}` ; clé `aniimo_planificateur_v1`.
- [ ] Tests : texte `null` ou illisible → défauts (`niveauActuel`, `'pieces'`, `false`, `false`, `false`) ; niveau 40 → 25 ; niveau 0 → 1.
- [ ] `npm test` : échec. Implémenter. `npm test` : réussite.
- [ ] Onglet `planificateur` en premier. Entrées en haut ; puis pièces/h et délai, postes, plan SVG avec choix de parcelle et zoom ; valeurs `aVerifier` marquées.
- [ ] `npm run lint && npm test && npm run data:check && npm run build` : tout passe.
- [ ] `npm run dev` : contrôler les niveaux 1, 12, 18 et 25 sur ordinateur et en largeur mobile.
- [ ] Commit : `git commit -m "Onglet Planificateur"`
