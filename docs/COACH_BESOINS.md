# Partie coach — besoins à valider

Branche `coach`, pas de déploiement prévu tout de suite. Ce document sert à **décider** avant d'écrire du code.

**Comment remplir** : coche `[x]` ce que tu veux. Pour les questions, coche une seule réponse (sauf « plusieurs choix »). Ajoute tes remarques sous `> ` où tu veux. ⭐ = recommandation, ⚠ = piège (cher pour peu de valeur).

Règles déjà décidées :

- Tout le monde peut devenir coach (rôle qu'on s'attribue).
- Le coach invite un athlète par son e-mail ; l'athlète doit accepter.
- Un athlète a **un seul coach** à la fois.
- Retours vocaux : probablement WhatsApp.

---

## Partie A — Questions de fond

Elles changent la taille du projet. Commence par celles-ci.

### A1. Qui construit le programme de l'athlète (séances A/B, exercices, variantes) ?

- [ ] ⭐ L'athlète. Le coach **lit et commente**, il propose des changements par écrit, l'athlète les applique.
- [ ] Le coach modifie **directement** le programme de l'athlète. ⚠ Projet 3 à 4 fois plus gros : écriture chez l'athlète, conflits avec la file hors ligne.
- [ ] Le coach fixe seulement les **cibles de PR** de la prochaine séance (« Squat : tente 6 × 95 »), l'athlète garde le reste.
- [x] **Les deux** peuvent modifier le programme (décidé le 18/12/2026 : le plus simple et modulable pour l'utilisateur) mais il ne cible pas les prs (marque ça dans un fichier futur fonctionnalité peut-être).

> Faisable sans gros risque : seules les séries passent par la file hors ligne ; le programme (séances, exercices, variantes) s'enregistre déjà en ligne, ligne par ligne. Conflit possible = « le dernier qui enregistre gagne » sur une même séance. Les remarques du coach par variante, aujourd'hui dans le bloc `journal`, doivent passer dans une table à part.

### A2. Le coach est-il aussi athlète dans le même compte ?

- [x] ⭐ Oui : un seul compte, un onglet ou un bouton « Coach » en plus. Commentaire : peut-être pas qu'un onglet à voir comment on gère tout ça analyse pour voir je veux pas une application avec un onglet surchargé
- [ ] Non : un compte séparé pour coacher.

> 

### A3. Comment l'athlète apprend-il qu'il est invité ?

- [x] ⭐ Dans l'app, à la prochaine ouverture (carte sur l'Accueil). Zéro infrastructure.
- [ ] Dans l'app **et** par e-mail (Gmail `mymuscle2@gmail.com`, partagé avec les codes de connexion, ~500 envois/jour).
- [x] Le coach donne un **code d'invitation** (par WhatsApp), l'athlète le tape dans l'app.

> Les 2 peuvent être bien privelegie le premieron verra pour le 2e rajoute le dans les futurs fonctionalités

### A4. Que voit le coach ?

- [ ] ⭐ L'entraînement (séances, comptes rendus, énergie, ressentis, records, bilans) ; **sommeil et siestes seulement si l'athlète coche une case à part**.
- [x] Tout, journal et sommeil compris, dès l'acceptation (fait attention de respecter les lois le rgpd tout ça). 
- [ ] L'athlète choisit écran par écran. ⚠ Chaque réglage est à tester partout.

> 

### A5. Qui écrit les « remarques du coach » (par exercice / variante) une fois un coach lié ?

Aujourd'hui c'est l'athlète qui les recopie.

- [ ] ⭐ Le coach seul ; l'athlète les lit sans pouvoir les modifier.
- [ ] Les deux.
- [ ] Le coach écrit les siennes, l'athlète garde des « notes perso » séparées.

> je pense que pour le moment c'est l'athlete les recopie c'est plus simple

### A6. Niveau de détail des retours sur une séance

- [ ] Un texte global par séance.
- [ ] ⭐ Global + un texte par exercice.
- [ ] Global + exercice + série + réactions rapides (👍 🔥 ⚠).

> c'est des vocaux souvent c'est pour ça que c'est compliqué

### A7. Vidéos des séries

- [ ] Liens seulement (Drive, Photos partagé) collés sur une série : 0 stockage.
- [ ] ⭐ Filmées **dans l'app** : 480p, sans son, 90 s max (~4 Mo pour 40 s), effacées automatiquement après visionnage.
- [ ] Les deux.

A s'occuper après

Si filmées dans l'app, effacées combien de jours **après que le coach les a vues** :

- [ ] 7 jours ⭐
- [ ] 14 jours
- [ ] 30 jours
- [ ] Le coach peut marquer une vidéo « à garder » (plusieurs choix possibles avec la ligne au-dessus)

> plus tard

### A8. Vocaux du coach

