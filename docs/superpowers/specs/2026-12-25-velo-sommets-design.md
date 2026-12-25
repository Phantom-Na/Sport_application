# Vélo et sommets — conception

Date : 2026-12-25. L'utilisateur a demandé : « Après on ajoute le vélo avec les sommets ». À la question du dénivelé, il a
répondu : « Oui ma montre ou l'appli donne le dénivelé ». Les maquettes et les règles lui ont été montrées ; sa réponse,
« Corrige les problèmes et oublie », a été lue comme un accord (« publie » mal tapé), et cela lui a été dit. Comme le mot
n'est pas sûr, **rien n'est publié avant un « publie » clair**. Relecture par un second assistant avant.

Maquettes (chiffres d'exemple) : dossier `2026-12-25-velo-sommets-maquettes/`. En cas d'écart, ce texte l'emporte.

## 1. Intention

- **Objectifs** : noter une sortie à vélo en une demi-minute ; monter de sommet en sommet avec ses vrais mètres grimpés.
- **Non-objectifs** : GPS, import de la montre (il s'en occupe), calories, vélo d'appartement ou électrique à part.
- **Anti-objectifs** : des mètres offerts (bonus) qui rendraient la montée fausse ; un sommet franchi par une faute de frappe.

## 2. Approches

- **Vrais mètres grimpés (choisi)** : les dénivelés s'additionnent, les sommets se gravissent l'un après l'autre.
- XP comme pour la course, les sommets ne servant que de noms : plus simple, mais les mètres notés ne serviraient à rien.

## 3. Sommets

Dans l'ordre : Butte Montmartre 130 m, Puy de Dôme 1465, Mont Ventoux 1910, Canigou 2784, Mont Fuji 3776, Cervin 4478,
Mont Blanc 4806, Kilimandjaro 5895, Denali 6190, Aconcagua 6961, K2 8611, Everest 8849 (55 855 m en tout).

- Chaque sommet se gravit depuis zéro ; les mètres en trop passent au suivant. Une sortie peut en franchir plusieurs.
- Le jour d'un sommet est celui de la sortie qui l'atteint. Tout se recalcule depuis les sorties : en corriger ou en
  supprimer une peut faire redescendre.
- Pas d'XP ni d'échelon pour le vélo. Après l'Everest, les mètres continuent de s'ajouter au total.

## 4. Une sortie

- Distance, durée, dénivelé positif (facultatif), ressenti (facultatif), date, départ. Même formulaire que la course, mêmes
  règles de date et d'heure. La vitesse moyenne se calcule, à 0,1 km/h.
- Sans dénivelé (vide ou 0), la sortie compte pour les kilomètres et ne fait pas monter.
- Refusée : plus de 500 km ; vitesse sous 3 ou au-dessus de 70 km/h ; plus de 120 m grimpés par kilomètre (les cols les plus
  durs d'Europe sont juste en dessous) ou plus de 1 600 m grimpés par heure (5200 tapé pour 520 sur une longue sortie) ;
  départ dans le futur.
- Records : plus longue, plus grimpée, plus rapide (moyenne, à partir de 10 km). La première marque n'est pas un record battu.
- Objectif : kilomètres par semaine, 50 au départ, de 5 à 500, par pas de 5 puis de 10 au-delà de 100. Copié sur chaque
  sortie, comme pour la course. L'atteindre n'ajoute rien.

## 5. Écrans (orange)

| Écran | Adresse |
|---|---|
| Tuile Vélo dans Sport | `#/programme` |
| Vélo : semaine, « + Noter une sortie », Sommets, graphique, records, sorties | `#/programme/velo` |
| Noter ou modifier une sortie | `#/programme/velo/noter` |
| Bilan, avec « Sommet atteint ! » quand la sortie en franchit un | `#/programme/velo/fin` |
| Sommets : la montée en cours, les totaux, les 12 sommets | `#/programme/velo/sommets` |

Journal : la sortie à son heure, avec ses mètres grimpés à droite ; « Course » et « Vélo » côte à côte sous
« + Nouveau repas », absents d'un jour futur.

Couleurs : `--bike-bg: #4a2810`, `--bike-text: #ffbf8f`, `--bike-bar: #f08b3e`, `--on-bike: #2a1203`.

## 6. Données

Base v9 : table `rides` (`id, date`), réglage `weeklyRideKm`. Sauvegarde v9 ; les anciennes se restaurent sans sortie.
