# **Go Blocker 2 – Règles du jeu et spécifications de développement**

## **1. Présentation du jeu**

Go Blocker 2 (Wall Go II) est un jeu de stratégie et de conquête de territoires issu de l'émission *The Devil's Plan*.

L'objectif est de contrôler le plus grand nombre de cases sur un plateau en déplaçant ses pions et en construisant des murs afin de délimiter ses territoires et de bloquer ses adversaires.

## **2. Règles originales**

### **2.1. Matériel**

- Un plateau de 7 × 7 cases (49 cases).
- De 2 à 3 joueurs.
- Deux types de pions : carrés et ronds.
- Des murs permettant de bloquer le passage entre deux cases adjacentes.
- Un joker de destruction de mur, selon la manche.
- Un temps de réflexion de 90 secondes par tour.

### **2.2. Déplacement des pions**

**Pion carré :**

- Déplacement de 1 ou 2 cases horizontalement ou verticalement.
- Interdiction de changer de direction pendant le déplacement.

**Pion rond :**

- Déplacement d'une case horizontalement ou verticalement.
- Possibilité de poursuivre le déplacement d'une seconde case en tournant à 90°.
- Interdiction de se déplacer de deux cases en ligne droite.

**Restrictions communes :**

- Impossible de traverser un mur.
- Impossible de traverser un autre pion, allié ou adverse.
- Impossible de terminer son déplacement sur une case occupée.
- Impossible de sortir du plateau.
- Le déplacement est obligatoire.

### **2.3. Déroulement d'un tour**

Chaque joueur doit effectuer deux actions dans cet ordre :

1. Déplacer l'un de ses pions.
2. Placer un mur sur l'un des quatre côtés de la case d'arrivée.

Un mur bloque le passage dans les deux sens. Il est impossible de placer un mur à un emplacement déjà occupé par un mur ou sur une bordure extérieure du plateau.

### **2.4. Destruction d'un mur**

Lorsqu'un joueur dispose d'un joker de destruction :

- Il peut détruire un mur situé sur le trajet de son pion.
- Il poursuit son déplacement normalement.
- Il doit ensuite construire un nouveau mur.
- Le joker est consommé après utilisation.
- Il ne peut pas détruire un mur distant.

### **2.5. Configuration des manches originales**

| Paramètre               | Manche 1 | Manche 2  |
| ----------------------- | -------- | --------- |
| Nombre de joueurs       | 3        | 2         |
| Pions carrés par joueur | 1        | 2         |
| Pions ronds par joueur  | 1        | 2         |
| Taille du plateau       | 7 × 7    | 7 × 7     |
| Jokers par joueur       | 1        | 0         |
| Placement des carrés    | Libre    | Libre     |
| Placement des ronds     | Libre    | Prédéfini |
| Temps par tour          | 90 s     | 90 s      |

Le placement initial s'effectue dans un ordre alterné :

- 2 joueurs : A → B → B → A.
- 3 joueurs : A → B → C → C → B → A.

### **2.6. Territoires et fin de partie**

Un territoire est un ensemble de cases reliées entre elles sans mur bloquant leur accès.

La partie se termine lorsque les territoires des différents joueurs sont complètement séparés, même si des jokers de destruction restent disponibles.

- Chaque case contrôlée rapporte un point.
- Un joueur peut contrôler plusieurs territoires distincts.
- Les cases occupées par les pions sont comprises dans le territoire.
- Le joueur possédant le plus grand nombre de cases gagne.
- En cas d'égalité, le joueur possédant le plus grand territoire individuel gagne.

### **2.7. Règles complémentaires**

- Si le temps imparti est dépassé, un mur est placé aléatoirement, selon les règles rapportées par la reproduction du jeu.
- Le vainqueur de la première manche est qualifié directement.
- Les deux autres joueurs s'affrontent lors de la seconde manche.
- Le joueur ayant obtenu le meilleur score parmi ces deux joueurs commence la seconde manche.

