# Spécifications techniques : Slash

## Rendu

Canvas 2D, comme Delta et Leap. Deux `<canvas>` superposés, à la densité de l'écran (`devicePixelRatio`) :

1. **décor** : plancher de la scène, piliers, coulisses ; dessiné une fois par niveau (et à chaque redimensionnement) ;
2. **scène** : marques des vagues, zones d'attaque, pantins et leurs fils, projectiles, héros, ligne de visée, jauge et effets ; redessiné à chaque image.

Le refroidissement des couleurs pendant le ralenti est un filtre CSS (`filter: saturate() hue-rotate()`) posé sur les deux canvas, sans redessin.

Taille : `fitCellSize` (`src/games/shell/dom.ts`) avec une arène de 12 × 12 cases, cases plafonnées à 48px. Les positions de la logique (240 unités par case) sont converties en pixels au dessin.

Alternatives écartées :
- **SVG ou DOM** : des dizaines d'objets en mouvement, des traînées et des étincelles à chaque image ; le canvas les dessine en un passage.
- **Moteur de jeu 2D (Phaser...)** : nouvelle dépendance lourde ; la physique tient en quelques règles que la logique pure doit de toute façon porter pour être testée.

## Boucle de jeu

- La logique avance par pas fixes de 1/60 s de temps de jeu (`step`). La boucle `requestAnimationFrame` accumule le temps réel écoulé, multiplié par 0,2 quand `slowed` est vrai au dernier pas, et applique autant de pas que nécessaire, quatre au plus par image.
- C'est la troisième boucle à pas fixe du catalogue, après Delta et Leap, qui ont chacune la leur : elle est extraite dans `src/games/shell/loop.ts` (pas fixe, rattrapage borné, interpolation, facteur de vitesse, pause), et Delta et Leap l'adoptent (voir "Structure des fichiers" dans `technical-specifications.md`).
- Les entrées (visée en cours, trait demandé) sont lues au début de chaque pas.
- Le rendu interpole les positions entre le pas précédent et le pas courant.
- `pause()` arrête la boucle, oublie le temps accumulé et abandonne une visée en cours, sans trait ; `resume()` relance la boucle sans rattrapage.
- Quand `outcome` passe à `won` ou `lost`, le résultat est enregistré, la boucle joue l'animation de fin, puis appelle `complete()` avec le statut `completed`, `perfect` ou `failed`.

## Organisation du code

| Module | Rôle |
|---|---|
| `logic/types.ts` | Types et constantes de `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`. |
| `logic/geometry.ts` | Vecteurs entiers, balayage d'un cercle le long d'un segment, secteurs. |
| `logic/pathing.ts` | Champ de distances vers le héros. |
| `logic/enemies.ts` | Comportement des pantins et des projectiles. |
| `logic/slash.ts` | `createState`, `step`, `previewDash`. |
| `logic/reference.ts` | Stratégie de référence, pour les tests uniquement. |
| `logic/progress.ts` | Sauvegarde `SlashSave` et règle du statut `perfect`, autour de `getUnlockEntries`. |
| `levels/levels.ts` | Les 20 niveaux. |
| `render/canvas.ts` | Canvas, densité, dimensionnement. |
| `render/draw.ts` | Dessin du décor et de la scène. |
| `render/input.ts` | Visée et traits au pointeur et au clavier, indicateur de départ. |
| `render/effects.ts` | Traînée, étincelles, effondrement, descente des pantins, fin de niveau. |
| `render/sounds.ts` | Synthèse des sons. |
| `index.ts` | `GameDefinition`. |

Utilitaires communs : `fitCellSize`, `getUnlockEntries` et la boucle commune (`src/games/shell/`).

## Contrôles

- Pointeur : un `pointerdown` n'importe où dans l'aire de jeu commence une visée. Au-delà de 24px de déplacement, la direction visée est celle du vecteur entre le point de départ et le pointeur. Au `pointerup`, un trait part dans cette direction ; sans déplacement au-delà de 24px, il part vers le point relâché (rien si ce point est dans le cercle du héros). `pointercancel` abandonne la visée sans trait.
- Clavier : maintenir une flèche, ou deux flèches perpendiculaires, vise dans l'une des huit directions. La direction suit les flèches maintenues ; quand toutes sont relâchées, un trait part dans la dernière direction visée. Si les deux flèches d'une diagonale sont relâchées à moins de 100ms d'écart, la diagonale est gardée. Les répétitions de touche (`event.repeat`) sont ignorées.
- La visée et la ligne de visée sont affichées même pendant la récupération ou l'étourdissement ; le trait part dès qu'il le peut (demande retenue 6 pas, voir `game-model.md`).
- L'indicateur de départ suit la dernière entrée utilisée, avec la même règle que Leap avant toute entrée (`pointer: coarse`).

