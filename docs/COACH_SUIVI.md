# Partie coach — suivi et reprise

Note de reprise (18/12/2026) pour continuer la conception sur une autre session. Les choix détaillés sont dans [`COACH_BESOINS.md`](COACH_BESOINS.md) (cases cochées par Ruddy). Étape en cours : **brainstorming / conception**, aucun code écrit. Prochaine étape : lever les points ouverts ci-dessous, puis écrire la conception de la première version dans `docs/superpowers/specs/`.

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
