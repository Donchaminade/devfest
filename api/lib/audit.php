<?php
declare(strict_types=1);

/**
 * Journal d'activité de la Console GDG Lomé.
 * - Table audit_logs créée automatiquement au premier accès (aucune migration manuelle).
 * - Aucun mot de passe, hash, jeton ou secret n'est jamais enregistré.
 * - Toute erreur d'écriture du journal est ignorée : elle ne bloque jamais une requête réelle.
 */

const AUDIT_CATEGORY_LABELS = [
    'auth' => 'Connexions & sécurité',
    'users' => 'Utilisateurs admin',
    'events' => 'Événements',
    'registrations' => 'Inscriptions',
    'speakers' => 'Speakers',
    'sponsors' => 'Sponsors',
    'gallery' => 'Galerie',
    'volunteers' => 'Bénévoles',
    'goodies' => 'Boutique Goodies',
    'orders' => 'Commandes',
    'promo_codes' => 'Codes promo',
    'editions' => 'Éditions',
    'archives' => 'Archives',
    'lost_found' => 'Objets perdus',
    'calls' => 'Calls & candidatures',
    'newsletter' => 'Newsletter',
    'automations' => 'Automatisations',
    'settings' => 'Paramètres du site',
    'ai' => 'Assistant IA',
    'uploads' => 'Médias',
    'other' => 'Autre',
];

const AUDIT_ACTION_LABELS = [
    'login_success' => 'Connexion réussie',
    'login_failed' => 'Échec de connexion',
    'password_changed' => 'Mot de passe modifié',
    'password_change_failed' => 'Échec de changement de mot de passe',
    'otp_sent' => 'Code de vérification envoyé',
    'otp_failed' => 'Code de vérification incorrect',
    'password_reset_requested' => 'Mot de passe oublié demandé',
    'password_reset_completed' => 'Mot de passe réinitialisé',
    'two_factor_enabled' => '2FA activée',
    'two_factor_disabled' => '2FA désactivée',
    'trusted_devices_revoked' => 'Appareils de confiance révoqués',
    'create' => 'Création',
    'update' => 'Modification',
    'delete' => 'Suppression',
    'send' => 'Envoi',
    'test' => 'Test',
    'import' => 'Import',
    'upload' => 'Téléversement',
    'publish' => 'Publication',
    'archive' => 'Archivage',
    'decision' => 'Décision',
    'run' => 'Exécution',
    'action' => 'Action',
];

