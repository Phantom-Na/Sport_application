# Accueil de l'onglet Programme — conception courte

Validée par l'utilisateur le 2026-12-08 (maquette B choisie).

## Intention
Ranger toute la bibliothèque d'exercices (muscles → familles → variantes) dans un sous-onglet « Exercices », et préparer la place de « Mon programme » : les séances, avec l'expérience et les échelons, qui seront conçus ensuite.

## Ce que veut l'utilisateur (ses mots)
- « Quand on ouvre l'onglet programme il reste sur l'onglet, pas d'ouverture d'un quelconque sous-onglet. »
- Sous-onglets « dans la même couleur du thème » : **maquette B** (cartes sombres, contour et titres dans le vert du thème).

## Conception
- `#/programme` : écran d'accueil « Programme » (titre + roue des réglages) avec deux grandes cartes, dans cet ordre :
  - **Mon programme** — « Tes séances et ton échelon », étiquette « Bientôt » → `#/programme/mon-programme` : page d'attente « Ton programme arrive bientôt », avec « ‹ Retour ».
  - **Exercices** — « N exercices · M groupes musculaires » (comptés depuis les données ; Relaxation n'est pas un groupe musculaire) → `#/programme/exercices`.
- `#/programme/exercices` : la bibliothèque actuelle, inchangée, titre « Exercices », « ‹ Retour » vers l'accueil de Programme. Les groupes, familles et variantes vivent sous cette adresse (`?groupe=…&exo=…&v=…`).
- Anciens liens `#/programme?groupe=…` : ouvrent toujours le bon écran de la bibliothèque. **[Claude]**
- L'onglet Programme reste allumé sur toutes ces pages ; Réglages revient à la page d'où l'on vient. **[Claude]**

## Approches envisagées
- **Écran d'accueil à cartes (retenue)** : l'utilisateur ne veut aucun sous-onglet ouvert d'office.
- Sélecteur segmenté en haut de l'onglet, un sous-onglet ouvert par défaut : écarté par l'utilisateur.
- Maquette A (cartes pleines vertes) : écartée, l'utilisateur a choisi B.

## Hors périmètre
- Le contenu de « Mon programme » (séances, expérience, échelons) : conception à part, en cours.

## Laissé au constructeur
- Placement du code (l'accueil peut vivre dans le module chargé à part de Programme, qui contient les données).
