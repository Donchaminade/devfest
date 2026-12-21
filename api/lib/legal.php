<?php
declare(strict_types=1);

/**
 * Pages légales GDG Lomé : Mentions légales et Politique de confidentialité (RGPD).
 * Stockées dans site_settings (colonnes ajoutées par migration douce idempotente).
 * Une valeur vide signifie « utiliser le modèle GDG Lomé par défaut ».
 */

function ensureLegalColumns(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $alters = [
        ['site_settings', 'legal_notice_title', 'VARCHAR(200) NULL'],
        ['site_settings', 'legal_notice_content', 'MEDIUMTEXT NULL'],
        ['site_settings', 'privacy_policy_title', 'VARCHAR(200) NULL'],
        ['site_settings', 'privacy_policy_content', 'MEDIUMTEXT NULL'],
        ['site_settings', 'legal_updated_at', 'DATETIME NULL'],
    ];
    foreach ($alters as $item) {
        [$table, $column, $definition] = $item;
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
            $stmt->execute([$table, $column]);
            if ((int)$stmt->fetchColumn() === 0) {
                $pdo->exec('ALTER TABLE ' . $table . ' ADD COLUMN ' . $column . ' ' . $definition);
            }
        } catch (Throwable $e) {
            // Colonne deja presente ou ALTER restreint par l hebergeur.
        }
    }
}

function defaultLegalNoticeTitle(): string {
    return 'Mentions légales';
}

function defaultPrivacyPolicyTitle(): string {
    return 'Politique de confidentialité & RGPD';
}

