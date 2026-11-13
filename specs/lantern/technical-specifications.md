# Spécifications techniques : Lantern

## Rendu

Canvas 2D. Trois `<canvas>` superposés, à la densité de l'écran (`devicePixelRatio`) :

1. **salle** : sol, murs, braseros, plaques, portes, dessinés en pleine lumière ; redessiné à chaque changement de salle ou d'état fixe (porte ouverte, brasero allumé, plaque pressée, mur fantôme révélé) ;
2. **scène** : objets, caisses, ombres, explorateur ; redessiné à chaque image ;
3. **obscurité** : un voile `--lantern-dark` sur toute la salle, percé (`globalCompositeOperation: 'destination-out'`) d'un dégradé radial autour de chaque case éclairée par `litCells`, puis le dessin "en mémoire" des cases sombres (contours `--lantern-memory`) et les yeux des ombres ; redessiné à chaque image.

Un quatrième `<canvas>`, à côté du plateau, dessine la carte et les objets en main.

La lumière affichée suit exactement `litCells` (case par case), adoucie par les dégradés : ce que le joueur voit éclairé est ce que la logique considère comme éclairé.

Taille : la salle intérieure fait 8 × 8 cases, et son bord est dessiné sur un quart de case. Le plateau mesure donc 8,5 × 8,5 cases. La taille de case suit la formule de `fitCellSize` (`src/games/shell/dom.ts`), appliquée dans `render/canvas.ts` à l'aire de jeu diminuée de la bande de la carte et des objets (72px sous la salle en portrait, à sa droite en paysage), cases plafonnées à 64px.

Alternatives écartées :
- **SVG ou DOM** : l'obscurité percée de dégradés à chaque image, et les ombres en mouvement, sont naturels sur un canvas et coûteux en SVG (masques recalculés).
- **WebGL (éclairage par shader)** : plus beau, mais une nouvelle couche technique pour un éclairage case par case que le Canvas 2D rend très bien.

## Boucle de jeu

La boucle à pas fixe commune (`src/games/shell/loop.ts`, extraite par Slash) : pas de 1/60 s, rattrapage borné, interpolation des positions entre deux cases, pause sans rattrapage. Les entrées sont lues au début de chaque pas.

## Organisation du code

| Module | Rôle |
|---|---|
| `logic/types.ts` | Types et constantes de `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel` : salles, portes, patrouilles. |
| `logic/light.ts` | `litCells`, lignes de vue. |
| `logic/pathing.ts` | Plus court chemin de l'explorateur, chemin des ombres par les cases sombres. |
| `logic/shadows.ts` | Fuite, chasse, patrouille. |
| `logic/lantern.ts` | `createState`, `step`, points de reprise. |
| `logic/solver.ts` | Solveur et partie de référence, pour les tests uniquement. |
| `logic/progress.ts` | Sauvegarde `LanternSave`, parties en cours, règle du statut `perfect`, autour de `getUnlockEntries`. |
| `levels/levels.ts` | Les 6 donjons. |
| `render/canvas.ts` | Canvas, densité, dimensionnement, disposition de la carte. |
| `render/draw.ts` | Salle, scène, obscurité, carte des salles. |
| `render/input.ts` | Toucher, glisser maintenu, clavier. |
| `render/effects.ts` | Flamme, changement de salle, capture, victoire. |
| `render/sounds.ts` | Synthèse des sons. |
| `index.ts` | `GameDefinition`, actions "lantern" et "room", reprise. |

## Reprise

- `getLevels` signale les donjons présents dans `inProgress` (voir "Contrat d'un jeu" dans `technical-specifications.md`).
- `start(levelId)` crée l'état depuis le point de reprise s'il existe, sinon depuis le départ du donjon.
- `restart()` efface le point de reprise du donjon et recommence depuis le départ. La confirmation est demandée par l'hôte avant l'appel (voir "Reprise d'un niveau" dans `game-page.md`).
- Le point de reprise est écrit dans la sauvegarde au lancement d'un donjon qui n'en a pas, puis à chaque entrée dans une salle, et effacé quand le donjon est terminé, avant l'animation de victoire.

