# Planificateur du Logis — description (à valider)

## But
Saisir son niveau et son objectif, et savoir quoi installer et produire. Aujourd'hui l'outil s'arrête
au niveau 20 (données du 3 octobre), le jeu va au 25, et l'information est répartie sur 7 onglets.
Modèle d'usage : https://aniimoguide.com/homeland, avec notre interface et notre calcul.

## L'écran « Planificateur » (premier onglet, ouvert par défaut)
Entrées
- Niveau du camping-car (1 à 25).
- Objectif : « Gagner le plus de pièces » ou « Atteindre le niveau suivant ».
- Aniimo : « Les meilleurs » ou « Les miens » (liste de l'onglet Équipe).
- Options : mode électrique (dès le niveau 12), cultures à température (désactivées par défaut).

Résultats
- Installations à poser et recette de chacune.
- Un Aniimo par poste, avec les postes non couverts signalés.
- Pièces de logis par heure.
- Temps avant l'amélioration suivante, matériaux compris, et ce qui bloque.
- Plan de placement : où poser chaque installation.

## Plan de placement
- À l'échelle du jeu : parcelles de 20 × 15 cases (16 au total), seules les parcelles ouvertes sont affichées.
- Chaque installation à sa taille réelle, avec son nom ou sigle et sa recette.
- Placement automatique : d'abord les unités de température et les cultures qu'elles couvrent
  (zone de 9 × 9), puis les autres installations groupées par chaîne de production.
- Aucun chevauchement. Une installation qui ne tient pas est listée à part, jamais omise en silence.
- Lecture seule : zoom et choix de la parcelle, sans déplacement à la main.
- Vue distincte de l'ancienne grille 10 × 10, dont les tailles (1 × 1 le plus souvent) ne sont pas celles du jeu.
- Le placement vise un plan valide et lisible, pas la disposition optimale.
- Logique pure et testée dans `src/lib/placement.js`.

## Calcul
- Fonction pure, testée, dans `src/lib/planificateur.js`.
- Maximise le gain par heure sous les limites d'installations et d'Aniimo, en ne produisant une
  transformation que si ses ingrédients sont produits en quantité suffisante (programme linéaire,
  sans dépendance à installer).
- « Niveau suivant » : minimise le temps pour réunir les pièces et les matériaux demandés.
- Le résultat est arrondi à une recette par machine ; les chiffres affichés sont ceux du plan arrondi,
  qui peut être un peu inférieur à l'optimum théorique.

## Données
- Compléter jusqu'au niveau 25 : coûts des niveaux, limites d'installations, recettes, cultures.
- Tailles des installations, portée des unités et ordre d'ouverture des parcelles : les relevés publiés
  divergent sur certaines tailles (fournaise 1 × 1 ou 2 × 2) ; à confirmer par une capture du jeu.
- Base : projets sous licence MIT (Aniimax, planificateur de Shinumino), avec mention de leur licence ;
  images du jeu exclues. Les niveaux absents (23 à 25) sont complétés à part.
- https://aniiland.wintira.win/homeland : contrôle ponctuel de valeurs (tailles, par exemple), sans copie en masse.
- https://aniimotools.dev : même usage de contrôle.
- Passer par `scripts/reference/` puis `update_data.py`, avec source et date pour chaque valeur.
- Recouper au moins deux sources ; une valeur trouvée dans une seule est marquée « à vérifier ».
- Relever des valeurs du jeu, sans copier le code, les textes ni les images d'un autre site.

## Hors de cette version
Déplacement à la main, réseau électrique (poteaux), entrepôts, mode saison, bonus d'arrosage et de personnalité, lien de partage.

## Ce qui ne change pas
Grille, Équipe, Cartes du Sanctuaire et données enregistrées dans le navigateur.

## Approches
- A : nouvel écran dans l'outil, sans placement. Simple et rapide.
- B (retenue) : A + plan de placement automatique. Plus complet, nettement plus long.
- C : outil séparé. Base propre, mais cartes à transférer.

## Laissé à la réalisation
Mise en page détaillée, découpage des composants, ordre des mises à jour de données.
