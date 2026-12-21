/**
 * Pages légales GDG Lomé : modèles par défaut (identiques à api/lib/legal.php)
 * et petit rendu Markdown sûr (titres ##, listes -, paragraphes, **gras**, liens).
 */

export interface LegalPagesData {
  legalNoticeTitle: string;
  legalNoticeContent: string;
  privacyPolicyTitle: string;
  privacyPolicyContent: string;
  legalUpdatedAt: string | null;
}

export const DEFAULT_LEGAL_NOTICE_TITLE = "Mentions légales";
export const DEFAULT_PRIVACY_POLICY_TITLE = "Politique de confidentialité & RGPD";

export const DEFAULT_LEGAL_NOTICE_CONTENT = "## 1. Éditeur du site\n\nLe présent site est édité par **GDG Lomé (Google Developer Group Lomé)**, communauté indépendante de développeurs, designers et passionnés des technologies à Lomé, Togo, soutenue par **Google for Developers** dans le cadre du programme Google Developer Groups.\n\n- **Nom de la communauté :** GDG Lomé (Google Developer Group Lomé)\n- **Siège :** Lomé, Togo\n- **Contact officiel :** info@gdglome.org\n- **Site web :** https://gdglome.org\n\nGDG Lomé est une communauté bénévole et indépendante. Elle n'est pas une filiale de Google LLC et agit dans le respect des règles du programme Google Developer Groups.\n\n## 2. Responsabilité éditoriale\n\nLa responsabilité éditoriale du site est assurée par le **Lead du GDG Lomé**, avec le soutien de la **Core Team** de la communauté. Les contenus publiés (agenda, archives, articles, photos, descriptions d'événements) sont relus par l'équipe organisatrice avant leur mise en ligne.\n\nPour toute demande de correction, de retrait de contenu ou de signalement, écrivez-nous à info@gdglome.org.\n\n## 3. Hébergement\n\n- **Site web et console d'administration :** Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — https://vercel.com\n- **API et base de données :** Hostinger International Ltd. — https://www.hostinger.com\n\n## 4. Propriété intellectuelle\n\nLes marques, logos et dénominations **Google**, **Google Developer Groups**, **GDG**, **DevFest**, **Android**, **Flutter**, **Firebase** et **Google Cloud** appartiennent à Google LLC. Leur utilisation sur ce site se fait dans le cadre du programme Google Developer Groups et ne confère aucun droit de reproduction à des tiers.\n\nLes contenus communautaires (textes, photographies, visuels, logos GDG Lomé, supports de présentation) sont la propriété de GDG Lomé ou de leurs auteurs respectifs, qui ont autorisé leur diffusion. Toute reproduction, représentation ou diffusion, totale ou partielle, sans autorisation écrite préalable est interdite, sauf usage privé ou citation courte mentionnant la source.\n\nLes photographies prises lors des événements peuvent représenter des participants. Toute personne souhaitant le retrait d'une photo sur laquelle elle apparaît peut en faire la demande à info@gdglome.org.\n\n## 5. Responsabilité\n\nGDG Lomé s'efforce de fournir des informations exactes et à jour (dates, lieux, programmes, intervenants). Toutefois, les informations peuvent évoluer : un événement peut être reporté, déplacé ou annulé. GDG Lomé ne saurait être tenue responsable des erreurs, omissions ou indisponibilités temporaires du site.\n\nLes inscriptions, candidatures et commandes effectuées via le site sont traitées conformément à notre Politique de confidentialité.\n\n## 6. Liens externes\n\nLe site peut contenir des liens vers des sites tiers (GDG Community Dev, réseaux sociaux, plateformes de billetterie, sites de partenaires ou de sponsors). GDG Lomé n'exerce aucun contrôle sur ces sites et décline toute responsabilité quant à leur contenu, leur disponibilité ou leurs pratiques en matière de données personnelles.\n\n## 7. Données personnelles\n\nLe traitement des données personnelles collectées sur ce site est décrit dans notre **Politique de confidentialité & RGPD**, accessible depuis le pied de page du site.\n\n## 8. Droit applicable\n\nLes présentes mentions légales sont régies par le droit togolais. En cas de litige, et à défaut de résolution amiable, les tribunaux compétents de Lomé seront seuls compétents.\n\n## 9. Contact\n\nPour toute question relative au site ou aux présentes mentions légales : **info@gdglome.org**.";