## Contrôles

- Pointeur : un `pointerdown` puis un `pointerup` sans déplacement de plus de 24px envoie `goTo` vers la case visée (le plus court chemin y mène, ou s'arrête au plus près si elle est infranchissable). Au-delà de 24px, l'axe dominant du glisser donne une direction, envoyée en `hold` tant que le pointeur reste posé, et remplacée si le doigt change de direction ; au relâcher, `hold` passe à `null`. `pointercancel` équivaut à un relâcher.
- Clavier : une flèche enfoncée envoie `hold` dans sa direction ; la dernière flèche enfoncée l'emporte ; quand toutes sont relâchées, `hold` passe à `null`. `Espace` voile ou rallume la lanterne ; `Backspace` ramène à l'entrée de la salle. Les répétitions de touche sont ignorées.
- Une case visée au toucher est marquée d'un petit cercle jusqu'à ce que l'explorateur l'atteigne ou change d'ordre.
- Une entrée reçue pendant un effet décoratif (changement de salle, voile de capture) termine l'effet, puis est traitée (règle commune).

## Animations

La simulation (déplacements de l'explorateur et des ombres, étendue de la lumière) n'est pas une animation : elle ne change ni en mouvement réduit ni sur une entrée (voir "Animations" dans `technical-specifications.md`).

| Animation | Normale | Mouvement réduit |
|---|---|---|
| Flamme | Vacillement des dégradés de lumière (±4 % de rayon), en continu | Lumière fixe |
| Lanterne voilée ou rallumée | La lumière se resserre ou s'ouvre en 200ms | Changement immédiat |
| Brasero allumé | Jaillissement de la flamme et onde de lumière, 400ms | Changement immédiat |
| Ombre qui chasse | Les yeux s'allongent vers l'explorateur | Yeux fixes, plus gros |
| Capture | Voile noir qui se referme, 400ms, puis réapparition à l'entrée | Noir immédiat 300ms, puis réapparition |
| Changement de salle | La nouvelle salle glisse dans le sens de la porte, 300ms, `--ease-in-out` | Changement immédiat |
| Victoire | Le grand brasero s'embrase et la lumière envahit la salle, 800ms, puis `complete()` | `complete()` immédiat |

## Son

Synthèse Web Audio, sans fichier, connectée à `context.audio.output()` :

| Son | Synthèse | Déclencheur |
|---|---|---|
| Pas | Frottement très bref (bruit filtré), faible, une fois par case | Pas de l'explorateur |
| Flamme | Souffle continu très faible (bruit rose filtré), qui suit l'état de la lanterne | Lanterne allumée |
| Voile | Clapet métallique | Lanterne voilée ou rallumée |
| Brasero | Embrasement (bruit qui monte puis crépite), 600ms | Brasero allumé |
| Objet | Tintement, plus grave pour une clé, carillon pour un éclat | Objet ramassé |
| Porte | Grincement et déclic ; plus lourd pour la grande porte | Porte ouverte |
| Caisse | Raclement de pierre, 200ms | Caisse poussée |
| Ombre qui chasse | Murmure grave (bruit filtré modulé), plus fort quand elle approche | Ombre en chasse |
| Capture | Souffle descendant, 400ms | Capture |
| Huile basse | Deux notes graves, une fois | Huile qui passe sous 20 |
| Victoire | Accord qui s'ouvre et crépitement, 1,5 s | Grand brasero allumé |

## Tests

- Tests des critères AC-01 à AC-11 dans `logic/*.test.ts`, sur de petits donjons construits dans les tests pour AC-01 à AC-09.
- AC-11 explore les états de chaque donjon sans les ombres, puis joue la partie de référence : le test complet reste sous 10 secondes en CI. La taille de l'exploration dépend surtout des caisses ; si le budget n'est pas tenu, la mesure est consignée dans "Points tranchés à l'implémentation" avant tout changement des contraintes.
- Les critères de difficulté des donjons ("Points tranchés à l'implémentation") sont vérifiés par `logic/levels.difficulty.ts`, hors AC-11 et hors de `vitest run`, lancé par `npm run test:difficulty` comme pour les autres jeux.

## Performance

- Un pas de simulation reste sous 0,5ms, `litCells` compris (au plus une dizaine de sources sur 64 cases).
- Le dessin d'une image reste sous 4ms sur un mobile milieu de gamme récent : la couche de la salle n'est pas redessinée à chaque image.
- Le module publié reste sous 50 Ko compressé.

## Nouvelles dépendances

Aucune.

## Points tranchés à l'implémentation

- **2026-11-04 / Ombre sans refuge** : une ombre dont la case s'éclaire et qui n'a aucune case voisine où fuir (sombre, ou non éclairée fort pour une ombre dense) se dissipe jusqu'à la prochaine entrée dans la salle. Raison : c'est la seule lecture qui tienne la règle 6 (une ombre ne se trouve jamais sur une case éclairée) quand la lumière l'accule dans un coin ; elle permet aussi de chasser une ombre dense au fond d'un cul-de-sac avec la mèche longue.
- **2026-11-04 / Salle d'une porte scellée** : c'est la première salle de `between` ; ce sont ses braseros (hors grand brasero) ou ses plaques qui ouvrent la porte, des deux côtés. Raison : "Portes" (`game-model.md`) parle de "sa salle" sans dire laquelle des deux.
- **2026-11-04 / Entrée dans une salle** : l'explorateur arrive sur la case intérieure devant la porte, en un pas de 12 pas depuis la porte ; si une caisse occupe cette case, la porte ne se franchit pas, comme une caisse poussée devant une porte la bouche de l'autre côté. Un objet sur la case d'entrée est ramassé avant l'enregistrement du point de reprise. Raison : le bord n'est dessiné que sur un quart de case ("Rendu"), l'explorateur ne peut pas s'y tenir.
- **2026-11-04 / Caisses** : une caisse se pousse sur un sol, une plaque ou un mur fantôme révélé, sans caisse, ni ombre, ni objet non ramassé. Raison : la règle 3 dit "sol libre" sans le définir ; un objet sous une caisse serait caché et perdu.
- **2026-11-04 / Mur fantôme révélé** : il devient un sol pour l'explorateur, les caisses et les ombres, et laisse passer la lumière. Il se révèle quand la lanterne est voilée ou vide. Raison : la règle 11 ne parle que de la lanterne voilée, mais une lanterne vide n'éclaire pas davantage ; le passage se voit "dans le noir".
- **2026-11-04 / Fiole et lanterne vide** : une fiole ramassée rallume une lanterne vide (`out`). Raison : la lanterne s'est éteinte d'elle-même ; sans cela, le joueur devrait penser à la rallumer après chaque fiole trouvée dans le noir.
- **2026-11-04 / Grande clé** : elle n'est pas consommée par la porte du grand brasero et reste en main. Raison : la règle 10 ne consomme que la petite clé.
- **2026-11-04 / Brasero au bout d'un chemin** : un brasero éteint est accepté comme dernier pas d'un `goTo` : toucher un brasero y mène l'explorateur et l'allume. Raison : sans cela, toucher un brasero arrêtait l'explorateur à côté sans l'allumer, et sur mobile il fallait encore glisser vers lui ; un brasero allumé reste infranchissable et l'explorateur s'arrête au plus près.
- **2026-11-04 / Ombres hors patrouille** : une ombre qui a chassé rejoint sa patrouille par les cases sombres, vers la case de patrouille qu'elle visait, à la vitesse de patrouille ; elle garde l'indice de cette case, une patrouille pouvant passer deux fois par la même case. Une fuite est un pas de 18 pas, déclenché même au milieu d'un autre pas. Raison : "Déroulement d'un pas" ne dit pas comment une ombre retrouve sa patrouille, ni la durée d'une fuite.
- **2026-11-04 / Champs ajoutés à l'état** : `burn` (pas lanterne allumée depuis la dernière huile consommée, remis à 0 au point de reprise) et `duration` dans `Movement` (12, 18 ou 30, pour l'interpolation du rendu). Raison : consommer l'huile sur le `tick` global ferait dépendre la consommation du moment où la lanterne est rallumée.
- **2026-11-04 / Compteurs du point de reprise** : le point de reprise garde `caught` et `runTicks` tels qu'à l'entrée de la salle ; une capture ou un retour à l'entrée les conserve dans l'état courant, pas dans le point de reprise. Reprendre un donjon plus tard repart donc du temps et des captures de l'entrée dans la salle. Raison : le point de reprise est enregistré à l'entrée de chaque salle et nulle part ailleurs ("Données persistées") ; à revoir à l'étape 6 si le temps perdu gêne.
- **2026-11-05 / Solveur et ombres denses** : le solveur compte les ombres denses comme des obstacles fixes tant que l'explorateur n'a pas la mèche longue, puis les ignore. Raison : en les ignorant toujours ("sans les ombres"), le solveur trouvait des chemins qui les traversent sans la mèche, et la partie de référence échouait sur un donjon valide.
- **2026-11-05 / Braseros et murs fantômes dans le solveur** : le solveur allume un brasero et révèle un mur fantôme dès que l'explorateur passe à côté, au lieu d'en faire un choix ; le chemin et la partie de référence contiennent ces coups contre les braseros, et la lanterne est voilée le temps d'un pas pour chaque révélation. Raison : sans ombres ni huile, ces actions ne font qu'ouvrir des passages ; les explorer comme des choix multipliait les états sans rien changer à l'atteignabilité.
- **2026-11-05 / Recharges de la contrainte d'huile** : un brasero allumé en longeant le plus court chemin compte comme une recharge. Raison : sans cela, le plus court chemin n'allume jamais un brasero facultatif, et seules les fioles comptaient.
- **2026-11-05 / État réduit du solveur** : la clé d'état ignore les éclats, les fioles des salles sans caisse et les braseros qui ne scellent aucune porte ; un éclat est atteint quand l'explorateur se trouve sur sa case. Raison : ils ne changent aucun déplacement ; les caisses restent le facteur qui fixe le temps de calcul.
- **2026-11-05 / Critères de difficulté** : mesurés par le solveur et la partie de référence, vérifiés par `logic/levels.difficulty.ts`. Par donjon (1 à 6), le plus court chemin compte 80 à 140, 120 à 200, 140 à 240, 160 à 260, 180 à 280 et 250 à 400 pas ; le plus long trajet sans recharge, au plus 60, 100, 120, puis 120 à 180, au plus 160, puis 120 à 190 ; les ombres normales des salles traversées, 4 à 8, 6 à 10, 6 à 12, 8 à 14, 8 à 14 et 14 à 20 ; les ombres denses, aucune jusqu'au donjon 4, puis 3 à 6 et 2 à 5. Le plus court chemin et le nombre d'ombres ne décroissent pas d'un donjon au suivant ; chaque éclat est à au moins 3 pas du chemin dans sa salle (un détour d'au moins 6 pas) ; l'exploration d'un donjon reste sous 80 000 états. Raison : "Progression" (`functional-specifications.md`) demande une difficulté qui monte sans la mesurer ; le trajet sans recharge du donjon 4 est long exprès, pour que voiler la lanterne serve.
- **2026-11-05 / Mesures des donjons** : plus court chemin, trajet sans recharge, ombres normales, ombres denses et états explorés : `first-light` 82, 27, 8, 0, 375 ; `iron-keys` 132, 75, 8, 0, 11 646 ; `stone-and-plates` 140, 96, 10, 0, 35 635 ; `veiled-paths` 160, 160, 13, 0, 7 394 ; `long-wick` 183, 101, 14, 6, 1 232 ; `deep-crypt` 252, 136, 17, 3, 38 688. Raison : relevé à la création des donjons, pour suivre leurs retouches.
- **2026-11-05 / Écarts aux plans des donjons** : `iron-keys` : la salle D, avec la clé 3, un éclat et l'accès au placard, est une annexe facultative, les clés 2 et 4 étant dans C ; `stone-and-plates` a 7 salles, la porte B-C s'ouvre par une plaque tenue par l'explorateur et les braseros scellent la porte D-F ; `long-wick` a 10 salles (deux couloirs sombres entre D et F) et pas d'ombre dense dans E ; `deep-crypt` place la grande clé dans E, sur la case devant la porte de sortie, scellée par les braseros de E, et H reprend l'énigme de caisses de `stone-and-plates`, transposée. Raison : chaque plan d'origine laissait une impasse (une clé utilisée sur la mauvaise porte, une salle de caisses quittée avec une caisse coincée, la salle H atteinte sans la grande clé) ou manquait les critères de longueur et de trajet.
- **2026-11-05 / Portes à sens unique** : une salle de caisses où une poussée peut coincer une caisse s'entre par une porte scellée par une plaque que seul l'explorateur peut tenir, dans la salle précédente : de l'autre côté, la porte reste fermée. Raison : quitter la salle avec une caisse coincée enregistrerait ailleurs un point de reprise sans issue ; avec une entrée à sens unique, le joueur reste dans la salle et revient à son entrée.
- **2026-11-05 / Constantes** : aucune constante de `game-model.md` n'a été ajustée. Raison : les critères ont été tenus en réglant les salles.
- **2026-11-05 / Budget d'AC-11** : le test complet prend environ 3 s ; le solveur, au plus 1,3 s, pour `deep-crypt`. Raison : mesure faite à la création des donjons, sur la machine de développement.
- **2026-11-06 / Runes des murs fantômes** : un mur fantôme caché montre ses runes `--lantern-rune` dès que sa case est sombre, lanterne allumée ou non. Raison : c'est ce que dit la charte du jeu ("dans le noir, des runes y brillent") ; "les murs fantômes proches laissent voir leurs runes" (`functional-specifications.md`) en est le cas particulier de la lanterne voilée.
- **2026-11-06 / Dessin en mémoire** : dans le noir, chaque case garde une forme propre à son type : sol en contour très faible, mur en bloc plein atténué, mur fantôme révélé en éboulis, brasero en vasque avec ses cendres, plaque en carré (doublé quand elle est pressée), caisse en carré barré, objets en silhouette, porte avec sa serrure ou son sceau ; l'explorateur dans le noir est dessiné en contour `--lantern-hero`. Raison : AC-15 demande que tout reste lisible dans le noir, en niveaux de gris, sans la couleur.
- **2026-11-06 / Dégradés de lumière** : autour de chaque case éclairée, l'obscurité est percée par un dégradé radial de 0,8 case, plein jusqu'à 0,6 case. Raison : les cases éclairées voisines se fondent sans laisser de coins sombres, et la lumière déborde d'un tiers de case sur le noir et sur le bord de la salle, sans éclairer une case de plus.
- **2026-11-06 / Taille des symboles du bord** : serrures et sceaux des portes ont jusqu'à 0,2 case de rayon et débordent du quart de case du bord vers la salle ; le grand brasero et son socle couvrent 1,6 case. Raison : en cases de 32px (paysage sur un téléphone de 360 × 640), un symbole tenu dans le bord ne faisait que 3px de rayon.
- **2026-11-06 / Silhouette de l'explorateur** : une cape ronde dont la capuche pointe vers l'arrière, le visage sombre vers l'avant, et la lanterne dans sa main droite. Raison : un disque avec un rond sombre se lisait comme un œil ; la pointe de la capuche donne la direction du regard.
- **2026-11-06 / Bande de la carte** : la carte tient dans un carré de la largeur de la bande, une salle visitée y occupe 62 % de sa place ; les clés et la mèche en main s'alignent à côté de la carte en portrait, sur deux colonnes sous elle en paysage. Raison : "Disposition" (`functional-specifications.md`) place la carte et les objets dans la bande sans fixer leur arrangement.
- **2026-11-06 / Tailles mesurées** : cases de 64px sur un écran de 1280 × 720, 38px en portrait et 32px en paysage sur un téléphone de 360 × 640, salle et bande entières dans l'aire de jeu. Raison : vérification d'AC-16 à la création du rendu.
- **2026-11-06 / Direction d'un glisser** : la direction se lit sur le déplacement depuis le dernier point où elle a été lue, tous les 24px. Raison : mesurée depuis le début du geste, un doigt qui a glissé loin vers la droite devait revenir d'autant avant de pouvoir tourner vers le bas.
- **2026-11-06 / Direction maintenue** : tant qu'une flèche ou un glisser est maintenu, sa direction est envoyée en `hold` à chaque pas, et `hold: null` une seule fois au relâcher ; la pause relâche tout. Raison : après une capture ou un retour à l'entrée, l'ordre est effacé, et l'explorateur doit repartir si le joueur maintient toujours la direction.
- **2026-11-06 / Case visée** : le petit cercle marque la dernière case du chemin suivi, qui peut différer de la case touchée quand celle-ci est inatteignable. Raison : il montre où l'explorateur va réellement s'arrêter.
- **2026-11-06 / Jauge de la lanterne** : sous 20 d'huile, c'est la flamme de la lanterne tenue par l'explorateur qui clignote (500ms allumée, 500ms éteinte), aussi en mouvement réduit. Raison : le HUD n'a pas de jauge, seulement le nombre ; le clignotement porte une information, il n'est pas décoratif.
- **2026-11-06 / Voile et rallumage** : la lumière de la lanterne se referme sur la case de l'explorateur, ou s'ouvre depuis elle, case par case, en 200ms ; la lumière des braseros ne bouge pas. Raison : "la lumière se resserre" ; la lumière affichée reste faite des cases de `litCells`.
- **2026-11-06 / Effets du brasero et de la capture** : un brasero allumé lance une onde `--lantern-flame` jusqu'à 2,5 cases et une flamme qui retombe de 1,8 fois sa taille ; la capture referme le noir en cercle sur la case où l'explorateur a été pris. La simulation continue pendant ces effets. Raison : "Animations" n'en fixe pas la forme ; arrêter la simulation ferait différer le jeu en mouvement réduit.
- **2026-11-06 / Vacillement** : la portée de la lumière varie de ±4 % par la somme de deux sinusoïdes de périodes d'environ 0,6 s et 0,2 s. Raison : un vacillement irrégulier, sans aléatoire.
- **2026-11-06 / Numéro de salle des annonces** : "Room <n> of <total>" numérote les salles dans l'ordre de `levels.ts`, et est annoncé aussi à l'entrée dans la première salle. Raison : "Accessibilité" ne fixe pas la numérotation ; l'ordre du fichier est stable d'une partie à l'autre.
- **2026-11-06 / Raccourcis des actions** : les actions déclarent `' '` et `Backspace` ; le HUD les affiche par leur nom, "Space" / "Espace" et "Backspace" / "Retour arrière" (textes communs `game.keys.*`), et `aria-keyshortcuts` nomme la barre d'espace "Space". Raison : `formatShortcut` affichait la valeur `' '` telle quelle.
- **2026-11-06 / Caisses poussées** : une caisse poussée change de case sans glisser. Raison : "Animations" ne prévoit pas d'animation pour elle ; à revoir à l'étape 8 si le saut gêne.
- **2026-11-09 / Écriture du point de reprise** : il est écrit au lancement d'un donjon, à chaque entrée dans une salle, mais pas au recommencement, qui l'efface : il revient à l'entrée dans une autre salle. Raison : AC-10 veut un donjon commencé signalé en cours, et plus en cours une fois recommencé ; juste après un recommencement il n'y a rien à perdre, donc rien à confirmer.
- **2026-11-09 / Forme stockée du point de reprise** : les ensembles (`taken`, `opened`, `lit`, `revealed`, `visited`) sont stockés en tableaux. À la lecture, un point de reprise est rejeté si un champ est illisible, si un identifiant n'existe plus dans le donjon, si le nombre de caisses d'une salle a changé, si l'explorateur ou une caisse n'est plus sur un sol, ou si l'huile et l'état de la lanterne se contredisent. Raison : JSON ne conserve pas les `Set`, et "Données persistées" demande d'effacer un point incohérent sans en donner les critères.
- **2026-11-09 / Compteurs à la reprise** : le point "Compteurs du point de reprise" reste tel quel : quitter puis reprendre oublie le temps et les captures écoulés depuis l'entrée dans la salle. Raison : l'écart est borné à une salle, et écrire le point de reprise à chaque capture sortirait de la règle "à chaque entrée dans une salle".
- **2026-11-09 / Résultat d'un donjon** : le temps s'affiche en `m:ss` ; le panneau est `perfect` quand cette partie a trouvé les trois éclats, le sélecteur quand une partie au moins les a trouvés ; le message au pluriel vaut aussi pour 3 éclats encore cachés, un donjon pouvant se terminer sans aucun. Raison : les donjons durent plusieurs minutes et n'ont pas de record, les dixièmes n'apportent rien ; "n vaut 1 ou 2" oubliait le cas sans éclat, corrigé dans `functional-specifications.md`.
- **2026-11-09 / Animation de victoire** : la lumière s'étend depuis le grand brasero jusqu'à couvrir la salle en 800ms, et sa flamme grandit de 2,2 fois ; une entrée la termine et ouvre le panneau. Le résultat est enregistré avant l'animation. Raison : "Animations" décrit le geste sans sa forme ; quitter pendant l'animation garde la progression, comme dans Slash.
- **2026-11-09 / Appui très court** : une flèche enfoncée puis relâchée entre deux pas compte pour un pas. Raison : le relâchement effaçait l'appui avant sa lecture, ce qui perdait l'entrée quand le navigateur prend du retard.
- **2026-11-09 / Déclencheurs des sons** : "Porte" sonne quand une clé ouvre une porte et quand un sceau s'ouvre, y compris une plaque qui s'enfonce ; "Voile" ne sonne pas quand la lanterne s'éteint faute d'huile ; le grand brasero ne joue que "Victoire", pas "Brasero" ; retrouver l'entrée d'une salle ne joue ni pas ni caisse. Raison : "Son" nomme les déclencheurs sans ces cas limites ; le silence de la lanterne vide laisse la seule alerte à "Huile basse".
- **2026-11-09 / Volume du murmure** : il suit la distance à vol d'oiseau de l'ombre en chasse la plus proche, de 10 % à 7 cases à 100 % sur la case de l'explorateur. Raison : "plus fort quand elle approche" ne fixe pas la loi ; la distance de chasse se compte en chemin, mais c'est la proximité perçue qui compte à l'oreille.
- **2026-11-09 / Sons continus** : la flamme et le murmure s'arrêtent à la fin du donjon et à chaque nouveau départ ; pendant la pause, ils restent en place, l'hôte suspendant l'`AudioContext`. Raison : le panneau de fin de niveau ne suspend pas l'audio, seule la pause le fait.
- **2026-11-09 / Synthèse des sons** : pas : bruit passe-bande à 900 Hz, 50ms ; clapet : deux carrés à 1850 et 2940 Hz ; embrasement : bruit dont le filtre monte de 300 à 3200 Hz en 250ms, puis 7 crépitements ; objets : deux sinusoïdes, 1175 et 1760 Hz (fiole, mèche), 587 et 880 Hz (petite clé), 392 et 587 Hz (grande clé) ; éclat : arpège 1319, 1760 et 2637 Hz ; grincement en dents de scie, de 165 à 110 Hz en 260ms, ou de 93 à 62 Hz en 420ms pour la grande porte, suivi d'un déclic ; raclement : bruit passe-bande à 320 Hz haché à 34 Hz ; murmure : bruit passe-bas à 240 Hz modulé à 5 Hz ; huile basse : 196 puis 147 Hz ; victoire : accord de cinq notes de 196 à 587 Hz qui s'ouvre note par note, et 16 crépitements. Raison : "Son" fixe la nature de chaque synthèse, pas ses hauteurs ; à réécouter à l'étape 8.
- **2026-11-09 / Huile du point de reprise** : un point de reprise garde au moins 30 d'huile, et une lanterne vide y est rallumée ; l'état courant ne change pas, donc "Salle", une capture ou une reprise rendent ce niveau, pas l'entrée elle-même. Raison : entrer dans une salle lanterne vide enregistrait un point sans huile, où aucun brasero ne pouvait plus être allumé, ni le grand brasero, le solveur ignorant l'huile ; 30 d'huile couvrent 75 pas, plus que la traversée de n'importe quelle salle.
