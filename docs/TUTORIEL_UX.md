# Tutoriel de premier lancement et base d'exercices — analyse design et UX

Branche `base-exercices`. Maquette cliquable : https://claude.ai/artifact/5rdMpqSNohFYgvtzNh9wb1

## 1. Ce qu'on veut

Un nouvel athlète ouvre MyMuscle pour la première fois. En **2 minutes**, il doit :

1. **Comprendre** ce qui rend l'app différente : cycles A/B, record choisi **avant** la série, prise de données, séries modulables, énergie.
2. **Être prêt** : cycle réglé, exercices ajoutés depuis la base.
3. **Savoir quoi faire ensuite** : créer ses séances A et B.

Ce qui serait un échec, même si ça « marche » : un mur de texte qu'on passe sans lire ; un tutoriel trop long qu'on abandonne ; un athlète qui arrive à l'accueil sans savoir quoi faire ; un tutoriel qui revient sans cesse.

Remplace la carte « Bien démarrer » de l'accueil (`src/features/home/GettingStarted.tsx`).

## 2. Principes

| Principe | Ce que ça donne dans le tutoriel |
| --- | --- |
| **Apprendre en faisant** | Chaque idée de la méthode se manipule : toucher A ou B, toucher une ligne du tableau des records, toucher la pile d'énergie. On retient ce qu'on a touché. |
| **Une idée par écran** | Titre en 5 mots max, texte en 25 mots max, un seul visuel. |
| **Montrer l'app réelle** | Les démos reprennent les vrais composants (tableau 1–30, pile d'énergie, texte « Cible : battre 6 × 92,5 kg »). L'athlète les reconnaîtra en séance. |
| **Commencer par la promesse, sans jargon** | Le premier écran parle à quelqu'un qui ne connaît rien : « Progresse à chaque séance », des barres qui montent (aucun chiffre), et ce qui l'attend (3 étapes, 2 minutes). Cycles, records et prise de données n'arrivent qu'aux écrans qui les expliquent. |
| **Faire, pas seulement lire** | Les 2 derniers écrans règlent vraiment le compte (cycle, exercices). Le tutoriel n'est pas « perdu ». |
| **Toujours une sortie** | « Passer » visible sur les écrans 0 à 4 ; tout reste faisable plus tard ; aucun écran bloquant. |
| **Zone du pouce** | Bouton principal en bas, pleine largeur, 56 px ; retour en haut à gauche ; geste retour Android = étape précédente. |
| **Noir et citron** | Le citron est réservé à ce qui compte : la cible, la sélection, l'action principale. Le reste en gris. |

## 3. Le parcours (7 écrans, ~2 minutes)

