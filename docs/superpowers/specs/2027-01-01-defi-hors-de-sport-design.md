# Le défi seulement en tête du Journal

Demande du 1er janvier 2027 : « Par contre retire l'onglet défi de sport mais laisse-le là où tu l'as placé ».

- La tuile « Défi » quitte l'accueil de Sport, qui garde ses cinq sports. La carte en tête du Journal ne change pas.
- Cette carte devient la seule entrée du défi, donc :
  - elle reste après le dernier jour, avec le bilan (« Terminé », jours tenus, total des pompes) : sans elle, on ne pourrait plus
    corriger le dernier jour ni revoir l'année. Avant le départ, elle reste absente ; après la fin, elle l'est aussi pour qui n'a
    jamais compté une pompe ;
  - « Retour » ramène toujours au Journal, au jour qu'on y regardait ; si l'appli a été rechargée dans le défi, au jour même ;
  - dans le défi, ses règles et sa pause, l'onglet allumé en bas est « Journal ».
- Les adresses (`/programme/defi…`) et les données ne changent pas.

Plan : tests d'abord (accueil de Sport, carte après la fin, retour, onglet allumé), puis le code, en retirant ce qui ne servait qu'à la
tuile (niveau, barre du jour et texte d'avant le départ de `duelTile`).
