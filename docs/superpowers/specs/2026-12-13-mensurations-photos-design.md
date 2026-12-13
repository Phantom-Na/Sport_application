# Mensurations et photos — conception

Date : 2026-12-13. Quatrième et dernier sujet de la liste validée par l'utilisateur (« Poids, mensurations, photos » :
25 avis ; chez nous : le poids oui, les mensurations et les photos non). L'utilisateur a demandé de tout préparer
jusqu'à ce sujet et décidera à la fin de publier ou non (« prépare tout jusqu'au dernier point qu'on a dit et je verrai
si je publie le tout à la fin ») : il m'a laissé les choix, tous marqués *mon choix* ci-dessous, à vérifier en lisant.
Relecture par un second assistant ; aucune publication sans son « publie ».

## 1. Intention

En prise de masse, la balance ne dit pas tout : un kilo de plus peut être du muscle au bras ou du gras à la taille. On
veut voir **où** le corps change. Les deux outils que réclament les avis : un mètre ruban (tour de bras, de taille…) et
des photos prises dans les mêmes conditions, à comparer côte à côte.

- **Objectifs :**
  - noter ses mensurations à une date, mesure par mesure (on remplit celles qu'on veut) ;
  - voir, pour chaque mesure, d'où on part, où on en est et l'écart ;
  - prendre ou choisir des photos de progression (face, profil, dos) à une date ;
  - comparer deux dates côte à côte, même pose, avec le poids de ces jours-là ;
  - que tout soit dans la sauvegarde, photos comprises : changer de téléphone ne fait rien perdre.
- **Non-objectifs :**
  - un calcul de masse grasse ou de ratio taille/hanches ;
  - une courbe par mesure (l'écart depuis le début suffit pour l'instant ; le graphique du poids existe) ;
  - gauche et droite séparées (une valeur par mesure, prise toujours du même côté) ;
  - un guide de pose, une superposition « fantôme » de la photo précédente, un rappel de photo ;
  - des mesures à soi (liste fixe) ; des unités autres que le centimètre ;
  - une sauvegarde sans les photos, ou des photos exportées à part.
- **Anti-objectifs :**
  - des photos qui quittent le téléphone autrement que par une sauvegarde que l'utilisateur fait lui-même ;
  - une page qui rame ou une appli qui plante parce qu'elle charge toutes les photos en grand d'un coup ;
  - une sauvegarde d'avant qui ne se restaure plus.

## 2. Contraintes

- PWA hors ligne sur iPhone (IndexedDB par Dexie), données uniquement sur le téléphone.
- La sauvegarde est un seul fichier JSON de toutes les tables, partagé par la feuille de partage d'iOS (si iOS la
  refuse, l'appli propose aujourd'hui un téléchargement) ; la restauration remplace tout et relit le fichier d'un bloc.
  Les sauvegardes d'avant (version 6 et moins) doivent se restaurer.
- Les photos arrivent par le sélecteur de fichiers d'iOS (appareil photo ou photothèque) ; iOS les donne en JPEG.
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px.

## 3. Approches

