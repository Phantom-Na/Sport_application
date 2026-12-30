# Conseils de musculation — conception

Date : 2026-12-30. L'utilisateur a demandé : « Je vais te demander de regarder sur internet et de prendre les meilleurs conseils
pour chaque mouvement de musculation. Après avant de les mettre en ligne me les montrer que je puisses regarder avant ».
Il a reçu l'aperçu et les 148 fiches ; à « est-ce que je peux les mettre dans l'appli avec les étapes corrigées ? », il a répondu
« Corrige et publie ».

## 1. Intention

- **Objectifs** : à la salle, savoir en quelques secondes quoi faire et quoi éviter, avec des phrases précises.
- **Non-objectifs** : changer les démonstrations, les noms ou les familles ; étirements, cardio, pliométrie, postures de yoga et
  de Pilates (145 exercices qui gardent leurs conseils actuels) ; liens vers les études dans l'appli.
- **Anti-objectifs** : deux conseils qui se contredisent sur la même page ; une étude présentée comme plus sûre qu'elle ne l'est.

## 2. Approches

- **Une fiche par mouvement, partagée par ses variantes (choisi)** : 148 fiches pour 563 exercices, relisibles une par une.
- Une fiche par exercice : 563 textes presque identiques, impossibles à relire.
- Garder les anciens conseils sous les nouveaux : plus long, et ils se contredisent parfois. Ils sont retirés du fichier.

## 3. Contenu d'une fiche

| Partie | Quand |
|---|---|
| 3 ou 4 points clés | toujours |
| Erreurs à éviter : l'erreur, puis comment la corriger | presque toujours |
| Sécurité | quand il y a un risque précis (barre, support, ballon) |
| Astuce | plus facile, plus dur, ou un réglage |
| La recherche : ce que dit une étude, et laquelle | 16 études, sur 19 fiches |

Textes écrits avec nos mots, tutoiement. Les études ont été lues en résumé, pas en entier : quand elles sont fragiles ou
contredites, la fiche le dit.

## 4. Écran

Sur la page d'un exercice, sous la carte « Exécution », une carte « Conseils » : coches vertes, croix rouges, puis les encadrés.
Un exercice sans fiche garde ses conseils dans la carte « Exécution », comme avant.

## 5. Étapes corrigées

70 étapes, sur 66 exercices. 33 allaient trop loin pour l'épaule ou le dos, ou contredisaient les fiches (derrière la nuque,
tirage menton, dips, good morning, extension lombaire à la machine, relevé de jambes, slam…). Dans les squats, fentes, presse et
montées sur banc, « Pousse dans les talons » devient « Pousse avec tout le pied » (37 étapes). Deux dessins ne montrent pas
exactement ce que la fiche conseille (flexion latérale avec deux haltères, extension lombaire à la machine) : l'astuce le dit.

## 6. Données

`src/programme/data/advice.json` : nos fiches et nos études, à part de `exercises.json` (dérivé de RepDB).
Espaces insécables déjà posées (`: ; ? !`, nombre et unité).

## 7. Sources

Études : squat et genoux https://pubmed.ncbi.nlm.nih.gov/14636100/ · développé incliné https://pubmed.ncbi.nlm.nih.gov/33049982/ ·
dips https://pmc.ncbi.nlm.nih.gov/articles/PMC9603242/ · tirage vertical https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12452428/ ·
shrug https://pubmed.ncbi.nlm.nih.gov/24342452/ · élévations latérales https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12277279/ ·
tirage menton https://pubmed.ncbi.nlm.nih.gov/22362088/ · curls https://pubmed.ncbi.nlm.nih.gov/39809454/ ·
triceps https://pubmed.ncbi.nlm.nih.gov/35819335/ · squat bulgare https://link.springer.com/article/10.1186/s13102-025-01306-z ·
leg extension https://pubmed.ncbi.nlm.nih.gov/39699974/ · leg curl https://pubmed.ncbi.nlm.nih.gov/33009197/ ·
nordic https://pubmed.ncbi.nlm.nih.gov/30808663/ · Copenhague https://pubmed.ncbi.nlm.nih.gov/29891614/ ·
mollets https://www.frontiersin.org/articles/10.3389/fphys.2023.1272106/full · abduction assise (prépublication rs-8523653).

Entraîneurs et organismes : https://www.strongerbyscience.com/how-to-bench/ · https://blog.nasm.org/romanian-deadlift-basics ·
https://bretcontreras.com/how-to-hip-thrust/ · https://www.strongfirst.com/explanation-athletic-hip-hinge/ ·
https://us.humankinetics.com/blogs/excerpt/power-exercises-power-clean-and-hang-power-clean-variation