Source : [Règles de Wall Go II](https://www.puzzlthink.com/en/survival-games/devils-plan-3/wallgo-2?utm_source=chatgpt.com).&#x20;

PUZZLTHINK



## **3. Développement d'une version personnalisable**

L'objectif est de développer une version numérique du jeu reprenant les mécaniques originales, tout en permettant de personnaliser les paramètres de chaque partie.

### **3.1. Paramètres de création d'une partie**

Configuration de la version actuelle :

| Paramètre               | Valeurs possibles      | Valeur par défaut |
| ----------------------- | ---------------------- | ----------------- |
| Nombre de joueurs       | 2 à 4                  | 2                 |
| Taille du plateau       | 7 × 7 à 13 × 13        | 7 × 7             |
| Pions carrés par joueur | 0 à 4                  | 1                 |
| Pions ronds par joueur  | 0 à 4                  | 1                 |
| Destruction de murs     | Désactivée si zéro joker | Activée         |
| Jokers par joueur       | 0 à 5                  | 1                 |
| Temps par tour          | 30 à 180 s ou illimité | Illimité          |
| Placement initial       | Libre / Aléatoire      | Libre             |
| Ordre des joueurs       | Ordre de l'accueil     | Ordre de l'accueil |

Au moins un pion par joueur est requis : une partie peut se jouer uniquement avec des pions ronds ou uniquement avec des pions carrés. Le placement initial n'est pas chronométré. Le temps est illimité par défaut ; si le chronomètre est activé, la durée proposée est de 90 secondes. Les joueurs 3 et 4 sont ajoutés depuis l'accueil ; un nom vide les exclut de la partie.

Dans la version personnalisable, si le temps expire avant le déplacement, le tour est passé. S'il expire après le déplacement mais avant la construction, un mur valide est construit aléatoirement. Ces choix complètent les règles originales rapportées ci-dessus.

### **3.2. Taille du plateau**

Le plateau doit être généré dynamiquement en fonction de la configuration choisie.

Configurations recommandées :

| Joueurs | Plateau | Pions par joueur |
| ------- | ------- | ---------------- |
| 2       | 7 × 7   | 4                |
| 2       | 9 × 9   | 4                |
| 3       | 7 × 7   | 2                |
| 3       | 9 × 9   | 4                |
| 4       | 9 × 9   | 2                |
| 4       | 11 × 11 | 4                |
| 4       | 13 × 13 | 6                |

Ces configurations sont des suggestions d'équilibrage et ne doivent pas constituer des restrictions.

### **3.3. Gestion des joueurs**

- Permettre de jouer de 2 à 4 joueurs.
- Attribuer une couleur différente à chaque joueur.
- Permettre de personnaliser le nom des joueurs.
- Le joueur 1 est humain ; les joueurs 2 à 4 peuvent être humains ou contrôlés par l'ordinateur, au niveau normal (« IA ») ou difficile (« IA + »).
- Garantir un nombre et un type de pions identiques pour chaque joueur.
- Déterminer l'ordre de passage en début de partie.
- Passer automatiquement au joueur suivant à la fin d'un tour.

### **3.4. Placement initial des pions**

Deux modes de placement doivent être disponibles :

**Placement libre :**

- Chaque joueur choisit la position et le type de pion à placer.
- Le placement se déroule à tour de rôle.
- L'ordre de passage est inversé après chaque cycle de placement.
- Une case ne peut accueillir qu'un seul pion.

Exemple à quatre joueurs :

`A → B → C → D → D → C → B → A`

**Placement aléatoire :**

- Les pions sont automatiquement répartis sur le plateau.
- Deux pions ne peuvent pas occuper la même case.

### **3.5. Destruction des murs**

La destruction de murs doit être une fonctionnalité optionnelle et paramétrable.

- Chaque joueur dispose d'un nombre défini de jokers en début de partie.
- Un joker permet de traverser et de détruire un mur.
- Le mur doit se trouver sur le trajet du pion sélectionné.
- Un seul mur peut être détruit par tour.
- Une destination étoilée utilise directement un joker ; l'infobulle indique le mur choisi. Si un trajet sans destruction existe vers cette destination, il est privilégié, la case n'est pas étoilée et aucun joker n'est consommé. Si plusieurs trajets nécessitent chacun une destruction, l'application en choisit un et l'infobulle indique le mur correspondant.
- La destruction ne dispense pas de construire un nouveau mur.
- Les murs construits par n'importe quel joueur peuvent être détruits.
- Les bordures extérieures du plateau ne peuvent pas être détruites.
- Les jokers ne sont pas renouvelés pendant la partie.

### **3.6. Gestion des situations de blocage**

Pour gérer les cas particuliers de la version personnalisée :

- Un pion ne pouvant effectuer aucun déplacement valide est considéré comme bloqué.
- Un joueur possédant plusieurs pions doit en sélectionner un pouvant se déplacer.
- Un déplacement n'est valide que s'il permet ensuite de construire un mur.
- Si aucun pion du joueur ne peut effectuer un tour complet, son tour est passé.
- Un joueur bloqué conserve ses territoires et ses points.
- Si aucun joueur ne peut effectuer d'action valide, la partie se termine.

### **3.7. Calcul automatique des territoires**

Le plateau doit être considéré comme un graphe :

- Chaque case représente un sommet.
- Chaque passage entre deux cases adjacentes représente une connexion.
- Un mur supprime la connexion entre deux cases.
- La destruction d'un mur rétablit cette connexion.

Un algorithme de parcours de graphe (BFS ou DFS) doit identifier les différentes zones du plateau après chaque tour.

| Contenu d'une zone         | Statut              |
| -------------------------- | ------------------- |
| Aucun pion                 | Territoire neutre   |
| Pions d'un seul joueur     | Territoire contrôlé |
| Pions de plusieurs joueurs | Territoire contesté |

Une zone contrôlée rapporte autant de points qu'elle contient de cases, indépendamment du nombre de pions présents dans cette zone.

Une zone neutre ou contestée ne rapporte aucun point.

### **3.8. Conditions de fin de partie**

La partie se termine automatiquement lorsque l'une des conditions suivantes est remplie :

- Tous les territoires sont séparés et aucune zone ne contient les pions de plusieurs joueurs.
- Aucun joueur ne peut effectuer de tour valide.

Une partie peut aussi être close manuellement : les scores à l'arrêt sont affichés, sans attribuer de victoire.

Les jokers restants ne permettent pas de prolonger une partie terminée.

Le classement final est établi selon les critères suivants :

1. Nombre total de cases contrôlées.
2. Taille du plus grand territoire individuel en cas d'égalité.
3. Égalité déclarée si les deux premiers critères sont identiques.

## **4. Interface utilisateur**

### **4.1. Écran de configuration**

- Ajout facultatif des joueurs 3 et 4, avec nom par défaut modifiable.
- Sélection de la taille par clic sur une grille, après prévisualisation au survol.
- Configuration du nombre de pions de chaque type.
- Activation ou désactivation des jokers.
- Configuration du temps par tour ou choix d'un temps illimité.
- Choix du mode de placement initial.
- Bouton de lancement de la partie.

### **4.2. Écran de jeu**

- Affichage du plateau et des murs.
- Affichage des pions avec leur forme et leur couleur.
- Mise en évidence du joueur actif.
- Mise en évidence des déplacements possibles.
- Mise en évidence des emplacements de murs disponibles.
- Affichage des murs pouvant être détruits.
- Affichage des jokers restants.
- Atténuation des pions des autres joueurs.
- Affichage des victoires de la session.
- Chronomètre et scores en direct.

### **4.3. Écran de fin de partie**

- Affichage du vainqueur.
- Classement des joueurs.
- Nombre de cases contrôlées par joueur.
- Taille du plus grand territoire individuel.
- Nombre de territoires contrôlés.
- Nombre de tours joués.
- Coloration des territoires contrôlés et résultats dans le panneau latéral.
- Possibilité de rejouer avec les mêmes paramètres.
- Possibilité de créer une nouvelle partie.

Les victoires sont conservées lors des parties rejouées, sans sauvegarde persistante. Une égalité ou une clôture manuelle n'ajoute pas de victoire ; le retour à l'accueil réinitialise ce compteur.

## **5. Fonctionnalités supplémentaires envisageables**

- Mode multijoueur local sur un même écran.
- Mode multijoueur en ligne.
- Joueurs contrôlés par une intelligence artificielle.
- Plusieurs niveaux de difficulté de l'intelligence artificielle.
- Sauvegarde et reprise d'une partie.
- Annulation du dernier coup.
- Relecture complète d'une partie.
- Plateaux rectangulaires.
- Plateaux comportant des murs préinstallés.
- Plateaux comportant des cases inaccessibles.
- Statistiques de jeu.

## **6. Priorités de développement**

| Fonctionnalité                      | Priorité |
| ----------------------------------- | -------- |
| Génération dynamique du plateau     | P0       |
| Gestion de 2 à 4 joueurs            | P0       |
| Déplacement des deux types de pions | P0       |
| Construction des murs               | P0       |
| Destruction des murs                | P0       |
| Calcul des territoires              | P0       |
| Détection de fin de partie          | P0       |
| Configuration des parties           | P0       |
| Multijoueur local                   | P0       |
| Affichage des scores en direct      | P1       |
| Chronomètre                         | P1       |
| Historique des actions              | Retiré à la demande de l'utilisateur |
| Intelligence artificielle locale    | Ajoutée : glouton par territoire potentiel, deux niveaux |
| Multijoueur en ligne                | P2       |
| Sauvegarde des parties              | P2       |

`P0` : indispensable à la première version.\
`P1` : amélioration de l'expérience utilisateur.\
`P2` : évolution ultérieure.

L'état actuel des fonctionnalités, y compris celles qui ont été retirées ou ne sont pas développées, est tenu à jour dans le tableau du [README](README.md).