export const DEFAULT_PRIVACY_POLICY_CONTENT = "## 1. Qui est responsable du traitement ?\n\nLe responsable du traitement des données personnelles collectées sur ce site est **GDG Lomé (Google Developer Group Lomé)**, communauté indépendante de développeurs à Lomé, Togo, soutenue par Google for Developers.\n\nContact pour toute question relative à vos données : **info@gdglome.org**.\n\n## 2. Cadre légal applicable\n\nGDG Lomé traite les données personnelles dans le respect de la **loi togolaise n° 2019-014 relative à la protection des données à caractère personnel**, dont l'application est contrôlée par l'**Instance de protection des données à caractère personnel (IPDCP)**, ainsi que des principes du **Règlement général sur la protection des données (RGPD)** de l'Union européenne : licéité, loyauté, transparence, limitation des finalités, minimisation, exactitude, limitation de la conservation, intégrité et confidentialité.\n\n## 3. Données que nous collectons\n\nNous collectons uniquement les données nécessaires aux activités de la communauté :\n\n- **Inscriptions aux événements :** nom et prénom, adresse email, numéro de téléphone ou WhatsApp, profession ou statut, et réponses aux questions propres à chaque événement. Un billet avec QR code peut vous être envoyé pour le check-in.\n- **Candidatures (speakers, bénévoles, médias, partenaires communautaires, sponsors) :** identité, coordonnées, présentation, liens vers vos réseaux sociaux ou portfolio (LinkedIn, X, Instagram, GitHub), photo et documents joints le cas échéant.\n- **Newsletter et alertes :** adresse email, et prénom si vous le renseignez.\n- **Objets perdus & trouvés :** nom, coordonnées de contact et description de l'objet, afin de permettre sa restitution.\n- **Boutique goodies :** nom, coordonnées, articles commandés et informations nécessaires au suivi de la commande.\n- **Attestations de participation :** nom, email et événement concerné, utilisés pour générer et envoyer l'attestation PDF.\n- **Messages de contact :** contenu de votre message et coordonnées fournies.\n\n## 4. Statistiques de visites anonymisées\n\nPour comprendre l'audience du site, nous mesurons les pages consultées de manière **anonymisée** :\n\n- **Aucun cookie publicitaire** ni traceur tiers n'est déposé sur votre navigateur.\n- **Aucune revente ni partage** de données à des fins commerciales ou publicitaires.\n- Votre **adresse IP n'est jamais stockée en clair** : elle sert uniquement à calculer un identifiant technique anonyme renouvelé chaque jour, qui ne permet pas de vous identifier.\n- La **géolocalisation est agrégée** au niveau du pays, de la région ou de la ville, à partir d'informations techniques fournies par l'hébergeur, uniquement pour produire des statistiques globales (par exemple : « 60 % des visites viennent du Togo »).\n- Le type d'appareil (mobile ou ordinateur) et le site d'origine de la visite peuvent être comptabilisés de façon globale.\n\nCes statistiques ne permettent pas de suivre une personne d'un jour à l'autre ni de l'identifier.\n\n## 5. Pourquoi nous utilisons vos données\n\n- Gérer les inscriptions, la liste d'attente, les billets QR et le check-in des événements.\n- Traiter les candidatures aux appels à participation (speakers, bénévoles, médias, partenaires, sponsors).\n- Envoyer la newsletter et les informations sur les événements, uniquement si vous y êtes inscrit.\n- Envoyer les emails liés à un événement (confirmation, rappel, remerciement et demande d'avis après l'événement).\n- Générer et délivrer les attestations de participation.\n- Gérer les objets perdus et les commandes de la boutique.\n- Mesurer l'audience du site de façon anonymisée afin d'améliorer nos contenus.\n\n## 6. Bases légales\n\n- **Exécution de mesures précontractuelles ou contractuelles :** gestion de votre inscription, de votre candidature ou de votre commande.\n- **Consentement :** inscription à la newsletter, publication de votre profil bénévole ou intervenant sur le site public, utilisation de votre photo.\n- **Intérêt légitime :** organisation et sécurité des événements, statistiques anonymisées, réponse à vos messages.\n- **Obligation légale :** conservation de certaines informations lorsque la loi l'exige.\n\n## 7. Destinataires des données\n\nVos données sont accessibles uniquement aux membres autorisés de la Core Team du GDG Lomé et aux prestataires techniques nécessaires au fonctionnement du site :\n\n- **Vercel** (hébergement du site web) ;\n- **Hostinger** (hébergement de l'API, de la base de données et envoi des emails) ;\n- **MailerLite**, le cas échéant, pour l'envoi de la newsletter.\n\nCes prestataires agissent pour le compte de GDG Lomé et ne peuvent pas utiliser vos données à d'autres fins. Certaines données peuvent être hébergées hors du Togo par ces prestataires, qui appliquent des mesures de protection reconnues.\n\n## 8. Durée de conservation\n\n- **Inscriptions, check-in et candidatures :** pendant la durée de l'événement concerné, puis jusqu'à 3 ans pour le suivi de la communauté, sauf demande de suppression.\n- **Newsletter :** jusqu'à votre désinscription.\n- **Objets perdus :** jusqu'à la restitution de l'objet, puis 12 mois au maximum.\n- **Attestations :** les informations nécessaires à la vérification d'une attestation peuvent être conservées tant que l'attestation reste valable.\n- **Statistiques de visites :** conservées sous forme anonymisée à des fins d'analyse globale.\n\n## 9. Vos droits\n\nConformément à la loi n° 2019-014 et aux principes du RGPD, vous disposez des droits suivants :\n\n- **Droit d'accès :** obtenir la confirmation que vos données sont traitées et en recevoir une copie.\n- **Droit de rectification :** faire corriger des données inexactes ou incomplètes.\n- **Droit de suppression :** demander l'effacement de vos données.\n- **Droit d'opposition et de limitation :** vous opposer à certains traitements ou en demander la limitation.\n- **Droit de retirer votre consentement** à tout moment, sans remettre en cause les traitements déjà effectués.\n- **Droit de désinscription :** chaque newsletter contient un lien de désinscription ; vous pouvez aussi nous écrire.\n\nPour exercer vos droits, écrivez à **info@gdglome.org** en précisant votre demande. Nous vous répondrons dans un délai raisonnable, et au plus tard dans un délai d'un mois. Vous pouvez également introduire une réclamation auprès de l'**Instance de protection des données à caractère personnel (IPDCP)** du Togo.\n\n## 10. Sécurité\n\nGDG Lomé met en œuvre des mesures techniques et organisationnelles adaptées pour protéger vos données : accès à la console d'administration protégé par mot de passe et double authentification, gestion des rôles et des permissions, journal des actions d'administration, connexions chiffrées (HTTPS) et limitation des accès aux seules personnes autorisées.\n\n## 11. Mineurs\n\nCertains événements peuvent accueillir des étudiants mineurs. Lorsque la loi l'exige, l'inscription d'un mineur doit être autorisée par son représentant légal.\n\n## 12. Modifications de cette politique\n\nCette politique peut être mise à jour pour refléter l'évolution du site ou de la réglementation. La date de dernière mise à jour est indiquée en haut de la page.\n\n## 13. Contact\n\nPour toute question sur cette politique ou sur vos données personnelles : **info@gdglome.org**.";