- [ ] ⭐ Restent sur WhatsApp, avec un bouton « Ouvrir WhatsApp » sur la fiche de l'athlète.
- [ ] Dans l'app, attachés à la séance (~0,2 Mo par minute). Plus tard.

> à s'occuper plus tard

### A9. Notifications

- [x] ⭐ Pas de notification au début : badges et cartes dans l'app à l'ouverture.
- [ ] Notifications Android (push) dès le début : +2 à 3 jours de travail, projet Firebase à créer.

Pour quels événements (plusieurs choix) :

- [ ] Invitation reçue (athlète)
- [ ] Invitation acceptée / refusée (coach)
- [ ] Séance terminée (coach)
- [ ] Nouveau retour du coach (athlète)
- [ ] Vidéo envoyée (coach)
- [ ] Alerte douleur / énergie basse (coach)

> 

### A10. Quand la relation se termine

- [x] ⭐ Le coach perd tout accès immédiatement ; ses retours restent visibles chez l'athlète.
- [ ] Les retours du coach sont supprimés.
- [ ] Le coach garde la lecture des séances de la période où il coachait.

> 

### A11. Écrans du coach

- [x] ⭐ Il réutilise les écrans existants en lecture seule (compte rendu, records, bilan, calendrier) + un tableau de bord dédié.
- [ ] Des écrans entièrement dédiés au coach.

> 

### A12. Combien d'athlètes au maximum pour un coach, au début ?

- [ ] Moins de 5
- [ ] 5 à 15
- [x] 15 à 30
- [ ] Plus de 30 (la vidéo dépasse alors le plan gratuit Supabase)

> j'ai pas de nombre pour le moment met ça y'aura pas bcp de coach de toute façon au debut

---

## Partie B — Fonctionnalités

Coche ce que tu veux. La colonne « Quand » est ma proposition (MVP = première version).

### B1. Relation coach / athlète

