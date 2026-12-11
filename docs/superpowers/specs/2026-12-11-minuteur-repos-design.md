# Minuteur de repos entre séries et entre exercices — conception courte

Date : 2026-12-11. Demandé par l'utilisateur : « lorsque nous allons créer un programme, tu vas installer une fonction de
temps de repos entre chaque série et un temps de repos entre chaque exercices », le minuteur démarrant « à l'issue de la
fin d'une série ». Niveau de réglage choisi : « Tu me fais par exercice ». Ensuite : relecture par un second assistant,
puis attendre son top avant toute publication.

## Intention

Pendant la séance, savoir quand attaquer la série ou l'exercice suivant sans regarder l'horloge. Les temps se règlent en
préparant le programme, une fois pour toutes, et le minuteur part tout seul quand une série est validée. C'est aussi la
demande n° 1 relevée dans les avis des applis de musculation (minuteur de repos, réglable par exercice, qui reste juste
quand on quitte l'appli).

- **Objectifs :** un repos entre séries réglé par exercice ; un repos entre exercices réglé par séance ; un compte à
  rebours qui démarre à la validation d'une série et reste juste après un passage dans une autre appli, un verrouillage
  ou un rechargement ; un signal visible et sonore à la fin quand l'appli est ouverte.
- **Non-objectifs :** alerte ou son quand l'iPhone est verrouillé ou dans une autre appli (impossible pour une appli web
  sans serveur d'envoi ou sans appli App Store) ; vibration (absente du web sur iPhone) ; repos par série ; historique
  ou statistiques des temps de repos ; durée de séance.
- **Anti-objectifs :** un minuteur qui se trompe après un passage dans une autre appli ; une saisie bloquée pendant le
  repos (on peut valider la série suivante à tout moment) ; un minuteur relancé par une simple correction de série ; un
  bip quand l'iPhone est en mode silencieux.

## Approches

Niveau de réglage (choix de l'utilisateur) :

1. **Par exercice** (retenue) : repos entre séries sur chaque exercice de la séance, repos entre exercices sur la séance.
   Le plus juste (un exercice lourd demande plus de repos qu'un exercice d'isolation) ; un réglage de plus par exercice.
2. Par séance : deux réglages pour toute la séance ; même repos pour un squat et un curl.
3. Pour tout le programme : deux réglages uniques ; le moins précis.

Calcul du minuteur (mon choix) :

1. **Déduit de l'heure de la dernière série validée** (retenue) : chaque série garde déjà son heure exacte (`at`). Rien
   de nouveau à stocker pour le compte à rebours ; juste après un rechargement ou une mise en veille ; suit « Plus tard »,
   « + Série en plus » et « Rouvrir » sans code à part.
2. Minuteur stocké à part (heure de fin enregistrée) : écarté, une copie de plus qui peut diverger des séries.

## Ce qui est décidé

### Données

- `ProgramExercise.rest?: number` — repos entre séries de cet exercice, en secondes. Absent = **90 s** (1 min 30).
- `ProgramSession.restBetween?: number` — repos entre exercices de cette séance, en secondes. Absent = **120 s** (2 min).
- Au démarrage d'une séance, ces valeurs sont copiées dans la séance réalisée (`WorkoutExercise.rest`,
  `Workout.restBetween`), comme le nom et le nombre de séries : modifier le programme pendant une séance ne la change
  pas. Une séance en cours démarrée avant la mise à jour prend les valeurs par défaut.
- Champs non indexés : pas de nouvelle version de la base. Les sauvegardes les emportent ; une ancienne sauvegarde se
  restaure avec les valeurs par défaut.
- Un exercice ajouté à une séance reçoit 90 s.

### Réglage dans « Modifier la séance »

- Chaque exercice reçoit une troisième ligne, sous le mode de saisie et les séries : « Repos » (en dessous, en petit,
  « entre les séries ») avec − et +, de la même forme que le réglage des séries.
- Sous la liste des exercices (au-dessus de « + Ajouter un exercice ») : titre « Repos entre exercices », puis une carte
  « Avant l'exercice suivant » (en petit : « Après la dernière série d'un exercice ») avec − et +.