- **A. Photos réduites, rangées en texte (data URL JPEG) dans la base, dans la sauvegarde (choisi, *mon choix*).**
  Chaque photo est réduite (1 080 px sur le grand côté, JPEG qualité 0,75 : de l'ordre de 100 à 150 Ko) et rangée
  sous forme de texte. La sauvegarde reste « les lignes des tables telles quelles » et se restaure sans conversion ;
  l'affichage est un simple `<img src>`. Une vignette à part (240 px) sert aux listes, l'image en grand n'est lue
  qu'à l'ouverture. Coût : la sauvegarde grossit (≈ 25 à 30 Mo par an à trois photos par semaine, texte compris) ;
  le texte prend un tiers de place de plus qu'un fichier brut.
- B. Photos hors de la sauvegarde, envoyées à part dans la photothèque d'iOS : sauvegardes légères, mais un changement
  de téléphone perd l'historique de l'appli (on ne peut pas les y remettre). Écarté : contraire à l'objectif.
- C. Photos rangées en fichiers bruts (Blob) dans la base et converties en texte seulement dans la sauvegarde : moins
  de place sur le téléphone, mais deux formats à faire vivre (conversion à l'export et à l'import, adresses d'objets à
  libérer) et un stockage de Blob historiquement fragile dans Safari. Écarté.

Pour l'emplacement : sous Réglages › Profil, à côté de « Poids » (*mon choix* : même place que le poids, aucune
nouvelle entrée dans la barre d'onglets ; on pourra les remonter plus tard avec le regroupement des avis).

## 4. Ce qui est décidé (tout est *mon choix*)

### Accès

- Réglages › Profil : sous « Poids », deux lignes **« Mensurations »** (détail : date de la dernière mesure, sinon
  « Aucune mesure ») et **« Photos »** (détail : « 3 dates », sinon « Aucune photo »). Retour vers le profil.

### Mensurations

- Neuf mesures, dans cet ordre (de la tête aux pieds), en centimètres, une décimale au plus, de 10 à 250 cm :
  Cou · Épaules · Poitrine · Bras · Avant-bras · Taille · Hanches · Cuisse · Mollet. Sous le nom, un repère court :
  Épaules « au plus large », Poitrine « sous les aisselles », Bras « contracté, au plus large », Taille « au
  nombril », Cuisse « au plus large », Mollet « au plus large ». En tête de page : « Mesure le matin, toujours du même
  côté. ».
- Saisie : une date (aujourd'hui par défaut) puis les neuf champs, deux par ligne. **Une seule fiche par date** :
  choisir une date déjà notée remplit les champs avec ses valeurs, et le bouton enregistre la fiche entière (un champ
  vidé retire cette mesure). Bouton « Enregistrer », actif s'il y a au moins une valeur et aucune valeur refusée ; une
  valeur refusée est signalée sous son champ (« De 10 à 250 cm »). Enregistrer une fiche sans aucune valeur sur une
  date déjà notée ne se fait pas : pour l'enlever, « Supprimer » dans la liste.
- **Évolution** (dès qu'une fiche existe) : une ligne par mesure notée au moins une fois : nom, première valeur,
  dernière valeur, écart signé (« +1,5 cm », « −2 cm », « = » si égal). Une mesure notée une seule fois montre sa
  valeur sans écart. Première et dernière : par date de fiche.
- **Fiches** : la liste des dates, de la plus récente à la plus ancienne, avec les valeurs en une ligne (« Bras 36,5 ·
  Taille 82 ») ; « Modifier » met cette date dans la saisie et remonte en haut ; « Supprimer » demande confirmation.

### Photos

- Trois poses : **Face**, **Profil**, **Dos**. Une photo au plus par date et par pose.
- En tête : « Tes photos restent sur ce téléphone et dans tes sauvegardes. ». Une date (aujourd'hui par défaut), puis
  trois boutons « + Face », « + Profil », « + Dos » : chacun ouvre le choix d'iOS (prendre une photo ou la photothèque ;
  pas d'appareil photo imposé). La photo est réduite et enregistrée tout de suite à cette date et cette pose. Si cette
  date a déjà une photo pour cette pose : confirmation « Remplacer la photo de face du 12 déc. ? ».
- Pendant la réduction, le bouton affiche « Ajout… » et rien d'autre ne part. Fichier illisible : « Cette image n'a pas
  pu être lue. » ; plus de place : « Plus assez de place sur le téléphone pour cette photo. ».
- **Liste** : une carte par date (la plus récente en haut) avec ses vignettes dans l'ordre Face, Profil, Dos (et
  le nom de la pose sous chacune). Toucher une vignette ouvre la photo en grand (page à part, nom de la pose et date
  en titre, « Supprimer cette photo » avec confirmation, retour aux photos).
- **Comparer** (dès que deux dates ont des photos) : deux listes « Avant » et « Après » (par défaut la plus ancienne et
  la plus récente date), trois choix de pose (« Face », « Profil », « Dos », par défaut la première pose présente aux
  deux dates). Les deux photos côte à côte, chacune avec sa date et le poids du jour (la pesée la plus proche à
  3 jours au plus, sinon rien). Si une date n'a pas cette pose : « Pas de photo de profil ce jour-là. » à sa place.
  Sous les photos : l'écart de poids s'il y a deux poids (« +2,4 kg en 12 semaines »).

### Données

- Version 7 de la base : trois tables.
  - `measurements` (`id, date`) : `{ id, date, cm: Partial<Record<MeasureKey, number>> }`, une fiche par date
    (l'écriture remplace la fiche de cette date).
  - `photos` (`id, date`) : `{ id, date, pose: 'face' | 'profil' | 'dos', thumb: string, bytes: number }` — la
    vignette (data URL JPEG, 240 px sur le grand côté) et la taille de l'image en grand, pour les listes et la page de
    sauvegarde.
  - `photoFiles` (`id`) : `{ id, data: string }` — l'image en grand (data URL JPEG, 1 080 px sur le grand côté,
    qualité 0,75), même `id` que dans `photos`, lue seulement à l'ouverture d'une photo ou dans « Comparer ».
  - Ajouter, remplacer ou supprimer une photo écrit les deux tables dans une même transaction.
- Sauvegarde : version 7 ; les trois tables rejoignent les tables sauvegardées ; une sauvegarde de version 6 ou avant se
  restaure (tables absentes = vides). Page Sauvegarde : si des photos existent, la ligne « Tes photos sont dans la
  sauvegarde (environ 12 Mo). » (somme des tailles, arrondie au Mo, « moins d'1 Mo » sinon).
- Partage de la sauvegarde (*mon choix*, après la relecture du constructeur) : avec des photos, préparer le fichier
  prend du temps, et iOS n'ouvre la feuille de partage que juste après un toucher. Toujours un seul toucher sur
  « Exporter mes données » ; si iOS refuse la feuille de partage (`NotAllowedError`), le fichier préparé est gardé et
  un bouton **« Partager la sauvegarde »** apparaît avec « Ta sauvegarde est prête. » : ce nouveau toucher ouvre la
  feuille tout de suite, sans tout relire. S'il est refusé lui aussi, ou si le navigateur ne sait pas partager de
  fichier, téléchargement classique comme aujourd'hui. Annuler la feuille de partage ne marque pas la sauvegarde
  comme faite (comme aujourd'hui).
- Limite connue (*mon choix* : on la laisse pour plus tard, en la montrant) : la sauvegarde se lit et se restaure d'un
  bloc, en mémoire. Au-delà d'environ 150 Mo, un iPhone ancien peut ne pas la restaurer ; à trois photos par semaine,
  c'est après plusieurs années. La ligne de la page Sauvegarde donne la place prise par les photos ; une sauvegarde
  écrite et relue en morceaux viendra le jour où elle sera utile.
- La réduction se fait dans le navigateur (image décodée, dessinée sur un canevas, exportée en JPEG) ; l'orientation de
  la photo de l'iPhone est respectée (le décodage d'image de Safari l'applique).

## 5. Laissé au constructeur

- Le découpage des composants et des fichiers (un dossier à part, comme `src/weight`), les noms des fonctions.
- Le style des cartes et des vignettes (dans le ton des pages Poids et Profil).
- Les textes d'accessibilité (« Photo de face du 12 déc. », « Modifier la fiche du 12 déc. »…).
- Les tests : unitaires pour l'évolution des mesures, la validation, le choix des dates et du poids à comparer, la
  taille affichée, la migration et la sauvegarde ; écran pour la saisie et la liste ; un parcours de bout en bout à
  320 px avec une vraie image (ajout, liste, ouverture, comparaison, suppression) et la sauvegarde-restauration.
- Ce qu'on ne peut pas vérifier ici : la mémoire et le délai de partage sur un vrai iPhone (les tests de bout en bout
  tournent dans Chromium). À essayer sur le téléphone avant de publier.
