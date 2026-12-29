# MyMuscle

MyMuscle est une application de suivi de musculation pensée pour la **méthode fontesque** : deux cycles A/B qui alternent, des tentatives de record choisies avant la série et des séries modulables. Elle s’installe sur **iPhone et Android** (depuis le site, ou en APK sur Android) et fonctionne aussi dans le navigateur, avec Supabase comme base de données et un mode démo entièrement local.

Le design est sombre, « noir & citron » : fond noir, accents jaune citron, typographie lisible en salle.

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Comptes et connexion](#comptes-et-connexion)
3. [La méthode fontesque](#la-méthode-fontesque)
4. [Règles de PR](#règles-de-pr)
5. [Installer MyMuscle](#installer-mymuscle)
6. [Base de données Supabase](#base-de-données-supabase)
7. [Hors-ligne](#hors-ligne)
8. [Export vers Google Sheets](#export-vers-google-sheets)
9. [Android (Capacitor)](#android-capacitor)
10. [Architecture et qualité](#architecture-et-qualité)
11. [Sécurité — actions à faire](#sécurité--actions-à-faire)
12. [Fonctionnalités de l’ancienne version non reprises](#fonctionnalités-de-lancienne-version-non-reprises)
13. [Dépannage](#dépannage)

---

## Fonctionnalités

| Écran | Route |
| --- | --- |
| Accueil | `/` |
| Programme | `/program` |
| Séance en cours | `/workout` |
| Compte rendu (dernière séance, ou séance passée via `?date=AAAA-MM-JJ`) | `/report` |
| Bilan du bloc | `/bilan` |
| Sommeil | `/sommeil` |
| Nutrition | `/nutrition` |
| Bilan sommeil de la semaine | `/sommeil/bilan` |
| Records | `/records/:exerciseId?` |
| Ajouter un PR hors séance | `/records/add` |
| Exercices et fiche exercice | `/exercises`, `/exercises/:id` |
| Réglages | `/settings` |
| Tutoriel de premier lancement (aussi Réglages > Revoir le tutoriel) | `/bienvenue` |
| Connexion, Créer un compte | `/connexion`, `/inscription` |
| Mot de passe oublié, Nouveau mot de passe | `/mot-de-passe-oublie`, `/nouveau-mot-de-passe` |
| Guide visuel (public) | `/docs` |

### Navigation

- Barre du bas : Accueil, Programme, Records, Exercices, Sommeil (icône nuage ; absent si le suivi est coupé), et **Coach** pour un compte coach.
- Chaque onglet **reprend où on l’avait laissé** (ex. la séance ouverte dans Programme, l’athlète ouvert dans Coach). Toucher l’onglet déjà actif revient à sa racine, puis remonte en haut de page.
- La barre **s’efface quand le clavier est ouvert** (téléphone ou tablette) pour ne pas masquer le champ, et revient à sa fermeture.
- **Glisser à gauche ou à droite** sur les écrans racines des onglets passe à l’onglet voisin. Le geste est ignoré s’il part d’un champ, d’une zone qui défile horizontalement ou d’une feuille ouverte.
- Le changement d’onglet (barre ou glisser) joue une courte transition horizontale ; pas de transition sur les autres écrans, ni si « réduire les animations » est activé.

### Accueil

- Cycle en cours (A ou B), « semaine N sur M » et jours avant la bascule.
- **Frise** des blocs passés, en cours et à venir.
- **Séance du jour** (ou prochaine séance) : nom, exercices, séries prévues, bouton **Démarrer**.
- Avec une **semaine type** réglée dans Programme :
  - **séance manquée** : **La faire maintenant**, **Décaler…** (vers un jour d’ici dimanche) ou **Sauter cette semaine** ;
  - **prochaine séance** : celle du jour, sinon la suivante de la semaine, démarrable **en avance** ;
  - **Décaler…** et **Sauter cette semaine** se trouvent dans la carte citron de la séance, sous les séries ;
  - une séance compte comme faite dès qu’une série porte son nom cette semaine ; décalage et saut ne valent que pour la semaine en cours et s’annulent.
- Sans semaine type : la première séance du cycle pas encore faite depuis lundi.
- **Ce mois-ci** : calendrier du mois (lundi → dimanche), un point par jour avec séance (A plein, B contour), aujourd’hui entouré, mois précédent / suivant, total de séances. **Toucher un jour de séance ouvre son compte rendu** (voir Compte rendu).
- **Bilan du bloc** : carte d’accès, mise en avant les 3 derniers jours du bloc.
- **Ta nuit** : date du réveil (modifiable), heure de coucher et de lever préremplies (médiane des 7 dernières nuits, sinon 23:00 / 07:00), durée calculée en direct, **Enregistrer** ; une fois saisie, ligne « Nuit : 7 h 25 · Modifier ». **Ajouter une sieste**. Pastille orange « N nuits non remplies » (7 derniers jours, après la première nuit saisie) : un toucher ouvre la nuit manquante. Lien **Mon sommeil**.
- **Bilan sommeil prêt** : carte citron du lundi au mercredi, pour la semaine qui vient de finir.
- **Derniers PR** : records récents avec leur type (charge, reps, hybride, prise de données).

### Programme

- **Supersets** : dans le constructeur de séance, bouton « Superset avec … » entre deux exercices consécutifs (un exercice dans un seul superset, barre citron à gauche des exercices liés ; retoucher délie). La carte de la séance indique « · superset ». Rangés dans le journal (sans migration) ; une paire qui n’est plus consécutive après un déplacement est retirée.

- Onglets **A** / **B** : séances de chaque cycle et leurs exercices, démarrage d’une séance depuis la liste.
- **Voir une séance** (icône œil, à côté du crayon) : la séance en lecture seule (`/program/:sessionId`) : échauffement par bloc, exercices dans l’ordre avec séries prévues, supersets, variantes, réglages et remarques du coach. Bouton **Saisir les remarques du coach**.
- **Durée des cycles** : de **1 à 4 semaines** par demi-semaine (1 → 7 j, 1,5 → 11 j, 2 → 14 j, 2,5 → 18 j, 3 → 21 j, 3,5 → 25 j, 4 → 28 j).
- **Reporter le prochain cycle d’une semaine** (+7 jours, sans limite) et **Annuler un report** (−7 jours). Le report ne vaut que pour le bloc en cours.
- **Ma semaine** : une semaine type **par cycle**, réglée sous l’onglet A ou B. Pour chaque jour (lundi → dimanche) : repos ou une séance du cycle. L’accueil suit la semaine du cycle en cours.
- **Échauffement de chaque séance**, construit dans « Modifier la séance » comme la séance elle-même : exercices dans l’ordre, chacun avec **bloc** (« Haut du corps »), **dosage** (« 2 × 12 ») et **note** ; groupés par bloc ; ajouter, modifier (toucher la ligne), monter / descendre, retirer. Noms et blocs déjà utilisés proposés à la saisie. La carte de la séance indique « Échauffement · N exercices ».

### Séance en cours

- La séance **démarre directement**, avec le nombre de séries prévu dans le programme.
- En-tête sur **une seule ligne** : retour, **anneau de progression** « séries validées / séries prévues » (ex. 9/14), nom de la séance avec « Exercice N sur M » en dessous, options, **Terminer**.
- Saisie des séries (reps, charge, RPE) exercice par exercice, avec boutons **− / +** : **0,5 kg** pour la charge, **1 rep** pour les reps (champ vide : + met 0,5 kg ou 1 rep). Mêmes boutons sur les séries de chauffe.
- **Saisir les reps = toucher la ligne du tableau** : changer les reps (clavier ou − / +) cale la cible **et la charge** sur les records de la même variante, avec **la même règle que la pastille PR** (le record qui fixe la cible est rappelé entre parenthèses) :
  - record à ces reps : « Cible : battre 5 × 18 kg », charge proposée 18,5 kg. S’il est battu par un record plus lourd à plus de reps, c’est ce dernier qu’il faut battre : « Cible : battre 5 × 22 kg (record 6 × 22 kg) » ;
  - case vide, record à moins de reps : l’égaler suffit pour un PR (reps ou hybride) : « Cible : PR dès 6 × 22 kg (record 5 × 22 kg) », charge proposée 22 kg ;
  - case vide, record à plus de reps seulement : « Cible : prise de données au-dessus de 22 kg (record 6 × 22 kg) », charge proposée 22,5 kg ;
  - aucun record : « Cible : prise de données à 5 reps », charge inchangée.

  Appliqué après **300 ms** sans nouvelle frappe : une rafale de touches ne garde que la dernière valeur ; une série validée n’est jamais modifiée.
- **Mes records** : tableau 1 à 30 reps de l’exercice et de la variante pour choisir sa tentative avant la série ; toucher une ligne fixe reps et cible (ligne « à conquérir » : même cible que ci-dessus).
- **Réglage** (remarque de standardisation) sous le nom de l’exercice, à côté des remarques du coach : « banc cran 3 », « poulie à 9 », gardé d’une séance à l’autre. Il peut être **commun à toutes les variantes**, **propre à une variante**, ou les deux. Le crayon ouvre deux champs, « Toutes les variantes » et « Seulement « Pause » » (variante en cours) ; un exercice à une seule variante n’a qu’un champ « Réglage ». Modifiable aussi depuis la fiche exercice.
- **Carte Coach + Réglage** sous le nom : une seule carte compacte, étiquette à gauche. **Une ligne = une puce** (les retours à la ligne saisis sont gardés ; « - » ou « • » tapés en début de ligne sont retirés). Avec plusieurs variantes, les lignes communes viennent d’abord, puis celles de la variante en cours, précédées d’une pastille à son nom (« Pause »). Au-delà de 3 lignes, la liste se replie : « +4 · tout voir » la déplie sur place, « Réduire » la replie.
- **Variante** : rangée de puces sous le nom de l’exercice ; **+ Variante** crée une nouvelle variante en pleine séance (nom vérifié, records séparés, ajoutée à la fiche de l’exercice, en ligne) et la choisit pour la série en cours. **Mon énergie** : pile compacte de 10 segments à toucher, rappel en petit à côté du titre (« 10 je PR · 1 proche blessure ») ; retoucher la valeur l’efface. 1–3 orange, 4–7 neutre, 8–10 citron.
- **+ Ressenti** et **+ Série de chauffe** : deux boutons côte à côte sous l’énergie.
- **Ressenti sur l’exercice** (remarque de séance, propre à ce jour) : texte libre, repris dans le compte rendu, le PDF, l’image et le bilan du bloc.
- **État général** : texte libre, modifiable pendant la séance et dans le compte rendu.
- **Échauffement** : page à part avant le premier exercice, affichée comme un exercice (titre « Échauffement », « 2 sur 4 faits »), cases à cocher groupées par bloc avec dosage et note (réglé dans Programme). **Commencer : {premier exercice} ›** passe à la séance ; « ‹ Échauffement » ou glisser vers la droite depuis le premier exercice y revient. Ouverte au démarrage tant que rien n’est fait. **Séries de chauffe** par exercice (« + Série de chauffe », reps × kg) : séparées des séries de travail, jamais comparées aux records, **jamais enregistrées comme performances**.
- **Glisser à gauche ou à droite** passe à l’exercice suivant ou précédent ; le bouton « Exercice suivant › » reste.
- **Séries modulables** : ajouter ou retirer des séries.
- **Superset** (réglé dans le Programme) : pastille « SUPERSET avec … » sous le nom (un toucher passe au partenaire). Après **Valider**, l’écran bascule sur l’autre exercice : une série de chaque en alternance. Quand le partenaire n’a plus de série (fini ou « Arrêter à N séries »), l’exercice continue seul.
- Détection en direct de chaque série validée : PR charge, PR reps, hybride, égalé, en dessous, prise de données (pastille « Prise de données », comptée comme un PR).
- **Moment record** : une série qui vient de battre un record fait vibrer le téléphone (franc pour un PR, léger pour une prise de données ; APK et navigateurs Android) et sa pastille s’anime. Rien au rechargement d’une séance, ni avec « Réduire les animations » pour l’animation.
- « Arrêter à N séries » termine un exercice plus tôt : seul le nombre de séries faites est affiché.
- **Valider** enregistre la série. Corriger ou supprimer une série validée, retirer un exercice, abandonner la séance, choisir la date (saisie d’une séance passée).
- La séance en cours est conservée sur l’appareil : fermer l’application ne la perd pas.

### Compte rendu

- Résumé de la séance : exercices, séries, PR obtenus (« 4 PR (dont 1 prise de données) »).
- État général, échauffement fait, puis par exercice : variante, **énergie** (« Énergie 8/10 », pile modifiable), réglage, chauffes une par ligne, séries, **ressenti** (modifiable).
- **Image récap pour le coach** (PNG, 1080 px de large, hauteur selon la séance) : en-tête (date, durée, cycle, nom de séance), tuiles PR / séries / exercices, état général, échauffement, une carte détaillée par exercice (tous les exercices), bilan « 4 PR (dont 1 prise de données) · 2 égalés · 8 sous le record ».
- **PDF** pour le coach (« Exercice · Énergie 8/10 », réglage, chauffe et ressenti sous les séries). Image et PDF reflètent les modifications.
- **Saisir les remarques du coach** : ouvre la page des remarques de tous les exercices de la séance.
- Enregistré dans le journal (voir Base de données) à « Terminer » puis à chaque modification.
- **Séance passée** (depuis le calendrier de l’accueil) : compte rendu reconstitué à partir des séries du jour (PR recalculés face à l’historique antérieur) et du journal (énergie, ressentis, chauffes, état général). Même écran, modifiable, envoi image ou PDF ; plusieurs séances le même jour : pastilles pour choisir. Le « Dernier compte rendu » de l’accueil n’est pas remplacé.

### Bilan du bloc

- Bloc en cours par défaut, sélecteur des **6 blocs précédents** (reconstitués par tranches de la durée générale du cycle ; les reports passés ne sont pas mémorisés).
- Contenu : cycle et dates, séances faites / prévues / sautées / manquées, PR par exercice, exercices sans PR, **énergie moyenne par exercice** (« 7,5/10 ») et du bloc, **ressentis par exercice** datés, états généraux datés. Les prises de données comptent comme PR.
- **Face au bloc précédent** : le bloc est comparé au bloc précédent **du même cycle** (A face à A, B face à B ; comparer A à B n’a pas de sens) : séances faites, PR, énergie moyenne du bloc et par exercice (noté dans les deux blocs), avec l’écart (« +2 » citron, « −0,6 » orange). Les exercices **sans PR depuis 2 blocs** du même cycle sont signalés, à voir avec le coach. Section reprise dans le PDF. Le bloc précédent est reconstitué comme les autres (reports passés non mémorisés).
- **Ressenti du bloc** : texte libre enregistré dans le journal.
- Export **PDF** partageable pour le coach.

### Sommeil

- **Nuit** : date du réveil (« nuit du 29 au 30 » = le 30), heure de coucher, heure de lever. Coucher après le lever en heure (23:30 → 07:00) = coucher la veille ; sinon (00:40 → 07:30) même jour. Refus sous 1 h ou au-delà de 16 h.
- **Sieste** : jour, début, fin (5 min à 4 h), plusieurs par jour possibles.
- Écran **Sommeil** (onglet) : **Ajouter une nuit**, **Ajouter une sieste** ; **7 derniers jours** (durée moyenne, régularité, nuits < 7 h, nuits saisies, plus courte / plus longue, coucher et lever moyens « 23 h 10 ± 25 min », lever du week-end, siestes, total moyen nuit + siestes) ; **14 dernières nuits** en barres sur un axe 20 h → 12 h (citron ≥ 7 h, neutre 6–7 h, orange < 6 h, nuit non remplie en pointillé, sieste « +35 min ») ; **consignes du coach** sur le sommeil (modifiables, en ligne) ; liste des nuits et siestes, modifiables et supprimables.
- **Régularité** : écart-type des heures de coucher et de lever, calculé autour de minuit ; « Régulier » ≤ 30 min, « Assez régulier » ≤ 60 min, « Irrégulier » au-delà (à partir de 3 nuits).
- **Bilan sommeil** : une semaine du lundi au dimanche ; dernière semaine terminée par défaut, semaines précédentes et celle en cours ; comparaison avec la période précédente ; envoi au coach en **image** (PNG noir & citron) ou en **texte** (partage, sinon copie).
- Nuits et siestes de plus de **2 ans** supprimées automatiquement à l’enregistrement.

### Records

- Tableau des records de 1 à 30 répétitions par exercice et par variante (poids, RPE, date). Cases vides : « à conquérir ».
- **Courbe** de progression de l’e1RM (formule d’Epley).
- **Importer un fichier** (dans Réglages) : rappel des colonnes. Formats **Excel (.xlsx, première feuille)** et **CSV** (délimiteur `;` ou `,` détecté sur l’en-tête). Les lignes invalides, à 0 rep ou datées dans le futur sont refusées avec un message ligne par ligne.
- **Ajouter un PR hors séance** : exercice, variante, reps, kg, RPE, date (Aujourd’hui, Hier, Autre). L’écran annonce avant l’enregistrement si c’est un PR.
- **Google Sheets** (dans Réglages) : remplit toujours le même Google Sheet, sans créer de fichier ; envoi automatique à chaque fin de séance une fois l’adresse du script enregistrée. Voir [Export vers Google Sheets](#export-vers-google-sheets).

### Exercices et fiche exercice

- Liste avec recherche et filtre par muscle, badges du cycle (A, B ou les deux).
- **Ajouter exo base** (à côté de « Créer ») : panneau avec la **base d’exercices** (55 exercices en 5 familles : Jambes, Poussée, Tirage, Bras, Abdos ; 1 à 3 variantes courantes chacun, « Classique » en premier). Recherche, filtre par famille, « Les 6 classiques en un toucher » (squat, développé couché, soulevé de terre, tractions, développé militaire, rowing barre), cases à cocher. Un exercice déjà dans le compte (même nom, majuscules et accents ignorés) est grisé « Déjà ajouté ». Les exercices cochés sont **copiés** dans le compte, avec muscles et variantes : entièrement modifiables ensuite. La base est écrite dans l’app (`src/domain/exerciseCatalog.ts`), sans table Supabase.
- Création et modification : nom, description, muscles.
- **Variantes** (Classique, Pause, …) : chacune a ses propres records.
- **Remarques du coach** et **Réglage** : chacun a un champ **toutes les variantes**, puis un champ par variante ajouté à la demande (boutons « + Pause », « + Tempo » ; à l’ouverture de la fiche, seules les variantes déjà remplies ont leur champ). Un exercice à une seule variante n’a qu’un champ. En séance, le texte commun puis celui de la variante en cours.
- **Remarques du coach de toute une séance** (`/exercises/coach`) : une carte par exercice de la séance (mêmes champs), sur une seule page, pour tout saisir d’un coup après avoir écouté le coach. Chaque champ s’enregistre à sa sortie. Accessible depuis le compte rendu et depuis « Voir une séance ».
- **Voir une séance** affiche « Réglage — Général », « Réglage — Pause », « Coach — Général », etc. ; une seule variante : sans suffixe.
- **Suppression protégée** : un exercice ou une variante avec au moins une performance ne peut pas être supprimé ; il faut le renommer.

### Réglages

- **Cycle en cours** : corriger le cycle (A/B) et sa date de début.
- **Rappels** (APK uniquement) : interrupteur et heure (8 h 00 par défaut).
  - Rappel de séance à l’heure choisie, d’après la semaine type (séance décalée : à la date décalée ; rien pour un repos, une séance faite ou sautée).
  - Rappel la veille d’une bascule de cycle, avec le bilan du bloc terminé.
  - Permission de notification demandée à l’activation (Android 13+). **Alarmes exactes** utilisées seulement si Android les autorise déjà, sinon rappels non exacts.
  - Reprogrammés à chaque ouverture et changement, sur 28 jours : sans ouvrir l’application pendant plus de 4 semaines, plus de rappels.
- **Hors-ligne** : séries en attente, état de l’envoi, **Synchroniser** et **Renvoyer les éléments archivés**.
- **Affichage** : réduire les animations, taille du texte (Normal, Grand, Très grand).
- **Aide et données > Revoir le tutoriel** : rouvre le tutoriel depuis le début (`/bienvenue`).
- **Données** : source utilisée (Supabase ou démo) ; en mode démo, réinitialisation des données.
- **Coach** : « Je suis coach », coach actuel (date de l’accord, **Mettre fin et retirer mon accord**), invitations reçues.
- **Suivis** : sommeil et nutrition, chacun à couper ; enregistré sur le compte, le coach voit « Non suivi ».

### Nutrition

- `/nutrition` (carte « Nutrition du jour » sur l’Accueil) : captures d’appli ou photos de repas **jour par jour**, plusieurs par jour, par l’appareil photo ou la galerie ; agrandir, supprimer. Images réduites en JPEG avant l’envoi, sans position GPS. Ajout en ligne seulement.
- **Coach** : les mêmes captures semaine par semaine, en lecture seule. Le bilan de la semaine demande seulement si le carnet est rempli (oui / non).

### Coach

Détails et choix : [`docs/COACH_SUIVI.md`](docs/COACH_SUIVI.md) ; demandes reportées : [`docs/FONCTIONNALITES_FUTURES.md`](docs/FONCTIONNALITES_FUTURES.md). Nécessite la migration 7 (`scripts/sql/2026-12-19_coach.sql`), puis `scripts/sql/2026-12-20_bilans_retours.sql` pour les bilans et les retours écrits, et `scripts/sql/2026-12-22_nutrition.sql` pour les captures nutrition.

- **Devenir coach** : Réglages > Coach > « Je suis coach ». Même compte que pour s’entraîner ; un 6e onglet **Coach** apparaît alors dans la barre du bas (`/coach`).
- **Inviter** un athlète avec l’e-mail de son compte : 8 invitations en attente au maximum, expiration à 14 jours, annulation possible.
- **Athlète** : carte « Invitation d’un coach » sur l’Accueil → écran qui détaille ce que le coach verra (tout, sommeil compris) et pourra faire (modifier le programme), case de consentement, **Accepter** ou **Refuser**. Un seul coach à la fois.
- **Onglet Coach** : chiffres clés (à commenter, manquées, athlètes), puis **une carte par athlète**, celui qui attend un retour depuis le plus longtemps en tête : cycle et semaine, dernière séance, séances manquées, fin de bloc / bilan prêt, PR du bloc, **ses séances à commenter** (14 derniers jours, plus anciennes d’abord ; ouvrir, coche « vue », **Tout vu**), raccourcis Programme, Bilans, Nutrition.
- **Compte rendu côté coach** : en bas, **Ton retour sur la séance** (un seul retour pour toute la séance, pas par exercice ; bouton « Écrire ton retour ↓ » en haut). **Envoyer · séance suivante** envoie le retour et ouvre la suivante à commenter du même athlète ; **Vu, rien à dire · suivante** la marque vue sans retour.
- **Retour côté athlète** : carte « Nouveau retour de ton coach » sur l’Accueil, et le retour en tête du compte rendu de la séance. Il reste chez l’athlète après la fin du lien.
- **Bilan de la semaine** (`/bilan-semaine`) : l’athlète le remplit à partir du vendredi (carte sur l’Accueil jusqu’au mardi) : note 1–10 et pourquoi, obstacle, carnet de nutrition, victoire, besoins, 3 objectifs, sujet de visio, question vidéo, ce qui aide, ce qu’il faut ajuster, comment le coach peut s’améliorer, partage, petit mot. La semaine en chiffres (séances, PR, énergie, sommeil) est jointe. Le coach le voit dès l’envoi : « bilans à lire » sur l’onglet Coach, « Bilan de la semaine reçu » sur la carte de l’athlète, historique sur sa fiche.
- **Fiche d’un athlète** : Bilans de la semaine, Séances à commenter (nom de la séance, date, exercices), Séances manquées, Son entraînement (Programme, Bilan du bloc, Records, Nutrition, Sommeil).
- **Espace d’un athlète** (`/coach/athletes/:id`, bandeau citron) : fiche avec calendrier et **notes privées**, puis compte rendu, bilan, records, sommeil en **lecture seule** (PDF et image récap générables) ; **programme modifiable** (séances).
- **Fin du lien**, d’un côté comme de l’autre : accès coupé aussitôt.
- **Démo** : « Charger l’équipe de démo » dans l’onglet Coach (10 athlètes fictifs, 3 à 4 séances par semaine sur 6 semaines, profils variés : fin de bloc, débutant, inactif, douleur, stagnation, sans semaine type ; 2 invitations en attente ; rechargement recalé sur aujourd’hui), « Démo : recevoir une invitation » dans Réglages > Coach.

---

## Comptes et connexion

Chaque athlète a son compte (Supabase Auth, e-mail + mot de passe) et ne voit que ses propres données. La todo-list complète pour ouvrir l’app à d’autres utilisateurs est dans [`docs/MULTI_UTILISATEURS.md`](docs/MULTI_UTILISATEURS.md).

- **Créer un compte** : prénom, e-mail, mot de passe (8 caractères, au moins une lettre et un chiffre, jauge de force). Un **code à 6 chiffres** part par e-mail ; il se saisit dans l’app pour activer le compte (bouton « Renvoyer le code » après une minute). Un compte pas encore confirmé qui tente de se connecter se voit proposer « Saisir mon code ».
- **Connexion** : toutes les pages de l’app sont réservées aux comptes connectés ; la page demandée est rouverte après la connexion.
- **Mot de passe oublié** : un code à 6 chiffres (valable 1 heure) arrive par e-mail ; on le saisit avec le nouveau mot de passe, puis l’app s'ouvre. Connecté, Réglages > **Mot de passe** change le mot de passe directement.
- **Pas de lien dans les e-mails** : l’APK n’a pas d’adresse web joignable depuis un e-mail. Tout passe par des codes, l’app n’a donc besoin d’aucun hébergement web.
- **Réglages > Compte** : prénom, e-mail, guide, **Se déconnecter**. La déconnexion efface du téléphone la séance en cours, le dernier compte rendu, la file d’envoi et l’adresse Google Sheets du compte ; elle avertit si des séries ne sont pas encore envoyées.
- **Guide** (`/docs`) : ce README en version visuelle, lisible sans compte (lien « Guide » des pages de connexion).
- **Inscription** : case obligatoire d’acceptation de la politique de confidentialité (lisible dans un panneau, et sur `/confidentialite`) ; la date d’acceptation est enregistrée sur le compte.
- **Tutoriel** (`/bienvenue`, plein écran) : s’ouvre à la place de l’accueil pour un compte **sans exercice ni séance**, une fois par compte sur l’appareil (clé `mymuscle_tutorial_v1`, effacée à la déconnexion). Interrompu, il reprend à l’étape où il en était. Environ 2 minutes :
  1. **Progresse à chaque séance** : la promesse et le parcours ;
  2. à 4. **La méthode** en 3 écrans à toucher : deux programmes qui alternent (A / B), choisir quoi battre avant la série (tableau des records, prise de données), écouter sa forme du jour (pile d’énergie) ;
  5. **Ton cycle** : durée (1 à 4 semaines) et cycle de départ, avec un aperçu en dates (enregistré) ;
  6. **Tes exercices** : la base d’exercices à cocher (voir Exercices), ajoutés au compte ;
  7. **Tes séances** : comment créer les séances A et B dans Programme ;
  8. **C’est prêt** : récapitulatif, puis Programme.

  Barre de progression en haut, « Passer » jusqu’à l’écran des exercices compris, geste retour Android = étape précédente. « Continuer sans enregistrer » / « Je les ajouterai plus tard » : rien n’est bloquant.
- **Réglages > Données > Exporter mes données** : fichier JSON avec tout le compte (exercices, séances, séries, notes, cycle, semaine type, journal et sommeil).
- **Réglages > Supprimer mon compte** : efface définitivement le compte et toutes ses données, après avoir tapé « SUPPRIMER » (fonction SQL `delete_my_account`, migration 6).
- **Mode démo** : connecté d’office avec `demo@mymuscle.app` / `demo1234` ; inscription et connexion fonctionnent en local.
- **Isolation** : chaque table a une colonne `user_id` (remplie par `auth.uid()`) et une politique RLS `own_rows`. Les lignes uniques (conseils, cycle, planning, journal) sont une par compte (`on conflict (user_id)`).

### Passer une base existante en multi-comptes

1. Supabase > **Authentication** : fournisseur Email activé, **Confirm email** activé, longueur du code (**Email OTP Length**) à 6.
2. **Authentication > Email Templates** : dans « Confirm signup » et « Reset password », remplacer le lien par le code `{{ .Token }}` (modèles prêts dans [`docs/emails/`](docs/emails/)).
3. Créer son compte, puis exécuter `scripts/sql/2026-12-18_multi_utilisateurs.sql` **après y avoir mis son e-mail** : les données existantes sont rattachées à ce compte.
4. Exécuter `scripts/sql/2026-12-18_suppression_compte.sql` (bouton « Supprimer mon compte »).
5. Republier l’app (web et APK) : l’ancienne version sans connexion ne voit plus rien.

---

## La méthode fontesque

### Deux cycles A/B

On travaille **les mêmes muscles** dans les deux cycles, mais avec **des mouvements différents** (autres exercices, autres variantes). Chaque séance appartient au cycle A ou au cycle B.

### Alternance par blocs

Les cycles alternent par blocs de **1 à 4 semaines** (2 par défaut, par demi-semaine) : A, B, A, B… Changer de mouvements régulièrement :

- laisse récupérer tendons et articulations, sollicités différemment d’un cycle à l’autre ;
- garde la motivation : on retrouve un cycle avec ses records à battre.

L’application calcule seule le cycle du jour à partir du début du cycle en cours et de sa durée.

### Reporter le prochain cycle

Une semaine manquée (vacances, maladie) ? Programme permet de **reporter d’une semaine** (autant de fois que besoin, annulable) : la bascule vers l’autre cycle est décalée d’autant.

### Séries modulables

La séance démarre avec le nombre de séries prévu. Le programme indique une fourchette (par exemple « 2–3 séries ») : on peut s’arrêter plus tôt (« Arrêter à N séries »), ajouter ou retirer des séries.

### Choisir sa tentative de PR avant la série

Avant chaque série, on ouvre **Mes records** : le tableau 1 à 30 reps montre, pour chaque nombre de reps, la meilleure charge déjà faite. On choisit sa cible (par exemple « battre 6 × 92,5 kg » ou « remplir la case 8 reps ») puis on exécute. Une case vide n’est pas toujours une simple prise de données : avec un record à moins de reps, l’égaler à plus de reps est déjà un PR, et l’app l’annonce (« Cible : PR dès 6 × 22 kg (record 5 × 22 kg) »).

### Variantes

Une variante (pause, tempo, prise…) a **ses propres records** : un développé couché pause n’est jamais comparé à un développé couché classique.

### Un exercice dans les deux cycles

Un même exercice peut apparaître dans A et dans B. Ses records sont communs, seuls les programmes diffèrent.

### Remarques du coach et compte rendu

Les remarques du coach et le réglage sont visibles pendant la séance : d’abord ce qui vaut pour toutes les variantes, puis ce qui est propre à la variante en cours. À la fin, l’image récap et le PDF résument la séance pour le coach.

---

## Règles de PR

Source : `src/domain/records.ts` (`findPreviousBest`, `classify`, `latestPrs`).

### Principe

> Un PR, c’est **plus de charge à reps égales**, ou **plus de reps à charge égale**.

Chaque série est comparée à une **référence** prise dans l’historique du même exercice **et de la même variante**, strictement antérieur à la série.

### Choix de la référence

1. **Série dominée** : si une série antérieure a au moins autant de reps **et** au moins autant de charge (et strictement plus sur l’un des deux), la série est **en dessous**.
2. **Mêmes reps** : sinon, la référence est la charge la plus lourde déjà faite à ce nombre de reps.
3. **Reps inférieures** : sinon, la référence est le record au nombre de reps inférieur le plus proche.
4. Aucune référence : **prise de données**, comptée comme un PR (séance, compte rendu, PDF, image, bilan du bloc).

### Classements

| Classement | Condition | Exemple (historique → série) |
| --- | --- | --- |
| **PR charge** | mêmes reps, charge supérieure | 5 × 100 → 5 × 102,5 |
| **Égalé** | mêmes reps, même charge | 5 × 100 → 5 × 100 |
| **PR reps** | plus de reps, même charge (rien d’antérieur à ce nombre de reps ne la domine) | 3 × 100 → 4 × 100 |
| **PR hybride** | plus de reps **et** plus de charge | 3 × 100 → 4 × 105 |
| **En dessous** | dominée par une série antérieure | 10 × 100 → 8 × 100 ; 5 × 100 → 5 × 95 |
| **Prise de données** | aucune référence, ou plus de reps mais moins de charge | aucun historique ; 3 × 100 → 4 × 90 |

### Détails

- **Tolérance de 0,01 kg** (`PR_EPSILON`) : un écart inférieur ou égal à 0,01 kg compte comme une charge égale. Cela évite les faux PR et faux « en dessous » dus aux arrondis.
- **Variantes séparées** : la comparaison se fait par identifiant de variante, ou par nom normalisé quand l’identifiant manque. La variante par défaut s’affiche « Classique ».
- **Historique strictement antérieur** : seules les séries enregistrées avant la série comparée comptent (date puis horodatage). Pendant une séance, la comparaison se fait à l’instant de la saisie.
- **PR ajouté pour un jour passé** : il est comparé à tout l’historique **jusqu’à la fin de ce jour**. Ressaisir une série déjà faite ce jour-là ne passe donc jamais pour un PR.
- **e1RM** (courbe) : formule d’Epley, `charge × (1 + reps / 30)`.

### Différences volontaires avec l’ancienne application

- L’ancienne règle pouvait ignorer le record à reps égales et annoncer un PR pour une série dominée (par exemple 8 × 100 après 10 × 100). Désormais, une série dominée est toujours **en dessous**.
- Le choix de la charge maximale ne dépend plus de l’ordre de lecture de l’historique.
- Ces écarts sont documentés dans le test « golden » `tests/golden/records.golden.test.ts`.

---

## Installer MyMuscle

| Je veux… | Aller à |
| --- | --- |
| Utiliser l’app sur mon téléphone | [Sur iPhone](#sur-iphone) ou [Sur Android](#sur-android) |
| Essayer ou modifier le code sur mon ordinateur | [Sur un ordinateur](#sur-un-ordinateur-développement) |
| Avoir ma propre base et mon propre site | [Créer sa base](#créer-sa-base-supabase), puis [Mettre le site en ligne](#mettre-le-site-en-ligne-netlify) |

### Sur iPhone

Il n’y a pas de fichier à télécharger : l’app s’installe depuis le site.

1. Ouvrir l’adresse du site (`https://<nom-du-site>.netlify.app`) dans **Safari**.
2. Toucher **Partager** (le carré avec la flèche vers le haut).
3. Choisir **Sur l’écran d’accueil**, puis **Ajouter**.
4. Ouvrir MyMuscle depuis la nouvelle icône, puis créer un compte ou se connecter.

Les mises à jour arrivent toutes seules. Les rappels (notifications) n’existent que dans l’APK Android.

### Sur Android

**Depuis le site** (le plus simple, mises à jour automatiques) : ouvrir l’adresse dans **Chrome**, menu **⋮**, puis **Ajouter à l’écran d’accueil** ou **Installer l’application**.

**Avec l’APK** (nécessaire pour les rappels) :

1. Copier le fichier `.apk` sur le téléphone et l’ouvrir.
2. Si Android le demande, autoriser l’installation d’applications inconnues pour l’app qui ouvre le fichier.
3. Toucher **Installer**.

Pour une mise à jour, installer le nouvel APK par-dessus l’ancien : les données restent. Si Android refuse (« package en conflit »), l’APK vient d’un autre ordinateur ou d’une autre signature : vérifier dans Réglages que rien n’attend d’être envoyé, désinstaller, puis réinstaller. Les données du compte sont dans Supabase et reviennent à la connexion. Fabriquer l’APK : voir [Android (Capacitor)](#android-capacitor).

### Sur un ordinateur (développement)

Il faut [Node.js](https://nodejs.org) **22.22 ou plus récent** (npm est inclus), Git, et l’accès au dépôt s’il est privé.

```bash
git clone https://github.com/RuddyAudigier/ApplicationMuscu.git
cd ApplicationMuscu
npm ci
npm run dev:mock
```

Ouvrir ensuite <http://localhost:5173>. Ce **mode démo** ne demande ni base ni compte : les données restent dans le navigateur.

Pour travailler avec une vraie base, copier `.env.example` en `.env.local`, remplir les variables, puis lancer `npm run dev` :

| Variable | Rôle |
| --- | --- |
| `VITE_SUPABASE_URL` | Adresse du projet Supabase (`https://<projet>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Clé **publique** du projet (`sb_publishable_…`, ou ancienne clé « anon ») |
| `VITE_DATA_BACKEND` | `supabase` pour la vraie base ; `mock`, `local` ou `test` pour la démo |
| `VITE_CONTACT_EMAIL` | Facultatif : e-mail de contact affiché dans la politique de confidentialité |

Ne jamais committer `.env.local`, et ne jamais mettre une clé `service_role` ou `sb_secret_…` dans l’app : elle donnerait accès aux données de tout le monde.

### Créer sa base Supabase

Pour une base **neuve** seulement : le script de l’étape 3 efface tout.

1. Créer un projet sur [supabase.com](https://supabase.com).
2. Dans **Authentication**, régler les e-mails (code à 6 chiffres) comme indiqué dans [Passer une base existante en multi-comptes](#passer-une-base-existante-en-multi-comptes), étapes 1 et 2. Puis **Users > Add user** : créer son compte.
3. Dans **SQL Editor**, exécuter `scripts/sql/reset_complet.sql`.
4. Exécuter ensuite les migrations **5 à 10** du [tableau](#migrations), dans l’ordre. Dans la 5, remplacer d’abord `ton.email@exemple.com` par l’e-mail du compte créé.
5. Copier l’adresse du projet et sa clé publique dans `.env.local`.

### Mettre le site en ligne (Netlify)

1. Sur [netlify.com](https://www.netlify.com) : **Add new project > Import an existing project > GitHub**, puis choisir ce dépôt.
2. Branche à publier : `main`. La commande et le dossier sont déjà réglés par `netlify.toml`.
3. Dans **Environment variables**, ajouter `VITE_DATA_BACKEND` (`supabase`), `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. Lancer le déploiement. Ensuite, chaque envoi sur `main` met le site à jour.

### Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement (Supabase) |
| `npm run dev:mock` | Serveur de développement en mode démo |
| `npm run build` | Vérification des types puis build de production dans `dist/` |
| `npm run preview` | Sert le build de production (port 4173) |
| `npm run lint` | ESLint, zéro avertissement toléré |
| `npm run typecheck` | Vérification TypeScript |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:coverage` | Tests avec couverture |
| `npm run e2e` | Tests de bout en bout (Playwright) |
| `npm run check` | Lint, types et tests |
| `npm run knip` | Code et dépendances inutilisés |
| `npm run apk` | Build web, synchronisation Android et APK release signé (voir [Android](#android-capacitor)) |
| `npm run android:sync` | Copie le build web dans le projet Android |
| `npm run android:open` | Ouvre le projet dans Android Studio |

---

## Base de données Supabase

### Migrations

Les scripts gardent les données existantes. Les 5 à 10 peuvent être rejoués, **dans l’ordre** : rejouer la 7 seule remettrait d’anciennes versions de fonctions complétées par la 8 et la 9. À exécuter dans l’éditeur SQL de Supabase, **dans cet ordre**, avant la première utilisation :

| # | Script | Effet |
| --- | --- | --- |
| 1 | `scripts/sql/2026-11-23_cycles.sql` | `sessions.cycle` (A ou B), table `cycle_state` (cycle en cours, début, durée), `session_exercises.position` (ordre des exercices). |
| 2 | `scripts/sql/2026-11-24_week_plan.sql` | Table `week_plan` : une semaine type par cycle, décalages et sauts. Convertit l’ancien format en planning vide. |
| 3 | `scripts/sql/2026-11-25_journal.sql` | Table `journal` (une ligne, jsonb) : comptes rendus de séance (état général, énergie et ressenti par exercice, échauffement, séries de chauffe), notes de bloc, échauffement de chaque séance (`warmups.routines`) ; réglages (communs à toutes les variantes sous la clé `*`, ou par variante) et remarques du coach par variante, nuits, siestes et supersets (rangés dans la colonne `warmups`, sans migration). Les anciennes données sont relues : forme du jour ignorée, anciens états convertis en énergie (Mou 2, Fatigué 3, Motivé 7, Énergique 9). |
| 4 | `scripts/sql/2026-11-25_cycle_length.sql` | `cycle_state.length_days` (durée générale, 7 à 28 jours) et `extra_days` (report du bloc en cours) ; retire la contrainte `weeks in (2,3)`. Les anciennes lignes à 3 semaines deviennent 14 jours + 7 jours de report. |
| 5 | `scripts/sql/2026-12-18_multi_utilisateurs.sql` | Comptes : colonne `user_id` sur toutes les tables (données existantes rattachées au compte dont l’e-mail est saisi dans le script), RLS `own_rows` par compte, lignes uniques par `user_id`. **Créer son compte avant**, et y mettre son e-mail. |
| 6 | `scripts/sql/2026-12-18_suppression_compte.sql` | Fonction `delete_my_account()` : « Supprimer mon compte » efface toutes les lignes du compte connecté puis le compte. |
| 7 | `scripts/sql/2026-12-19_coach.sql` | Partie coach : tables `coach_links`, `coach_athlete_notes`, `coach_seen` ; RLS `coach_read` (le coach lit les données de ses athlètes) et écriture du programme seulement ; fonctions d’invitation ; vue `exercises_with_muscles` avec `user_id` ; `delete_my_account()` étendue. |
| 8 | `scripts/sql/2026-12-20_bilans_retours.sql` | Bilans de la semaine et retours écrits du coach (un par séance). |
| 9 | `scripts/sql/2026-12-22_nutrition.sql` | Captures nutrition : table `nutrition_captures`, espace privé `nutrition` (Storage), lecture par le coach actif seulement ; `delete_my_account()` étendue. **Après** la migration 8. |
| 10 | `scripts/sql/2026-12-23_securite.sql` | Sécurité : une ligne ne change jamais de propriétaire, un coach ne peut que renommer dans les séries de son athlète, aucune ligne ne peut désigner un exercice d’un autre compte. **Après** la migration 7. |

Les migrations 1 à 3 refusent de se rejouer une fois les comptes en place (elles rouvriraient les tables).

`scripts/sql/reset_complet.sql` repart de zéro et inclut les migrations 1 à 4 ; jouer ensuite les migrations 5 à 10, dans l’ordre.

Tant qu’une migration n’est pas jouée, l’application garde la donnée correspondante **sur l’appareil** (clés `mymuscle_cycles_v1`, `mymuscle_week_plan_v1`, `mymuscle_journal_v1`) : rien n’est synchronisé entre appareils.

Si la RLS est activée sur `cycle_state`, ajouter des politiques de lecture, d’insertion et de mise à jour, sinon l’application recevra une erreur `42501`.

### Attention

**Ne pas exécuter** `scripts/sql/fix_triceps_*.sql` ni `scripts/sql/repair_triceps_*.sql`. Ce sont d’anciennes corrections ponctuelles qui **modifient l’historique** des performances.

---

## Hors-ligne

- Une série validée sans réseau est placée dans une **file d’attente** sur l’appareil, puis envoyée automatiquement au retour du réseau.
- La file est séparée entre Supabase et le mode démo : réinitialiser la démo n’efface jamais les séries réelles en attente.
- **Erreurs passagères** (réseau, 401, 403, 429, 5xx) : les séries restent dans la file et Réglages affiche « Envoi bloqué » avec l’erreur. Rien n’est perdu.
- **Refus définitif** du serveur, ou envoi au résultat incertain (502/504, envoi interrompu) : la série est **archivée** pour éviter les doublons.
- Dans Réglages : **Synchroniser** relance l’envoi, **Renvoyer les éléments archivés** remet les archives dans la file.
- Les autres modifications (séances, exercices, cycles, remarques) demandent du réseau : hors-ligne, elles sont refusées avec un message explicite.
- Le **journal** (état, énergie, ressentis, chauffe d’une séance ; nuits, siestes, remarques par variante) terminé hors-ligne reste sur l’appareil : un message l’indique, puis il est renvoyé tout seul dès que l’app retrouve le réseau (ouverture de l’accueil ou du compte rendu, démarrage de la séance suivante).

---

## Export vers Google Sheets

Le bouton **Réglages > Google Sheets** envoie tous les records dans **ton propre** Google Sheet, toujours le même. L’application ne parle pas à Google directement : elle envoie les records à un petit script Google Apps Script, installé une fois dans le Sheet, qui remplit les onglets.

| Fichier | Rôle |
| --- | --- |
| `docs/google-sheets/records.gs` | Script à coller dans `Code.gs` : reçoit les records et remplit le Sheet (`doPost`). |
| `src/domain/sheetExport.ts` | Prépare l’envoi : records par exercice puis variante, mêmes règles que le tableau des records. |
| `src/platform/googleSheets.ts` | Enregistre l’adresse du script sur l’appareil et fait l’envoi. |

### Format du Sheet

- **Un onglet par exercice**, nommé comme l’exercice dans l’application.
- Dans un onglet, **des blocs de 4 colonnes**, un par variante :
  - ligne 1, première colonne du bloc : nom de la variante (`Touch and Go`, `Pausé 0:2`, …) ;
  - ligne 2, colonnes suivantes : `RM`, `Poids`, `Date` ;
  - lignes 3 et suivantes : le nombre de reps dans la colonne `RM`.
- Un onglet **`Template - Tableau des PRs`** (mêmes blocs, noms de variante vides) sert de modèle pour les nouveaux exercices.
- Les noms sont comparés **sans tenir compte** des majuscules, accents, espaces et ponctuation : « TOUCH AND GO » correspond à « Touch and Go ».
- Convention des variantes : `Pausé H:B` = secondes de pause en haut : en bas ; `Tempo E.B.C.H` = excentrique . pause en bas . concentrique . pause en haut.

### Ce que fait un envoi

- **Automatique en fin de séance** : après « Terminer », si une adresse de script est enregistrée sur l’appareil, les records (séance comprise) partent en arrière-plan. Message « Google Sheets mis à jour » ou, en cas d’échec, invitation à renvoyer depuis Réglages ; la fin de séance n’est jamais bloquée. Séance gardée hors-ligne : pas d’envoi, le bouton de Réglages suffit ensuite.
- Une case Poids/Date n’est remplie que si elle est vide ou si l’application a un poids plus lourd pour ce nombre de reps.
- **Record battu retiré**, comme dans « Mes records » : une ligne dont la charge est égalée ou dépassée avec plus de reps (5 × 18 kg après 6 × 22 kg) voit son Poids et sa Date vidés. Seules ces deux cases sont touchées ; l’envoi depuis Réglages compte les records retirés (« 1 record battu retiré. »). Nécessite la version du script de décembre 2026 : voir [Mettre à jour le script](#mettre-à-jour-le-script).
- Seuls les records du tableau sont envoyés (cases « à conquérir » et records battus exclus).
- Exercice sans onglet : copie du template, renommée. Variante sans bloc : premier bloc sans nom, sinon nouveau bloc à droite (mise en forme copiée du premier).
- Couleurs, mises en forme et autres onglets ne sont jamais modifiés.
- Le message de fin indique le nombre de records mis à jour et ce qui a été créé.

### Installation (une fois, sur ordinateur)

L’éditeur Apps Script ne s’ouvre pas dans l’application Google Sheets du téléphone.

1. Ouvrir le Google Sheet, puis **Extensions > Apps Script**.
2. Dans `Code.gs`, **tout effacer** (y compris `function myFunction() {}`), coller le contenu de `docs/google-sheets/records.gs`, puis Ctrl+S.
3. Si le projet n’a pas été ouvert depuis le Sheet (créé depuis script.google.com) : renseigner l’ID du Sheet, la partie de son adresse entre `/d/` et `/edit` :
   ```js
   var SHEET_ID = '1AbC…xYz';
   ```
4. **Déployer > Nouveau déploiement**, roue dentée > **Application Web** :
   - Exécuter en tant que : **Moi** ;
   - Qui a accès : **Tout le monde**.
5. Autoriser l’accès. Si Google avertit : **Paramètres avancés > Accéder au projet (non sécurisé)** (c’est ton propre script).
6. Copier l’**URL de l’application Web** (elle finit par `/exec`).
7. Dans l’application : **Réglages > Google Sheets**, coller l’URL, **Envoyer mes records**. L’URL reste enregistrée sur l’appareil (clé `google_sheets_url_v1`) : à recoller sur chaque nouvel appareil.

### Sheet existant

Si le Sheet existait avant l’application, renommer ses onglets et ses noms de variante comme dans l’application (majuscules et accents indifférents), sinon l’envoi crée des doublons. Les données ne bougent pas.

### Mettre à jour le script

Après une modification de `Code.gs` : **Déployer > Gérer les déploiements > crayon > Version : Nouvelle version > Déployer**. L’URL ne change pas. Sans cette étape, l’ancienne version continue de tourner.

### Plusieurs utilisateurs

Chaque utilisateur installe le script dans **son** Sheet et colle **sa** propre URL dans l’application : rien n’est partagé entre comptes, aucune clé Google n’est stockée dans l’application.

### Sécurité

L’URL `/exec` donne le droit d’écrire dans le Sheet à quiconque la connaît : ne pas la partager ni la committer. Pour la révoquer : **Gérer les déploiements > Archiver**, puis créer un nouveau déploiement.

### Dépannage

- **« Envoi impossible »** : l’URL ne finit pas par `/exec`, le déploiement n’autorise pas « Tout le monde », ou pas de réseau.
- **Exécution terminée mais rien ne change** (lancement manuel) : le code a été collé dans `function myFunction() { … }`, ou la fonction choisie dans la liste n’est pas la bonne.
- **« Tentative d’exécution de la fonction myFunction… supprimée »** : choisir la bonne fonction dans la liste à côté de « Débogage ».
- **« Projet non relié au Sheet »** : renseigner `SHEET_ID`.
- **Onglets en double** : les noms du Sheet et de l’application diffèrent ; renommer l’onglet ou le bloc, puis supprimer le doublon.
- **Envoi testé dans l’éditeur avec « Exécuter » sur `doPost`** : erreur normale (`e` est vide) ; `doPost` ne se lance que par l’application.

---

## Android (Capacitor)

Identifiant `com.mymuscle.app`, nom « MyMuscle », contenu web servi depuis `dist/`. Version actuelle : **1.3** (`versionCode 4`, dans `android/app/build.gradle`).

### Reconstruire l’APK

APK **release signé**, à envoyer aux athlètes (JDK 21 et SDK Android installés, Windows) :

```bash
npm run apk
# = npm run build && npx cap sync android && gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

- **Signature automatique** : `android/app/build.gradle` lit `android/keystore.properties` (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`). Ce fichier et le keystore `.jks` restent **hors du dépôt** : ne jamais les committer, et garder une copie du keystore. Sans lui, impossible de publier une mise à jour installable par-dessus (Android refuse une autre signature).
- **Nouvelle version** : augmenter `versionCode` (entier, +1 à chaque APK envoyé) et `versionName` dans `android/app/build.gradle`, sinon Android peut refuser la mise à jour.
- Vérifier la signature : `apksigner verify --print-certs app-release.apk` (dossier `build-tools` du SDK).

Pour développer avec Android Studio :

```bash
npm run build          # build web avec les variables de .env.local (Node 22.22+)
npx cap sync android   # copie dist/ et les plugins dans android/ (= npm run android:sync)
npm run android:open   # ouvre Android Studio
```

Un APK de test non signé pour la publication : `cd android && ./gradlew assembleDebug` (→ `android/app/build/outputs/apk/debug/app-debug.apk`). À refaire après chaque changement de code ou de plugin.

### Rappels et permissions

- Les rappels utilisent `@capacitor/local-notifications`.
- La vibration du moment record utilise `@capacitor/haptics` (sans permission à demander).
- Permissions déclarées : `USE_EXACT_ALARM` et `SCHEDULE_EXACT_ALARM` (alarmes exactes) ; la permission de notification est demandée à l’activation (Android 13+).
- Sur certains téléphones, l’**optimisation de la batterie** peut retarder ou bloquer les rappels : la désactiver pour MyMuscle (Paramètres > Applications > MyMuscle > Batterie > Sans restriction).

---

## Architecture et qualité

React 19, TypeScript, Vite, TanStack Query, React Router, Zod, Supabase, Capacitor.

| Couche | Dossier | Rôle |
| --- | --- | --- |
| Domaine | `src/domain` | Règles pures : PR, cycles, séances, e1RM, CSV, rapport. Aucune dépendance à React ni aux données. |
| Données | `src/data` | Ports, backends Supabase et démo, file hors-ligne, hooks de requêtes. |
| UI | `src/ui` | Composants génériques et jetons de design (`tokens.css`). |
| Plateforme | `src/platform` | Partage, PDF, images, bouton retour Android, service worker. |
| Fonctionnalités | `src/features` | Écrans, qui assemblent domaine, données et UI. |
| Application | `src/app` | Routeur, layout, providers, gestion des erreurs. |

Des règles ESLint imposent le sens des dépendances : le domaine n’importe rien des autres couches, l’UI ne dépend pas des données, une fonctionnalité n’utilise une autre fonctionnalité que par son `index.ts`, et jamais un backend précis (Supabase ou démo).

Tests :

- unitaires (Vitest + Testing Library) dans `tests/` ;
- tests « golden » qui comparent les règles de PR à l’ancienne application (`tests/golden`) ;
- de bout en bout avec Playwright et contrôle d’accessibilité axe (`tests/e2e`) ;
- seuils de couverture calés sur le niveau actuel (`vitest.config.ts`) : ils empêchent la couverture de baisser.

---

## Sécurité — actions à faire

- [x] **Jouer `2026-12-18_multi_utilisateurs.sql`** : tant qu’il n’est pas joué, la RLS reste ouverte (`app_all`) et la clé anon, présente dans l’historique du dépôt, donne accès à tout.
- [ ] Une fois la RLS par compte active, la clé anon peut rester publique ; la changer reste conseillé.
- [x] **Jouer `2026-12-23_securite.sql`** (version sans clé sur `session_exercises`).
- [ ] Vérifier que les clés étrangères `performances.exercise_id` et `performances.variant_id` ne sont **pas** en `ON DELETE CASCADE`. L’application refuse déjà de supprimer un exercice ou une variante avec historique, mais la base doit aussi protéger les performances.
- [ ] Vérifier que `performances.performance_date` est de type `date`.
- [ ] Exporter le schéma (DDL) actuel comme référence.
- [x] Lancer `npm audit` et corriger les vulnérabilités (décembre 2026 : Capacitor 8.7.1 ; restent 2 failles modérées `glob` / `minimatch` dans `@capacitor/cli`, outil de build absent de l’APK).

---

## Fonctionnalités de l’ancienne version non reprises

- Conseils et notes rapides.
- Statistiques globales des records, copie Excel, pied de page de statistiques, graphiques de volume et de charge maximale.
- Page de partage publique.
- Ancien bandeau d’accueil.

L’ancienne application reste consultable dans `legacy/`.

---

## Dépannage

**Tout reste sur « Chargement… » puis « Impossible de charger… »**
L’application ne joint pas Supabase. Ouvrir la console du navigateur (F12) :

- `net::ERR_NAME_NOT_RESOLVED` : l’adresse `VITE_SUPABASE_URL` n’existe pas. Le projet a été supprimé, ou l’URL est fausse. Copier l’URL depuis **Supabase > Project Settings > API**.
- Erreur 540 ou projet « paused » : réactiver le projet dans le tableau de bord Supabase (les projets gratuits sont mis en pause après une période d’inactivité).
- Erreur 401 : clé `VITE_SUPABASE_ANON_KEY` invalide.

Après avoir modifié `.env.local`, **redémarrer** `npm run dev`.

**« Configuration Supabase manquante »**
`VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` est vide. Renseigner `.env.local`, ou lancer `npm run dev:mock`.

**« Could not embed… more than one relationship » (PGRST201)**
Deux clés étrangères relient les mêmes tables, souvent après un script SQL. Rejouer `scripts/sql/2026-12-23_securite.sql`, qui retire celles en trop sur `session_exercises`.

**Port 5173 déjà utilisé**
Un autre `npm run dev` tourne encore. L’arrêter avant d’en lancer un nouveau.
