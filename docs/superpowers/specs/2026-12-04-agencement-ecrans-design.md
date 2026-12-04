# Agencement des écrans — design court

Date : 2026-12-04. Validé par l'utilisateur dans la conversation (« Je valide »).
Style déjà en place : mélange B (thème Salle noire, anneaux de couleur).

## Pourquoi

- Avoir les repas enregistrés sous la main, pas cachés dans Réglages.
- Préparer la place du programme sportif (étape suivante du projet) sans tout redéplacer plus tard.
- Alléger la barre du bas : Réglages sert rarement, il n'a pas besoin d'un onglet.

## Décisions de l'utilisateur

- **Barre du bas, 3 onglets** : **Journal de bord** (à gauche, jolie icône de journal) · **Programme** (au centre) · **Repas** (à droite).
- **Journal de bord** = l'ancien écran « Aujourd'hui », même contenu. **Plus de titre** (« Aujourd'hui », « Hier »… disparaissent) : l'en-tête montre **uniquement la date complète, jour, mois et année** (« vendredi 4 décembre 2026 »).
- **Réglages** devient une **roue dentée en haut à droite**, plus un onglet.
- **Poids** devient un **sous-menu de Profil et cibles** (dans Réglages).
- **Programme** : onglet préparé, contenu à venir.
- **Aucune publication sur `main` sans validation explicite de l'utilisateur.**

## Approches envisagées

1. **Roue dans l'en-tête de chaque écran principal** (retenue) : un même bouton ⚙ placé dans l'en-tête du Journal, de Programme et de Repas.
2. Barre fixe en haut de tous les écrans : mange de la hauteur et répète les titres ; écartée.
3. Bouton flottant : cache le contenu ; écarté.

## Mes choix (à corriger si besoin)

- **En-tête du Journal** : la date sur deux lignes, jour de la semaine puis « 4 décembre 2026 », en gros ; ⚙ en haut à droite, flèches ‹ › sous la roue. Toucher la date ouvre le sélecteur de date. « Revenir à aujourd'hui » et « 7 derniers jours » restent sous l'en-tête.
- **Pastille rouge** sur la roue quand la sauvegarde est en retard (elle était sur l'onglet Réglages). Le bandeau du Journal reste.
- **Réglages** : Profil et cibles · Mes aliments · Sauvegarde · À propos. La barre du bas reste visible, aucun onglet allumé. Chaque page de Réglages a un bouton **‹ Retour** vers sa page parente ; Réglages lui-même revient à l'écran d'où l'on a touché la roue (Journal par défaut).
- **Profil et cibles** commence par une ligne **« Poids › »** avec la dernière pesée ; elle ouvre la page Poids actuelle (saisie, courbe, liste), avec ‹ Retour vers Profil et cibles.
- **Programme** : titre « Programme », icône d'haltère, « Ton programme d'entraînement arrive bientôt. »
- **Repas** : la page des repas enregistrés, titre « Repas ».
- **Adresses** : le Journal garde `#/aujourdhui` (rien ne casse) ; `#/programme`, `#/repas`, `#/reglages/profil/poids` sont nouvelles ; `#/poids` et `#/reglages/repas` disparaissent (une adresse inconnue ouvre le Journal).
- Libellés de la barre du bas dimensionnés pour tenir sur un iPhone de 320 px de large.

## Hors sujet

- Le contenu du programme sportif.
- Tout changement de calcul, de données ou de sauvegarde.
