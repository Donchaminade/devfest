<?php
declare(strict_types=1);

const ADMIN_VALID_ROLES = [
    'super_admin',
    'organizer',
    'content_editor',
    'moderator',
    'checkin_volunteer',
    'viewer',
];

const ADMIN_PERMISSION_KEYS = [
    'manage_events',
    'manage_speakers',
    'manage_sponsors',
    'manage_gallery',
    'manage_volunteers',
    'manage_checkin',
    'manage_goodies',
    'manage_archives',
    'manage_calls',
    'manage_newsletter',
    'manage_settings',
    'manage_automations',
    'can_delete',
    'manage_admins',
    'view_audit_logs',
];

function base64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string {
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function issueJwt(array $claims): string {
    $secret = envVal('JWT_SECRET', 'dev-only-change-me');
    $ttl = (int)envVal('JWT_TTL_SECONDS', '43200');
    $header = base64UrlEncode((string)json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $now = time();
    $payload = array_merge($claims, [
        'iat' => $now,
        'exp' => $now + $ttl,
    ]);
    $body = base64UrlEncode((string)json_encode($payload));
    $sig = base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));
    return "{$header}.{$body}.{$sig}";
}

function verifyJwt(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$header, $body, $sig] = $parts;
    $secret = envVal('JWT_SECRET', 'dev-only-change-me');
    $expected = base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $payload = json_decode(base64UrlDecode($body), true);
    if (!is_array($payload) || ($payload['exp'] ?? 0) < time()) {
        return null;
    }
    return $payload;
}

function getBearerToken(): ?string {
    $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+(.+)$/i', trim($hdr), $m)) {
        return trim($m[1]);
    }
    return null;
}

function normalizeAdminRole(string $role): string {
    $clean = strtolower(trim($role));
    if ($clean === 'admin' || $clean === 'superadmin') {
        return 'super_admin';
    }
    return in_array($clean, ADMIN_VALID_ROLES, true) ? $clean : 'viewer';
}

function roleDefaultPermissions(string $role): array {
    $r = normalizeAdminRole($role);
    $allFalse = array_fill_keys(ADMIN_PERMISSION_KEYS, false);
    if ($r === 'super_admin') {
        return array_fill_keys(ADMIN_PERMISSION_KEYS, true);
    }
    if ($r === 'organizer') {
        return array_merge($allFalse, [
            'manage_events' => true,
            'manage_speakers' => true,
            'manage_sponsors' => true,
            'manage_gallery' => true,
            'manage_volunteers' => true,
            'manage_checkin' => true,
            'manage_goodies' => true,
            'manage_archives' => true,
            'manage_calls' => true,
            'manage_newsletter' => true,
            'can_delete' => true,
        ]);
    }
    if ($r === 'content_editor') {
        return array_merge($allFalse, [
            'manage_events' => true,
            'manage_speakers' => true,
            'manage_sponsors' => true,
            'manage_gallery' => true,
            'manage_archives' => true,
        ]);
    }
    if ($r === 'moderator') {
        return array_merge($allFalse, [
            'manage_calls' => true,
            'manage_volunteers' => true,
        ]);
    }
    if ($r === 'checkin_volunteer') {
        return array_merge($allFalse, [
            'manage_checkin' => true,
        ]);
    }
    return $allFalse;
}

function resolveAdminPermissions(string $role, $rawPermissions = null): array {
    $r = normalizeAdminRole($role);
    $defaults = roleDefaultPermissions($r);
    if ($r === 'super_admin') {
        return array_fill_keys(ADMIN_PERMISSION_KEYS, true);
    }

    $overrides = null;
    if (is_string($rawPermissions) && trim($rawPermissions) !== '') {
        $decoded = json_decode($rawPermissions, true);
        if (is_array($decoded)) {
            $overrides = $decoded;
        }
    } elseif (is_array($rawPermissions)) {
        $overrides = $rawPermissions;
    }

    if (!is_array($overrides)) {
        return $defaults;
    }

    $resolved = $defaults;
    foreach (ADMIN_PERMISSION_KEYS as $key) {
        if ($key === 'manage_admins') {
            $resolved[$key] = false;
            continue;
        }
        if (array_key_exists($key, $overrides)) {
            $resolved[$key] = (bool)$overrides[$key];
        }
    }
    return $resolved;
}

function adminRoleLabelFr(string $role): string {
    return match (normalizeAdminRole($role)) {
        'super_admin' => 'Admin Principal',
        'organizer' => 'Organisateur',
        'content_editor' => 'Éditeur Contenu',
        'moderator' => 'Modérateur Candidatures',
        'viewer' => 'Lecteur',
        default => 'Administrateur',
    };
}

