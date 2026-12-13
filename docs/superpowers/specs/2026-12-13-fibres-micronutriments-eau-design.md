# Fibres, micronutriments et eau — conception

Date : 2026-12-13. Deuxième sujet de la liste validée par l'utilisateur (« fibres, micronutriments et eau », 52 avis ;
chez nous : rien, alors que la table CIQUAL donne ces valeurs). Proposition faite à l'utilisateur, qu'il a acceptée
(« Ok ») : fibres, sucres et sel, plus une dizaine de vitamines et minéraux en % de l'apport conseillé selon le sexe,
et un compteur d'eau sur Aujourd'hui. Les détails ci-dessous marqués *mon choix* sont à vérifier en lisant. Ensuite :
relecture par un second assistant, puis attendre son « publie » avant toute publication.

## 1. Intention

En prise de masse, on mange beaucoup ; l'enjeu est de ne pas négliger les fibres ni l'hydratation, et de repérer un
manque de vitamines ou de minéraux. Pas de diététique fine (lecture de l'utilisateur, qu'il n'a pas corrigée).

- **Objectifs :**
  - voir les fibres du jour sur Aujourd'hui, face à 30 g ;
  - noter l'eau bue en un toucher (+ 25 cl, + 50 cl, − pour corriger), face à une cible ;
  - un « Détail du jour » : fibres, sucres, sel, et 8 vitamines et minéraux en % de l'apport conseillé ;
  - voir les fibres en ajoutant un aliment ;
  - renseigner fibres, sucres et sel d'un aliment perso ; les reprendre du produit scanné ;
  - recettes, repas enregistrés, journées types et compléments reliés à un aliment emportent ces valeurs (copies) ;
  - la sauvegarde emporte l'eau.
- **Non-objectifs :**
  - moyennes sur 7 jours, graphiques, rappels pour boire ;
  - vitamines et minéraux dans le formulaire d'aliment perso (fibres, sucres et sel seulement) ;
  - gélules de vitamines ou minéraux comptées dans le détail ;
  - l'eau dans les journées types ;
  - remplir après coup les valeurs des repas déjà notés.
- **Anti-objectifs :**
  - un jour passé dont les totaux changent (la règle des copies reste) ;
  - un ton médical ou alarmant (« carence », rouge) : des chiffres et des pourcentages, rien de plus ;
  - laisser croire qu'un total est complet quand des aliments n'ont pas la valeur ;
  - un verre d'eau perdu parce qu'on a touché deux fois vite.

## 2. Contraintes

- PWA hors ligne (IndexedDB par Dexie) ; rien n'est envoyé ailleurs. Les fichiers JSON sont déjà mis en cache hors
  ligne (jusqu'à 5 Mo par fichier).
- Copies partout : une entrée de repas, un repas enregistré, une recette, une journée type ou un complément relié
  copie les valeurs de l'aliment au moment de l'ajout. Les nouvelles valeurs suivent la même règle.
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px.
- Base Dexie version 6 (nouvelle table de l'eau) ; sauvegarde version 6 ; une sauvegarde plus ancienne se restaure
  sans eau.
- Tout ce qui existe déjà (aliments perso, recettes, repas notés, repas enregistrés, journées types) n'a que kcal,
  protéines, glucides et lipides : ces valeurs y restent « non renseignées ».

## 3. Approches

- **A. Les nouvelles valeurs voyagent avec les autres (choisi).** Les valeurs pour 100 g d'un aliment gagnent fibres,
  sucres, sel et les 8 vitamines et minéraux, tous facultatifs ; le fichier CIQUAL est refait avec ces colonnes ; tout
  ce qui copie les valeurs les copie déjà. Un seul fichier d'aliments, chargé comme aujourd'hui (*mon choix* : mesuré,
  387 Ko au lieu de 232, soit 120 Ko compressé au lieu de 70, mis en cache hors ligne ; deux fichiers auraient imposé d'attendre le second au moment
  d'ajouter un aliment).
- B. Chercher les vitamines dans CIQUAL au moment d'afficher, par le code de l'aliment : rien pour les recettes et les
  aliments perso, et un jour passé changerait avec une nouvelle version de la table. Écarté.
- C. Toutes les valeurs de CIQUAL (une trentaine) : illisible sur un iPhone, souvent vides. Écarté par l'utilisateur.

## 4. Ce qui est décidé

### Valeurs suivies

| Valeur | Unité | Colonne CIQUAL 2025 | Aliments CIQUAL qui l'ont |
|---|---|---|---|
| Fibres | g | Fibres alimentaires (g/100 g) | 98 % |
| Sucres | g | Sucres (g/100 g) | 94 % |
| Sel | g | Sel chlorure de sodium (g/100 g) | 95 % |
| Calcium | mg | Calcium (mg/100 g) | 77 % |
| Fer | mg | Fer (mg/100 g) | 76 % |
| Magnésium | mg | Magnésium (mg/100 g) | 74 % |
| Potassium | mg | Potassium (mg/100 g) | 75 % |
| Zinc | mg | Zinc (mg/100 g) | 74 % |
| Vitamine D | µg | Vitamine D (µg/100 g) | 62 % |
| Vitamine C | mg | Vitamine C (mg/100 g) | 69 % |
| Vitamine B12 | µg | Vitamine B12 (µg/100 g) | 62 % |

Pourcentages sur les 3 484 aliments de la table ; sur les 3 341 gardés dans le fichier de l'appli, 1 à 2 points de plus.

*Mon choix* des 8 vitamines et minéraux : les mieux renseignés et les plus parlants pour repérer un manque. Les folates
(44 %), l'iode et le sélénium (60 %) sont écartés. Les teneurs se lisent comme aujourd'hui : « traces » et « < x » → 0,
« - » ou vide → non renseigné.

### Repères

- Fibres : 30 g par jour (ANSES / PNNS, adultes). Sel : 5 g par jour au plus (OMS). Sucres : pas de repère (la table
  donne les sucres totaux, fruits et lait compris) ; on affiche la quantité seule.
- Vitamines et minéraux : références ANSES 2021 pour les adultes, selon le sexe du profil (et l'âge pour le calcium) :

| | Homme | Femme |
|---|---|---|
| Calcium | 1 000 mg jusqu'à 24 ans, 950 mg ensuite (*mon choix* : avant 18 ans, 1 000 mg aussi) | idem |
| Fer | 11 mg | 11 mg (*mon choix* : pertes menstruelles faibles à normales ; 16 mg si abondantes, non géré) |
| Magnésium | 380 mg | 300 mg |
| Potassium | 3 500 mg | 3 500 mg |
| Zinc | 11,7 mg | 9,3 mg (*mon choix* : apport moyen en phytates, 600 mg par jour) |
| Vitamine D | 15 µg | 15 µg |
| Vitamine C | 110 mg | 110 mg |
| Vitamine B12 | 4 µg | 4 µg |

  Ces chiffres viennent d'extraits du rapport ANSES de mars 2021 trouvés par recherche (le site de l'ANSES n'était pas
  joignable depuis cette session) : à revérifier sur le rapport avant publication.
- Sans profil (sexe inconnu) : quantités affichées sans pourcentage, avec « Renseigne ton profil pour voir les repères. »

### Aujourd'hui

```
┌ anneaux (inchangés) ─────────────────────┐
│ Fibres 18 / 30 g                          │
│ * certaines valeurs non renseignées…      │
└───────────────────────────────────────────┘
┌ EAU ─────────────────────────── 1,25 / 2,6 L ┐
│ [ − 25 cl ]   [ + 25 cl ]   [ + 50 cl ]       │
└───────────────────────────────────────────────┘
Détail du jour ›
```

- La ligne des fibres est dans la carte des totaux, sous les anneaux, avec ou sans cibles. Les aliments sans fibres
  comptent 0 et rendent la ligne « incomplète » (astérisque et la note déjà présente). Si des aliments sont notés mais
  qu'aucun n'a de fibres : « Fibres non renseignées » ; jour vide : « Fibres 0 / 30 g » (*mon choix*).
- Une valeur de recette marquée « partielle » (voir Recettes) rend incomplet le total où elle entre, macros comprises :
  astérisque et note, comme un aliment sans la valeur (*mon choix*).
- La carte Eau vient juste après la carte des totaux, avant les compléments. « − 25 cl » est grisé à 0. Pas de garde
  contre le double toucher sur ces boutons (*mon choix* : deux verres bus = deux touchers rapides voulus) ; en échange,
  chaque toucher doit ajouter exactement sa quantité même s'ils s'enchaînent (écriture atomique, aucun toucher perdu).
  Bornes : 0 à 20 L par jour. L'eau se note pour le jour affiché, quel qu'il soit, comme les repas (*mon choix*).
- Cible d'eau : celle saisie dans « Profil et cibles » (nouveau champ « Eau par jour (L, facultatif) ») ; sinon
  35 ml par kilo de la dernière pesée, arrondi à 0,1 L ; sans pesée, 2,5 L (*mon choix*). Le champ s'enregistre avec
  le reste du formulaire, aux mêmes conditions ; sans profil enregistré, la règle des 35 ml par kilo s'applique.
- « Détail du jour › » ouvre une page à part pour le jour affiché (retour vers ce jour).

### Détail du jour (page)

```
DÉTAIL DU JOUR            ‹ Retour
vendredi 13 décembre 2026
FIBRES, SUCRES, SEL
Fibres        18 / 30 g        60 %
Sucres        64 g
Sel           4,2 g  (repère : 5 g au plus)
VITAMINES ET MINÉRAUX
Calcium       820 / 950 mg     86 %  ▓▓▓▓▓▓▓▓░
Fer*          9,1 / 11 mg      83 %  ▓▓▓▓▓▓▓▓░
…
* certains aliments n'ont pas cette valeur : comptés 0.
Repères ANSES 2021 pour un homme de ton âge. Hors gélules de vitamines et minéraux.
```

- Une ligne par valeur : quantité, repère, pourcentage arrondi, barre pleine à 100 % (couleur d'accent, jamais de
  rouge) ; au-delà de 100 %, la barre reste pleine et le pourcentage s'affiche.
- Astérisque sur une valeur dès qu'un aliment du jour ne l'a pas, ou l'a de façon partielle (recette). Si aucun aliment
  du jour ne l'a : « non renseigné ».
- Les compléments cochés reliés à un aliment comptent, comme dans les totaux d'Aujourd'hui.
- Jour sans aliment : « Rien de noté ce jour-là. »

### Ajouter un aliment

- En-tête de la quantité : « 113 kcal / 100 g · 7 g prot. · 3 g fibres » (fibres seulement si connues) ; aperçu :
  « ≈ 397 kcal · 25 g prot. · 9 g fibres ».
- Les cartes de repas ne changent pas (*mon choix* : rester légères).

### Aliment perso et scan

- Trois champs facultatifs après les lipides : « Fibres (g / 100 g, facultatif) », « Sucres (g / 100 g, facultatif) »,
  « Sel (g / 100 g, facultatif) ». Vide = non renseigné ; 0 accepté. Les modifier n'efface ni le code-barres ni rien
  d'autre.
- Produit scanné : pré-rempli depuis Open Food Facts (fibres, sucres, sel pour 100 g), mêmes bornes que les macros.
  Un de ces trois champs vide ne porte pas « à compléter » et ne bloque jamais l'enregistrement (*mon choix*).

### Recettes

- Les nouvelles valeurs s'additionnent comme les autres (vide si aucun ingrédient ne l'a, sinon somme des connues).
- *Mon choix*, après relecture : une somme où au moins un ingrédient n'a pas la valeur (ou l'a de façon partielle) est
  marquée « partielle » pour cette valeur, macros comprises. La marque voyage avec les valeurs pour 100 g dans toutes
  les copies (entrées, repas enregistrés, journées types, recette dans une recette, sauvegarde) et donne l'astérisque
  sur Aujourd'hui et dans le détail. Sans elle, une recette dont un ingrédient n'a pas de vitamine D afficherait un
  total d'apparence complet (environ un tiers des aliments CIQUAL n'ont pas de vitamine D ni de B12). Écartés : rien
  marquer (contraire à l'anti-objectif) ; vider la valeur dès qu'un ingrédient ne l'a pas (on perdrait presque toutes
  les vitamines des recettes).
- Le résumé du formulaire ajoute les fibres : « Pour 100 g : … · 1 g lip. · 3 g fibres ». La liste « Valeurs
  incomplètes » reste limitée aux macros (*mon choix* : sinon presque toutes les recettes seraient « incomplètes »).

### Données

- Valeurs pour 100 g : `fiber`, `sugars`, `salt` et un groupe des 8 vitamines et minéraux, tous facultatifs (absent ou
  vide = non renseigné), plus la liste facultative des valeurs « partielles » (posée par les recettes). Mise à
  l'échelle et sommes comme les macros, avec un indicateur « incomplet » par valeur ; la mise à l'échelle garde la
  liste des valeurs partielles.
- Table de l'eau : une ligne par jour (date, millilitres). Dexie version 6, dans la sauvegarde (version 6).
- Profil : cible d'eau manuelle facultative.
- Fichier CIQUAL refait avec les 11 colonnes de plus ; le script de conversion et ses tests suivent. Les fichiers XML
  source de CIQUAL 2025 sont dans le dossier de travail de cette session, qui n'est pas durable : les reprendre sur le
  site CIQUAL (ciqual.anses.fr) ou data.gouv.fr s'ils ont disparu.

## 5. Laissé au constructeur

- Les noms internes, en suivant `nutrients.ts`, `foodsRepo`, `journalRepo`.
- La route et le gabarit de la page « Détail du jour », le dessin des barres, en réutilisant les classes existantes.
- Le détail de la mise à l'échelle des nouvelles valeurs (arrondis comme les macros).
- Les tests : unitaires sur la conversion CIQUAL, les sommes incomplètes, la cible d'eau et les repères (sexe, âge) ;
  de composant sur Aujourd'hui, le détail et les formulaires ; un test de bout en bout à 320 px : ajouter un aliment
  CIQUAL, voir les fibres, toucher « + 25 cl » deux fois puis « − 25 cl », lire « 0,25 », ouvrir le détail et voir le
  fer en %.