- Maquette montrée à l'utilisateur le 11 décembre (captures sur l'appli réelle, éléments ajoutés par-dessus).
- Pas de 15 s, de **0 à 5 min**. 0 s s'affiche « Aucun » et ne lance pas de minuteur (utile pour enchaîner deux
  exercices). Affichage « 1 min 30 s », « 45 s », « 2 min » (format déjà utilisé pour les durées).

```
Développé couché                      ↑ ↓ ✕
[Poids × rép. ▾]           −  3 séries  +
Repos                      −  2 min 30 s  +
…
Repos entre exercices      −  2 min  +
```

### Minuteur pendant la séance

- **Départ :** quand une série est validée (« Valider la série N »), pas quand une série est corrigée.
- **Durée :** si l'exercice affiché ensuite est le même que celui de la série validée, son repos entre séries ; sinon le
  repos entre exercices de la séance. Toutes les séries faites, ou durée 0 : pas de minuteur.
- **Où :** un bandeau en haut de l'écran de séance, sous la barre de progression, qui reste visible quand on fait
  défiler la page. La carte de l'exercice reste utilisable : valider pendant le repos relance un nouveau repos.

```
┌──────────────────────────────────────┐
│ Repos avant la série 3        1:24   │
│ ████████████░░░░░░░                  │
│                     [+30 s] [Passer] │
└──────────────────────────────────────┘
```

  « Repos avant la série 3 » quand on reste sur l'exercice, « Repos avant l'exercice suivant » quand on change ; en
  dessous, en petit, le nom de l'exercice qui vient. Compte à rebours en grands chiffres (police des titres), barre bleue qui
  se vide au fil du repos (`--ring-carbs`), boutons « +30 s » et « Passer » à droite.
- **+30 s :** allonge ce repos-ci seulement (pas le programme). **Passer :** cache le bandeau jusqu'à la série suivante.
  Ces deux gestes ne sont pas gardés si l'appli se recharge pendant le repos (le bandeau revient avec le temps réel).
- **Fin :** le bandeau passe au vert de l'appli (`--accent`), « Repos terminé, c'est reparti ! » avec en petit
  « Série 3 · Développé couché à la barre », sans boutons, et reste jusqu'à la série suivante ; un bip
  court si l'appli est ouverte à ce moment-là. Pas de compteur de dépassement.
- **Retour dans l'appli** après un verrouillage ou une autre appli : le bandeau montre aussitôt le temps restant juste,
  ou « Repos terminé » (sans bip rattrapé).
- **Écran allumé :** pendant un repos, l'appli demande à l'iPhone de garder l'écran allumé ; elle le libère à la fin du
  repos, sur « Passer » ou en quittant l'écran de séance, et le redemande au retour dans l'appli si le repos continue.
  Sans prise en charge, rien ne se passe.
- **Son :** bip généré par l'appli, préparé au toucher de « Valider » (l'iPhone n'autorise le son qu'après un toucher).
  Il suit le mode silencieux de l'iPhone et se mêle à la musique en cours sans la couper.
- **Accessibilité :** le compte à rebours ne s'annonce pas chaque seconde ; la fin du repos s'annonce une fois
  (« Repos terminé »). Boutons d'au moins 44 px.

## Laissé au constructeur

- Découpage du code (fonction pure qui calcule l'état du repos depuis la séance et l'heure, composant du bandeau, petit
  module pour l'écran allumé et le bip), rythme de rafraîchissement de l'affichage, couleurs exactes du bandeau dans les
  tons existants.
- Tests : la fonction pure (même exercice / changement d'exercice / « Plus tard » / dernière série / durée 0 / valeurs
  absentes), les réglages et leurs bornes, la copie au démarrage, le bandeau avec une horloge simulée, et un test
  d'agencement à 320 px de large pour « Modifier la séance » et le bandeau.