function defaultLegalNoticeContent(): string {
    return <<<'TXT'
## 1. Éditeur du site

Le présent site est édité par **GDG Lomé (Google Developer Group Lomé)**, communauté indépendante de développeurs, designers et passionnés des technologies à Lomé, Togo, soutenue par **Google for Developers** dans le cadre du programme Google Developer Groups.

- **Nom de la communauté :** GDG Lomé (Google Developer Group Lomé)
- **Siège :** Lomé, Togo
- **Contact officiel :** info@gdglome.org
- **Site web :** https://gdglome.org

GDG Lomé est une communauté bénévole et indépendante. Elle n'est pas une filiale de Google LLC et agit dans le respect des règles du programme Google Developer Groups.

## 2. Responsabilité éditoriale

La responsabilité éditoriale du site est assurée par le **Lead du GDG Lomé**, avec le soutien de la **Core Team** de la communauté. Les contenus publiés (agenda, archives, articles, photos, descriptions d'événements) sont relus par l'équipe organisatrice avant leur mise en ligne.

Pour toute demande de correction, de retrait de contenu ou de signalement, écrivez-nous à info@gdglome.org.

## 3. Hébergement

- **Site web et console d'administration :** Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — https://vercel.com
- **API et base de données :** Hostinger International Ltd. — https://www.hostinger.com

## 4. Propriété intellectuelle

Les marques, logos et dénominations **Google**, **Google Developer Groups**, **GDG**, **DevFest**, **Android**, **Flutter**, **Firebase** et **Google Cloud** appartiennent à Google LLC. Leur utilisation sur ce site se fait dans le cadre du programme Google Developer Groups et ne confère aucun droit de reproduction à des tiers.

Les contenus communautaires (textes, photographies, visuels, logos GDG Lomé, supports de présentation) sont la propriété de GDG Lomé ou de leurs auteurs respectifs, qui ont autorisé leur diffusion. Toute reproduction, représentation ou diffusion, totale ou partielle, sans autorisation écrite préalable est interdite, sauf usage privé ou citation courte mentionnant la source.

Les photographies prises lors des événements peuvent représenter des participants. Toute personne souhaitant le retrait d'une photo sur laquelle elle apparaît peut en faire la demande à info@gdglome.org.

## 5. Responsabilité

GDG Lomé s'efforce de fournir des informations exactes et à jour (dates, lieux, programmes, intervenants). Toutefois, les informations peuvent évoluer : un événement peut être reporté, déplacé ou annulé. GDG Lomé ne saurait être tenue responsable des erreurs, omissions ou indisponibilités temporaires du site.

Les inscriptions, candidatures et commandes effectuées via le site sont traitées conformément à notre Politique de confidentialité.

## 6. Liens externes

Le site peut contenir des liens vers des sites tiers (GDG Community Dev, réseaux sociaux, plateformes de billetterie, sites de partenaires ou de sponsors). GDG Lomé n'exerce aucun contrôle sur ces sites et décline toute responsabilité quant à leur contenu, leur disponibilité ou leurs pratiques en matière de données personnelles.

## 7. Données personnelles

Le traitement des données personnelles collectées sur ce site est décrit dans notre **Politique de confidentialité & RGPD**, accessible depuis le pied de page du site.

## 8. Droit applicable

Les présentes mentions légales sont régies par le droit togolais. En cas de litige, et à défaut de résolution amiable, les tribunaux compétents de Lomé seront seuls compétents.

## 9. Contact

Pour toute question relative au site ou aux présentes mentions légales : **info@gdglome.org**.
TXT;
}

function defaultPrivacyPolicyContent(): string {
    return <<<'TXT'
## 1. Qui est responsable du traitement ?

Le responsable du traitement des données personnelles collectées sur ce site est **GDG Lomé (Google Developer Group Lomé)**, communauté indépendante de développeurs à Lomé, Togo, soutenue par Google for Developers.

Contact pour toute question relative à vos données : **info@gdglome.org**.

## 2. Cadre légal applicable

GDG Lomé traite les données personnelles dans le respect de la **loi togolaise n° 2019-014 relative à la protection des données à caractère personnel**, dont l'application est contrôlée par l'**Instance de protection des données à caractère personnel (IPDCP)**, ainsi que des principes du **Règlement général sur la protection des données (RGPD)** de l'Union européenne : licéité, loyauté, transparence, limitation des finalités, minimisation, exactitude, limitation de la conservation, intégrité et confidentialité.

## 3. Données que nous collectons

Nous collectons uniquement les données nécessaires aux activités de la communauté :

- **Inscriptions aux événements :** nom et prénom, adresse email, numéro de téléphone ou WhatsApp, profession ou statut, et réponses aux questions propres à chaque événement. Un billet avec QR code peut vous être envoyé pour le check-in.
- **Candidatures (speakers, bénévoles, médias, partenaires communautaires, sponsors) :** identité, coordonnées, présentation, liens vers vos réseaux sociaux ou portfolio (LinkedIn, X, Instagram, GitHub), photo et documents joints le cas échéant.
- **Newsletter et alertes :** adresse email, et prénom si vous le renseignez.
- **Objets perdus & trouvés :** nom, coordonnées de contact et description de l'objet, afin de permettre sa restitution.
- **Boutique goodies :** nom, coordonnées, articles commandés et informations nécessaires au suivi de la commande.
- **Attestations de participation :** nom, email et événement concerné, utilisés pour générer et envoyer l'attestation PDF.
- **Messages de contact :** contenu de votre message et coordonnées fournies.

## 4. Statistiques de visites anonymisées

Pour comprendre l'audience du site, nous mesurons les pages consultées de manière **anonymisée** :

- **Aucun cookie publicitaire** ni traceur tiers n'est déposé sur votre navigateur.
- **Aucune revente ni partage** de données à des fins commerciales ou publicitaires.
- Votre **adresse IP n'est jamais stockée en clair** : elle sert uniquement à calculer un identifiant technique anonyme renouvelé chaque jour, qui ne permet pas de vous identifier.
- La **géolocalisation est agrégée** au niveau du pays, de la région ou de la ville, à partir d'informations techniques fournies par l'hébergeur, uniquement pour produire des statistiques globales (par exemple : « 60 % des visites viennent du Togo »).
- Le type d'appareil (mobile ou ordinateur) et le site d'origine de la visite peuvent être comptabilisés de façon globale.

Ces statistiques ne permettent pas de suivre une personne d'un jour à l'autre ni de l'identifier.

## 5. Pourquoi nous utilisons vos données

- Gérer les inscriptions, la liste d'attente, les billets QR et le check-in des événements.
- Traiter les candidatures aux appels à participation (speakers, bénévoles, médias, partenaires, sponsors).
- Envoyer la newsletter et les informations sur les événements, uniquement si vous y êtes inscrit.
- Envoyer les emails liés à un événement (confirmation, rappel, remerciement et demande d'avis après l'événement).
- Générer et délivrer les attestations de participation.
- Gérer les objets perdus et les commandes de la boutique.
- Mesurer l'audience du site de façon anonymisée afin d'améliorer nos contenus.

## 6. Bases légales

- **Exécution de mesures précontractuelles ou contractuelles :** gestion de votre inscription, de votre candidature ou de votre commande.
- **Consentement :** inscription à la newsletter, publication de votre profil bénévole ou intervenant sur le site public, utilisation de votre photo.
- **Intérêt légitime :** organisation et sécurité des événements, statistiques anonymisées, réponse à vos messages.
- **Obligation légale :** conservation de certaines informations lorsque la loi l'exige.

## 7. Destinataires des données

Vos données sont accessibles uniquement aux membres autorisés de la Core Team du GDG Lomé et aux prestataires techniques nécessaires au fonctionnement du site :

- **Vercel** (hébergement du site web) ;
- **Hostinger** (hébergement de l'API, de la base de données et envoi des emails) ;
- **MailerLite**, le cas échéant, pour l'envoi de la newsletter.

Ces prestataires agissent pour le compte de GDG Lomé et ne peuvent pas utiliser vos données à d'autres fins. Certaines données peuvent être hébergées hors du Togo par ces prestataires, qui appliquent des mesures de protection reconnues.

## 8. Durée de conservation

- **Inscriptions, check-in et candidatures :** pendant la durée de l'événement concerné, puis jusqu'à 3 ans pour le suivi de la communauté, sauf demande de suppression.
- **Newsletter :** jusqu'à votre désinscription.
- **Objets perdus :** jusqu'à la restitution de l'objet, puis 12 mois au maximum.
- **Attestations :** les informations nécessaires à la vérification d'une attestation peuvent être conservées tant que l'attestation reste valable.
- **Statistiques de visites :** conservées sous forme anonymisée à des fins d'analyse globale.

## 9. Vos droits

Conformément à la loi n° 2019-014 et aux principes du RGPD, vous disposez des droits suivants :

- **Droit d'accès :** obtenir la confirmation que vos données sont traitées et en recevoir une copie.
- **Droit de rectification :** faire corriger des données inexactes ou incomplètes.
- **Droit de suppression :** demander l'effacement de vos données.
- **Droit d'opposition et de limitation :** vous opposer à certains traitements ou en demander la limitation.
- **Droit de retirer votre consentement** à tout moment, sans remettre en cause les traitements déjà effectués.
- **Droit de désinscription :** chaque newsletter contient un lien de désinscription ; vous pouvez aussi nous écrire.

Pour exercer vos droits, écrivez à **info@gdglome.org** en précisant votre demande. Nous vous répondrons dans un délai raisonnable, et au plus tard dans un délai d'un mois. Vous pouvez également introduire une réclamation auprès de l'**Instance de protection des données à caractère personnel (IPDCP)** du Togo.

## 10. Sécurité

GDG Lomé met en œuvre des mesures techniques et organisationnelles adaptées pour protéger vos données : accès à la console d'administration protégé par mot de passe et double authentification, gestion des rôles et des permissions, journal des actions d'administration, connexions chiffrées (HTTPS) et limitation des accès aux seules personnes autorisées.

## 11. Mineurs

Certains événements peuvent accueillir des étudiants mineurs. Lorsque la loi l'exige, l'inscription d'un mineur doit être autorisée par son représentant légal.

## 12. Modifications de cette politique

Cette politique peut être mise à jour pour refléter l'évolution du site ou de la réglementation. La date de dernière mise à jour est indiquée en haut de la page.

## 13. Contact

Pour toute question sur cette politique ou sur vos données personnelles : **info@gdglome.org**.
TXT;
}

/** Renvoie les champs légaux (valeurs enregistrées + valeurs effectives + modèles par défaut). */
function legalPagesFromDb(PDO $pdo): array {
    ensureLegalColumns($pdo);
    $row = null;
    try {
        $row = $pdo->query('SELECT legal_notice_title, legal_notice_content, privacy_policy_title, privacy_policy_content, legal_updated_at FROM site_settings WHERE id = 1')->fetch();
    } catch (Throwable $e) {
        $row = null;
    }
    if (!is_array($row)) $row = [];
    $pick = static function ($value, string $fallback): string {
        $v = trim((string)($value ?? ''));
        return $v !== '' ? $v : $fallback;
    };
    $dLegalTitle = defaultLegalNoticeTitle();
    $dLegalContent = defaultLegalNoticeContent();
    $dPrivacyTitle = defaultPrivacyPolicyTitle();
    $dPrivacyContent = defaultPrivacyPolicyContent();
    $updated = $row['legal_updated_at'] ?? null;
    return [
        'legalNoticeTitle' => $pick($row['legal_notice_title'] ?? null, $dLegalTitle),
        'legalNoticeContent' => $pick($row['legal_notice_content'] ?? null, $dLegalContent),
        'privacyPolicyTitle' => $pick($row['privacy_policy_title'] ?? null, $dPrivacyTitle),
        'privacyPolicyContent' => $pick($row['privacy_policy_content'] ?? null, $dPrivacyContent),
        'legalUpdatedAt' => $updated ? date('c', strtotime((string)$updated)) : null,
        'legalDefaults' => [
            'legalNoticeTitle' => $dLegalTitle,
            'legalNoticeContent' => $dLegalContent,
            'privacyPolicyTitle' => $dPrivacyTitle,
            'privacyPolicyContent' => $dPrivacyContent,
        ],
    ];
}

function legalHasAnyKey(array $b): bool {
    foreach (['legalNoticeTitle', 'legalNoticeContent', 'privacyPolicyTitle', 'privacyPolicyContent', 'resetLegalDefaults'] as $k) {
        if (array_key_exists($k, $b)) return true;
    }
    return false;
}

/**
 * Enregistre les pages légales. Une chaîne vide (ou resetLegalDefaults=true) rétablit le modèle GDG Lomé.
 * Retourne la liste des champs modifiés.
 */
function saveLegalPages(PDO $pdo, array $b): array {
    ensureLegalColumns($pdo);
    $pdo->exec('INSERT IGNORE INTO site_settings (id) VALUES (1)');
    $map = [
        'legalNoticeTitle' => ['legal_notice_title', 200],
        'legalNoticeContent' => ['legal_notice_content', 60000],
        'privacyPolicyTitle' => ['privacy_policy_title', 200],
        'privacyPolicyContent' => ['privacy_policy_content', 60000],
    ];
    $reset = !empty($b['resetLegalDefaults']);
    $sets = [];
    $vals = [];
    $changed = [];
    foreach ($map as $key => [$col, $max]) {
        if ($reset) {
            $sets[] = $col . ' = NULL';
            $changed[] = $key;
            continue;
        }
        if (!array_key_exists($key, $b)) continue;
        $v = trim(str_replace("\r\n", "\n", (string)($b[$key] ?? '')));
        if (function_exists('mb_substr')) $v = mb_substr($v, 0, $max);
        else $v = substr($v, 0, $max);
        $sets[] = $col . ' = ?';
        $vals[] = $v === '' ? null : $v;
        $changed[] = $key;
    }
    if (!$sets) return [];
    $sets[] = 'legal_updated_at = NOW()';
    $stmt = $pdo->prepare('UPDATE site_settings SET ' . implode(', ', $sets) . ' WHERE id = 1');
    $stmt->execute($vals);
    return $changed;
}
