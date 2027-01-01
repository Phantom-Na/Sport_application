# Calendrier des sports

Demande du 1er janvier 2027 : « un calendrier où seront notés les sports faits, leur durée, de telle heure à telle heure, et la date »,
en lien avec les jours où un entraînement est indiqué. Cinq images montrées, réponse : « Un mélange de tout ? », puis « Code, corrige
après la relecture mais ne publie pas » sur les images du mélange.

## Ce qu'on voit

- **Une carte « Calendrier » en haut de Sport** : la semaine en sept cases et « 4 séances faites, 3 prévues cette semaine ». Elle ouvre
  la page.
- **Une page « Calendrier »** (`/programme/calendrier`), trois vues au choix en haut : Mois, Semaine, Liste (`?vue=semaine|liste`).
  Le jour choisi (`?d=`) reste le même d'une vue à l'autre. Changer de jour, de mois ou de vue n'ajoute pas d'étape au retour.
  - **Mois** : couleur pleine et dessin du sport = fait ; pointillés = prévu ; plusieurs sports le même jour se partagent la case.
  - **Semaine** : sept colonnes heure par heure, de 8 h à 21 h, plus large si une séance déborde. Deux séances en même temps se
    mettent côte à côte.
  - **Liste** : « À venir » (les trois prochaines, puis toutes), puis les séances faites, semaine par semaine, avec leur total.
  - Sous le mois et la semaine, le détail du jour : sport, « 12:10 → 13:15 », durée, et ce que le sport note déjà (nom de la séance,
    distance, score). Toucher une séance faite ouvre sa page ; une séance prévue, son formulaire.
- **« + Prévoir un entraînement »** : sport, jour, début, durée, et « Chaque jeudi » pour la répéter.

## Règles

- Rien à ressaisir : les séances viennent des données déjà notées, anciennes comprises. Musculation : du début à la fin réels, au jour où
  elle commence (l'XP, elle, compte à la fin). Autres sports : départ noté + durée notée ; au football, le temps de jeu, sans la mi-temps.
- Une séance faite remplace la séance prévue du même sport ce jour-là ; s'il y en a deux, celle dont l'heure est la plus proche.
- Un jour passé sans la séance prévue : la case redevient vide, le détail du jour dit « Prévu, pas fait ».
- Une répétition n'a pas de fin. La liste montre ce qui se répète 4 semaines à l'avance, et tout ce qui est prévu une seule fois.
- Modifier ou supprimer une séance qui se répète : « Ce jour-là » ou « Et les suivants ». Les jours d'avant ne changent jamais.
  « Et les suivants » vaut pour toute la suite, même changée depuis en plusieurs fois ; les semaines retirées le restent. Un jour changé
  seul garde son changement quand la suite change, et part avec elle quand elle est supprimée.
- On ne prévoit pas dans le passé.
- Hors du calendrier : pas de rappel (en pause), pas les pompes du défi (leur calendrier existe).

## Données

Table `plans` (base v13, dans la sauvegarde) : `{ id, sport, date, time, minutes, weekly?, until?, skipped?, series? }`. Une répétition est une
seule ligne, ou plusieurs qui portent la même `series` une fois changée en route ; `skipped` : les jours retirés ; `until` : le dernier jour possible quand la suite a été changée ou supprimée.

## Plan

1. Base v13, sauvegarde, `src/calendar/plansRepo.ts` (ajouter, changer, retirer).
2. `src/calendar/calendar.ts` : séances faites, jours prévus, rapprochement des deux, totaux, à venir, place des blocs de la semaine.
3. `CalendarPage.tsx` (mois, semaine, liste, détail du jour) et `CalendarCard.tsx` en haut de Sport.
4. `PlanFormPage.tsx`.
5. Style, e2e à 320 et 390 px, relecture par un second assistant, corrections. Publication seulement sur accord.
