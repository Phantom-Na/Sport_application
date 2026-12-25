# Football et divisions — conception

Date : 2026-12-25. L'utilisateur a demandé : « Prépare : Natation avec un programme type d'échelon de progression pour elle.
Football et un autre ». Devant les maquettes, il a répondu : « Valide pour tout et le troisième je sais pas encore », puis, la
natation finie : « Fait le football avant, tu corrigeras tout les problèmes après la relecture finale et on publiera ».
Natation et football sortent donc ensemble, après une relecture de l'ensemble.

Maquettes (chiffres d'exemple) : dossier `2026-12-25-football-divisions-maquettes/` (idée 1, les divisions). En cas d'écart,
ce texte l'emporte.

## 1. Intention

- **Objectifs** : noter un match ou un entraînement en une demi-minute ; monter les divisions françaises en jouant.
- **Non-objectifs** : kilomètres courus, composition d'équipe, adversaire, cartons, calendrier, calories.
- **Anti-objectifs** : de l'expérience offerte par une faute de frappe ; un match noté sans son vrai score.

## 2. Approches

- **Divisions avec de l'XP (choisi)** : le football n'a pas de distance à additionner ; jouer, marquer et faire marquer
  rapporte, comme la musculation et la course.
- La carrière d'un joueur (Débutant à Légende) : montrée, non retenue.

## 3. Échelons et expérience

Dans l'ordre : Départemental 6, 5, 4, 3, 2, 1 ; Régional 3, 2, 1 ; National 2, National 1 ; Ligue 3, Ligue 2, Ligue 1 ; Ligue des
champions. Un écusson par échelon : D6… L1, ★. Expérience à part des autres sports.

L'utilisateur a demandé après la publication : « Et pour le football je veux que tu rajoutes avant le départemental 3,
départemental 4, 5 et 6 ». Quinze échelons donc, avec leurs propres paliers (`FOOTBALL_RANK_XP`) : 0, 200, 500, 1 000, 1 700,
2 600, 3 700, 5 000, 6 600, 8 500, 10 700, 13 200, 16 000, 18 900, 22 000. Le sommet reste à 22 000 XP comme ailleurs : trois
divisions de plus font des marches plus petites, pas une montée plus longue. Les séances déjà notées gardent leurs XP.

- **+100** par match ou entraînement, une fois par jour comme en musculation et en course.
- **+10** par but et par passe décisive, à chaque match.
- **+100** quand l'objectif de la semaine est atteint, une fois par semaine. Il compte les jours joués : 2 au départ, de 1 à 7.
  Copié sur chaque séance.

## 4. Une séance

- **Match** : temps de jeu en minutes, score (nous, eux), tes buts et tes passes décisives (vide = 0).
- **Entraînement** : le temps de jeu seulement. Passer de Match à Entraînement retire le score et les buts de ce qui est
  enregistré.
- Pour les deux : ressenti (facultatif), date, départ. Mêmes règles de date et d'heure que les autres sports.
- « Gagné +120 XP » montre avant d'enregistrer ce que la séance rapportera vraiment, journée et semaine comprises.
- Refusé : plus de 240 min ; un score au-dessus de 99 ; plus de buts et de passes que de buts de l'équipe ; départ dans le futur.
- Un seul des deux scores écrit : « Écris les deux scores, même 0. »

## 5. Écrans (violet)

| Écran | Adresse |
|---|---|
| Tuile Football dans Sport, « Dernier match : gagné 3 – 1 » | `#/programme` |
| Football : semaine, « + Noter un match ou un entraînement », échelon, « Ta saison », séances | `#/programme/football` |
| Noter ou modifier | `#/programme/football/noter` |
| Bilan, avec « Nouvel échelon ! » quand la séance le fait franchir | `#/programme/football/fin` |
| Échelon : l'actuel, les totaux (XP, matchs, entraînements), les 15 | `#/programme/echelon?sport=football` |

« Ta saison » compte les matchs, victoires, buts et passes du 1er juillet au 30 juin et dit laquelle (« 2026-2027 ») : les
chiffres repartent de zéro en juillet, la liste et l'expérience restent.

Journal : la séance à son heure (« Football · 90 min », puis « Gagné 3 – 1 · 1 but, 1 passe » ou « Entraînement ») et Football dans « Quel sport ? ».

Couleurs : `--foot-bg: #33275e`, `--foot-text: #d0c2ff`, `--foot-bar: #9a7cff`, `--on-foot: #170d38`.

## 6. Données

Base v11 : table `football` (`id, date`), réglage `weeklyFootball`. Sauvegarde v11 ; les anciennes se restaurent sans séance.
