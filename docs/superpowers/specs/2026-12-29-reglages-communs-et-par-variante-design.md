# Réglages et remarques du coach : communs à toutes les variantes et propres à une variante

Date : 2026-12-29. Statut : validé par Ruddy (« oui les deux, vas-y fais le code »).

## Pourquoi

Un réglage n'existait que par variante (décision du début : « une remarque par variante »).
Un réglage commun (« banc cran 3 ») devait être recopié dans chaque variante. Les remarques du
coach avaient déjà « générale + par variante », mais en deux blocs séparés sur la fiche.

## Objectifs

- Réglage commun à toutes les variantes, plus un réglage propre à une variante si besoin.
- Même présentation pour les réglages et les remarques du coach.
- Saisie agréable : pas de pile de champs vides.

Hors objectifs : déplacer les données en base (pas de migration Supabase).

## Approche retenue

- Réglage commun rangé dans le journal, à côté des réglages de variante, sous la clé réservée `*`
  (`setups[exerciseId]['*']`). Pas de migration ; une ancienne version de l'appli l'ignore.
- Remarque générale du coach : inchangée (colonne de l'exercice).
- Affichage : le commun d'abord, puis celui de la variante.

Écartée : une nouvelle colonne en base pour le réglage commun (migration pour rien).

## Comportement

- **Séance** : la carte montre le réglage commun puis celui de la variante en cours, précédé d'une
  pastille au nom de la variante ; même chose pour les remarques du coach. Le crayon ouvre une
  fenêtre à deux champs : « Toutes les variantes » et « Seulement « Pause » ».
- **Fiche exercice** : bloc « Remarques du coach » puis bloc « Réglages ». Chacun : un champ
  « toutes les variantes », les variantes qui ont déjà un texte, puis des pastilles « + Pause »
  pour en ajouter une. Un champ ajouté reste visible pendant la visite, même vidé.
- **Exercice à une seule variante** : un seul champ « Réglage », sans parler de variantes. Il
  montre le commun et l'ancien réglage de la variante ; à l'enregistrement, tout devient commun.
  Remarques du coach : un champ « Remarques du coach » (l'ancienne remarque de variante, s'il y en
  a une, reste affichée dans son champ).
- **Compte rendu, vue de séance du programme** : même mélange, le commun d'abord.
- Les réglages existants restent sur leur variante : rien n'est perdu.
- L'écran « Remarques du coach » d'une séance reprend le bloc de la fiche.

## Aussi demandé

« Enlève le chronomètre » : aucun chronomètre dans le code de cette branche (le minuteur de repos
n'existe que sur la branche non fusionnée `claude/festive-gauss-711rar`) : à préciser avec Ruddy.