## Animations

La simulation (déplacements du héros, des pantins et des projectiles, préparation des attaques) et le ralenti ne sont pas des animations : ils ne changent ni en mouvement réduit ni sur une entrée (voir "Animations" dans `technical-specifications.md`).

| Animation | Normale | Mouvement réduit |
|---|---|---|
| Traînée du trait | Ruban qui s'efface en 200ms derrière le héros | Aucune |
| Fil coupé | Étincelle au point de coupe, fils qui retombent, 250ms | Aucune |
| Pantin vaincu | Le pantin s'effondre et disparaît en fondu, 300ms | Disparition immédiate |
| Bouclier qui arrête un trait | Gerbe d'étincelles sur le bouclier, 200ms | Contour du bouclier épaissi 200ms, sans mouvement |
| Coup reçu | Tremblement de l'arène de 3px, 150ms, et clignotement du héros pendant son invulnérabilité | Pas de tremblement ; héros à 50 % d'opacité pendant son invulnérabilité |
| Arrivée d'une vague | Les pantins descendent au bout de leurs fils sur leurs marques, 300ms | Apparition immédiate |
| Ralenti | Les couleurs se refroidissent en 120ms | Changement immédiat |
| Victoire | Les rideaux s'écartent et la scène s'éclaire, 500ms, puis `complete()` | `complete()` immédiat |
| Défaite | La lumière du héros s'éteint en fondu, 400ms, puis `complete()` | `complete()` immédiat |

## Son

Synthèse Web Audio, sans fichier, connectée à `context.audio.output()` :

