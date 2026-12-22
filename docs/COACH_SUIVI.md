# Partie coach — suivi et reprise

Note de reprise. Les choix détaillés sont dans [`COACH_BESOINS.md`](COACH_BESOINS.md) (cases cochées par Ruddy). Les demandes reportées sont dans [`FONCTIONNALITES_FUTURES.md`](FONCTIONNALITES_FUTURES.md).

## État (18/12/2026) : première version codée

À installer côté Supabase : jouer `scripts/sql/2026-12-19_coach.sql` (après les scripts du 18/12). Sans lui, l'app fonctionne comme avant et la partie coach affiche « pas encore installée ».

Ce qui est fait :

- **Rôle** : Réglages > Coach > « Je suis coach » (métadonnée du compte), ou depuis l'espace coach.
- **Invitations** : par l'e-mail du compte (fonctions SQL `coach_invite`, `coach_cancel_invite`, `coach_respond`, `coach_end_link`, `coach_links_mine`). 8 en attente max, expiration 14 jours, même réponse que le compte existe ou non. Une invitation vers un e-mail sans compte attend son inscription (gratuit, pas d'écran dédié).
- **Côté athlète** : carte « Invitation d'un coach » sur l'Accueil (relue à chaque ouverture) → écran `/coach/invitation/:id` qui détaille ce que le coach verra et pourra faire, case de consentement explicite (données de santé), Accepter / Refuser. Réglages > Coach : coach actuel, date de l'accord, « Mettre fin et retirer mon accord ».
- **Onglet Coach** `/coach` (6e onglet de la barre du bas, affiché seulement pour un compte coach) : une carte par athlète (le plus en attente en tête) avec ses séances à commenter (14 derniers jours, plus anciennes d'abord, coche « vue », « Tout vu »), cycle et semaine, dernière séance, PR du bloc, séances manquées d'après la semaine type, fin de bloc / bilan prêt, raccourcis ; invitation et invitations en attente (annuler). Compte rendu : « Vue · séance suivante » enchaîne les séances à commenter.
- **Espace d'un athlète** `/coach/athletes/:id` : bandeau citron « Espace de … · coach », fiche (résumé, séances manquées, à commenter, calendrier, notes privées, fin du lien), et les écrans existants **en lecture seule** : compte rendu (PDF et image récap générables), bilan du bloc, records 1–30, sommeil et bilan sommeil. Programme **modifiable** (séances : créer, modifier, supprimer) ; échauffement, supersets, semaine type, cycle restent à l'athlète.
- **Fin du lien** (des deux côtés) : accès coupé aussitôt (RLS), notes privées et marques « vu » du coach effacées ; les modifications de programme restent.
- **RGPD** : politique de confidentialité mise à jour (bloc « Partage avec un coach »), consentement daté (`consent_at`), suppression de compte étendue aux liens, notes et marques.
- **Démo** : équipe de 10 athlètes fictifs (`src/data/mock/demoRoster.ts`), chacun avec sa base locale (6 semaines, 3 à 4 séances par semaine, journal, sommeil, profils variés), 2 invitations en attente, notes et séances déjà vues : bouton « Charger l'équipe de démo » dans l'onglet Coach ; « Démo : recevoir une invitation » dans Réglages > Coach.

Choix techniques :

- **Sécurité** : politiques RLS `coach_read` (lecture de toutes les tables de l'athlète si `is_coach_of(user_id)`) et `coach_insert/update/delete` sur les seules tables du programme (+ renommage des séries). Le journal n'est jamais écrit par le coach : il est réécrit en entier par l'athlète.
- **Pas de mélange** : chaque requête de l'app est désormais filtrée sur son propriétaire (`src/data/supabase/scope.ts` : `user_id = compte connecté`, ou `= athlète` dans son espace). Cela remplace les fonctions `coach_athlete_*` envisagées : les écrans et dépôts existants sont réutilisés tels quels.
- **Écrans réutilisés** : `AthleteProvider` monte un backend filtré sur l'athlète (écritures hors programme refusées, `src/data/shared/coachView.ts`), un cache TanStack séparé et un contexte `useViewer()` qui passe les écrans en lecture seule ; `useAppPath()` garde les liens dans l'espace de l'athlète.
- **Points ouverts tranchés** : le coach modifie le programme dès la première version (A1), appliqué tout de suite (« le dernier qui enregistre gagne », dit à l'athlète à l'acceptation) ; « Séances à commenter » = simple marqueur « vu » tant que les retours écrits n'existent pas ; B8 « retours gardés hors ligne » sans objet tant qu'il n'y a pas de retours.
- **Limite connue** : le tableau de bord charge toutes les séries de chaque athlète (suffisant pour 15 à 30 athlètes ; à paginer au-delà).

---

Historique de conception ci-dessous.

## Ajouts du 20/12/2026 : bilan de la semaine et retours écrits

- **Bilan de la semaine** (questions reprises du formulaire Google du coach) : table `weekly_checkins` (une ligne par athlète et par semaine, réponses en jsonb), lue par le coach pendant le lien. Rempli à partir du vendredi pour la semaine en cours, jusqu'au mardi pour la précédente. Le coach le voit dès l'envoi (marqueur « vu » `bilan|<lundi>` dans `coach_seen`).
- **Retours écrits par séance** (pas par exercice) : table `coach_feedback`, écrite par le coach pendant le lien, lue par l'athlète et gardée après la fin. Le marqueur « vu » reste pour « rien à dire ».
- **Lisibilité côté coach** : les séances à commenter affichent « Séance · date », le nom de la séance et ses exercices ; démo avec des noms de séance clairs (« Pectoraux · épaules A », « Haut du corps A », « Jambes · force »…).
- **22/12** : maquette validée par Ruddy puis appliquée ; suivi du sommeil et de la nutrition facultatifs ; captures nutrition jour par jour (`scripts/sql/2026-12-22_nutrition.sql`, à jouer après le script du 20/12, testé sur PostgreSQL 16) ; variante affichée pour chaque série du compte rendu.
- Script : `scripts/sql/2026-12-20_bilans_retours.sql` (testé sur PostgreSQL 16 : droits, fin de lien, suppression de compte).

## Décisions de Ruddy (première version)

- **Programme** : l'athlète **et** le coach peuvent le modifier. Le coach ne fixe **pas** les cibles de PR (futur).
- **Même compte** coach et athlète. Ne pas surcharger la navigation : analyser où ranger l'espace coach (la barre du bas a déjà 5 onglets).
- **Invitation** : par e-mail du compte, visible **dans l'app** à l'ouverture (carte Accueil). Pas d'invitation d'un e-mail sans compte. Anti-abus : 8 invitations en attente max, expiration 14 jours. Accepter, refuser, annuler, mettre fin des deux côtés.
- **Ce que voit le coach** : tout, journal et sommeil compris, dès l'acceptation — **en respectant le RGPD** (consentement explicite et séparé pour les données de santé, retrait possible, politique de confidentialité mise à jour).
- **Remarques du coach** : l'athlète continue de les recopier pour l'instant.
- **Retours sur séance, vidéos, vocaux** : plus tard (les retours sont surtout des vocaux WhatsApp).
- **Notifications** : aucune au début ; badges et cartes dans l'app.
- **Fin de relation** : accès coupé immédiatement, les retours restent chez l'athlète.
- **Écrans** : écrans existants réutilisés en lecture seule + tableau de bord dédié.
- **Volume** : peu de coachs au début ; viser 15 à 30 athlètes par coach.
- **Tableau de bord** : liste des athlètes (cycle, dernière séance, PR du bloc), séances à commenter, séances manquées, fin de bloc / bilan prêt.
- **Lecture** : compte rendu, calendrier, PDF et image récap côté coach, records 1–30, bilan du bloc, sommeil et siestes.
- **Coach** : notes privées sur un athlète.

## Points ouverts à trancher avec Ruddy

1. **Le coach modifie le programme dès la première version ?** A1 dit « les deux », mais la ligne B5 « le coach modifie directement » n'est pas cochée.
2. **Changement du coach appliqué tout de suite ou à valider par l'athlète ?** Recommandation : tout de suite, avec bandeau « Ton coach a modifié cette séance » et historique.
3. **« Séances à commenter » sans retours écrits** : B2 est coché mais les retours (B4) sont pour plus tard. Simple marqueur « vu » ? Idem B8 « retours gardés hors ligne » coché.
4. **Navigation** : où placer l'espace coach sans surcharger l'app.

## Fonctionnalités futures (demandées, hors première version)

- Le coach fixe les cibles de PR de la prochaine séance.
- Code d'invitation donné par le coach (WhatsApp), saisi par l'athlète.
- Retours écrits sur séance / exercice / série, réactions, modèles.
- Vidéos filmées dans l'app (480p, sans son, 90 s, effacement auto) ; commentaires horodatés.
- Vocaux dans l'app.
- Notifications push (Firebase).
- Alertes énergie basse, douleur, stagnation, sommeil.
- Remarques du coach écrites par le coach (table à part du journal).

## Résumé des analyses techniques (sous-agents, 18/12/2026)

- **Lecture des données d'un athlète** : les repos ne filtrent pas sur `user_id`, tout repose sur la RLS `own_rows`. Ne **pas** ajouter de politique « coach lit » sur les tables métier (mélange avec les données du coach, `.single()` qui casse). Passer par des RPC `security definer` (`coach_athlete_*`) qui vérifient le lien actif ; clés react-query `['athlete', id, …]` ; réutiliser `reportFromHistory`, `blockReview`, records.
- **Écriture du programme par le coach** : seules les performances passent par la file hors ligne ; programme = écritures en ligne ligne par ligne → « dernier qui écrit gagne ». Jamais d'écriture coach dans le jsonb `journal` (réécrit en entier par l'athlète).
- **Tables** : `coach_links` (coach_id, athlete_id, invited_email, status pending/active/refused/ended/cancelled/expired, dates, scope), index unique partiel `where status = 'active'` sur `athlete_id`. RPC `invite_athlete` (réponse identique que le compte existe ou non : pas d'énumération), `respond_invite`, `end_link`. Ajouter les nouvelles tables à `delete_my_account` (FK `user_id` sans cascade).
- **Profils** : pas de table `profiles` ; nom et e-mail seulement dans `auth.users` → RPC pour les afficher.
- **Mode démo** : base locale unique partagée par tous les comptes démo → prévoir un faux athlète.
- **Vidéo (futur)** : Supabase gratuit = 1 Go, 50 Mo/fichier, ~5 Go de trafic/mois. Caméra native trop lourde (60–150 Mo / 30 s) → `getUserMedia` + `MediaRecorder` 480p ~0,9 Mbps sans audio (~4 Mo / 40 s). Supprimer via l'API Storage, pas en SQL. Au-delà de ~15 athlètes : Cloudflare R2.
- **Push (futur)** : FCM + `@capacitor/push-notifications` + Edge Function + table des jetons, 1 à 3 jours. Gmail SMTP partagé avec les codes de connexion (~500/jour).
