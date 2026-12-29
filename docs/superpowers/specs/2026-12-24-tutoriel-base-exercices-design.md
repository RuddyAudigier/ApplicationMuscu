# Tutoriel de premier lancement et base d'exercices — conception

Date : 24/12/2026 · Branche : `base-exercices` (partie de `rewrite`) · Statut : à valider par Ruddy

Analyse design et UX détaillée : [`docs/TUTORIEL_UX.md`](../../TUTORIEL_UX.md). Maquette cliquable : https://claude.ai/artifact/5rdMpqSNohFYgvtzNh9wb1

## 1. Intention

Un athlète qui ouvre MyMuscle pour la première fois ne sait pas ce qui rend la méthode différente et doit tout créer à la main (exercices, variantes, muscles). On veut qu'en ~2 minutes il **comprenne** (cycles A/B, cible choisie avant la série, prise de données, forme du jour), **soit prêt** (cycle réglé, exercices ajoutés depuis une base) et **sache comment créer ses séances A et B**.

Le tutoriel remplace la carte « Bien démarrer » de l'accueil (`src/features/home/GettingStarted.tsx`).

## 2. Objectifs, non-objectifs, anti-objectifs

- **Objectifs** : tutoriel plein écran au premier lancement ; base d'environ 60 exercices cochables (tutoriel + page Exercices) ; « Revoir le tutoriel » dans les Réglages ; rappel sur l'accueil tant qu'aucune séance n'existe.
- **Non-objectifs** : créer les séances A/B dans le tutoriel (il **explique** comment faire, sans les construire) ; base d'exercices partagée entre comptes ; images ou vidéos d'exercices ; widget Android (plus tard).
- **Anti-objectifs** (échec même si ça marche) : jargon non expliqué (cycle, PR, reps, prise de données) ; tutoriel qui revient sans cesse ; écran bloquant ; doublons d'exercices ; exercices ajoutés à moitié sans le dire.

## 3. Décisions de Ruddy (24/12/2026)

1. « Revoir le tutoriel » remontre **tout** le parcours ; le bouton est dans les **Réglages**.
2. Rappel sur l'accueil **s'il n'y a aucune séance**.
3. Le tutoriel **explique comment créer une séance** (un écran dédié), sans la créer.
4. La liste d'exercices de `TUTORIEL_UX.md` §7 est validée telle quelle.
5. Premier écran sans jargon : « Progresse à chaque séance » (barres qui montent, aucun chiffre) + « En 2 minutes » (3 étapes et leur durée).
6. Moment record (vibration + pastille animée) : déjà fait (commit `10a80bc`).

## 4. Approches envisagées

| Approche | Pour | Contre |
| --- | --- | --- |
| **A. Base copiée dans le compte, liste écrite dans le code (choisie)** | Simple ; hors ligne ; chaque athlète personnalise ; aucune migration Supabase ; mode démo identique | Deux athlètes peuvent renommer différemment le même exercice |
| B. Table Supabase commune référencée par tous les comptes | Noms identiques partout (utile pour le coach plus tard) | Exercices non modifiables ou logique de surcharge ; migration ; RLS ; ne marche pas en démo sans travail en plus |
| C. Base téléchargée d'un fichier JSON distant | Mise à jour sans republier l'APK | Hébergement, cache, hors ligne : complexité pour un besoin rare |

Pour le tutoriel lui-même : **route plein écran `/bienvenue`** (sans barre du bas, sous `RequireAuth`) plutôt qu'une surcouche sur l'accueil : URL propre pour « Revoir le tutoriel », retour Android naturel, aucun conflit avec les écrans existants.

## 5. Parcours (8 écrans)

Barre de progression en 6 segments (écrans 1 à 6), cachée sur l'accueil (0) et la fin (7). « Passer » visible des écrans 0 à 5. Bouton principal en bas, pleine largeur.

| # | Écran | Contenu et interaction | Enregistre |
| --- | --- | --- | --- |
| 0 | Progresse à chaque séance | Barres qui montent ; « En 2 minutes : comprendre la méthode · régler ton cycle · choisir tes exercices » | — |
| 1 | Deux programmes qui alternent | Présente « cycle A / cycle B » ; toucher A ou B change la séance d'exemple | — |
| 2 | Avant chaque série, choisis quoi battre | Tableau de 5 lignes (une « à conquérir ») ; toucher une ligne affiche exactement les textes de la séance : « Cible : battre 6 × 92,5 kg » / « Cible : prise de données à 5 reps », avec l'explication de PR et de prise de données | — |
| 3 | Écoute ta forme du jour | Pile d'énergie 1–10 à toucher ; « tu fais selon ta forme » ; résumé de séance pour le coach | — |
| 4 | Combien de temps par cycle ? | 1 à 4 semaines (2 par défaut), cycle de départ A/B ; aperçu en dates | `cycle_state` |
| 5 | Coche ceux que tu fais | Base d'exercices : recherche, filtres par famille, « Les 6 classiques en un toucher », cases ; bouton « Ajouter N exercices » ou « Je les ajouterai plus tard » | exercices + variantes |
| 6 | **Crée tes séances A et B** (nouveau) | Explication illustrée du chemin réel : Programme › onglet du cycle › « Ajouter une séance » › nom, exercices dans l'ordre, séries prévues. Pas de saisie. | — |
| 7 | C'est prêt / Pas de souci | Récap coché selon ce qui est fait ; « Aller au Programme » (principal) ; « Aller à l'accueil » | marque le tutoriel comme vu |

