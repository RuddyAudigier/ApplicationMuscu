# Sommeil, remarques du coach par variante, reps = ligne du tableau — design

Date : 2026-12-01. Branche `rewrite`.

## Intention

L'utilisateur suit la méthode fontesque et veut PR à chaque séance. L'app couvre l'entraînement ; il veut y ajouter le **sommeil** (l'alimentation, il l'envoie lui-même au coach : hors périmètre). Tout doit rester rapide à utiliser au téléphone, comme les derniers changements (énergie 1–10, image récap, réglages par variante).

Trois chantiers indépendants :

1. **Reps = ligne du tableau des records.**
2. **Remarques du coach : une générale + une par variante**, fusionnées en un seul bloc en séance.
3. **Partie sommeil** : saisie des nuits, oubli signalé, analyse de régularité, consignes du coach, bilan tous les 2 blocs (A + B), envoi au coach en image ou en texte.

## Non-objectifs

- Alimentation, Cronometer : rien.
- Lecture automatique d'une montre / Health Connect : rien.
- Sommeil dans le récap de séance, le PDF de séance ou le bilan du bloc : non (bilan sommeil à part).
- Lien sommeil ↔ PR, « Terminer et envoyer », photo du réglage, retour du coach par séance, puces de ressentis : refusés.
- Remarque personnelle par nuit : non (les « remarques sommeil » sont les **consignes du coach**).

## Approches (stockage des nuits)

- **A. Dans le journal (retenue).** Nouveau champ `sleep` du singleton `journal` (jsonb), comme `setups`. Pas de migration SQL, hors ligne et synchro déjà en place (`useJournalSync`). ~365 entrées/an, quelques dizaines d'octets chacune.
- **B. Table Supabase `sleep_nights`.** Plus propre à très grande échelle, mais migration SQL manuelle et mécanique hors ligne à refaire. Écartée : deux fois plus de code pour le même résultat.

Choix de l'utilisateur : **A**, avec un nettoyage automatique (voir 3.1).

---

## 1. Reps = toucher la ligne du tableau

Aujourd'hui (`WorkoutScreen.tsx` ~l. 677) : changer les reps envoie `setField` puis `retarget` (cible seule). Toucher une ligne de « Mes records » envoie `setTarget` : reps + cible + **charge du record** (+ variante de la ligne).

Nouveau comportement : saisir des reps (clavier ou − / +) fait **exactement** ce que fait toucher la ligne correspondante du tableau, pour la variante en cours :
- record à ce nombre de reps → cible = record, **charge = poids du record** (écrase la charge saisie, comme le toucher de ligne) ;
- ligne « à conquérir » ou reps vides / invalides → cible vide, **charge inchangée**.

**Anti-rafale** : les reps s'affichent tout de suite, mais la cible et la charge ne sont appliquées qu'après **300 ms sans nouvelle modification des reps** de cette série (taper vite sur + ou partout = seule la dernière valeur compte). Le délai en attente est annulé si la série est validée, si l'exercice ou la série change, si l'écran est quitté, ou si une ligne du tableau est touchée entre-temps. Une série validée n'est jamais modifiée par un délai en retard.

Implémentation : réutiliser `targetForReps` puis l'action `setTarget` (même chemin que le tableau), au lieu de `retarget`. `retarget` devient inutile s'il n'a plus d'appelant (knip).

## 2. Remarques du coach : générale + par variante

- **Fiche exercice** : le champ actuel « Remarques du coach » devient « Remarques du coach — général » (même stockage `coach_notes`, inchangé). Ajout d'un champ par variante « Remarques du coach — {variante} », dans la même section, enregistré à la sortie du champ (même logique que `SetupNotesSection`).
- **Stockage des remarques par variante** : journal, `coachVariantNotes: Record<exerciseId, Record<variantKey, string>>`, clé `variantKeyOf(v)` (comme `setups`). Texte vide = entrée supprimée. Relecture zod tolérante (`.catch({})`), Supabase : rangé dans la colonne jsonb `warmups` à côté de `setups` (pas de migration).
- **Séance** : un **seul bloc** « Coach : … » à l'endroit actuel (`WorkoutScreen.tsx` ~l. 541) : remarque générale, puis remarque de la variante en cours, séparées par un saut de ligne. Changer de variante met à jour le bloc. Aucune des deux → pas de bloc. Le réglage reste séparé.

## 3. Sommeil

### 3.1 Données

`Journal.sleep: Record<IsoDate, { bed: 'HH:MM'; wake: 'HH:MM' }>`, clé = **date du réveil** (« nuit du 29 au 30 » = clé `30`).

- Coucher après le lever en heure (23:30 → 07:00) : coucher la veille. Sinon (00:40 → 07:30) : même jour que le réveil.
- Durée = lever − coucher, en minutes. Refus si durée < 1 h ou > 16 h (« Vérifie les heures : nuit de X h Y »).
- Une nuit par date ; ressaisir une date existante remplace la nuit.
- Supabase : dans la colonne jsonb `warmups` (`warmups.sleep`), comme `setups`.
- **Nettoyage** : à chaque enregistrement, les nuits de plus de **2 ans** sont supprimées (le bilan le plus ancien consultable remonte à ~6 mois).

**Siestes** : `Journal.naps: Record<IsoDate, { start: 'HH:MM'; end: 'HH:MM' }[]>`, clé = jour de la sieste, plusieurs par jour possibles, triées par début. Fin après le début le même jour ; durée 5 min à 4 h, sinon refus (« Vérifie les heures : sieste de X min »). Même nettoyage à 2 ans.

### 3.2 Saisie (accueil)

