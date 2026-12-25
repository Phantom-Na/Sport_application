# Natation et traversées — conception

> **Échelons remplacés** (sections 2, 3 et la ligne « Traversées ») par `2026-12-25-natation-animaux-marins-design.md`.

Date : 2026-12-25. L'utilisateur a demandé : « Prépare : Natation avec un programme type d'échelon de progression pour elle.
Football et un autre ». Devant les maquettes (deux idées d'échelons par sport, les écrans, l'onglet Sport, le Journal), il a
répondu : « Valide pour tout et le troisième je sais pas encore ». Ordre annoncé : la natation, puis le football. Le football
a sa propre conception. Rien n'est publié sans un « publie » ; relecture par un second assistant avant.

Maquettes (chiffres d'exemple) : dossier `2026-12-25-natation-traversees-maquettes/`. En cas d'écart, ce texte l'emporte.

## 1. Intention

- **Objectifs** : noter une séance de natation en une demi-minute ; faire les grandes traversées avec ses vrais mètres nagés.
- **Non-objectifs** : nages, longueurs, séries, import de la montre (il s'en occupe), calories.
- **Anti-objectifs** : des mètres offerts ; une traversée faite par une faute de frappe ; un Journal qui s'allonge à chaque sport.

## 2. Approches

- **Vrais mètres nagés (choisi)** : comme les sommets du vélo, les distances s'additionnent, une traversée après l'autre.
- Animaux marins avec de l'XP. Écarté ici par erreur : c'est ce que l'utilisateur voulait.

## 3. Traversées

Dans l'ordre, en km : Alcatraz 2,5 ; Dardanelles 4,5 ; Bosphore 6,5 ; La Seine olympique 10 ; Gibraltar 14,4 ; Tsugaru 19,5 ;
Détroit de Cook 22,5 ; Catalina 32,3 ; La Manche 33,5 ; Canal du Nord 34,5 ; Tour de Manhattan 45,9 ; Lac Léman 70
(296,1 km en tout). Mêmes règles que les sommets : chacune part de zéro, les mètres en trop passent à la suivante, une séance
peut en finir plusieurs, tout se recalcule depuis les séances, pas d'XP, et après la dernière le total continue.

Ce qui est fait s'arrondit aux 10 m inférieurs et ce qui reste s'en déduit : une traversée non finie n'affiche jamais « 0 m ».

## 4. Une séance

- Distance en mètres, durée, lieu (Piscine au départ, ou Mer ou lac), ressenti (facultatif), date, départ. Même formulaire que
  la course et le vélo, mêmes règles de date et d'heure. L'allure aux 100 m se calcule, à la seconde.
- « 1 800 » et « 1.800 » se lisent 1800.
- Refusée : plus de 50 km ; allure sous 42 s ou au-dessus de 15 min aux 100 m ; départ dans le futur.
- Records : plus longue, plus rapide (allure, à partir de 400 m). La première marque n'est pas un record battu.
- Objectif : kilomètres par semaine, 3 au départ, de 1 à 50, par pas de 1 puis de 5 au-delà de 10. Copié sur chaque séance.
  L'atteindre n'ajoute rien.

## 5. Écrans (bleu clair)

| Écran | Adresse |
|---|---|
| Tuile Natation dans Sport | `#/programme` |
| Natation : semaine, « + Noter une séance », Traversées, graphique, records, séances | `#/programme/natation` |
| Noter ou modifier une séance | `#/programme/natation/noter` |
| Bilan, avec « Traversée réussie ! » quand la séance en finit une | `#/programme/natation/fin` |
| Traversées : celle en cours, les totaux, les 12 | `#/programme/natation/traversees` |

Journal : la séance à son heure. « Course » et « Vélo » laissent la place à un seul bouton « + Noter un sport », absent d'un
jour futur ; il ouvre « Quel sport ? » en bas de l'écran (Course à pied, Vélo, Natation, Annuler). Toucher à côté ou Échap ferme.

Couleurs : `--swim-bg: #0d3a4d`, `--swim-text: #a3e6fb`, `--swim-bar: #35bfe6`, `--on-swim: #04222e`.

## 6. Données

Base v10 : table `swims` (`id, date`), réglage `weeklySwimKm`. Sauvegarde v10 ; les anciennes se restaurent sans séance.