function ensureAdminRbacColumns(PDO $pdo): void {
    static $checked = false;
    if ($checked) {
        return;
    }
    $checked = true;
    try {
        $cols = $pdo->query('SHOW COLUMNS FROM admins')->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('name', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN name VARCHAR(140) NOT NULL DEFAULT '' AFTER id");
            if (in_array('full_name', $cols, true)) {
                $pdo->exec("UPDATE admins SET name = full_name WHERE (name = '' OR name IS NULL) AND full_name IS NOT NULL");
            }
        }
        if (!in_array('permissions_json', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN permissions_json TEXT NULL AFTER role");
        }
        if (!in_array('active', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1 AFTER permissions_json");
        }
        if (!in_array('last_login_at', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN last_login_at DATETIME NULL AFTER active");
        }
        if (!in_array('created_by', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN created_by INT NULL AFTER last_login_at");
        }
        if (!in_array('updated_at', $cols, true)) {
            $pdo->exec("ALTER TABLE admins ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at");
        }
        if (!in_array('must_change_password', $cols, true)) {
            // DEFAULT 0 : les comptes existants ne sont jamais forcés à changer leur mot de passe.
            $pdo->exec("ALTER TABLE admins ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER active");
        }
        $pdo->exec("UPDATE admins SET role = 'super_admin' WHERE role = 'admin'");
    } catch (Throwable $e) {
        // Ignore if table already upgraded or permission-restricted
    }
}

function formatAdminUserRow(array $row): array {
    $role = normalizeAdminRole((string)($row['role'] ?? 'viewer'));
    $name = trim((string)($row['name'] ?? ''));
    if ($name === '') {
        $name = trim((string)($row['full_name'] ?? ''));
    }
    if ($name === '') {
        $name = (string)($row['email'] ?? 'Admin');
    }
    return [
        'id' => is_numeric($row['id'] ?? null) ? (int)$row['id'] : (string)($row['id'] ?? 'env-admin'),
        'name' => $name,
        'email' => strtolower(trim((string)($row['email'] ?? ''))),
        'role' => $role,
        'permissions' => resolveAdminPermissions($role, $row['permissions_json'] ?? null),
        'active' => isset($row['active']) ? (bool)$row['active'] : true,
        'mustChangePassword' => isset($row['must_change_password']) ? (bool)$row['must_change_password'] : false,
        'must_change_password' => isset($row['must_change_password']) ? (bool)$row['must_change_password'] : false,
        'twoFactorEnabled' => !array_key_exists('two_factor_enabled', $row) || (bool)$row['two_factor_enabled'],
        'two_factor_enabled' => !array_key_exists('two_factor_enabled', $row) || (bool)$row['two_factor_enabled'],
        'lastLoginAt' => $row['last_login_at'] ?? null,
        'createdBy' => isset($row['created_by']) && $row['created_by'] !== null ? (int)$row['created_by'] : null,
        'createdAt' => $row['created_at'] ?? null,
        'updatedAt' => $row['updated_at'] ?? null,
    ];
}

function requireAdmin(): array {
    $token = getBearerToken();
    if ($token === null) {
        jsonError('Authentification requise.', 401);
    }
    $claims = verifyJwt($token);
    if ($claims === null) {
        jsonError('Session invalide ou expirée.', 401);
    }
    return $claims;
}

function requireAdminUser(PDO $pdo): array {
    $claims = requireAdmin();
    ensureAdminRbacColumns($pdo);

    $sub = (string)($claims['sub'] ?? '');
    $email = strtolower(trim((string)($claims['email'] ?? '')));

    if ($sub !== '' && ctype_digit($sub)) {
        $stmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
        $stmt->execute([(int)$sub]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Compte administrateur introuvable ou supprimé.', 401);
        }
        if (!(bool)($row['active'] ?? 1)) {
            jsonError('Ce compte administrateur est suspendu. Contactez l\'Admin Principal.', 403);
        }
        return formatAdminUserRow($row);
    }

    if ($email !== '') {
        $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if ($row) {
            if (!(bool)($row['active'] ?? 1)) {
                jsonError('Ce compte administrateur est suspendu. Contactez l\'Admin Principal.', 403);
            }
            return formatAdminUserRow($row);
        }
    }

    $envEmail = strtolower(trim(envVal('ADMIN_EMAIL')));
    if ($sub === 'env-admin' || ($envEmail !== '' && $email !== '' && hash_equals($envEmail, $email))) {
        return [
            'id' => 'env-admin',
            'name' => (string)($claims['name'] ?? 'Admin Principal GDG Lomé'),
            'email' => $email !== '' ? $email : $envEmail,
            'role' => 'super_admin',
            'permissions' => roleDefaultPermissions('super_admin'),
            'active' => true,
            'mustChangePassword' => false,
            'must_change_password' => false,
            'twoFactorEnabled' => false,
            'two_factor_enabled' => false,
            'lastLoginAt' => gmdate('Y-m-d H:i:s'),
            'createdBy' => null,
            'createdAt' => null,
            'updatedAt' => null,
        ];
    }

    jsonError('Session administrateur invalide.', 401);
}

function requirePermission(PDO $pdo, string $permission, ?string $customMessage = null): array {
    $user = requireAdminUser($pdo);
    if ($user['role'] === 'super_admin') {
        return $user;
    }
    if (empty($user['permissions'][$permission])) {
        jsonError($customMessage ?? 'Accès refusé : votre rôle ne permet pas cette action.', 403);
    }
    return $user;
}

function requireSuperAdmin(PDO $pdo): array {
    $user = requireAdminUser($pdo);
    if ($user['role'] !== 'super_admin' || empty($user['permissions']['manage_admins'])) {
        jsonError('Accès refusé : cette section est réservée à l\'Admin Principal.', 403);
    }
    return $user;
}

function countActiveSuperAdmins(PDO $pdo): int {
    $stmt = $pdo->query("SELECT COUNT(*) FROM admins WHERE role IN ('super_admin', 'admin') AND active = 1");
    return (int)$stmt->fetchColumn();
}

/**
 * Alias utilisé par les endpoints d'attestations (statut, réglages, envoi).
 */
function requireAuth(PDO $pdo): array {
    return requireAdminUser($pdo);
}