export const DEFAULT_LEGAL_PAGES: LegalPagesData = {
  legalNoticeTitle: DEFAULT_LEGAL_NOTICE_TITLE,
  legalNoticeContent: DEFAULT_LEGAL_NOTICE_CONTENT,
  privacyPolicyTitle: DEFAULT_PRIVACY_POLICY_TITLE,
  privacyPolicyContent: DEFAULT_PRIVACY_POLICY_CONTENT,
  legalUpdatedAt: null,
};

export type LegalBlock =
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "list"; items: string[] }
  | { type: "paragraph"; text: string };

export function slugifyHeading(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Découpe un texte Markdown simple en blocs. Le HTML éventuel n'est jamais interprété. */
export function parseLegalMarkdown(source: string): LegalBlock[] {
  const lines = (source || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  const seen = new Map<string, number>();
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: "list", items: list });
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      flushParagraph();
      flushList();
      const text = h[2].replace(/\s*#+\s*$/, "").trim();
      const base = slugifyHeading(text) || "section";
      const n = (seen.get(base) || 0) + 1;
      seen.set(base, n);
      blocks.push({ type: "heading", level: h[1].length >= 3 ? 3 : 2, text, id: n > 1 ? base + "-" + n : base });
      continue;
    }
    const li = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      flushParagraph();
      list.push(li[1].trim());
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}
