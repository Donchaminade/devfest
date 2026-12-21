<?php
declare(strict_types=1);

/**
 * Page Contact GDG Lomé : coordonnées et réseaux sociaux éditables depuis l'admin,
 * messages envoyés depuis le formulaire public /contact (stockés + notifiés par email).
 * Les coordonnées sont stockées dans site_settings (colonnes ajoutées par migration douce idempotente).
 * Convention : NULL = valeur GDG Lomé par défaut ; chaîne vide = champ volontairement masqué.
 */

function ensureContactSchema(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $alters = [
        ['site_settings', 'contact_email', 'VARCHAR(190) NULL'],
        ['site_settings', 'contact_whatsapp', 'VARCHAR(500) NULL'],
        ['site_settings', 'contact_location', 'VARCHAR(200) NULL'],
        ['site_settings', 'contact_linkedin_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'contact_x_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'contact_instagram_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'contact_gdg_community_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'contact_github_url', 'VARCHAR(500) NULL'],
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
    try {
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS contact_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(190) NOT NULL,
                subject VARCHAR(180) NOT NULL DEFAULT '',
                message TEXT NOT NULL,
                status ENUM('new','read','replied','archived') NOT NULL DEFAULT 'new',
                ip_hash CHAR(64) NULL,
                email_sent TINYINT(1) NOT NULL DEFAULT 0,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_contact_messages_status (status),
                INDEX idx_contact_messages_created (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
    } catch (Throwable $e) {
        // Table deja presente ou creation restreinte par l hebergeur.
    }
}

function contactDefaults(): array {
    return [
        'contactEmail' => 'info@gdglome.org',
        'whatsappUrl' => 'https://wa.me/22899181626',
        'contactLocation' => 'Lomé, Togo',
        'linkedinUrl' => 'https://tg.linkedin.com/company/gdg-lome',
        'xUrl' => 'https://x.com/GDGLome',
        'instagramUrl' => 'https://www.instagram.com/gdglome',
        'gdgCommunityUrl' => 'https://gdg.community.dev/gdg-lome/',
        'githubUrl' => '',
    ];
}

/** Correspondance clé API -> colonne SQL. */
function contactColumnMap(): array {
    return [
        'contactEmail' => 'contact_email',
        'whatsappUrl' => 'contact_whatsapp',
        'contactLocation' => 'contact_location',
        'linkedinUrl' => 'contact_linkedin_url',
        'xUrl' => 'contact_x_url',
        'instagramUrl' => 'contact_instagram_url',
        'gdgCommunityUrl' => 'contact_gdg_community_url',
        'githubUrl' => 'contact_github_url',
    ];
}

function contactCut(string $value, int $max): string {
    $value = trim($value);
    if (function_exists('mb_substr')) return mb_substr($value, 0, $max, 'UTF-8');
    return substr($value, 0, $max);
}

/** Transforme un numéro ou un lien WhatsApp en lien https://wa.me/... (chaîne vide si invalide). */
function normalizeWhatsappContact(string $raw): string {
    $val = trim($raw);
    if ($val === '') return '';
    if (preg_match('#^(javascript|data|vbscript):#i', $val)) return '';
    if (preg_match('#^https?://#i', $val)) {
        return preg_match('#^https?://(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|www\.whatsapp\.com|whatsapp\.com)/#i', $val)
            ? substr($val, 0, 500)
            : '';
    }
    if (preg_match('#^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)/#i', $val)) {
        return substr('https://' . $val, 0, 500);
    }
    $digits = preg_replace('/\D+/', '', $val) ?? '';
    if (str_starts_with($digits, '00')) $digits = substr($digits, 2);
    if (strlen($digits) < 8 || strlen($digits) > 15) return '';
    return 'https://wa.me/' . $digits;
}

/** Numéro lisible déduit d'un lien wa.me (ex. +228 99 18 16 26), sinon chaîne vide. */
function whatsappDisplayFromUrl(string $url): string {
    if (!preg_match('#^https?://(?:wa\.me|api\.whatsapp\.com/send)/?\??(?:phone=)?\+?(\d{8,15})#i', $url, $m)) return '';
    $d = $m[1];
    if (str_starts_with($d, '228') && strlen($d) === 11) {
        return '+228 ' . trim(chunk_split(substr($d, 3), 2, ' '));
    }
    return '+' . $d;
}

function normalizeContactSocialUrl(string $platform, string $raw): string {
    $val = trim($raw);
    if ($val === '') return '';
    if (preg_match('#^(javascript|data|vbscript|mailto):#i', $val)) return '';
    if (preg_match('#^https?://#i', $val)) return substr($val, 0, 500);
    if ($platform === 'gdg') {
        return substr('https://' . ltrim($val, '/'), 0, 500);
    }
    return normalizeSocialUrl($platform, $val);
}

/** Coordonnées et réseaux sociaux (valeurs par défaut GDG Lomé si non renseignées). */
function contactInfoFromDb(PDO $pdo): array {
    $defaults = contactDefaults();
    try {
        ensureContactSchema($pdo);
        $row = $pdo->query('SELECT contact_email, contact_whatsapp, contact_location, contact_linkedin_url, contact_x_url, contact_instagram_url, contact_gdg_community_url, contact_github_url FROM site_settings WHERE id = 1')->fetch();
    } catch (Throwable $e) {
        $row = null;
    }
    $out = [];
    foreach (contactColumnMap() as $key => $col) {
        $raw = is_array($row) && array_key_exists($col, $row) ? $row[$col] : null;
        $out[$key] = $raw === null ? $defaults[$key] : trim((string)$raw);
    }
    $out['contactPhone'] = whatsappDisplayFromUrl($out['whatsappUrl']);
    return $out;
}

function contactHasAnyKey(array $b): bool {
    foreach (array_keys(contactColumnMap()) as $k) {
        if (array_key_exists($k, $b)) return true;
    }
    return array_key_exists('contactPhone', $b);
}

/**
 * Met à jour uniquement les coordonnées / réseaux fournis (mise à jour partielle),
 * sans toucher aux réglages d'inscription, de boutique, de sponsoring, aux pages légales ou à la maintenance.
 * Une valeur vide masque le champ sur le site public.
 */
function saveContactSettings(PDO $pdo, array $b): void {
    ensureContactSchema($pdo);
    $pdo->exec('INSERT IGNORE INTO site_settings (id) VALUES (1)');
    if (!array_key_exists('whatsappUrl', $b) && array_key_exists('contactPhone', $b)) {
        $b['whatsappUrl'] = $b['contactPhone'];
    }
    $sets = [];
    $params = [];
    foreach (contactColumnMap() as $key => $col) {
        if (!array_key_exists($key, $b)) continue;
        $raw = is_scalar($b[$key]) || $b[$key] === null ? trim((string)($b[$key] ?? '')) : '';
        if ($raw === '') {
            $sets[] = $col . ' = ?';
            $params[] = '';
            continue;
        }
        if ($key === 'contactEmail') {
            if (!filter_var($raw, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $raw)) {
                jsonError('Adresse email de contact invalide.', 422);
            }
            $value = strtolower(contactCut($raw, 190));
        } elseif ($key === 'whatsappUrl') {
            $value = normalizeWhatsappContact($raw);
            if ($value === '') jsonError('Numéro ou lien WhatsApp invalide.', 422);
        } elseif ($key === 'contactLocation') {
            $value = contactCut(strip_tags($raw), 200);
        } else {
            $platform = ['linkedinUrl' => 'linkedin', 'xUrl' => 'x', 'instagramUrl' => 'instagram', 'gdgCommunityUrl' => 'gdg', 'githubUrl' => 'github'][$key];
            $value = normalizeContactSocialUrl($platform, $raw);
            if ($value === '' || !filter_var($value, FILTER_VALIDATE_URL)) jsonError('Lien invalide pour « ' . $key .' ».', 422);
        }
        $sets[] = $col . ' = ?';
        $params[] = $value;
    }
    if (!$sets) return;
    $stmt = $pdo->prepare('UPDATE site_settings SET ' . implode(', ', $sets) . ' WHERE id = 1');
    $stmt->execute($params);
}

function contactIpHash(): string {
    $salt = envVal('JWT_SECRET', 'gdg-lome');
    $ip = function_exists('analyticsClientIp') ? analyticsClientIp() : clientIp();
    return hash_hmac('sha256', $ip . '|' . gmdate('Y-m-d'), $salt);
}

function contactMessageRow(array $r): array {
    return [
        'id' => (int)$r['id'],
        'name' => (string)$r['name'],
        'email' => (string)$r['email'],
        'subject' => (string)$r['subject'],
        'message' => (string)$r['message'],
        'status' => (string)$r['status'],
        'emailSent' => (bool)(int)($r['email_sent'] ?? 0),
        'createdAt' => (string)$r['created_at'],
        'updatedAt' => (string)($r['updated_at'] ?? $r['created_at']),
    ];
}

/** Email de notification à l'équipe GDG Lomé (Reply-To = expéditeur du message). */
function sendContactAdminNotificationEmail(array $msg, string $to): bool {
    $h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $name = $h($msg['name']);
    $email = $h($msg['email']);
    $subject = $h($msg['subject'] !== '' ? $msg['subject'] : '(sans sujet)');
    $bodyText = nl2br($h($msg['message']));
    $when = date('d/m/Y H:i');
    $adminUrl = rtrim(adminConsoleUrl(), '/');
    $rowStyle = 'padding:10px 12px;border-bottom:1px solid #E5E7EB;font-size:14px;color:#202124;vertical-align:top;';
    $labelStyle = $rowStyle . 'width:110px;color:#5F6368;font-weight:600;white-space:nowrap;';
    $extraHtml = '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #E5E7EB;border-radius:12px;border-collapse:separate;overflow:hidden;margin:8px 0 16px;">'
        . '<tr><td style="' . $labelStyle . '">Nom</td><td style="' . $rowStyle . '">' . $name . '</td></tr>'
        . '<tr><td style="' . $labelStyle . '">Email</td><td style="' . $rowStyle . '"><a href="mailto:' . $email . '" style="color:#1A73E8;text-decoration:none;">' . $email . '</a></td></tr>'
        . '<tr><td style="' . $labelStyle . '">Sujet</td><td style="' . $rowStyle . '">' . $subject . '</td></tr>'
        . '<tr><td style="' . $labelStyle . '">Reçu le</td><td style="' . $rowStyle . '">' . $h($when) . ' (GMT)</td></tr>'
        . '</table>'
        . '<div style="border:1px solid #E5E7EB;border-left:4px solid #4285F4;border-radius:8px;padding:14px 16px;font-size:14px;line-height:1.6;color:#202124;background:#FFFFFF;">' . $bodyText . '</div>'
        . '<p style="font-size:13px;color:#5F6368;margin-top:16px;">Répondez directement à cet email pour écrire à ' . $name . ', ou consultez tous les messages dans la console d\'administration (Contact &amp; Réseaux).</p>';
    $html = buildGdgEmailHtml([
        'title' => 'Nouveau message de contact',
        'badge' => 'GDG Lomé · Formulaire de contact',
        'badgeColor' => '#4285F4',
        'body' => '<p style="margin:0 0 8px;">Un nouveau message a été envoyé depuis la page Contact du site GDG Lomé.</p>',
        'extraHtml' => $extraHtml,
        'ctaLabel' => 'Ouvrir la console admin',
        'ctaUrl' => $adminUrl,
        'ctaColor' => '#4285F4',
    ]);
    $mailSubject = '[Contact GDG Lomé] ' . ($msg['subject'] !== '' ? $msg['subject'] : 'Nouveau message') . ' — ' . $msg['name'];
    return sendHtmlEmail($to, $mailSubject, $html, null, [], null, $msg['email']);
}

/** Destinataire de la notification : email de contact configuré, sinon ADMIN_EMAIL / CONTACT_EMAIL. */
function contactNotificationRecipient(PDO $pdo): string {
    $info = contactInfoFromDb($pdo);
    $candidates = [$info['contactEmail'], envVal('CONTACT_EMAIL', ''), envVal('ADMIN_EMAIL', ''), 'info@gdglome.org'];
    foreach ($candidates as $c) {
        $c = trim((string)$c);
        if ($c !== '' && filter_var($c, FILTER_VALIDATE_EMAIL)) return $c;
    }
    return 'info@gdglome.org';
}