Textes : ceux de la maquette, 8 écrans (sans jargon non expliqué), à reprendre tels quels. L'accueil annonce 4 étapes (méthode 1 min, cycle 20 s, exercices 30 s, séances 10 s). Écran 6 : bouton « Compris ». Écran 7 : « Aller au Programme » (principal) et « Aller à l'accueil ».

## 6. Quand le tutoriel s'affiche

- **Automatiquement** : à l'arrivée sur l'accueil d'un compte qui n'a **aucun exercice et aucune séance**, si le tutoriel n'est pas marqué « vu » pour ce compte sur cet appareil → redirection vers `/bienvenue`.
- **Vu** = fini ou passé. Clé locale par compte, ajoutée aux clés purgées à la déconnexion (`USER_KEYS`, `src/features/auth/userData.ts`) : après une reconnexion sur un compte toujours vide, le tutoriel revient (voulu).
- **Reprise** : l'étape courante est gardée localement ; une app fermée au milieu reprend à cette étape.
- **Revoir le tutoriel** : Réglages › Aide et données › « Revoir le tutoriel » → `/bienvenue` depuis l'écran 0. Tout le parcours ; l'écran 4 part du cycle actuel ; l'écran 5 grise les exercices déjà présents (« Déjà ajouté »).
- **Écran 4 quand un cycle existe déjà** (choix de Claude) : rien n'est enregistré si rien ne change ; durée seule changée → date de début gardée (comme `setCycleLength`) ; cycle de départ changé → repart d'aujourd'hui (comme `switchCycle`). L'aperçu suit la même règle.
- **Mode démo** (choix de Claude, revu au code) : la démo garde ses données d'exemple (`src/data/mock/seed.ts`, tests existants) et suit la même règle « compte vide » : le tutoriel ne s'y lance pas tout seul ; on le voit par Réglages › Revoir le tutoriel. Un lancement d'office en démo aurait cassé les tests existants de l'accueil.
- **Reprise** : l'accueil rouvre aussi le tutoriel s'il a été commencé puis interrompu, même si le compte n'est plus vide.

## 7. Base d'exercices

- Fichier `src/domain/exerciseCatalog.ts` : liste figée (§7 de `TUTORIEL_UX.md`), chaque entrée = identifiant stable, nom, famille (Jambes, Poussée, Tirage, Bras, Abdos), muscles pris dans `MUSCLE_CATALOG`, 1 à 3 variantes (« Classique » en premier quand la liste n'en nomme pas).
- **Ajout = copie** : chaque exercice coché est créé comme un exercice normal du compte (même chemin que « Créer un exercice »), entièrement modifiable ensuite.
- **Pas de doublon** : un exercice dont le nom existe déjà dans le compte (casse et accents ignorés, `normalizeSearch`) est grisé « Déjà ajouté » et non cochable.
- **Composant partagé** `CatalogPicker` (recherche, filtres, pack des 6 classiques, cases) utilisé par l'écran 5 et par le panneau de la page Exercices.
- **Page Exercices** : bouton « Ajouter exo base » à côté de « Créer » → panneau du bas (`Sheet`) avec `CatalogPicker` → « Ajouter N exercices » → message « N exercices ajoutés ».

## 8. Enregistrement et erreurs

- Écritures en ligne seulement (comme aujourd'hui pour cycle et exercices).
- **Hors ligne** sur l'écran 4 ou 5 : message « Pas de réseau : réessaie ou fais-le plus tard » avec « Réessayer » ; « Continuer sans enregistrer » reste possible (le récap le montre non fait).
- **Ajout de plusieurs exercices** : un par un ; en cas d'échec, on s'arrête, on dit combien ont été ajoutés (« 3 sur 6 ajoutés ») et « Réessayer » n'ajoute que les manquants (les ajoutés sont désormais « Déjà ajouté »).
- Après ajout, les requêtes exercices sont invalidées (la page Exercices et la séance les voient tout de suite).

## 9. Accueil

- La carte « Bien démarrer » est supprimée (composant, styles et clé locale `mymuscle_getting_started_hidden_v1`).
- **Rappel** : tant que le compte n'a **aucune séance**, la carte existante de l'accueil « Aucune séance — Crée les séances de tes cycles A et B pour commencer » avec « Créer mon programme » joue ce rôle (pas de deuxième ligne). Elle disparaît dès la première séance.

## 10. Design

- Noir et citron (`src/ui/tokens.css`), Space Grotesk pour les titres, Inter pour le texte ; citron réservé à la cible, à la sélection et à l'action principale.
- Entrée de chaque écran : montée + fondu 260 ms ; halo sur les lignes de l'écran 2 tant qu'aucune n'est touchée ; tout coupé avec « Réduire les animations ».
- Accessibilité : titre de chaque écran focalisé au changement d'étape ; `progressbar` « Étape N sur 6 » ; groupes radio (A/B, énergie, durée, cycle de départ) ; `role="checkbox"` sur les exercices ; cibles ≥ 44 px ; échelle de texte 100/110/120 % respectée (les écrans défilent, le bouton reste visible) ; retour Android = étape précédente (écran 0 : comportement habituel).

## 11. Vérification

Pas de nouveaux tests (règle du projet) : lint, types, build, tests existants. Les tests existants de l'accueil qui ciblent « Bien démarrer » sont adaptés au rappel. Essai manuel en mode démo : compte neuf → tutoriel complet ; « Passer » ; reprise après fermeture ; « Revoir le tutoriel » ; « Ajouter exo base » avec doublons.

## 12. Laissé au constructeur

Découpage des composants, noms internes, forme exacte du type du catalogue, illustration de l'écran 6 (dessin en composants, pas d'image), emplacement exact du bouton « Ajouter exo base ».
