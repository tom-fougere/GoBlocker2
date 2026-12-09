# Go Blocker II — instructions projet

## Objectif

Créer une application web de jeu de territoire en multijoueur local sur un même écran. Les règles et spécifications fournies sont dans [REGLES.md](REGLES.md). En cas de doute, distinguer les règles originales des choix de la version personnalisable.

## Périmètre P0

- Plateau carré configurable de 7 à 15 cases de côté ; 2 à 4 joueurs.
- Un à quatre pions carrés et ronds par joueur ; noms et ordre configurables ; placement libre alterné ou aléatoire.
- Déplacements propres à chaque forme, murs et destruction optionnelle avec jokers configurables.
- Calcul des zones neutres, contestées et contrôlées ; fin de partie et classement avec départage.
- Jeu local, interface accessible et adaptée aux écrans mobiles.

Le chronomètre, les scores en direct et l’historique sont P1 ; IA, jeu en ligne et sauvegarde sont P2. Le calcul du score final est indispensable à la P0.

## Design

Nom affiché : **Go Blocker II**. Interface sombre et épurée, plateau contemporain aux cases arrondies, couleurs de joueurs distinctes, murs visibles, panneau latéral minimal. Proposer des indications claires des coups et murs possibles. La maquette approuvée sert de direction visuelle ; les scores en direct et l’annulation montrés sur la maquette ne font pas partie de la P0.

## Qualité

Séparer les règles de jeu de l’interface. Tester les déplacements, les murs, les jokers, le placement, les zones et la fin de partie, puis les parcours utilisateur. Documenter les commandes de démarrage et de test. Ne pas ajouter de fonctionnalités P1 ou P2 sans demande.
