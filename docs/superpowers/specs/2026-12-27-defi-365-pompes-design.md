# Défi 365 pompes — conception

Date : 2026-12-27. L'utilisateur a demandé : « Est ce que tu peux me faire un onglet dans sport "Défi" qu'on pourrai ajouter »,
à partir d'un contrat signé à deux : du 1er janvier au 31 décembre 2027, chaque jour autant de pompes que le numéro du jour.
Devant la maquette, il a répondu « Oui » à « Est-ce que je code l'onglet Défi comme sur la maquette, avec seulement les
365 pompes pour commencer ? ». À publier avant le 1er janvier 2027.

Le contrat et les prénoms ne vont pas dans ce dépôt public : ici et dans les tests, l'autre s'appelle « Sam ».

## 1. Intention

- **Objectifs** : savoir d'un coup d'œil combien de pompes il reste aujourd'hui ; les noter en un toucher ; ne pas oublier la vidéo ;
  voir l'année se remplir ; retrouver les règles.
- **Non-objectifs** : créer d'autres défis (plus tard, au même endroit) ; relier les deux téléphones ; garder ou envoyer les
  vidéos ; rappels ; expérience et échelon ; le défi dans le Journal.
- **Anti-objectifs** : que l'appli décide seule que quelqu'un a perdu ; qu'une pause ou un oubli de saisie efface des pompes.

## 2. Approches

- **Une tuile et ses pages dans Sport, un seul défi écrit dans l'appli (choisi)** : prêt pour le 1er janvier, rien à régler.
- Un créateur de défis (nom, durée, nombre par jour) : plus souple, mais beaucoup d'écrans pour un seul défi connu. Plus tard.
- Un compte commun aux deux téléphones : demande un serveur et des comptes ; l'appli n'en a pas. Chacun coche à la main.

## 3. Le numéro du jour

- Jour 1 : 1er janvier 2027. Le nombre de pompes est le numéro du jour, jusqu'à 365. Total : 66 795.
- Une **pause** va d'un premier jour sans pompes à un jour de reprise (qui n'est plus en pause). Les jours de pause n'ont pas de
  numéro : à la reprise on repart au numéro où l'on s'est arrêté, et la fin recule d'autant.
- Une journée est **tenue** quand toutes ses pompes sont notées et que « Ma vidéo est envoyée » est coché.
- Celle de l'autre est comptée quand « Vidéo de Sam reçue » est coché.
- Un jour passé où il manque quelque chose est **à vérifier** : l'appli le dit, sans jamais annoncer un perdant.
- « Ma vidéo est envoyée » attend que toutes les pompes du jour soient notées (la vidéo les montre toutes) ; elle se décoche toujours.
- Les pompes notées s'arrêtent au nombre du jour : le contrat interdit d'en faire d'avance.

## 4. Écrans (rouge)

| Écran | Adresse |
|---|---|
| Tuile Défi, sixième de Sport | `#/programme` |
| 365 pompes : le jour, les vidéos, toi et l'autre, l'année, les règles | `#/programme/defi` |
| Un jour passé, pour corriger un oubli : mêmes boutons, flèches jour d'avant et d'après | `#/programme/defi?d=2027-02-12` |
| Les règles du contrat | `#/programme/defi/regles` |
| Blessé ou malade : mettre en pause, reprendre, corriger les pauses | `#/programme/defi/pause` |

**Le jour** : « Jour 45 sur 365 · dimanche 14 février », « 20 / 45 pompes », barre, +5, +10, +20, « Tout est fait »,
« Annuler la dernière série ». Une série de trop s'annule ; +20 quand il en reste 5 en note 5.

**L'année** : « 1 010 pompes sur 66 795 » et un carré par jour (plein : tenu ; contour : à vérifier, même s'il ne manque que la vidéo de l'autre ; blanc : aujourd'hui ; trait :
pause). Toucher un carré passé ouvre ce jour. S'il y a des jours à vérifier, une ligne « 2 jours à vérifier » ouvre le dernier.
Quand la fin recule en 2028, les mois de plus s'ajoutent.

**Avant le 1er janvier** : « 5 jours avant le départ », le prénom de l'autre à écrire, les règles. **En pause** : « En pause depuis
le dimanche 14 février », « 45 pompes à la reprise ». **Après la fin** : « Défi terminé », les jours tenus ; les jours et
les pauses restent corrigeables, et une blessure du dernier jour se note encore.

**Le prénom** s'écrit dans l'appli et reste sur le téléphone. Sans prénom : « l'autre ».

**Une pause** : premier jour sans pompes (aujourd'hui au plus, pas avant la dernière reprise). La date se choisit, car les deux
téléphones doivent noter la même. Si des pompes sont déjà notées depuis cette date, l'écran prévient : ces jours seront à refaire.
Si la journée est déjà tenue, il conseille de commencer demain seulement si l'autre a aussi tenu la sienne : les deux téléphones
doivent repartir au même numéro.
La reprise se choisit de même. Une pause se supprime ; les pompes notées reviennent.

**Les règles** : chaque jour ; en plusieurs fois ; ce qui compte ; la vidéo avant 23 h 59, contestable jusqu'au lendemain 23 h 59 ;
le premier qui perd paie le restaurant dans les 30 jours, 40 € au plus, au choix du gagnant ; même jour ou tous les deux au bout,
chacun sa part ; souci technique ; blessure ou maladie.

Couleurs : `--duel-bg: #4a1a1c`, `--duel-text: #ffb4ab`, `--duel-bar: #ff6257`, `--on-duel: #2e0a0a`.

## 5. Données

Base v12 : `duel` (une ligne : prénom, pauses) et `duelDays` (`date` ; séries, vidéo envoyée, vidéo reçue). Sauvegarde v12 ; les
anciennes se restaurent sans défi commencé. Le numéro du jour n'est jamais enregistré : il se calcule.
