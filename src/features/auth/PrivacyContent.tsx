import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/ui';
import styles from './Privacy.module.css';

/** Date de la version en vigueur, à changer à chaque modification du texte. */
const PRIVACY_UPDATED = '22 décembre 2026';

const contact = import.meta.env.VITE_CONTACT_EMAIL?.trim();

interface Block { icon: IconName; title: string; body: ReactNode }

const BLOCKS: Block[] = [
  {
    icon: 'user',
    title: 'Ce que l’app enregistre',
    body: (
      <ul>
        <li><strong>Ton compte</strong> : prénom, e-mail, mot de passe (chiffré, jamais lisible), date d’acceptation de cette politique.</li>
        <li><strong>Ton entraînement</strong> : exercices, séances, séries, records, notes et comptes rendus.</li>
        <li>
          <strong>Ton bien-être</strong> : sommeil, siestes, énergie et ressenti saisis dans le journal. Ce sont des données
          sensibles : elles ne sont enregistrées qu’avec ton accord, donné à l’inscription. Le suivi du sommeil se coupe dans
          Réglages, Suivis.
        </li>
        <li>
          <strong>Tes captures nutrition</strong>, si tu en ajoutes : images rangées dans un espace privé, réduites avant l’envoi
          (la position GPS de la photo n’est pas gardée). Tu peux les supprimer une par une.
        </li>
      </ul>
    ),
  },
  {
    icon: 'dumbbell',
    title: 'Pourquoi',
    body: (
      <p>
        Uniquement pour faire fonctionner l’app : ton programme, tes records, tes bilans. <strong>Aucune publicité, aucune
        revente, aucun pistage</strong>, aucun outil de mesure d’audience.
      </p>
    ),
  },
  {
    icon: 'cloud',
    title: 'Où elles sont stockées',
    body: (
      <ul>
        <li>Dans une base <strong>Supabase</strong> (hébergeur de bases de données). La base vérifie à chaque requête que tu ne lis que tes propres lignes.</li>
        <li>
          Les codes de confirmation sont envoyés par <strong>Gmail</strong> (service d’envoi d’e-mails de Google), qui ne
          reçoit que ton adresse e-mail, ton prénom et le code.
        </li>
        <li>Sur ton téléphone : la séance en cours, tes réglages d’affichage et les séries en attente d’envoi hors ligne.</li>
        <li>
          Dans <strong>ton</strong> Google Sheets, seulement si tu le relies toi-même : tes records partent alors vers ton
          compte Google.
        </li>
      </ul>
    ),
  },
  {
    icon: 'lock',
    title: 'Qui y a accès',
    body: (
      <p>
        Toi seul depuis l’app, et ton coach si tu en acceptes un (voir ci-dessous). La personne qui administre l’app peut
        techniquement accéder à la base pour la maintenance ; elle ne consulte pas tes données sans ta demande et ne les
        transmet à personne.
      </p>
    ),
  },
  {
    icon: 'user',
    title: 'Partage avec un coach',
    body: (
      <ul>
        <li>
          Un coach peut t’inviter avec l’e-mail de ton compte. <strong>Rien n’est partagé tant que tu n’as pas accepté</strong> ;
          une invitation sans réponse expire au bout de 14 jours.
        </li>
        <li>
          En acceptant, tu donnes un <strong>accord explicite et séparé</strong> : ton coach voit tout ton entraînement, ton journal
          (énergie, ressentis), tes bilans, tes <strong>captures nutrition</strong> et ton <strong>sommeil</strong> s’il est suivi, qui sont des données de santé. La date de ton accord est enregistrée.
        </li>
        <li>Il peut modifier ton programme (séances, exercices), jamais tes séries, ton journal, ton sommeil ni tes captures.</li>
        <li>Ses notes privées sur toi restent les siennes : elles sont effacées quand le lien prend fin.</li>
        <li>
          <strong>Retrait de l’accord</strong> à tout moment : Réglages, Mon coach, « Mettre fin ». L’accès du coach est coupé aussitôt
          (une image déjà ouverte chez lui s’efface au plus tard 30 minutes après).
          Ton coach peut aussi mettre fin au lien.
        </li>
        <li>Un seul coach à la fois. Supprimer ton compte efface aussi les liens et invitations.</li>
      </ul>
    ),
  },
  {
    icon: 'calendar',
    title: 'Combien de temps',
    body: <p>Tant que ton compte existe. Supprimer ton compte efface immédiatement toutes tes données.</p>,
  },
  {
    icon: 'check',
    title: 'Tes droits',
    body: (
      <ul>
        <li><strong>Accès et portabilité</strong> : Réglages, Données, « Exporter mes données » (fichier JSON).</li>
        <li><strong>Rectification</strong> : tout se modifie dans l’app (séries, records, journal).</li>
        <li><strong>Effacement et retrait du consentement</strong> : Réglages, « Supprimer mon compte » ; pour le seul partage avec un coach : Réglages, Mon coach.</li>
        <li>Tu peux aussi adresser une réclamation à la CNIL (cnil.fr).</li>
      </ul>
    ),
  },
];

/** Texte de la politique de confidentialité, partagé par la page publique et le panneau de l'inscription. */
export function PrivacyContent() {
  return (
    <div className={styles.blocks}>
      {BLOCKS.map((b) => (
        <section key={b.title} className={styles.block}>
          <h2 className={styles.blockTitle}>
            <span className={styles.blockIcon} aria-hidden="true">
              <Icon name={b.icon} size={20} />
            </span>
            {b.title}
          </h2>
          <div className={styles.blockBody}>{b.body}</div>
        </section>
      ))}
      <p className={styles.meta}>
        {contact ? <>Contact : <a href={`mailto:${contact}`}>{contact}</a>. </> : 'Contact : la personne qui t’a donné l’app. '}
        Version du {PRIVACY_UPDATED}.
      </p>
    </div>
  );
}
