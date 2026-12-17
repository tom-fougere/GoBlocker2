# Go Blocker II — instructions projet

## Objectif

Créer une application web de jeu de territoire en multijoueur local sur un même écran. Les règles et spécifications fournies sont dans [REGLES.md](REGLES.md). En cas de doute, distinguer les règles originales des choix de la version personnalisable.

## Périmètre P0

- Plateau carré configurable de 7 à 13 cases de côté ; 2 à 4 joueurs.
- Zéro à quatre pions de chaque forme par joueur (au moins un au total), un de chaque par défaut ; noms configurables ; ordre des joueurs affichés à l'accueil ; placement libre alterné ou aléatoire.
- Déplacements propres à chaque forme, murs et destruction optionnelle avec jokers configurables.
- Pour une destination accessible par plusieurs trajets, privilégier un trajet sans destruction et ne pas afficher d'étoile dans ce cas.
- Calcul des zones neutres, contestées et contrôlées ; fin de partie et classement avec départage.
- Jeu local, interface accessible et adaptée aux écrans mobiles.

La P1 comprend le chronomètre configurable, illimité par défaut, et les scores en direct. L'historique des actions a été retiré à la demande de l'utilisateur. L'IA locale (glouton par territoire potentiel, niveaux normal et difficile) peut contrôler les joueurs 2 à 4 ; il n'y a pas de niveau aléatoire. Le jeu en ligne et la sauvegarde ne sont pas développés. Le calcul du score final est indispensable à la P0. Consulter le tableau d'état du README avant toute évolution.

## Design

Nom affiché : **Go Blocker II**. Interface sombre et épurée, plateau contemporain aux cases arrondies, couleurs de joueurs distinctes, murs visibles, panneau latéral minimal. L'accueil utilise une grille interactive pour la taille et des cartes d'ajout de joueurs. Proposer des indications claires des coups et murs possibles  ; indiquer le joueur actif par le néon du plateau, sans atténuer les pions des autres joueurs. Afficher les scores en direct et les résultats dans le panneau latéral ; colorer les territoires en fin de partie. L'historique n'est pas inclus ; l'annulation est limitée à une seule étape (version 1.1).

## Qualité

Séparer les règles de jeu, l'IA et l'interface. Tester les déplacements, les murs, les jokers, le placement, les zones, la fin de partie, le chronomètre et l'IA, puis les parcours utilisateur. Documenter les commandes de démarrage et de test. Ne pas ajouter d'autres fonctionnalités P2 sans demande.