| Son | Synthèse | Déclencheur |
|---|---|---|
| Visée | Souffle grave et continu (bruit filtré passe-bas), tant que le ralenti dure | Ralenti actif |
| Trait | Sifflement bref (bruit filtré passe-haut, balayage descendant), 120ms | Début d'un trait |
| Fil coupé | Pincement de corde (synthèse de Karplus-Strong), hauteur qui monte avec chaque fil coupé dans un même trait | Pantin ou fil de colosse coupé |
| Bouclier | Choc métallique (sinusoïdes inharmoniques, décroissance de 300ms) | Trait arrêté par un bouclier |
| Préparation | Grincement de bois discret, 150ms | Début d'une préparation |
| Coup reçu | Note grave et sourde, 250ms | Cœur perdu |
| Nouvelle vague | Trois coups de bâton de théâtre (bruit filtré, 60ms, à 250ms d'écart) | Annonce d'une vague |
| Victoire | Accord qui s'ouvre (trois notes décalées de 60ms), 900ms | Victoire |
| Défaite | Accord mineur grave qui s'éteint, 900ms | Défaite |

## Tests

- Tests des critères AC-01 à AC-12 dans `logic/*.test.ts`, sur de petites arènes construites dans les tests pour AC-01 à AC-10.
- AC-12 simule, pour chaque niveau, au plus 10 800 pas avec la stratégie de référence et 3 600 sans trait : le test complet reste sous 10 secondes en CI. La stratégie de référence est le poste le plus coûteux (une quarantaine de traits simulés à chaque pas où elle peut foncer) ; si le budget n'est pas tenu, la mesure est consignée dans "Points tranchés à l'implémentation" avant tout changement.
- Les critères de difficulté et d'intérêt des niveaux ("Points tranchés à l'implémentation") sont vérifiés par `logic/levels.difficulty.ts`, hors AC-12 et hors de `vitest run`, lancé par `npm run test:difficulty` comme pour les autres jeux : il simule environ 25 parties par niveau, en une quinzaine de secondes.

## Performance

- Un pas de simulation reste sous 0,5ms avec 8 pantins et 20 projectiles.
- Le dessin d'une image reste sous 3ms sur un mobile milieu de gamme récent.
- Le module publié reste sous 40 Ko compressé.

## Nouvelles dépendances

Aucune.

## Points tranchés à l'implémentation

- **2026-11-04 / Difficulté des niveaux** : mesurée avec la stratégie de référence. Elle gagne en moins de 60 s aux niveaux 1, 6, 11 et 16, entre 20 s et 2 min 30 aux autres, et finit avec au moins 2 cœurs. La marge de réaction est la plus grande valeur R parmi 5, 10, 15, 20, 30 et 40 telle que la stratégie, qui ne décide qu'un pas sur R, gagne pour R et pour toute valeur plus petite, dans chacune des quatre phases (décisions décalées de 0, R/4, R/2 et 3R/4 pas) : au moins 30 en série 1, 15 en série 2, 10 en série 3 et 5 en série 4, sans croître d'un niveau au suivant dans une série. À partir de la série 2, elle ne gagne dans aucune des quatre phases avec R = 40. Le nombre de traits est relevé, sans seuil. Raison : "Progression" (`functional-specifications.md`) demande une difficulté qui monte sans la mesurer ; la marge de réaction approche le temps de réaction qu'un niveau laisse au joueur. Une seule phase dépend trop du hasard du découpage : une même valeur de R gagnait ou perdait selon le pas de départ.
- **2026-11-04 / Intérêt des niveaux** : en série 1, à partir du niveau 2, au moins un trait de la stratégie de référence coupe 2 pantins ou plus, et à partir du niveau 3 l'arène a des piliers ; aux niveaux 1, 6, 11 et 16, la première vague ne contient que le type introduit, au plus 3 (2 pour le colosse) ; en série 2, remplacer les porteurs de bouclier par des pantins simples fait baisser le temps de victoire de la stratégie d'au moins 20 % ; en série 3, au moins 3 projectiles sont tirés pendant sa partie ; à partir du niveau 17, les quatre types sont présents, et la dernière vague du niveau 20 les contient tous ; le nombre total de pantins ne décroît pas d'un niveau au suivant dans une série. Raison : ces critères écartent les mécaniques décoratives, comme un bouclier qu'on ne heurte jamais ou un lanceur qui n'a pas le temps de tirer.
- **2026-11-04 / Lecture de la stratégie de référence** : les directions vers le dos et les flancs d'un pantin visent le point à son rayon dans ces directions ; "hors pantins coupés" désigne le score sans le terme des pantins coupés ; un point d'arrivée est dangereux aussi sur la ligne d'un lanceur en préparation ; une frappe ou un projectile "atteindrait le héros dans les 20 prochains pas" si le héros, immobile, est dans le secteur d'une préparation qui finit dans ce délai, ou sur le trajet qu'un projectile parcourt dans ce délai ; `previewDash` simule un seul trait, contre les pantins à leur position actuelle. Raison : `game-model.md` ne précise pas ces points, et ce sont les lectures les plus simples qui gardent la stratégie déterministe.
- **2026-11-04 / Bonus de flanc et approche des lanceurs** : la stratégie compte +5 par porteur de bouclier qu'elle pourrait prendre de dos au trait suivant, et l'approche des lanceurs regarde deux traits en avant. Raison : sans le bonus, elle attendait indéfiniment devant des porteurs de bouclier tournés vers elle, aucun trait n'ayant de score positif ; avec un seul trait en avant, elle restait coincée dans l'angle intérieur d'un pilier en L, chaque trait l'éloignant d'abord du lanceur. Le bonus exige qu'un vrai `previewDash` coupe le porteur : sans cette condition, elle tournait sans fin autour d'un porteur collé à l'angle d'un pilier.
- **2026-11-04 / Déplacements des pantins** : un pantin ne se recentre sur sa case que s'il en est à plus de 24 unités ; il attend quand toutes les cases voisines utiles sont occupées ; il ne cède le passage qu'au héros et aux pantins plus proches du héros, et se pose sur leur cercle de contact s'il est arrêté net ; si le recentrage est bloqué, il va droit vers la case suivante (voir le pas 5 dans `game-model.md`). Raison : les parties de référence bloquaient des groupes de pantins. Un recentrage de quelques unités les poussait l'un dans l'autre entre deux piliers ; le contournement par la tangente rentrait dans l'obstacle à cause des arrondis, puis oscillait avec le recentrage ; un colosse, sans marge entre deux piliers, ne pouvait plus se recentrer ; trois porteurs de bouclier contre un bord se bloquaient mutuellement. Laisser passer le pantin de tête permet de brefs chevauchements, mais garantit qu'une foule avance toujours.
- **2026-11-04 / Constantes** : aucune constante de `game-model.md` n'a été ajustée pour les niveaux. Raison : les critères ont été tenus en réglant les vagues et les arènes.
- **2026-11-04 / Budget d'AC-12** : les 20 parties de référence prennent environ 2 s, et le test complet moins de 3 s ; le test de difficulté, environ 16 s. Raison : mesure faite à la création des niveaux, sur la machine de développement.
- **2026-11-04 / Place des rideaux** : les rideaux forment une bande de `--space-3` autour de l'arène, prise dans la marge de `--space-4` que `fitCellSize` garde autour d'elle ; les deux canvas couvrent l'arène et cette bande. Raison : en paysage sur un téléphone de 360 × 640 px, l'aire de jeu fait 304px de haut, soit des cases de 22px tout juste (AC-17) ; des rideaux pris sur l'arène les feraient passer sous ce minimum.
- **2026-11-04 / Filtre du ralenti** : `saturate(0.5) hue-rotate(-20deg)`, en transition de 120ms (aucune en mouvement réduit). Raison : "Rendu" fixe la forme du filtre sans ses valeurs ; vues pendant la visée, elles refroidissent nettement la scène sans gêner la lecture des silhouettes.
- **2026-11-04 / Ligne de visée avant le seuil** : tant que le pointeur ne s'est pas déplacé de plus de 24px, la ligne de visée vise le point sous le pointeur, là où partirait le trait s'il était relâché ; rien si ce point est dans le cercle du héros. Raison : "Contrôles" fixe la direction du trait au relâcher, pas ce que montre la ligne avant le seuil.
- **2026-11-04 / Annonce de la première vague** : "Wave 1 of <total>." est annoncé au début du niveau, les suivantes dès que la logique les annonce, une seconde avant leurs marques. Raison : la première vague est annoncée dès le départ (pas 8 de `game-model.md`).
- **2026-11-04 / Accord des annonces** : "Hit! <k> hearts left." s'accorde avec le nombre de cœurs ("Hit! 1 heart left.", "Touché ! Il te reste 1 cœur."), selon les règles de pluriel de la langue. Raison : "Accessibilité" (`functional-specifications.md`) ne donne que la forme au pluriel ; Fold et Prism accordent leurs annonces de la même façon.
- **2026-11-04 / Entrée pendant les effets** : un geste (début d'une visée ou trait) termine les effets en cours, tremblement compris, avant d'être traité. Raison : c'est la règle commune ("Une entrée reçue pendant une animation la termine immédiatement", `technical-specifications.md`) ; la simulation, elle, n'est pas touchée.
- **2026-11-04 / Clignotement du héros** : pendant son invulnérabilité, le héros alterne toutes les 5 pas entre pleine opacité et 25 %. Raison : "Animations" demande un clignotement sans en fixer le rythme ; il suit les pas de simulation, donc se fige en pause et ralentit avec le ralenti, comme l'invulnérabilité qu'il montre.
- **2026-11-04 / Format du temps** : `m:ss.t` (dixièmes), pour le temps du panneau de fin comme pour le record, à partir de `tick` (pas de 1/60 s, ralenti compris à sa vitesse ralentie). Raison : "Statistiques et résultats" ne fixe pas le format ; les niveaux durent de 13 s à 1 min 20, et les dixièmes départagent des records que les secondes confondraient. C'est le format de Leap, qui a le même pas.
- **2026-11-04 / Animations de fin** : à la victoire, les rideaux reculent vers l'extérieur sur 70 % de leur largeur, en découvrant le plancher sous eux, et une lumière `--slash-hero` (mode `lighter`, jusqu'à 18 %) éclaire l'arène ; à la défaite, le héros et son halo s'effacent. Le résultat est enregistré dès la fin du niveau, avant l'animation ; un geste pendant l'animation la termine et ouvre le panneau. Raison : "Animations" décrit ces gestes sans leur forme ; les rideaux tiennent dans une bande de 12px, ils ne peuvent que reculer. Quitter pendant l'animation garde la progression, comme dans Delta et Leap.
- **2026-11-04 / Synthèse des sons** : les fils coupés montent la gamme pentatonique majeure depuis la3 (220 Hz), un degré par fil coupé dans le même trait ; le choc du bouclier mêle quatre sinusoïdes de rapports 1 ; 2,32 ; 4,25 et 6,63 à partir de 520 Hz ; le souffle de la visée est un bruit passe-bas à 300 Hz, qui monte et s'éteint en 80ms ; les trois coups de bâton sonnent aussi au début du niveau, avec l'annonce de la première vague ; au plus un grincement de préparation par pas. Raison : "Son" fixe la nature de chaque synthèse, pas ses hauteurs ; la gamme pentatonique garde consonants les fils coupés en rafale, comme les cloches de Delta.
