# Go Blocker II

Jeu de territoire pour 2 à 4 joueurs, sur un même écran. Chaque joueur déplace ses pions et construit des murs pour contrôler le plus de cases possible. Les règles détaillées et les choix de la version personnalisable sont dans [REGLES.md](REGLES.md).

## Démarrer

Ouvrir `index.html` dans un navigateur moderne. L'application fonctionne localement, sans installation ni serveur. Aucun compte n'est nécessaire.

## Configurer une partie

- Les deux premiers joueurs sont toujours présents. Utiliser les cartes « + » pour ajouter les joueurs 3 et 4 ; leurs noms sont modifiables et la croix sur leur carte permet de les supprimer. Un champ supplémentaire vide n'ajoute pas de joueur. Chaque carte porte un halo diffus à la couleur du joueur, et le type sélectionné (Humain, IA, IA +) prend aussi cette couleur.
- Le joueur 1 est humain. Les joueurs 2 à 4 peuvent être confiés à l'ordinateur : « IA » joue le meilleur tour immédiat, « IA + » anticipe en plus la réponse du joueur suivant. L'ordinateur place aussi ses pions lui-même en placement libre.
- Sur la grille de configuration, survoler une case pour prévisualiser une taille, puis cliquer pour la choisir. La sélection est en turquoise vif, le survol en turquoise sombre ; les cases à la fois sélectionnées et survolées s'éclaircissent. La taille va de 7 × 7 à 13 × 13 ; elle vaut 7 × 7 par défaut. Sur écran tactile, toucher la grille. Les boutons numérotés permettent aussi de choisir au clavier.
- Chaque joueur possède par défaut un pion carré, un pion rond et un joker. On peut choisir de 0 à 4 pions de chaque forme (au moins un pion au total : une partie peut donc se jouer uniquement avec des ronds ou uniquement avec des carrés) et de 0 à 5 jokers par joueur ; zéro désactive la destruction.
- Le placement initial peut être libre ou aléatoire. En placement libre, l'ordre s'inverse après chaque cycle. Les tours suivent l'ordre des joueurs affichés à l'accueil.
- Le temps par tour est illimité par défaut. Décocher « Temps illimité » pour activer le chronomètre : la durée proposée est alors de 90 secondes et peut être réglée de 30 à 180 secondes. Le placement initial n'est pas chronométré.

## Jouer

En placement libre, choisir une forme puis une case. Ensuite, à chaque tour, sélectionner un pion, cliquer sur une destination éclairée puis construire un mur sur l'un des emplacements en pointillés. Pendant la partie, chaque mur projette un faisceau lumineux très atténué, de sa couleur, du côté où se trouvait le pion lors de la pose, jusqu'au bord du plateau : une indication discrète du territoire qu'il commence à enfermer. Là où deux faisceaux de couleurs différentes se croisent, la lumière s'éteint, comme pour une zone partagée. Tous les pions gardent leur couleur pleine ; les murs portent la couleur du joueur qui les a construits.

Une destination entourée de pointillés et marquée d'une étoile traverse un mur et consomme un joker. Au survol de cette case, le mur qui sera détruit s'allume en rouge néon ; l'infobulle le précise aussi. Aucune trace ne reste après la destruction. Le clic effectue directement ce déplacement, puis le joueur doit construire un nouveau mur. Si un trajet sans destruction mène à cette case, notamment pour un pion rond qui peut y parvenir par deux trajets en L, il est choisi en priorité : la case n'a pas d'étoile et aucun joker n'est consommé. Si plusieurs trajets nécessitent chacun de casser un mur, l'application en choisit un et l'infobulle indique le mur correspondant.

Le contour du plateau s'allume comme un néon à la couleur du joueur dont c'est le tour ; le fond du plateau, le fond et le bord des cases vides ainsi que sa carte dans le panneau prennent aussi nettement cette couleur, pour voir d'un coup d'œil qui joue. L'intensité se règle par les variables `--fond-plateau`, `--fond-case`, `--bord-case` et `--halo` de `#game` dans `style.css`. Le panneau reste épuré : le tour en cours, la consigne, puis les scores en direct, les jokers et, après une première victoire, le nombre de victoires. Le temps restant n'apparaît que si le chronomètre est activé. En placement libre, la forme choisie s'affiche en transparence sous le curseur. Les emplacements de mur offrent une large zone cliquable et un aperçu au survol. Au clavier, les flèches déplacent le focus sur le plateau et Entrée valide la case. Sur mobile, le plateau s'affiche en premier et occupe presque toute la largeur. Au tactile, un toucher entre deux cases compte pour la case la plus proche, toucher à nouveau le pion sélectionné le désélectionne, une case étoilée allume d'abord en rouge le mur qui sera cassé et un second toucher confirme, et pour poser le mur il suffit de toucher la case voisine du pion du côté voulu. Le double toucher ne zoome plus sur le plateau. Si le temps expire avant le déplacement, le tour est passé. S'il expire après le déplacement mais avant la pose du mur, un mur valide est choisi aléatoirement. Le chronomètre repart au tour suivant.