- [x] Réglages > « Je suis coach » (rôle qu'on s'attribue) — MVP
- [x] Inviter un athlète par e-mail — MVP
- [ ] Inviter un e-mail **sans compte** : l'invitation l'attend à l'inscription — MVP (j'ai pas compris celui là)
- [x] Écran d'acceptation qui montre clairement ce que le coach verra — MVP
- [x] Refuser une invitation — MVP
- [x] Mettre fin à la relation, d'un côté comme de l'autre, effet immédiat — MVP
- [ ] Changer de coach (fin de l'ancien + acceptation du nouveau) — MVP
- [x] Annuler une invitation envoyée (coach) — MVP
- [x] Anti-abus : 8 invitations en attente max, expiration à 14 jours — MVP
- [x] Politique de confidentialité mise à jour (partage avec le coach, données de santé) — MVP, obligatoire
- [ ] Historique « coaché par X du … au … » — plus tard

> 

### B2. Tableau de bord du coach

- [x] Liste des athlètes : cycle A/B, dernière séance (« il y a 2 j »), PR du bloc — MVP
- [x] **Séances à commenter** (boîte de réception, les plus anciennes d'abord) — MVP
- [x] Séance prévue mais manquée (d'après la semaine type) — MVP
- [ ] Alerte énergie basse — MVP. Seuil : un exercice ≤ ___/10
- [ ] Alerte mots de douleur dans les ressentis (« douleur », « mal », « tension », « blessure », « gêne », autres : ___) — MVP
- [ ] Alerte stagnation : exercice sans PR depuis 2 blocs du même cycle — V2
- [ ] Énergie basse plusieurs séances d'affilée — V2
- [ ] Sommeil < 6 h sur 3 nuits (si l'athlète l'a autorisé) — V2
- [x] Fin de bloc / bilan prêt — V2
- [ ] ⚠ Score de forme calculé — piège

> tout ce que j'ai coché dans la premiere version on verra le reste après

### B3. Lire les séances

- [x] Compte rendu d'une séance de l'athlète (même écran qu'aujourd'hui, en lecture seule) — MVP
- [x] Calendrier des séances passées — MVP
- [x] PDF et image récap générés côté coach — V2
- [ ] Comparaison avec la séance précédente du même nom — V2
- [ ] « Vu par le coach » affiché à l'athlète — V2
- [ ] ⚠ Suivre une séance en direct — piège

> 

### B4. Retours du coach

- [ ] Texte global sur la séance — MVP
- [ ] Texte par exercice — MVP
- [ ] Texte par série — V2
- [ ] « Vu, rien à dire » en un toucher — MVP
- [ ] Retour affiché à l'athlète : sur le compte rendu + carte « Nouveau retour du coach » sur l'Accueil — MVP
- [ ] Bouton « Ouvrir WhatsApp » avec l'athlète — MVP
- [ ] Réactions rapides (👍 🔥 ⚠ technique) — V2
- [ ] L'athlète répond au retour (un niveau) — V2
- [ ] Modèles de retours enregistrés (« Bon travail, garde la charge ») — V2
- [ ] Vocal dans l'app — plus tard
- [ ] ⚠ Le coach se filme en retour — piège

>  plus tard

### B5. Programme

- [ ] Remarques du coach écrites par le coach (générale + par variante), lues par l'athlète en séance — MVP
- [ ] Proposition de changement en texte (« remplacer leg ext par hack squat en B »), l'athlète coche « appliqué » — MVP
- [ ] Cibles de PR de la prochaine séance, affichées en séance — V2
- [ ] Consignes sommeil écrites par le coach — V2
- [ ] Le coach modifie directement séances / exercices / séries — voir A1 (gros)
- [ ] Le coach règle le cycle (durée, report) — plus tard
- [ ] ⚠ Bibliothèque de programmes à distribuer — piège

> 

### B6. Vidéos

- [ ] Lien vidéo collé sur une série — MVP
- [ ] Filmer dans l'app (480p, sans son, 90 s max) — V2
- [ ] Effacement automatique après visionnage — V2 (avec la ligne au-dessus)
- [ ] Commentaire du coach à un instant de la vidéo (« 0:07 genoux rentrent ») — V2
- [ ] Lecture au ralenti (×0,25) — V2, gratuit
- [ ] Limite de vidéos actives par athlète (ex. 10) — V2
- [ ] ⚠ Dessin sur la vidéo, comparaison côte à côte — piège
- [ ] ⚠ Vidéo HD / plus de 90 s — piège (quota plein en quelques jours)

> 

### B7. Records, bilan, journal

- [x] Tableau des records 1–30 reps de l'athlète — MVP
- [x] Bilan du bloc de l'athlète (PR, énergie, ressentis) — MVP
- [ ] Courbe de progression (e1RM) — V2
- [ ] Commentaire du coach sur le bloc + objectifs du prochain bloc — V2
- [x] Sommeil et siestes (14 dernières nuits), si l'athlète l'autorise — V2
- [x] Notes privées du coach sur un athlète (invisibles de l'athlète) — V2
- [ ] ⚠ Comparer les athlètes entre eux / classement — piège

> 

### B8. Hors ligne

- [] Coach : lecture en ligne seulement, message « hors ligne » propre — MVP
- [x] Athlète : retours du coach gardés sur le téléphone, lisibles en salle sans réseau — MVP
- [ ] « Dernière synchro il y a X » sur la fiche athlète — V2
- [ ] Le coach écrit un retour hors ligne (file d'envoi) — plus tard

> 

### B9. Hors champ (je propose de ne **pas** faire)

- [ ] Je veux quand même : messagerie complète dans l'app ⚠
- [ ] Je veux quand même : plusieurs coachs / salle / coach adjoint ⚠
- [ ] Je veux quand même : abonnement payant dans l'app ⚠
- [ ] Je veux quand même : résumé de séance par IA ⚠
- [ ] Je veux quand même : un athlète suit un ami en lecture seule

> 

---

## Partie C — Contraintes techniques (pour info, rien à cocher)

1. **Le coach est aussi athlète.** L'app lit aujourd'hui « toutes les lignes que la base me laisse voir ». Si on ouvrait simplement la base au coach, les données de ses athlètes se mélangeraient aux siennes. Le coach lira donc par des **fonctions dédiées** qui vérifient le lien et le consentement ; l'usage athlète ne change pas.
2. **Le coach écrit le programme de l'athlète (A1), jamais son journal.** Programme : écritures par des fonctions dédiées qui vérifient le lien. Retours, remarques et propositions : dans **les tables du coach**. Le journal de l'athlète est un seul bloc réécrit en entier à chaque sauvegarde : un ajout du coach y serait écrasé.
6. **La barre du bas est pleine** (5 onglets). L'espace coach passera par l'Accueil (carte) et les Réglages, pas par un 6e onglet.
7. **Mode démo** : tous les comptes démo partagent la même base locale ; il faudra un faux athlète pour montrer la partie coach.
3. **Vidéo sur le plan gratuit Supabase** : 1 Go de stockage, 50 Mo max par fichier, ~5 Go de trafic par mois. La caméra native filme en 60 à 150 Mo pour 30 s : il faut filmer dans l'app en 480p. Ça tient jusqu'à ~15 athlètes ; au-delà, Cloudflare R2 (gratuit, carte bancaire demandée).
4. **Suppression de compte** : liens, retours et vidéos doivent partir aussi ; les vidéos passent par l'API de stockage, pas par le SQL.
5. **Journal = données de santé** (RGPD, art. 9) : consentement explicite et séparé, retirable à tout moment.