function ensureAuditLogsTable(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $pdo->exec("CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        admin_id VARCHAR(64) NULL,
        admin_name VARCHAR(160) NULL,
        admin_email VARCHAR(190) NULL,
        admin_role VARCHAR(40) NULL,
        action VARCHAR(60) NOT NULL,
        category VARCHAR(40) NOT NULL DEFAULT 'other',
        resource_type VARCHAR(60) NULL,
        resource_id VARCHAR(120) NULL,
        summary VARCHAR(500) NOT NULL,
        metadata_json TEXT NULL,
        ip_address VARCHAR(64) NULL,
        user_agent VARCHAR(400) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_audit_created (created_at),
        INDEX idx_audit_admin (admin_id),
        INDEX idx_audit_category (category),
        INDEX idx_audit_action (action)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

function auditLen(string $s): int {
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen(utf8_decode_compat($s));
}

function utf8_decode_compat(string $s): string {
    // Compte les caractères (approx.) sans extension mbstring.
    return (string)preg_replace('/[\x80-\xBF]/', '', $s);
}

function auditSub(string $s, int $start, ?int $len = null): string {
    if (function_exists('mb_substr')) {
        return $len === null ? mb_substr($s, $start, null, 'UTF-8') : mb_substr($s, $start, $len, 'UTF-8');
    }
    if (preg_match_all('/./us', $s, $m) === false) {
        return $s;
    }
    return implode('', array_slice($m[0], $start, $len));
}

function auditClientIp(): string {
    $candidates = [];
    if (!empty($_SERVER['HTTP_CF_CONNECTING_IP'])) {
        $candidates[] = (string)$_SERVER['HTTP_CF_CONNECTING_IP'];
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        foreach (explode(',', (string)$_SERVER['HTTP_X_FORWARDED_FOR']) as $part) {
            $candidates[] = trim($part);
        }
    }
    $candidates[] = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    foreach ($candidates as $ip) {
        if ($ip !== '' && filter_var($ip, FILTER_VALIDATE_IP)) {
            return substr($ip, 0, 64);
        }
    }
    return '';
}

function auditUserAgent(): string {
    $ua = trim((string)($_SERVER['HTTP_USER_AGENT'] ?? ''));
    return auditSub($ua, 0, 400);
}

function auditIsSensitiveKey(string $key): bool {
    return preg_match('/pass|pwd|token|secret|hash|jwt|auth|api[_-]?key|apikey|credential|private|smtp|cookie|session|signature|otp|code_verifier/i', $key) === 1;
}

/** Nettoie récursivement une valeur avant enregistrement : retire les clés sensibles et tronque. */
function auditSanitize($value, int $depth = 0) {
    if ($depth > 4) {
        return '…';
    }
    if (is_array($value)) {
        $out = [];
        $count = 0;
        $isList = array_is_list($value);
        foreach ($value as $k => $v) {
            if (++$count > 40) {
                $out['_truncated'] = count($value) - 40 . ' éléments supplémentaires';
                break;
            }
            if (!$isList && is_string($k) && auditIsSensitiveKey($k)) {
                continue;
            }
            $out[$k] = auditSanitize($v, $depth + 1);
        }
        return $out;
    }
    if (is_string($value)) {
        if (str_starts_with($value, 'data:')) {
            return '[fichier intégré ' . strlen($value) . ' caractères]';
        }
        if (preg_match('/^\$2[aby]\$\d{2}\$/', $value) || preg_match('/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./', $value)) {
            return '[masqué]';
        }
        return auditLen($value) > 300 ? auditSub($value, 0, 300) . '…' : $value;
    }
    if (is_scalar($value) || $value === null) {
        return $value;
    }
    return null;
}

function auditTruncate(string $s, int $max): string {
    return auditLen($s) > $max ? auditSub($s, 0, $max - 1) . '…' : $s;
}

/**
 * @param array{id?:mixed,name?:?string,email?:?string,role?:?string} $actor
 */
function auditLog(PDO $pdo, array $actor, string $action, string $category, string $summary, array $opts = []): void {
    try {
        ensureAuditLogsTable($pdo);
        $meta = isset($opts['metadata']) && is_array($opts['metadata']) ? auditSanitize($opts['metadata']) : null;
        $metaJson = $meta !== null ? json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
        if (is_string($metaJson) && strlen($metaJson) > 8000) {
            $metaJson = json_encode(['_note' => 'Détails tronqués', 'keys' => array_slice(array_keys((array)$meta), 0, 40)], JSON_UNESCAPED_UNICODE);
        }
        $adminId = isset($actor['id']) && $actor['id'] !== null && $actor['id'] !== '' ? substr((string)$actor['id'], 0, 64) : null;
        $stmt = $pdo->prepare(
            'INSERT INTO audit_logs (admin_id, admin_name, admin_email, admin_role, action, category, resource_type, resource_id, summary, metadata_json, ip_address, user_agent, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())'
        );
        $stmt->execute([
            $adminId,
            isset($actor['name']) && $actor['name'] !== null ? auditTruncate((string)$actor['name'], 160) : null,
            isset($actor['email']) && $actor['email'] !== null ? auditTruncate(strtolower((string)$actor['email']), 190) : null,
            isset($actor['role']) && $actor['role'] !== null ? substr((string)$actor['role'], 0, 40) : null,
            substr($action, 0, 60),
            substr($category, 0, 40),
            isset($opts['resource_type']) && $opts['resource_type'] !== null ? substr((string)$opts['resource_type'], 0, 60) : null,
            isset($opts['resource_id']) && $opts['resource_id'] !== null && $opts['resource_id'] !== '' ? auditTruncate((string)$opts['resource_id'], 120) : null,
            auditTruncate($summary, 500),
            $metaJson,
            auditClientIp() ?: null,
            auditUserAgent() ?: null,
        ]);
    } catch (Throwable $e) {
        error_log('[gdg-lome-api][audit] ' . $e->getMessage());
    }
}

/** Retrouve l'administrateur connecté à partir du jeton, sans jamais interrompre la requête. */
function auditResolveActor(PDO $pdo): ?array {
    try {
        $token = getBearerToken();
        if ($token === null) {
            return null;
        }
        $claims = verifyJwt($token);
        if ($claims === null) {
            return null;
        }
        $sub = (string)($claims['sub'] ?? '');
        $email = strtolower(trim((string)($claims['email'] ?? '')));
        $row = null;
        if ($sub !== '' && ctype_digit($sub)) {
            $stmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
            $stmt->execute([(int)$sub]);
            $row = $stmt->fetch() ?: null;
        }
        if ($row === null && $email !== '') {
            $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
            $stmt->execute([$email]);
            $row = $stmt->fetch() ?: null;
        }
        if ($row !== null) {
            $u = formatAdminUserRow($row);
            return ['id' => $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'role' => $u['role']];
        }
        $envEmail = strtolower(trim(envVal('ADMIN_EMAIL')));
        if ($sub === 'env-admin' || ($envEmail !== '' && $email !== '' && hash_equals($envEmail, $email))) {
            return ['id' => 'env-admin', 'name' => (string)($claims['name'] ?? 'Admin Principal GDG Lomé'), 'email' => $email ?: $envEmail, 'role' => 'super_admin'];
        }
        return null;
    } catch (Throwable $e) {
        return null;
    }
}

/** Correspondance route -> (catégorie, type de ressource, libellés FR). */
function auditRouteInfo(string $method, string $path): ?array {
    $seg = '(?P<id>[^/]+)';
    $rules = [
        ['#^/admin/users$#', 'users', 'admin_user', 'un utilisateur admin', 'l\'utilisateur admin'],
        ['#^/admin/users/' . $seg . '$#', 'users', 'admin_user', 'un utilisateur admin', 'l\'utilisateur admin'],
        ['#^/settings$#', 'settings', 'site_settings', 'les paramètres du site', 'les paramètres du site'],
        ['#^/(?:admin/)?events$#', 'events', 'event', 'un événement', 'l\'événement'],
        ['#^/(?:admin/)?events/' . $seg . '$#', 'events', 'event', 'un événement', 'l\'événement'],
        ['#^/admin/registrations/' . $seg . '$#', 'registrations', 'registration', 'une inscription', 'l\'inscription'],
        ['#^/admin/speakers$#', 'speakers', 'speaker', 'un speaker', 'le speaker'],
        ['#^/admin/speakers/' . $seg . '$#', 'speakers', 'speaker', 'un speaker', 'le speaker'],
        ['#^/(?:admin/)?sponsors$#', 'sponsors', 'sponsor', 'un sponsor', 'le sponsor'],
        ['#^/(?:admin/)?sponsors/' . $seg . '$#', 'sponsors', 'sponsor', 'un sponsor', 'le sponsor'],
        ['#^/(?:admin/)?gallery$#', 'gallery', 'gallery_photo', 'une photo de la galerie', 'la photo de la galerie'],
        ['#^/(?:admin/)?gallery/' . $seg . '$#', 'gallery', 'gallery_photo', 'une photo de la galerie', 'la photo de la galerie'],
        ['#^/volunteers$#', 'volunteers', 'volunteer', 'un bénévole', 'le bénévole'],
        ['#^/volunteers/' . $seg . '$#', 'volunteers', 'volunteer', 'un bénévole', 'le bénévole'],
        ['#^/goodies$#', 'goodies', 'goodies', 'un article goodies', 'l\'article goodies'],
        ['#^/goodies/' . $seg . '$#', 'goodies', 'goodies', 'un article goodies', 'l\'article goodies'],
        ['#^/admin/orders/' . $seg . '$#', 'orders', 'order', 'une commande', 'la commande'],
        ['#^/admin/promo-codes$#', 'promo_codes', 'promo_code', 'un code promo', 'le code promo'],
        ['#^/admin/promo-codes/' . $seg . '$#', 'promo_codes', 'promo_code', 'un code promo', 'le code promo'],
        ['#^/admin/editions$#', 'editions', 'edition', 'une édition', 'l\'édition'],
        ['#^/admin/editions/(?P<id>\d+)/publish$#', 'editions', 'edition', 'une édition', 'l\'édition'],
        ['#^/admin/editions/(?P<id>\d+)/archive$#', 'editions', 'edition', 'une édition', 'l\'édition'],
        ['#^/admin/editions/(?P<id>\d+)$#', 'editions', 'edition', 'une édition', 'l\'édition'],
        ['#^/archives$#', 'archives', 'archive', 'une archive', 'l\'archive'],
        ['#^/admin/lost-found$#', 'lost_found', 'lost_found_item', 'un objet perdu/trouvé', 'l\'objet perdu/trouvé'],
        ['#^/admin/lost-found/' . $seg . '$#', 'lost_found', 'lost_found_item', 'un objet perdu/trouvé', 'l\'objet perdu/trouvé'],
        ['#^/(?:admin/)?calls/' . $seg . '$#', 'calls', 'call', 'un appel (call)', 'l\'appel (call)'],
        ['#^/applications/' . $seg . '/decision$#', 'calls', 'application', 'une candidature', 'la candidature'],
        ['#^/admin/applications/' . $seg . '$#', 'calls', 'application', 'une candidature', 'la candidature'],
        ['#^/admin/newsletter/subscribers/import$#', 'newsletter', 'newsletter_subscriber', 'des abonnés newsletter', 'les abonnés newsletter'],
        ['#^/admin/newsletter/subscribers/' . $seg . '$#', 'newsletter', 'newsletter_subscriber', 'un abonné newsletter', 'l\'abonné newsletter'],
        ['#^/admin/newsletter/test$#', 'newsletter', 'newsletter_test', 'un email de test newsletter', 'l\'email de test newsletter'],
        ['#^/admin/newsletter/broadcast$#', 'newsletter', 'newsletter_broadcast', 'une diffusion newsletter', 'la diffusion newsletter'],
        ['#^/(?:admin/)?automations$#', 'automations', 'automation', 'une automatisation', 'l\'automatisation'],
        ['#^/(?:admin/)?automations/(?P<id>\d+)/preview$#', 'automations', 'automation', 'une automatisation', 'l\'automatisation'],
        ['#^/(?:admin/)?automations/(?P<id>\d+)/test$#', 'automations', 'automation', 'une automatisation', 'l\'automatisation'],
        ['#^/(?:admin/)?automations/(?P<id>\d+)$#', 'automations', 'automation', 'une automatisation', 'l\'automatisation'],
        ['#^/automations/run-reminders$#', 'automations', 'automation', 'les rappels automatiques', 'les rappels automatiques'],
        ['#^/(?:admin/)?upload$#', 'uploads', 'upload', 'un fichier', 'le fichier'],
        ['#^/admin/ai/settings$#', 'ai', 'ai_settings', 'les paramètres de l\'assistant IA', 'les paramètres de l\'assistant IA'],
        ['#^/admin/ai/test$#', 'ai', 'ai_settings', 'un test de l\'assistant IA', 'le test de l\'assistant IA'],
        ['#^/admin/ai/regenerate-all-emails$#', 'ai', 'automation', 'les emails d\'automatisation (régénération IA)', 'les emails d\'automatisation'],
    ];
    foreach ($rules as $r) {
        if (preg_match($r[0], $path, $m)) {
            $id = isset($m['id']) ? rawurldecode((string)$m['id']) : null;
            return ['category' => $r[1], 'resource_type' => $r[2], 'indef' => $r[3], 'def' => $r[4], 'id' => $id];
        }
    }
    // Routes publiques en écriture (formulaires visiteurs) : jamais journalisées comme actions admin.
    $public = ['#^/applications$#', '#^/newsletter/subscribe$#', '#^/orders$#', '#^/promo-codes/(validate|redeem)$#', '#^/events/[^/]+/register$#', '#^/inquiries$#', '#^/ai/chat$#', '#^/auth/#'];
    foreach ($public as $p) {
        if (preg_match($p, $path)) {
            return null;
        }
    }
    return ['category' => 'other', 'resource_type' => null, 'indef' => 'une ressource', 'def' => 'la ressource', 'id' => null, 'unknown' => true];
}

/** Libellé lisible d'une ressource, recherché en base AVANT l'exécution (utile pour les suppressions). */
function auditLookupLabel(PDO $pdo, ?string $type, ?string $id): ?string {
    if ($type === null || $id === null || $id === '') {
        return null;
    }
    $map = [
        'admin_user' => ['admins', 'id', "CONCAT(COALESCE(NULLIF(name, ''), full_name, ''), ' (', email, ')')"],
        'event' => ['events', 'slug', 'title'],
        'speaker' => ['event_speakers', 'id', 'name'],
        'sponsor' => ['sponsors', 'id', 'name'],
        'gallery_photo' => ['gallery_photos', 'id', "COALESCE(NULLIF(caption, ''), CONCAT('photo #', id))"],
        'volunteer' => ['volunteers', 'slug', 'name'],
        'goodies' => ['goodies', 'id', 'name'],
        'order' => ['goodies_orders', 'id', 'order_number'],
        'promo_code' => ['promo_codes', 'id', 'code'],
        'edition' => ['editions', 'id', "CONCAT('DevFest ', year)"],
        'lost_found_item' => ['lost_found_items', 'id', 'item_title'],
        'call' => ['call_configs', 'type', 'title'],
        'application' => ['call_applications', 'id', "CONCAT(full_name, ' — ', call_type)"],
        'newsletter_subscriber' => ['newsletter_subscribers', 'id', 'email'],
        'automation' => ['automation_rules', 'id', 'name'],
        'registration' => ['event_registrations', 'id', 'full_name'],
    ];
    if (!isset($map[$type])) {
        return null;
    }
    [$table, $col, $expr] = $map[$type];
    try {
        if ($type === 'volunteer' && ctype_digit($id)) {
            $stmt = $pdo->prepare("SELECT name FROM volunteers WHERE slug = ? OR id = ? LIMIT 1");
            $stmt->execute([$id, (int)$id]);
        } elseif ($type === 'event' && ctype_digit($id)) {
            $stmt = $pdo->prepare("SELECT title FROM events WHERE slug = ? OR id = ? LIMIT 1");
            $stmt->execute([$id, (int)$id]);
        } else {
            $stmt = $pdo->prepare("SELECT {$expr} FROM {$table} WHERE {$col} = ? LIMIT 1");
            $stmt->execute([$id]);
        }
        $v = $stmt->fetchColumn();
        $v = is_string($v) ? trim($v) : '';
        return $v !== '' && $v !== '()' ? auditTruncate($v, 160) : null;
    } catch (Throwable $e) {
        return null;
    }
}

function auditLabelFromData($data): ?string {
    if (!is_array($data)) {
        return null;
    }
    foreach (['title', 'name', 'full_name', 'fullName', 'item_title', 'itemTitle', 'subject', 'code', 'order_number', 'orderNumber', 'email', 'caption', 'label'] as $k) {
        if (isset($data[$k]) && is_string($data[$k]) && trim($data[$k]) !== '') {
            return auditTruncate(trim($data[$k]), 160);
        }
    }
    if (isset($data['year']) && (is_int($data['year']) || ctype_digit((string)$data['year']))) {
        return 'DevFest ' . $data['year'];
    }
    foreach (['event', 'edition', 'user', 'item', 'rule', 'order'] as $k) {
        if (isset($data[$k]) && is_array($data[$k])) {
            $l = auditLabelFromData($data[$k]);
            if ($l !== null) return $l;
        }
    }
    return null;
}

function auditIdFromData($data): ?string {
    if (!is_array($data)) return null;
    foreach (['id', 'slug', 'year', 'type'] as $k) {
        if (isset($data[$k]) && (is_scalar($data[$k])) && (string)$data[$k] !== '') {
            return (string)$data[$k];
        }
    }
    return null;
}

/**
 * Branche le journal sur la requête courante : capture la réponse et écrit une entrée
 * après l'envoi si un administrateur authentifié a effectué une mutation réussie.
 */
function auditBeginRequest(PDO $pdo, string $method, string $path): void {
    if (!in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        return;
    }
    if (in_array($path, ['/auth/login', '/auth/change-password', '/auth/verify-2fa', '/auth/resend-2fa', '/auth/forgot-password', '/auth/reset-password'], true)) {
        return; // journalisés explicitement dans leurs gestionnaires
    }
    $info = auditRouteInfo($method, $path);
    if ($info === null) {
        return;
    }
    if (getBearerToken() === null) {
        return;
    }
    $preLabel = auditLookupLabel($pdo, $info['resource_type'], $info['id']);
    $rawBody = '';
    $ctype = (string)($_SERVER['CONTENT_TYPE'] ?? '');
    if (stripos($ctype, 'multipart/form-data') === false) {
        $rawBody = (string)file_get_contents('php://input');
    }
    ob_start();

    register_shutdown_function(static function () use ($pdo, $method, $path, $info, $preLabel, $rawBody): void {
        try {
            $status = http_response_code();
            $status = is_int($status) ? $status : 200;
            if ($status < 200 || $status >= 300) {
                return;
            }
            $actor = auditResolveActor($pdo);
            if ($actor === null) {
                return;
            }
            $response = json_decode((string)ob_get_contents(), true);
            $data = is_array($response) && array_key_exists('data', $response) ? $response['data'] : null;
            $body = $rawBody !== '' ? json_decode($rawBody, true) : null;
            if (!is_array($body)) {
                $body = [];
            }

            $action = match ($method) {
                'POST' => 'create',
                'DELETE' => 'delete',
                default => 'update',
            };
            if (str_ends_with($path, '/publish')) $action = 'publish';
            elseif (str_ends_with($path, '/archive')) $action = 'archive';
            elseif (str_ends_with($path, '/test')) $action = 'test';
            elseif (str_ends_with($path, '/preview')) return; // simple aperçu, pas une modification
            elseif (str_ends_with($path, '/import')) $action = 'import';
            elseif (str_ends_with($path, '/decision')) $action = 'decision';
            elseif ($path === '/admin/newsletter/broadcast') $action = 'send';
            elseif ($path === '/automations/run-reminders') $action = 'run';
            elseif ($path === '/upload' || $path === '/admin/upload') $action = 'upload';
            elseif ($path === '/admin/ai/test') $action = 'test';
            elseif ($path === '/admin/ai/regenerate-all-emails') $action = 'run';
            elseif (!empty($info['unknown'])) $action = 'action';

            $resourceId = $info['id'] ?? auditIdFromData($data);
            $label = $preLabel ?? auditLabelFromData($data) ?? auditLabelFromData($body);
            if ($label === null && $method === 'DELETE') {
                $label = null;
            }
            $quoted = $label !== null ? ' « ' . $label . ' »' : ($resourceId !== null ? ' #' . $resourceId : '');
            if ($label !== null && $resourceId !== null && $info['resource_type'] === 'admin_user' && !str_contains($label, '#')) {
                // nom + email déjà présents
            }

            $who = $actor['name'] ?: ($actor['email'] ?: 'Un administrateur');
            $summary = match (true) {
                $path === '/settings' => "{$who} a modifié les paramètres du site (CTA, liens, sponsoring)",
                $path === '/admin/ai/settings' => "{$who} a modifié les paramètres de l'assistant IA",
                $path === '/admin/ai/test' => "{$who} a testé la connexion de l'assistant IA",
                $path === '/admin/ai/regenerate-all-emails' => "{$who} a régénéré les emails d'automatisation avec l'IA",
                $path === '/admin/newsletter/broadcast' => "{$who} a envoyé une diffusion newsletter" . ($label !== null ? ' « ' . $label . ' »' : ''),
                $path === '/admin/newsletter/test' => "{$who} a envoyé un email de test newsletter" . ($label !== null ? ' « ' . $label . ' »' : ''),
                $path === '/admin/newsletter/subscribers/import' => "{$who} a importé des abonnés newsletter",
                $path === '/automations/run-reminders' => "{$who} a lancé manuellement les rappels automatiques",
                str_ends_with($path, '/automations/' . (string)$resourceId . '/test') || (str_contains($path, '/automations/') && str_ends_with($path, '/test')) => "{$who} a envoyé un test de l'automatisation{$quoted}",
                $action === 'upload' => "{$who} a téléversé une image" . (is_array($data) && !empty($data['url']) ? ' (' . basename((string)$data['url']) . ')' : ''),
                $action === 'publish' => "{$who} a publié " . $info['def'] . $quoted,
                $action === 'archive' => "{$who} a archivé " . $info['def'] . $quoted,
                $action === 'decision' => "{$who} a rendu une décision sur " . $info['def'] . $quoted,
                $action === 'create' => "{$who} a créé " . $info['indef'] . $quoted,
                $action === 'delete' => "{$who} a supprimé " . $info['def'] . $quoted,
                $action === 'update' => "{$who} a modifié " . $info['def'] . $quoted,
                default => "{$who} a effectué une action ({$method} {$path})",
            };

            $meta = [
                'method' => $method,
                'path' => $path,
                'status' => $status,
            ];
            if ($label !== null) {
                $meta['resource_label'] = $label;
            }
            if ($body !== []) {
                $meta['request'] = $body;
            }
            if (!empty($_FILES['file']['name'])) {
                $meta['file'] = ['name' => (string)$_FILES['file']['name'], 'size' => (int)($_FILES['file']['size'] ?? 0)];
            }
            if (is_array($data)) {
                $resp = [];
                foreach (['id', 'slug', 'email', 'name', 'title', 'role', 'active', 'status', 'year', 'sent', 'failed', 'recipient_count', 'recipientCount', 'imported', 'count', 'deleted', 'updated', 'transport', 'email_sent', 'email_skipped', 'password_generated', 'decision', 'fired', 'url', 'subject'] as $k) {
                    if (array_key_exists($k, $data) && (is_scalar($data[$k]) || $data[$k] === null)) {
                        $resp[$k] = $data[$k];
                    }
                }
                if (isset($data['permissions']) && is_array($data['permissions'])) {
                    $resp['permissions_enabled'] = array_keys(array_filter($data['permissions']));
                }
                if ($resp !== []) {
                    $meta['response'] = $resp;
                }
            } elseif (is_array($data) === false && is_array($response) && isset($response['data']) && is_array($response['data'])) {
                // liste : ignorer
            }
            if ($info['category'] === 'users' && $method === 'POST' && $path === '/admin/users' && is_array($data)) {
                $target = (string)($data['email'] ?? '');
                $roleLabel = adminRoleLabelFr((string)($data['role'] ?? 'viewer'));
                $summary = "{$who} a créé l'utilisateur admin" . ($target !== '' ? ' ' . $target : '') . " ({$roleLabel})";
                if (!empty($data['email_sent'])) {
                    $summary .= ' et lui a envoyé ses identifiants par email';
                }
            }
            if ($info['category'] === 'users' && $method === 'PUT' && is_array($data)) {
                $target = (string)($data['email'] ?? $label ?? '');
                $summary = "{$who} a modifié l'utilisateur admin" . ($target !== '' ? ' ' . $target : $quoted);
                if (!empty($body['password'])) {
                    $summary .= ' (mot de passe réinitialisé)';
                    $meta['password_reset'] = true;
                }
            }
            if ($info['category'] === 'users' && $method === 'DELETE') {
                $summary = "{$who} a supprimé l'utilisateur admin" . ($preLabel !== null ? ' ' . $preLabel : $quoted);
            }

            auditLog($pdo, $actor, $action, $info['category'], $summary, [
                'resource_type' => $info['resource_type'],
                'resource_id' => $resourceId,
                'metadata' => $meta,
            ]);
        } catch (Throwable $e) {
            error_log('[gdg-lome-api][audit] ' . $e->getMessage());
        }
    });
}

function auditFormatRow(array $row): array {
    $meta = null;
    if (!empty($row['metadata_json'])) {
        $decoded = json_decode((string)$row['metadata_json'], true);
        $meta = is_array($decoded) ? $decoded : null;
    }
    $created = (string)($row['created_at'] ?? '');
    $iso = $created !== '' ? str_replace(' ', 'T', $created) . 'Z' : null;
    $category = (string)$row['category'];
    $action = (string)$row['action'];
    return [
        'id' => (int)$row['id'],
        'adminId' => $row['admin_id'],
        'adminName' => $row['admin_name'],
        'adminEmail' => $row['admin_email'],
        'adminRole' => $row['admin_role'],
        'adminRoleLabel' => $row['admin_role'] ? adminRoleLabelFr((string)$row['admin_role']) : null,
        'action' => $action,
        'actionLabel' => AUDIT_ACTION_LABELS[$action] ?? $action,
        'category' => $category,
        'categoryLabel' => AUDIT_CATEGORY_LABELS[$category] ?? $category,
        'resourceType' => $row['resource_type'],
        'resourceId' => $row['resource_id'],
        'summary' => $row['summary'],
        'metadata' => $meta,
        'ipAddress' => $row['ip_address'],
        'userAgent' => $row['user_agent'],
        'createdAt' => $iso,
    ];
}

/** GET /admin/audit-logs (permission view_audit_logs vérifiée par l'appelant). */
function auditListEndpoint(PDO $pdo): never {
    ensureAuditLogsTable($pdo);
    $q = trim((string)($_GET['q'] ?? ''));
    $adminId = trim((string)($_GET['admin_id'] ?? ''));
    $category = trim((string)($_GET['category'] ?? ''));
    $action = trim((string)($_GET['action'] ?? ''));
    $dateFrom = trim((string)($_GET['date_from'] ?? ''));
    $dateTo = trim((string)($_GET['date_to'] ?? ''));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = (int)($_GET['limit'] ?? 25);
    $limit = max(1, min(1000, $limit > 0 ? $limit : 25));

    $where = [];
    $params = [];
    if ($q !== '') {
        $where[] = '(summary LIKE ? OR admin_name LIKE ? OR admin_email LIKE ? OR resource_id LIKE ? OR ip_address LIKE ?)';
        $like = '%' . $q . '%';
        array_push($params, $like, $like, $like, $like, $like);
    }
    if ($adminId !== '') {
        if (str_contains($adminId, '@')) {
            $where[] = 'admin_email = ?';
            $params[] = strtolower($adminId);
        } else {
            $where[] = 'admin_id = ?';
            $params[] = $adminId;
        }
    }
    if ($category !== '') {
        $where[] = 'category = ?';
        $params[] = $category;
    }
    if ($action !== '') {
        $where[] = 'action = ?';
        $params[] = $action;
    }
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateFrom)) {
        $where[] = 'created_at >= ?';
        $params[] = $dateFrom . ' 00:00:00';
    }
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateTo)) {
        $where[] = 'created_at <= ?';
        $params[] = $dateTo . ' 23:59:59';
    }
    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $countStmt = $pdo->prepare('SELECT COUNT(*) FROM audit_logs' . $whereSql);
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();
    $totalPages = max(1, (int)ceil($total / $limit));
    if ($page > $totalPages) {
        $page = $totalPages;
    }
    $offset = ($page - 1) * $limit;
    $stmt = $pdo->prepare('SELECT * FROM audit_logs' . $whereSql . ' ORDER BY created_at DESC, id DESC LIMIT ' . $limit . ' OFFSET ' . $offset);
    $stmt->execute($params);
    $items = array_map('auditFormatRow', $stmt->fetchAll());

    $users = $pdo->query("SELECT admin_id, MAX(admin_name) AS admin_name, admin_email, MAX(admin_role) AS admin_role, COUNT(*) AS n
                          FROM audit_logs WHERE admin_email IS NOT NULL AND admin_email <> ''
                          GROUP BY admin_id, admin_email ORDER BY admin_name ASC")->fetchAll();
    $cats = $pdo->query('SELECT category, COUNT(*) AS n FROM audit_logs GROUP BY category ORDER BY category')->fetchAll();
    $acts = $pdo->query('SELECT action, COUNT(*) AS n FROM audit_logs GROUP BY action ORDER BY action')->fetchAll();
    $stats = $pdo->query("SELECT
            COUNT(*) AS total,
            SUM(action = 'login_success') AS logins,
            SUM(action = 'login_failed') AS failed_logins,
            SUM(created_at >= UTC_TIMESTAMP() - INTERVAL 1 DAY) AS last_24h
        FROM audit_logs")->fetch();

    jsonSuccess([
        'items' => $items,
        'pagination' => [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'totalPages' => $totalPages,
        ],
        'facets' => [
            'users' => array_map(static fn($u) => [
                'id' => $u['admin_id'],
                'name' => $u['admin_name'],
                'email' => $u['admin_email'],
                'role' => $u['admin_role'],
                'count' => (int)$u['n'],
            ], $users),
            'categories' => array_map(static fn($c) => [
                'key' => $c['category'],
                'label' => AUDIT_CATEGORY_LABELS[$c['category']] ?? $c['category'],
                'count' => (int)$c['n'],
            ], $cats),
            'actions' => array_map(static fn($a) => [
                'key' => $a['action'],
                'label' => AUDIT_ACTION_LABELS[$a['action']] ?? $a['action'],
                'count' => (int)$a['n'],
            ], $acts),
        ],
        'stats' => [
            'total' => (int)($stats['total'] ?? 0),
            'logins' => (int)($stats['logins'] ?? 0),
            'failedLogins' => (int)($stats['failed_logins'] ?? 0),
            'last24h' => (int)($stats['last_24h'] ?? 0),
        ],
        'timezone' => 'Africa/Lome (GMT)',
    ]);
}