- Carte **« Ta nuit »** sur l'accueil, sous la séance du jour, tant que la nuit d'aujourd'hui n'est pas saisie : date (défaut aujourd'hui = date du réveil, modifiable, pas dans le futur), heure de coucher, heure de lever, durée calculée en direct (« 7 h 25 »), bouton **Enregistrer**.
- Heures préremplies : médiane des 7 dernières nuits saisies, sinon 23:00 / 07:00.
- Nuit d'aujourd'hui saisie → la carte se réduit à une ligne « Nuit : 7 h 25 · Modifier ».
- **Oubli** : petite pastille sur l'accueil « 1 nuit non remplie » / « N nuits non remplies » pour les 7 derniers jours (hors aujourd'hui), **seulement après la première nuit saisie**. Toucher → la carte s'ouvre sur la plus récente date manquante.
- Bouton **« + Sieste »** sur la carte (et sur l'écran Sommeil) : date (défaut aujourd'hui, modifiable), début, fin, durée en direct, Enregistrer. Les siestes ne sont jamais signalées comme oubliées.
- Modifier une nuit passée : depuis l'écran Sommeil (liste des nuits → toucher une nuit → même formulaire, date modifiable ; changer la date déplace la nuit). Supprimer possible.

### 3.3 Écran Sommeil (`/sommeil`)

Accès : carte de l'accueil (lien « Mon sommeil ») et carte bilan.

- **Consignes du coach** : texte `general_advice.sleep` (existant, jamais affiché jusqu'ici), modifiable dans un champ « Consignes du coach — sommeil » (enregistrement en ligne, comme aujourd'hui pour `advice`).
- **7 derniers jours** : durée moyenne, heure moyenne de coucher et de lever.
- **Graphique** : une barre horizontale par nuit (14 dernières nuits) sur un axe 20 h → 12 h, ligne verticale aux heures moyennes ; nuits manquantes en pointillé. Couleur citron ≥ 7 h, neutre 6–7 h, orange < 6 h.
- Siestes : sur le graphique, mention « + 35 min » au bout de la barre de la nuit du jour ; dans les tuiles, sommeil total moyen (nuit + siestes).
- **Liste des nuits et siestes** (récentes d'abord, siestes sous la nuit du même jour), modifiables et supprimables.

### 3.4 Analyse (domaine pur, `src/domain/sleep.ts`)

Sur une période donnée :
- nuits saisies / nuits de la période ;
- durée moyenne, plus courte, plus longue ; nombre de nuits < 7 h ;
- heure moyenne de coucher et de lever, **régularité** = écart-type en minutes (« coucher 23 h 10 ± 25 min »), calculée autour de minuit (heures de coucher décalées pour que 23:30 et 00:30 soient à 1 h d'écart) ;
- **décalage semaine / week-end** : écart entre l'heure moyenne de lever des nuits de vendredi→samedi et samedi→dimanche et celle des autres nuits (« lever +1 h 20 le week-end ») ;
- **siestes** : nombre, durée moyenne, jours avec sieste ; **sommeil total moyen par jour** = nuit + siestes du jour (sur les jours avec nuit saisie). La régularité ne porte que sur les nuits ;
- verdict de régularité : « Régulier » (écart-type ≤ 30 min sur coucher et lever), « Assez régulier » (≤ 60), « Irrégulier » (> 60).

### 3.5 Bilan sommeil tous les 2 blocs

- **Période** = un bloc A + le bloc B qui suit (reconstitués comme `recentBlocks`). Écran `/sommeil/bilan`, période terminée la plus récente par défaut, sélecteur des **3 dernières périodes** + période en cours.
- **Accueil** : carte « Bilan sommeil A + B prêt » mise en avant les **3 premiers jours** de chaque retour en A (le bilan de la période qui vient de finir).
- Contenu : dates, l'analyse 3.4 sur la période, comparaison avec la période précédente (« durée 7 h 05 → 7 h 30 »), consignes du coach, graphique des nuits de la période.
- **Envoi au coach** :
  - **Image** (PNG 1080 px, noir & citron, même style que le récap de séance) : en-tête période, tuiles (durée moyenne, régularité, nuits < 7 h), barres des nuits, chiffres coucher/lever, consignes.
  - **Texte** : bouton « Copier / partager en texte », résumé lisible dans WhatsApp, ex. :
    ```
    Sommeil A + B (17 nov. → 30 nov.) · 13/14 nuits
    Durée moyenne 7 h 12 (6 h 05 → 8 h 30) · 3 nuits < 7 h
    Coucher 23 h 10 ± 25 min · Lever 6 h 50 ± 20 min · Régulier
    Week-end : lever +1 h 05
    Siestes : 4 · 35 min en moyenne · total moyen 7 h 22 / jour
    ```
  - L'image porte aussi la ligne siestes (nombre, durée moyenne, total moyen par jour).

## Contraintes

- Français partout, libellés exacts ci-dessus. Design noir & citron, jetons `src/ui/tokens.css` (`--color-alert` pour l'orange).
- Hors ligne : nuits et remarques par variante passent par le journal (`useJournalSync`) ; les consignes du coach restent en ligne seulement (comportement actuel de `advice`).
- Accessibilité comme le reste (labels, `aria-pressed`, cibles 44 px).
- Données existantes relues sans perte (champs nouveaux absents → valeurs vides).
- `npm run check` et `npm run build` verts ; tests unitaires pour `sleep.ts`, la relecture du journal, l'anti-rafale des reps, le bloc coach fusionné.

## Laissé au builder

- Découpage des composants, CSS, emplacement exact des cartes sur l'accueil.
- Factorisation du dessin canvas entre récap de séance et bilan sommeil.
- Choix du sélecteur d'heure (`<input type="time">` recommandé : roue native sur Android).