| # | Écran | But | Interaction | Enregistre |
| --- | --- | --- | --- | --- |
| 0 | **Progresse à chaque séance** | Promesse compréhensible par un débutant + annonce du parcours (méthode 1 min, cycle 20 s, exercices 30 s) | « C'est parti » / « Passer » | — |
| 1 | **Deux cycles qui alternent** | Comprendre A/B | Toucher un bloc A ou B : la séance d'exemple change | — |
| 2 | **Choisis ton record avant la série** | Comprendre la cible et la **prise de données** | Toucher une ligne ; une ligne « à conquérir » montre la prise de données | — |
| 3 | **Écoute ta forme du jour** | Énergie 1–10, séries modulables, compte rendu | Toucher la pile d'énergie (orange / neutre / citron) | — |
| 4 | **Règle tes blocs** | Durée et cycle de départ | 1 à 4 semaines (2 par défaut), cycle A ou B ; aperçu en clair (« Bloc A jusqu'au dim. 3 janv., puis B le lun. 4 janv. ») | `cycle_state` |
| 5 | **Coche ceux que tu fais** | Ajouter des exercices de la base | Recherche, filtres (Jambes, Poussée, Tirage, Bras, Abdos), « Les 6 classiques en un toucher », cases à cocher | exercices + variantes |
| 6 | **C'est prêt** | Récapitulatif + suite | « Créer mes séances A et B » → Programme | marque le tutoriel comme vu |

Détails qui font la différence :

- **Barre de progression** en 5 segments (écrans 1 à 5), cachée sur l'accueil et la fin : on sait où on en est sans compter.
- **Écran 2** : tant qu'aucune ligne n'est touchée, les lignes « respirent » doucement (halo citron) pour inviter au toucher. Les textes affichés sont exactement ceux de la séance (« Cible : prise de données à 5 reps »).
- **Écran 3** : la pile change de couleur avec le niveau, comme en séance ; une phrase explique le niveau (« Bouillant : c'est le jour pour viser le PR »).
- **Écran 4** : l'aperçu en dates réelles évite l'abstraction « bloc de 2 semaines ».
- **Écran 5** : le bouton suit le nombre coché (« Ajouter 6 exercices »). À zéro, il devient « Je les ajouterai plus tard » : pas de culpabilité, pas de blocage.
- **Écran 6** : chaque ligne du récap est cochée ou non selon ce qui a été fait ; « Passer » mène à une version « Pas de souci » avec les mêmes raccourcis.
- **Animations** : entrée de chaque écran en 260 ms (montée + fondu), halo sur l'écran 2 ; tout est coupé si « Réduire les animations » est actif.

## 4. Quand le tutoriel s'affiche

- Au premier lancement d'un compte **sans exercice ni séance**, après connexion. Un athlète déjà installé ne le voit jamais.
- **Une fois par compte** sur l'appareil (clé locale par compte, comme la carte actuelle). S'il est interrompu (app fermée), il reprend à l'écran où il en était, tant qu'il n'est pas fini ou passé.
- **Revoir le tutoriel** : Réglages › Aide et données › « Revoir le tutoriel » (écrans 0 à 3 seulement, sans rien réenregistrer ? à trancher).
- **Mode démo** : s'affiche aussi pour un compte démo neuf.

## 5. Ajouter exo base (page Exercices)

- Bouton « Ajouter exo base » en haut de la page Exercices, à côté de « Créer ».
- Ouvre un panneau du bas (`Sheet`) avec **la même liste** que l'écran 5 (même composant).
- Les exercices **déjà présents** (même nom, casse et accents ignorés) sont affichés grisés avec « Déjà ajouté », non cochables : pas de doublon.
- Ajout en une fois, puis message « 4 exercices ajoutés ».

## 6. Après le tutoriel : l'accueil

La grande carte disparaît. Tant que les séances A et B ne sont pas créées, une **ligne** discrète sur l'accueil : « Crée tes séances A et B → » (proposition, à confirmer). Elle disparaît d'elle-même.

## 7. Base d'exercices

- **Copiée** dans le compte : chaque exercice choisi devient un exercice normal, entièrement modifiable (nom, muscles, variantes). Pas de lien à une base commune.
- Écrite dans le code de l'app (`src/domain/exerciseCatalog.ts`), hors ligne, sans table Supabase.
- Muscles pris dans `MUSCLE_CATALOG` (la carte du corps fonctionne tout de suite).
- 1 à 3 variantes courantes par exercice, toujours « Classique » en premier.
- Proposition de liste (~60) à relire et corriger :

| Famille | Exercices (variantes) |
| --- | --- |
| Jambes | Squat (Classique, Pause 2 temps, Front squat) · Presse à cuisses (Classique, Pieds hauts) · Hack squat · Fentes bulgares (Haltères, Barre) · Fentes marchées · Soulevé de terre roumain (Barre, Haltères) · Leg curl assis · Leg curl allongé · Leg extension · Hip thrust (Barre, Machine) · Mollets debout · Mollets assis · Adducteurs machine · Abducteurs machine |
| Poussée | Développé couché (Classique, Pause 2 temps, Prise serrée) · Développé incliné (Barre, Haltères) · Développé décliné · Développé haltères · Dips (Lestés, Poids du corps) · Écarté poulie · Pec deck · Pompes (Poids du corps, Lestées) · Développé militaire (Barre debout, Haltères assis) · Élévations latérales (Haltères, Poulie) · Oiseau (Haltères, Machine) |
| Tirage | Soulevé de terre (Classique, Sumo, Déficit) · Tractions (Pronation, Supination, Lestées) · Tirage vertical (Prise large, Prise serrée) · Rowing barre (Pronation, Supination) · Rowing haltère · Rowing poulie basse · Tirage horizontal machine · Pull-over poulie · Shrug (Barre, Haltères) · Face pull · Good morning · Extensions lombaires |
| Bras | Curl barre (Barre droite, Barre EZ) · Curl haltères · Curl marteau · Curl incliné · Curl pupitre · Curl poulie · Extension triceps poulie (Corde, Barre) · Barre au front · Extension nuque haltère · Dips banc · Curl poignets |
| Abdos | Crunch poulie · Relevé de jambes suspendu · Gainage (Planche, Latéral) · Roue abdominale · Crunch · Rotation poulie (Pallof) |

## 8. Accessibilité

- Chaque écran : un seul titre (annoncé au changement d'étape), focus placé sur le titre.
- Barre de progression : `role="progressbar"` + « Étape 3 sur 5 ».
- Choix (blocs A/B, pile d'énergie, durée) : groupes de boutons radio ; cases d'exercices : `role="checkbox"`.
- Zones de toucher ≥ 44 px (lignes d'exercice : 60 px, bouton principal : 56 px).
- Contrastes AA (texte secondaire `#a8a29e` ≈ 7,9:1 sur noir). Le citron n'est jamais la seule indication : coche, texte « Cible : … », valeur « 8/10 ».
- Respecte l'échelle de texte de l'app (100 / 110 / 120 %) : les écrans défilent si besoin, le bouton reste visible.

## 9. Cas limites

- **Hors ligne** à l'écran 4 ou 5 : on continue ; cycle et exercices sont enregistrés dès que le réseau revient, sinon message « Pas de réseau : on les ajoutera dès ton retour en ligne ». (À confirmer : aujourd'hui ces écritures sont en ligne seulement.)
- **Échec d'ajout** d'un exercice : on n'ajoute pas les autres à moitié ; message clair + « Réessayer ».
- **Deux appareils** : le tutoriel peut s'afficher sur le second si le compte est encore vide ; dès qu'un exercice existe, il ne s'affiche plus.
- **Retour Android** à l'écran 0 : quitte l'app comme d'habitude (pas de piège).

## 10. Comment saura-t-on que c'est réussi

- Un athlète test passe le tutoriel sans aide en moins de 3 minutes.
- Après le tutoriel, il crée ses séances A et B sans demander comment.
- En séance, il comprend « Cible : prise de données à 5 reps » sans explication.

## 11. Questions ouvertes

1. « Revoir le tutoriel » : seulement les écrans de méthode (0–3), ou tout (et réenregistrer cycle et exercices) ?
2. La ligne de rappel sur l'accueil (« Crée tes séances A et B ») : oui ?
3. Faut-il un écran « séance A et B » guidé dans le tutoriel (choisir quels exercices vont en A et en B) ? Plus long (+1 minute) mais l'athlète finit prêt à s'entraîner.
4. La liste d'exercices du §7 : à corriger, compléter, renommer.

## 12. Idées pour plus tard

- **Widget Android « Séance du jour »** avec un bouton Démarrer (intéressé, pas maintenant).
- Écartées pour l'instant (24/12/2026) : minuteur de repos, écran toujours allumé, calcul des disques, échauffement proposé, séances A/B pré-remplies, aide contextuelle en première séance, « la prochaine fois : … », régularité par semaine.
- Fait : **moment record** (vibration + animation de la pastille quand une série bat un record).