Un pion carré avance d'une ou deux cases en ligne droite, horizontalement ou verticalement. Un pion rond avance d'une case dans ces directions et peut poursuivre d'une seconde case en tournant à 90°. Un pion ne peut pas traverser un autre pion ni finir sur une case occupée. Un joueur sans tour valide est passé.

## Annuler le dernier coup

Pendant la partie, le bouton « Annuler le dernier coup » du panneau latéral (ou Ctrl+Z) revient une étape en arrière :

- après un déplacement, tant que le mur n'est pas posé, le pion revient à sa case et le joker éventuellement utilisé est rendu ;
- une fois le mur posé, tout le tour est annulé et la main revient au joueur qui vient de jouer ;
- contre l'ordinateur, les tours qu'il a joués depuis sont annulés aussi et la main revient à l'humain ;
- en placement libre, le dernier pion posé est retiré.

Une seule étape est conservée : le bouton reste inactif jusqu'à la prochaine action. Il disparaît en fin de partie. Le chronomètre repart à zéro pour le joueur qui rejoue.

## Fin de partie

La partie s'arrête lorsque les joueurs sont tous séparés dans leurs zones ou lorsqu'aucun ne peut jouer. Une zone contenant des pions d'un seul joueur lui rapporte un point par case ; les zones vides ou partagées ne rapportent rien. Le plus grand territoire individuel départage les joueurs à égalité de points ; si ce critère est également identique, l'égalité est maintenue.

Les territoires contrôlés sont colorés et le classement apparaît dans le panneau latéral. « Rejouer » conserve les paramètres et le nombre de victoires pour la session en cours. Une égalité n'ajoute pas de victoire. « Écran d'accueil » remet les victoires à zéro. Pendant une partie, « Clore la partie » affiche les scores au moment de l'arrêt sans attribuer de victoire.

Les données sont conservées uniquement en mémoire : recharger ou fermer la page interrompt la session.

## État des fonctionnalités

| Fonctionnalité | État | Précisions |
| --- | --- | --- |
| Jeu local, configuration, jokers et résultats | Ajoutés | 2 à 4 joueurs, sur un écran ; un clic hors du plateau désélectionne le pion pendant la phase de déplacement |
| Chronomètre et scores en direct | Ajoutés | Temps configurable ou illimité |
| Joueurs contrôlés par ordinateur | Ajoutés | Deux niveaux : IA (normal) et IA + (difficile), voir « Joueur ordinateur » |
| Historique des actions | Retiré | Supprimé à la demande de l'utilisateur |
| Jeu en ligne et sauvegarde | Non développés | Évolutions possibles |
| Annulation d'un coup | Ajoutée | Une seule étape, voir « Annuler le dernier coup » |

## Joueur ordinateur

L'ordinateur est un algorithme glouton : à chaque tour, il essaie tous ses tours complets possibles (pion, destination, éventuel joker, mur) et garde celui dont le plateau obtenu est le mieux noté.

- **Évaluation par territoire potentiel.** Une zone fermée contrôlée par un seul joueur compte 3 points par case (cases sûres). Dans une zone encore partagée, chaque case revient au joueur dont un pion l'atteint le premier en contournant les murs, pour 1 point par case ; une case atteinte à égalité reste neutre. La note d'un plateau est le total de l'ordinateur moins celui du meilleur adversaire. Brûler un joker coûte un petit malus.
- **IA (normal)** : joue le tour le mieux noté.
- **IA + (difficile)** : garde ses 8 meilleurs tours, simule pour chacun la meilleure réponse du joueur suivant, puis joue celui qui reste le meilleur après cette réponse.
- **Placement initial** : l'ordinateur pose ses carrés puis ses ronds sur la case libre qui lui rapporte le plus de territoire potentiel.

Un très léger tirage aléatoire départage seulement les coups de même valeur. Sur 13 × 13 avec 4 pions de chaque forme, un tour de l'IA + prend moins d'une seconde.

## Développement et tests

Le projet utilise HTML, CSS et JavaScript sans dépendance de production. Les scripts sont chargés directement par `index.html`, dans cet ordre :

- `game.js` : règles pures (déplacements, zones, scores, classement), sans accès à la page ;
- `ai.js` : choix des coups de l'ordinateur ;
- `app.js` : état de la partie et actions (placement, déplacement, mur, chronomètre, tours de l'ordinateur) ;
- `render.js` : affichage du plateau et du panneau latéral ;
- `wall-light.js` : faisceaux lumineux des murs ;
- `setup.js` : écran d'accueil et lancement de la partie.

`style.css` définit l'apparence ; l'ordre de ses règles compte. Les instructions destinées aux agents figurent dans [AGENTS.md](AGENTS.md).

Avec Node.js installé, lancer à la racine du projet :

```sh
node --test game.test.js ai.test.js ui.test.js
```

Les tests couvrent notamment les déplacements, les jokers, les territoires, la fin de partie et certains parcours d'interface simulés. Ils ne remplacent pas une vérification visuelle et interactive dans un navigateur.
