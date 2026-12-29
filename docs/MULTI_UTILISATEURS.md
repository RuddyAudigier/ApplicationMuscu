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

- [x] **Authentication > Providers > Email** : activé, **Confirm email** activé, **Email OTP Length** = 6.
- [x] **Authentication > Email Templates** : remplacer les deux modèles ci-dessous (le lien devient un code). Sans ça, les e-mails contiennent un lien inutilisable et pas de code.
- [x] **Créer ton compte** (page Créer un compte, ou Authentication > Users > Add user avec « Auto Confirm »).
- [x] Dans `2026-12-18_multi_utilisateurs.sql`, remplacer `ton.email@exemple.com` par ton e-mail, puis l'exécuter dans **SQL Editor**. Tes données existantes sont rattachées à ton compte.
- [x] Vérifier : connecté, tout s'affiche ; la clé anon seule ne lit plus rien.
- [x] Vérifier qu'un **second compte de test** voit une app vide.
- [x] **E-mails** : le service d'e-mail intégré de Supabase est limité à quelques messages par heure. Configurer un SMTP dans **Authentication > Emails > SMTP Settings** avant d'inviter du monde (voir [Configurer le SMTP](#configurer-le-smtp) ci-dessous).
- [x] Plan Supabase : le plan gratuit met le projet en pause après une semaine sans activité. Prévoir le plan payant si des athlètes en dépendent. Décidé : plan gratuit, l'app est utilisée chaque semaine.

### Configurer le SMTP

L'adresse d'expédition doit appartenir au service qui envoie, sinon les e-mails finissent en spam. Une adresse d'alias (Proton Pass `@passinbox.com`, SimpleLogin…) **ne convient pas** : son domaine impose une vérification DMARC stricte (`p=quarantine`, `adkim=s`) qu'aucun service tiers ne peut satisfaire.

**Solution retenue : un compte Gmail dédié** (par ex. `mymuscle.app@gmail.com`), pour ne pas exposer ton adresse perso aux athlètes. Gratuit, jusqu'à 500 e-mails par jour, signé par Google (bonne délivrabilité).

1. Créer le compte Gmail dédié.
2. **Compte Google > Sécurité** : activer la **validation en deux étapes** (obligatoire pour l'étape suivante).
3. **Compte Google > Sécurité > Mots de passe des applications** (ou https://myaccount.google.com/apppasswords) : créer un mot de passe nommé « Supabase ». Google affiche 16 lettres : les copier **sans les espaces**.
4. Dans Supabase, **Authentication > Emails > SMTP Settings**, activer **Enable custom SMTP** et remplir :

| Champ | Valeur |
| --- | --- |
| Sender email address | l'adresse Gmail dédiée (exactement la même que Username) |
| Sender name | `MyMuscle` |
| Host | `smtp.gmail.com` |
| Port number | `465` |
| Username | l'adresse Gmail dédiée |
| Password | le mot de passe d'application (16 lettres), **pas** le mot de passe du compte |
| Minimum interval per user | `60` secondes (valeur par défaut) |

5. **Authentication > Rate Limits** : « Rate limit for sending emails » passe à 30 par heure une fois le SMTP personnalisé actif ; l'augmenter si plusieurs athlètes s'inscrivent en même temps.
6. Tester : créer un compte de test, vérifier que le code arrive (et pas dans les spams).

Plus tard, avec un nom de domaine à toi : Brevo (`smtp-relay.brevo.com`, port `587`, identifiant et **clé SMTP** fournis par Brevo) ou Resend, après avoir ajouté les enregistrements DKIM / SPF du domaine.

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

- [x] **Premier lancement guidé** : tutoriel plein écran (`/bienvenue`) pour un compte vide : la méthode, le cycle, les exercices cochés dans la base, puis les séances A et B. À revoir dans Réglages.
- [x] **Supprimer mon compte** (RGPD) : Réglages, confirmation en tapant « SUPPRIMER ». **Jouer `scripts/sql/2026-12-18_suppression_compte.sql`** dans SQL Editor, sinon le bouton répond « fonction pas encore installée ».
- [x] **Exporter mes données** : Réglages > Données, fichier JSON.
- [x] **Confidentialité** : page `/confidentialite`, case obligatoire à l'inscription (date enregistrée sur le compte).
- [x] `VITE_CONTACT_EMAIL` (e-mail de contact affiché dans la politique) dans `.env.local` avant de construire l'APK.
- [ ] **Intégrité entre comptes** : la RLS vérifie le propriétaire de chaque ligne, mais pas qu'une série référence un exercice du même compte. Ajouter des contraintes (clés étrangères composites `(id, user_id)`) ou des déclencheurs.
- [ ] **Installation neuve** : `reset_complet.sql` reste mono-utilisateur (il injecte un historique personnel). Écrire un schéma d'installation multi-comptes sans données.
- [ ] Connexion **Google** (OAuth), optionnelle.
- [ ] Tests de bout en bout : inscription, connexion, déconnexion, isolement entre deux comptes.
- [ ] Plus tard : rôle **coach** (lecture des comptes rendus de ses athlètes, avec leur accord).
