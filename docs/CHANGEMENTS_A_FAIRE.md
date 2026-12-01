# Changements à faire

Liste des évolutions demandées. Les points 1 à 4 sont **faits** (décembre 2026) ; le détail reste ici pour référence.

## 1. Échelle d'énergie de 1 à 10 par exercice (remplace les états) — fait

Demande : retirer partout « Fatigué / Motivé / Énergique / Mou » (l'état de chaque exercice) et le remplacer par une **pile d'énergie de 1 à 10**.

- **10** : je vais forcément faire un PR, je me sens bouillant.
- **1** : je me sens faible, proche de la blessure ou blessé.

À faire :

- **Séance** : sous la rangée « Variante », une pile de 10 segments à toucher (« Mon énergie », valeur « 8/10 ») ; retoucher la valeur l'efface. Couleur selon le niveau : 1–3 orange (alerte), 4–7 neutre, 8–10 citron. Rappel sous la pile : « 10 : je vais forcément PR · 1 : faible, proche de la blessure ».
- **Compte rendu et PDF** : « Squat · Énergie 8/10 » à la place de l'état ; la pile reste modifiable depuis l'écran du compte rendu.
- **Bilan du bloc** : énergie moyenne par exercice (« 7,5/10 ») et moyenne du bloc, à la place du décompte des états.
- **Données déjà saisies** : conversion des anciens états — Mou → 2, Fatigué → 3, Motivé → 7, Énergique → 9.
- La forme du jour est supprimée (voir point 4).
- README à mettre à jour.

Le début de modification `.superpowers/energie-partiel.patch` a été appliqué puis complété.

## 2. Image récap à envoyer au coach — fait

Maquette validée : https://claude.ai/artifact/22Uh6ZDfRP3a4SkZWMz5xn

- Générer en fin de séance une image (1080 × 1920) à partager au coach, au format de la maquette : en-tête (date, durée, cycle, nom de séance), tuiles PR / séries / exercices, état général, échauffement (cadre en pointillés), une carte par exercice avec variante, pile d'énergie, ligne « Chauffe » et séries (reps × kg, RPE, PR charge / reps / hybride, égalé).
- La tuile « semaine 1/2 » est retirée.
- **Prise de données** = un PR (première série à ce nombre de reps ou avec cette variante) : même pastille que les PR (pleine, citron), libellé « Prise de données », comptée dans le total des PR (« 4 PR (dont 1 prise de données) »). À appliquer aussi dans l'app (séance, compte rendu, PDF, bilan) : aujourd'hui elle est classée à part.
- Ne plus écrire « 2 séries sur 3 » ni « fatigué » quand un exercice est arrêté plus tôt (compte rendu, PDF, image) : le nombre de séries faites suffit.
- **Tous les exercices dans l'image** (décidé) : une carte détaillée par exercice, l'image s'allonge autant que nécessaire (largeur fixe 1080 px), pas de « suite dans le PDF ».
- Ordre dans chaque carte : nom + variante + énergie, puis le réglage (petit, gris), puis les chauffes une par ligne (« CH. 10 × 40 kg », gris clair, entre deux filets), puis les séries effectives (blanc, gras), puis le ressenti (encadré, étiquette orange).

## 3. Remarques de standardisation et remarques de séance — fait

En plus des remarques du coach, deux nouveaux types de remarques par exercice :

- **Standardisation** (réglages qui restent d'une séance à l'autre) : par ex. « poulie à 9 », « banc cran 3 », « rack à 8 ». Saisie depuis la fiche exercice et depuis la séance ; affichée en séance sous le nom de l'exercice, à côté des remarques du coach. **Une remarque par variante** (décidé) : « poulie à 9 » en Classique peut différer de la variante « Pause 2 temps » ; changer de variante en séance affiche celle de la variante choisie. Pas obligatoire dans le compte rendu (optionnel).
- **Remarque de séance / ressenti** (propre à ce jour-là) : par ex. « je sentais une tension dans mon biceps ». Ajoutée pendant la séance sur l'exercice en cours ; enregistrée dans le journal de la séance ; **affichée dans le compte rendu** (écran, modifiable, et PDF) sous l'exercice concerné, ainsi que dans l'image récap du coach ; reprise dans le bilan du bloc (liste datée par exercice).

## 4. Supprimer la forme du jour — fait

Décidé : la « Forme du jour » (Frais / Fatigué) disparaît partout.

- Plus de feuille Frais / Fatigué au démarrage d'une séance : la séance démarre directement, avec le **nombre de séries prévu dans le programme** (plus de « une série de moins si fatigué »).
- Retirer la forme du compte rendu (écran et PDF), de l'image récap du coach, du journal et du bilan du bloc (répartition Frais / Fatigué).
- **L'état général (texte libre) reste**, en séance et dans le compte rendu, le PDF, l'image et le bilan.
- Données déjà saisies : la forme enregistrée est simplement ignorée.
