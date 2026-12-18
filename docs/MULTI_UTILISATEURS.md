# Ouvrir MyMuscle à d'autres athlètes — todo-list

Objectif : que d'autres athlètes (pas encore de coachs) créent leur compte et utilisent l'application, chacun avec ses propres données, sans jamais voir celles des autres.

Légende : `[x]` fait, `[ ]` à faire. Les étapes 2 et 3 sont **dans l'ordre**.

---

## 1. Fait dans l'application

- [x] Pages **Connexion**, **Créer un compte**, **Mot de passe oublié**, **Nouveau mot de passe** (`src/features/auth/`).
- [x] Toutes les pages de l'app demandent d'être connecté ; la page demandée est rouverte après la connexion.
- [x] Données **par compte** : conseils, cycle, planning et journal ne sont plus une ligne commune (`id = 1`) mais une ligne par utilisateur (`user_id`).
- [x] **Déconnexion** (Réglages, carte du compte) : efface du téléphone la séance en cours, le dernier compte rendu, la file d'envoi et l'adresse Google Sheets du compte. Avertit si des séries attendent encore l'envoi.
- [x] **Changer le mot de passe** depuis Réglages.
- [x] **Codes à 6 chiffres** au lieu des liens (confirmation d'inscription, mot de passe oublié), avec « Renvoyer le code » : aucun hébergement web nécessaire.
- [x] Réglages regroupés (Entraînement, Records, Cet appareil, Aide et données) : Google Sheets, import, durée et report du cycle y sont rangés.
- [x] **Guide** visuel public (`/docs`), accessible avant inscription.
- [x] Mode démo : compte `demo@mymuscle.app` / `demo1234`, inscription locale possible.
- [x] Script SQL `scripts/sql/2026-12-18_multi_utilisateurs.sql` (colonne `user_id`, RLS par compte).

## 2. À faire une fois dans Supabase (toi)

- [ ] **Authentication > Providers > Email** : activé, **Confirm email** activé, **Email OTP Length** = 6.
- [x] **Authentication > Email Templates** : remplacer les deux modèles ci-dessous (le lien devient un code). Sans ça, les e-mails contiennent un lien inutilisable et pas de code.
- [x] **Créer ton compte** (page Créer un compte, ou Authentication > Users > Add user avec « Auto Confirm »).
- [x] Dans `2026-12-18_multi_utilisateurs.sql`, remplacer `ton.email@exemple.com` par ton e-mail, puis l'exécuter dans **SQL Editor**. Tes données existantes sont rattachées à ton compte.
- [x] Vérifier : connecté, tout s'affiche ; la clé anon seule ne lit plus rien.
- [ ] Vérifier qu'un **second compte de test** voit une app vide.
- [ ] **E-mails** : le service d'e-mail intégré de Supabase est limité à quelques messages par heure. Configurer un SMTP (Brevo, Resend…) dans **Authentication > SMTP Settings** avant d'inviter du monde.
- [ ] Plan Supabase : le plan gratuit met le projet en pause après une semaine sans activité. Prévoir le plan payant si des athlètes en dépendent.

### Modèles d'e-mail (Authentication > Emails > Templates)

Modèles noir et citron prêts à coller (HTML compatible Gmail / Outlook, styles en ligne, sans image externe) :

| Modèle Supabase | Objet | Corps (Message body) |
| --- | --- | --- |
| Confirm signup | `Ton code MyMuscle : {{ .Token }}` | [`docs/emails/confirm-signup.html`](emails/confirm-signup.html) |
| Reset password | `Ton code MyMuscle pour changer de mot de passe` | [`docs/emails/reset-password.html`](emails/reset-password.html) |

Coller **tout** le fichier à la place du contenu existant. `{{ .Token }}` est le code ; `{{ .Data.name }}` le prénom saisi à l'inscription (« Salut, » s'il manque).

## 3. À faire pour l'application installée (Android)

- [ ] Republier l'APK **après** la migration SQL : l'ancienne version (sans connexion) ne voit plus rien une fois la RLS par compte active.

## 4. À faire ensuite côté produit

- [ ] **Catalogue de départ** : un compte neuf est vide. Proposer à la première connexion une liste d'exercices de base (avec variantes) à importer en un toucher.
- [ ] **Premier lancement guidé** : créer ses séances A et B, régler la durée des blocs et la semaine type.
- [ ] **Supprimer mon compte** (obligation RGPD) : fonction SQL qui efface toutes les lignes du compte puis l'utilisateur. Aujourd'hui, supprimer un compte qui a des données échoue volontairement (pas de cascade).
- [ ] **Exporter mes données** (CSV / JSON) depuis Réglages.
- [ ] **Confidentialité** : politique de confidentialité et mentions légales. Le sommeil et l'énergie sont des données de bien-être : consentement explicite à l'inscription.
- [ ] **Intégrité entre comptes** : la RLS vérifie le propriétaire de chaque ligne, mais pas qu'une série référence un exercice du même compte. Ajouter des contraintes (clés étrangères composites `(id, user_id)`) ou des déclencheurs.
- [ ] **Installation neuve** : `reset_complet.sql` reste mono-utilisateur (il injecte un historique personnel). Écrire un schéma d'installation multi-comptes sans données.
- [ ] **Inscriptions en bêta** : liste d'invités, ou désactiver l'inscription libre (**Allow new users to sign up**) et créer les comptes à la main.
- [ ] Connexion **Google** (OAuth), optionnelle.
- [ ] Tests de bout en bout : inscription, connexion, déconnexion, isolement entre deux comptes.
- [ ] Plus tard : rôle **coach** (lecture des comptes rendus de ses athlètes, avec leur accord).
