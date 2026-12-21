<?php
declare(strict_types=1);

/**
 * Double authentification par code OTP envoyé par e-mail + réinitialisation du mot de passe
 * par OTP pour la Console GDG Lomé · Administration.
 *
 * - Les codes OTP (6 chiffres) ne sont jamais stockés en clair : seul un HMAC-SHA256 est conservé.
 * - Les jetons de défi (challenge) et d'appareil de confiance ne sont stockés que sous forme de hash SHA-256.
 * - Aucun code OTP ni mot de passe n'est écrit dans le journal d'activité.
 */

const OTP_TTL_SECONDS = 600;          // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN = 60;       // secondes
const TRUSTED_DEVICE_DAYS = 14;
const OTP_PURPOSE_LOGIN = 'login_2fa';
const OTP_PURPOSE_RESET = 'password_reset';
const PASSWORD_RESET_NEUTRAL_MESSAGE = "Si un compte actif correspond à cette adresse, un code de vérification à 6 chiffres vient d'être envoyé.";

/** Crée automatiquement (et de façon idempotente) les colonnes et tables nécessaires. */
function ensureTwoFactorSchema(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    ensureAdminRbacColumns($pdo);
    try {
        $cols = $pdo->query('SHOW COLUMNS FROM admins')->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('two_factor_enabled', $cols, true)) {
            // Activée par défaut pour les comptes existants comme pour les nouveaux.
            $pdo->exec('ALTER TABLE admins ADD COLUMN two_factor_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER must_change_password');
        }
    } catch (Throwable $e) {
        error_log('[gdg-lome-api][2fa] admins.two_factor_enabled : ' . $e->getMessage());
    }
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS admin_otp_codes (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          admin_id INT NOT NULL,
          purpose VARCHAR(32) NOT NULL,
          challenge_token_hash CHAR(64) NULL,
          code_hash CHAR(64) NOT NULL,
          attempts INT NOT NULL DEFAULT 0,
          max_attempts INT NOT NULL DEFAULT 5,
          expires_at DATETIME NOT NULL,
          used_at DATETIME NULL,
          ip_address VARCHAR(64) NULL,
          user_agent VARCHAR(400) NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_otp_admin_purpose (admin_id, purpose),
          INDEX idx_otp_challenge (challenge_token_hash),
          INDEX idx_otp_expires (expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS admin_trusted_devices (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          admin_id INT NOT NULL,
          token_hash CHAR(64) NOT NULL,
          device_label VARCHAR(190) NULL,
          ip_address VARCHAR(64) NULL,
          user_agent VARCHAR(400) NULL,
          expires_at DATETIME NOT NULL,
          last_used_at DATETIME NULL,
          revoked_at DATETIME NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uq_trusted_token (token_hash),
          INDEX idx_trusted_admin (admin_id),
          INDEX idx_trusted_expires (expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e) {
        error_log('[gdg-lome-api][2fa] tables OTP : ' . $e->getMessage());
    }
}

function otpPepper(): string {
    return (string)envVal('JWT_SECRET', 'dev-only-change-me');
}

function otpHashCode(int $adminId, string $purpose, string $code): string {
    return hash_hmac('sha256', $adminId . '|' . $purpose . '|' . $code, otpPepper());
}

function otpHashToken(string $token): string {
    return hash('sha256', $token);
}

function otpUserAgent(): string {
    return substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
}

/** Libellé lisible de l'appareil à partir du User-Agent (ex. « Chrome sur Windows »). */
function otpDeviceLabel(?string $ua = null): string {
    $ua = $ua ?? (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (trim($ua) === '') {
        return 'Appareil inconnu';
    }
    $browser = 'Navigateur';
    foreach ([
        'Edg/' => 'Microsoft Edge',
        'OPR/' => 'Opera',
        'SamsungBrowser' => 'Samsung Internet',
        'Firefox/' => 'Firefox',
        'Chrome/' => 'Chrome',
        'Safari/' => 'Safari',
    ] as $needle => $label) {
        if (str_contains($ua, $needle)) {
            $browser = $label;
            break;
        }
    }
    $os = '';
    foreach ([
        'Android' => 'Android',
        'iPhone' => 'iPhone',
        'iPad' => 'iPad',
        'Windows' => 'Windows',
        'Mac OS X' => 'macOS',
        'Macintosh' => 'macOS',
        'Linux' => 'Linux',
    ] as $needle => $label) {
        if (str_contains($ua, $needle)) {
            $os = $label;
            break;
        }
    }
    return $os !== '' ? "{$browser} sur {$os}" : $browser;
}

function otpMaskEmail(string $email): string {
    $email = strtolower(trim($email));
    $at = strpos($email, '@');
    if ($at === false) {
        return '***';
    }
    $local = substr($email, 0, $at);
    $domain = substr($email, $at + 1);
    $visible = strlen($local) <= 2 ? 1 : 2;
    return substr($local, 0, $visible) . str_repeat('*', min(4, max(3, strlen($local) - $visible))) . '@' . $domain;
}

function otpNowLome(): string {
    try {
        return (new DateTimeImmutable('now', new DateTimeZone('Africa/Lome')))->format('d/m/Y H:i');
    } catch (Throwable $e) {
        return gmdate('d/m/Y H:i');
    }
}

function adminTwoFactorEnabled(array $adminRow): bool {
    return !array_key_exists('two_factor_enabled', $adminRow) || (bool)$adminRow['two_factor_enabled'];
}

function adminActorFromRow(array $row): array {
    $formatted = formatAdminUserRow($row);
    return [
        'id' => $formatted['id'],
        'name' => $formatted['name'],
        'email' => $formatted['email'],
        'role' => $formatted['role'],
    ];
}

function loadAdminRowById(PDO $pdo, int $id): ?array {
    $stmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

/** Invalide les OTP non utilisés d'un administrateur pour un usage donné. */
function otpInvalidatePending(PDO $pdo, int $adminId, string $purpose): void {
    $pdo->prepare('UPDATE admin_otp_codes SET used_at = NOW() WHERE admin_id = ? AND purpose = ? AND used_at IS NULL')
        ->execute([$adminId, $purpose]);
}

/** Secondes écoulées depuis le dernier OTP créé (null si aucun). */
function otpSecondsSinceLast(PDO $pdo, int $adminId, string $purpose): ?int {
    $stmt = $pdo->prepare('SELECT TIMESTAMPDIFF(SECOND, MAX(created_at), NOW()) FROM admin_otp_codes WHERE admin_id = ? AND purpose = ?');
    $stmt->execute([$adminId, $purpose]);
    $v = $stmt->fetchColumn();
    return ($v === null || $v === false) ? null : (int)$v;
}

/**
 * Crée un OTP à 6 chiffres.
 *
 * @return array{id:int, code:string, challenge_token:?string}
 */
function otpCreate(PDO $pdo, int $adminId, string $purpose, bool $withChallenge, ?string $reuseChallenge = null): array {
    $code = (string)random_int(100000, 999999);
    $challenge = $reuseChallenge ?? ($withChallenge ? bin2hex(random_bytes(24)) : null);
    $stmt = $pdo->prepare(
        'INSERT INTO admin_otp_codes (admin_id, purpose, challenge_token_hash, code_hash, attempts, max_attempts, expires_at, ip_address, user_agent, created_at)
         VALUES (?, ?, ?, ?, 0, ?, DATE_ADD(NOW(), INTERVAL ' . OTP_TTL_SECONDS . ' SECOND), ?, ?, NOW())'
    );
    $stmt->execute([
        $adminId,
        $purpose,
        $challenge !== null ? otpHashToken($challenge) : null,
        otpHashCode($adminId, $purpose, $code),
        OTP_MAX_ATTEMPTS,
        substr(clientIp(), 0, 64),
        otpUserAgent() ?: null,
    ]);
    // Nettoyage léger des anciens codes expirés depuis plus d'un jour.
    try {
        $pdo->exec('DELETE FROM admin_otp_codes WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        $pdo->exec('DELETE FROM admin_trusted_devices WHERE expires_at < DATE_SUB(NOW(), INTERVAL 30 DAY)');
    } catch (Throwable $e) {
        // non bloquant
    }
    return ['id' => (int)$pdo->lastInsertId(), 'code' => $code, 'challenge_token' => $challenge];
}

/** Vérifie un appareil de confiance pour cet administrateur. */
function trustedDeviceFind(PDO $pdo, int $adminId, string $token): ?array {
    if ($token === '' || strlen($token) > 200) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT * FROM admin_trusted_devices WHERE admin_id = ? AND token_hash = ? AND revoked_at IS NULL AND expires_at > NOW() LIMIT 1'
    );
    $stmt->execute([$adminId, otpHashToken($token)]);
    $row = $stmt->fetch();
    return $row ?: null;
}

/** @return array{token:string, expires_at:string} */
function trustedDeviceCreate(PDO $pdo, int $adminId): array {
    $token = bin2hex(random_bytes(32));
    $pdo->prepare(
        'INSERT INTO admin_trusted_devices (admin_id, token_hash, device_label, ip_address, user_agent, expires_at, last_used_at, created_at)
         VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ' . TRUSTED_DEVICE_DAYS . ' DAY), NOW(), NOW())'
    )->execute([
        $adminId,
        otpHashToken($token),
        substr(otpDeviceLabel(), 0, 190),
        substr(clientIp(), 0, 64),
        otpUserAgent() ?: null,
    ]);
    $id = (int)$pdo->lastInsertId();
    $stmt = $pdo->prepare('SELECT expires_at FROM admin_trusted_devices WHERE id = ?');
    $stmt->execute([$id]);
    return ['token' => $token, 'expires_at' => (string)$stmt->fetchColumn()];
}

function trustedDeviceRevokeAll(PDO $pdo, int $adminId): int {
    $stmt = $pdo->prepare('UPDATE admin_trusted_devices SET revoked_at = NOW() WHERE admin_id = ? AND revoked_at IS NULL');
    $stmt->execute([$adminId]);
    return $stmt->rowCount();
}

function trustedDeviceCountActive(PDO $pdo, int $adminId): int {
    try {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM admin_trusted_devices WHERE admin_id = ? AND revoked_at IS NULL AND expires_at > NOW()');
        $stmt->execute([$adminId]);
        return (int)$stmt->fetchColumn();
    } catch (Throwable $e) {
        return 0;
    }
}

function readTrustedDeviceToken(array $body): string {
    $fromBody = trim((string)($body['trusted_device_token'] ?? ''));
    if ($fromBody !== '') {
        return $fromBody;
    }
    return trim((string)($_SERVER['HTTP_X_TRUSTED_DEVICE'] ?? ''));
}

/** Termine une connexion : met à jour last_login_at, journalise et renvoie le JWT. */
function completeAdminLogin(PDO $pdo, array $adminRow, array $metadata, array $extra = []): never {
    $adminId = (int)$adminRow['id'];
    $pdo->prepare('UPDATE admins SET last_login_at = NOW() WHERE id = ?')->execute([$adminId]);
    $fresh = loadAdminRowById($pdo, $adminId) ?: $adminRow;
    $userPayload = formatAdminUserRow($fresh);
    $claims = [
        'sub' => (string)$userPayload['id'],
        'email' => $userPayload['email'],
        'name' => $userPayload['name'],
        'role' => $userPayload['role'],
    ];
    clearAttempts($pdo, 'admin_login');
    $suffix = '';
    if (!empty($metadata['via_2fa'])) {
        $suffix = ' (code OTP validé' . (!empty($metadata['trusted_device_saved']) ? ', appareil mémorisé 14 jours' : '') . ')';
    } elseif (!empty($metadata['trusted_device'])) {
        $suffix = ' (appareil de confiance)';
    }
    auditLog(
        $pdo,
        adminActorFromRow($fresh),
        'login_success',
        'auth',
        'Connexion réussie de ' . (string)$userPayload['name'] . ' (' . adminRoleLabelFr((string)$userPayload['role']) . ')' . $suffix,
        [
            'resource_type' => 'admin_user',
            'resource_id' => (string)$adminId,
            'metadata' => array_merge(['must_change_password' => (bool)$userPayload['mustChangePassword']], $metadata),
        ]
    );
    jsonSuccess(array_merge(['token' => issueJwt($claims), 'user' => $userPayload], $extra));
}

/**
 * Étape 2FA après validation du mot de passe : appareil de confiance ou envoi d'un OTP.
 * Ne revient que si la 2FA est désactivée pour ce compte (l'appelant émet alors le JWT).
 */
function maybeStartLoginTwoFactor(PDO $pdo, array $userPayload, array $body): void {
    if (!is_numeric($userPayload['id'] ?? null)) {
        return; // compte de secours .env sans ligne en base : pas de 2FA possible
    }
    ensureTwoFactorSchema($pdo);
    $adminId = (int)$userPayload['id'];
    $row = loadAdminRowById($pdo, $adminId);
    if (!$row || !adminTwoFactorEnabled($row)) {
        return;
    }

    $trusted = readTrustedDeviceToken($body);
    if ($trusted !== '') {
        $device = trustedDeviceFind($pdo, $adminId, $trusted);
        if ($device) {
            $pdo->prepare('UPDATE admin_trusted_devices SET last_used_at = NOW() WHERE id = ?')->execute([(int)$device['id']]);
            completeAdminLogin($pdo, $row, ['trusted_device' => true, 'trusted_device_id' => (int)$device['id']]);
        }
    }

    otpInvalidatePending($pdo, $adminId, OTP_PURPOSE_LOGIN);
    $otp = otpCreate($pdo, $adminId, OTP_PURPOSE_LOGIN, true);
    $mail = sendAdminOtpEmail((string)$row['email'], (string)formatAdminUserRow($row)['name'], $otp['code'], OTP_PURPOSE_LOGIN);

    auditLog(
        $pdo,
        adminActorFromRow($row),
        'otp_sent',
        'auth',
        'Code de vérification 2FA ' . ($mail['sent'] ? 'envoyé' : "non envoyé (échec de l'envoi e-mail)") . ' à ' . (string)$row['email'],
        [
            'resource_type' => 'admin_user',
            'resource_id' => (string)$adminId,
            'metadata' => ['purpose' => OTP_PURPOSE_LOGIN, 'email_sent' => (bool)$mail['sent'], 'expires_in' => OTP_TTL_SECONDS],
        ]
    );

    jsonSuccess([
        'requires_2fa' => true,
        'challenge_token' => $otp['challenge_token'],
        'email_masked' => otpMaskEmail((string)$row['email']),
        'expires_in' => OTP_TTL_SECONDS,
        'resend_cooldown' => OTP_RESEND_COOLDOWN,
        'email_sent' => (bool)$mail['sent'],
        'trusted_device_invalid' => $trusted !== '',
    ]);
}

function findLoginChallenge(PDO $pdo, string $challengeToken): ?array {
    if ($challengeToken === '' || !ctype_xdigit($challengeToken) || strlen($challengeToken) > 128) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT *, (expires_at > NOW()) AS is_valid FROM admin_otp_codes WHERE challenge_token_hash = ? AND purpose = ? ORDER BY id DESC LIMIT 1'
    );
    $stmt->execute([otpHashToken($challengeToken), OTP_PURPOSE_LOGIN]);
    $row = $stmt->fetch();
    return $row ?: null;
}

/** POST /auth/verify-2fa */
function handleVerifyTwoFactor(PDO $pdo): never {
    ensureTwoFactorSchema($pdo);
    checkRateLimit($pdo, 'admin_2fa_verify', 30, 900);
    $b = readJsonBody();
    $challenge = trim((string)($b['challenge_token'] ?? ''));
    $code = preg_replace('/\D+/', '', (string)($b['code'] ?? '')) ?? '';
    $trust = filter_var($b['trust_device'] ?? false, FILTER_VALIDATE_BOOLEAN);

    $otp = findLoginChallenge($pdo, $challenge);
    if (!$otp || $otp['used_at'] !== null || !(bool)$otp['is_valid']) {
        jsonError('Ce code a expiré ou n\'est plus valide. Reconnectez-vous pour recevoir un nouveau code.', 400);
    }
    $adminId = (int)$otp['admin_id'];
    $admin = loadAdminRowById($pdo, $adminId);
    if (!$admin || !(bool)($admin['active'] ?? 1)) {
        jsonError('Compte administrateur introuvable ou suspendu.', 403);
    }
    if ((int)$otp['attempts'] >= (int)$otp['max_attempts']) {
        jsonError('Trop de codes incorrects. Reconnectez-vous pour recevoir un nouveau code.', 429);
    }
    if (strlen($code) !== 6) {
        jsonError('Saisissez le code à 6 chiffres reçu par e-mail.', 400);
    }

    if (!hash_equals((string)$otp['code_hash'], otpHashCode($adminId, OTP_PURPOSE_LOGIN, $code))) {
        $pdo->prepare('UPDATE admin_otp_codes SET attempts = attempts + 1 WHERE id = ?')->execute([(int)$otp['id']]);
        $attempts = (int)$otp['attempts'] + 1;
        $remaining = max(0, (int)$otp['max_attempts'] - $attempts);
        recordAttempt($pdo, 'admin_2fa_verify');
        auditLog($pdo, adminActorFromRow($admin), 'otp_failed', 'auth', 'Code de vérification 2FA incorrect pour ' . (string)$admin['email'] . " (tentative {$attempts}/" . (int)$otp['max_attempts'] . ')', [
            'resource_type' => 'admin_user',
            'resource_id' => (string)$adminId,
            'metadata' => ['purpose' => OTP_PURPOSE_LOGIN, 'attempts' => $attempts, 'remaining' => $remaining],
        ]);
        if ($remaining <= 0) {
            jsonError('Code incorrect. Trop de tentatives : reconnectez-vous pour recevoir un nouveau code.', 429);
        }
        jsonError("Code incorrect. Il vous reste {$remaining} tentative" . ($remaining > 1 ? 's' : '') . '.', 400);
    }

    $pdo->prepare('UPDATE admin_otp_codes SET used_at = NOW() WHERE id = ?')->execute([(int)$otp['id']]);

    $extra = [];
    $saved = false;
    if ($trust) {
        $device = trustedDeviceCreate($pdo, $adminId);
        $extra['trusted_device_token'] = $device['token'];
        $extra['trusted_device_expires_at'] = $device['expires_at'];
        $saved = true;
    }
    completeAdminLogin($pdo, $admin, ['via_2fa' => true, 'trusted_device_saved' => $saved], $extra);
}

/** POST /auth/resend-2fa */
function handleResendTwoFactor(PDO $pdo): never {
    ensureTwoFactorSchema($pdo);
    checkRateLimit($pdo, 'admin_2fa_resend', 10, 900);
    $b = readJsonBody();
    $challenge = trim((string)($b['challenge_token'] ?? ''));
    $otp = findLoginChallenge($pdo, $challenge);
    // Un défi déjà validé (connexion réussie) ne peut plus servir à renvoyer un code.
    if (!$otp || $otp['used_at'] !== null) {
        jsonError('Cette demande de connexion a expiré. Reconnectez-vous pour recevoir un nouveau code.', 400);
    }
    $adminId = (int)$otp['admin_id'];
    $admin = loadAdminRowById($pdo, $adminId);
    if (!$admin || !(bool)($admin['active'] ?? 1)) {
        jsonError('Compte administrateur introuvable ou suspendu.', 403);
    }
    $since = otpSecondsSinceLast($pdo, $adminId, OTP_PURPOSE_LOGIN);
    if ($since !== null && $since < OTP_RESEND_COOLDOWN) {
        $wait = OTP_RESEND_COOLDOWN - $since;
        jsonError("Veuillez patienter {$wait} seconde" . ($wait > 1 ? 's' : '') . ' avant de demander un nouveau code.', 429);
    }
    recordAttempt($pdo, 'admin_2fa_resend');

    otpInvalidatePending($pdo, $adminId, OTP_PURPOSE_LOGIN);
    // Le nouveau code reste rattaché au même défi de connexion.
    $fresh = otpCreate($pdo, $adminId, OTP_PURPOSE_LOGIN, false, $challenge);
    $mail = sendAdminOtpEmail((string)$admin['email'], (string)formatAdminUserRow($admin)['name'], $fresh['code'], OTP_PURPOSE_LOGIN);

    auditLog($pdo, adminActorFromRow($admin), 'otp_sent', 'auth', 'Nouveau code de vérification 2FA ' . ($mail['sent'] ? 'envoyé' : "non envoyé (échec de l'envoi e-mail)") . ' à ' . (string)$admin['email'], [
        'resource_type' => 'admin_user',
        'resource_id' => (string)$adminId,
        'metadata' => ['purpose' => OTP_PURPOSE_LOGIN, 'resend' => true, 'email_sent' => (bool)$mail['sent']],
    ]);

    jsonSuccess([
        'resent' => true,
        'expires_in' => OTP_TTL_SECONDS,
        'cooldown' => OTP_RESEND_COOLDOWN,
        'email_sent' => (bool)$mail['sent'],
        'email_masked' => otpMaskEmail((string)$admin['email']),
    ]);
}

/** POST /auth/forgot-password : réponse toujours neutre (HTTP 200). */
function handleForgotPassword(PDO $pdo): never {
    ensureTwoFactorSchema($pdo);
    $b = readJsonBody();
    $email = strtolower(trim((string)($b['email'] ?? '')));

    // Limite par IP sans révéler d'information : au-delà, on répond la même chose sans rien envoyer.
    $ip = clientIp();
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM login_attempts WHERE ip_address = ? AND bucket = 'admin_forgot_password' AND attempted_at >= ?");
    $stmt->execute([$ip, date('Y-m-d H:i:s', time() - 900)]);
    $tooMany = (int)$stmt->fetchColumn() >= 10;
    recordAttempt($pdo, 'admin_forgot_password');

    if (!$tooMany && $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $admin = $stmt->fetch();
        if ($admin && (bool)($admin['active'] ?? 1)) {
            $adminId = (int)$admin['id'];
            $since = otpSecondsSinceLast($pdo, $adminId, OTP_PURPOSE_RESET);
            if ($since === null || $since >= OTP_RESEND_COOLDOWN) {
                otpInvalidatePending($pdo, $adminId, OTP_PURPOSE_RESET);
                $otp = otpCreate($pdo, $adminId, OTP_PURPOSE_RESET, false);
                $mail = sendAdminOtpEmail($email, (string)formatAdminUserRow($admin)['name'], $otp['code'], OTP_PURPOSE_RESET);
                auditLog($pdo, adminActorFromRow($admin), 'password_reset_requested', 'auth', 'Demande de réinitialisation du mot de passe pour ' . $email . ($mail['sent'] ? ' : code OTP envoyé' : " : échec de l'envoi du code OTP"), [
                    'resource_type' => 'admin_user',
                    'resource_id' => (string)$adminId,
                    'metadata' => ['email_sent' => (bool)$mail['sent'], 'expires_in' => OTP_TTL_SECONDS],
                ]);
            }
        }
    }

    jsonSuccess(['message' => PASSWORD_RESET_NEUTRAL_MESSAGE, 'expires_in' => OTP_TTL_SECONDS, 'cooldown' => OTP_RESEND_COOLDOWN]);
}

/** POST /auth/reset-password */
function handleResetPassword(PDO $pdo): never {
    ensureTwoFactorSchema($pdo);
    checkRateLimit($pdo, 'admin_reset_password', 15, 900);
    $b = readJsonBody();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $code = preg_replace('/\D+/', '', (string)($b['code'] ?? '')) ?? '';
    $newPassword = (string)($b['new_password'] ?? $b['newPassword'] ?? '');
    $confirm = (string)($b['confirm_password'] ?? $b['confirmPassword'] ?? '');

    if ($email === '' || $code === '') {
        jsonError('Adresse e-mail et code de vérification requis.', 400);
    }
    if (strlen($code) !== 6) {
        jsonError('Le code de vérification doit contenir 6 chiffres.', 400);
    }
    if ($newPassword === '' || $confirm === '') {
        jsonError('Nouveau mot de passe et confirmation requis.', 400);
    }
    if (strlen($newPassword) < 8) {
        jsonError('Le nouveau mot de passe doit contenir au moins 8 caractères.', 400);
    }
    if (strlen($newPassword) > 128) {
        jsonError('Le nouveau mot de passe ne doit pas dépasser 128 caractères.', 400);
    }
    if (!hash_equals($newPassword, $confirm)) {
        jsonError('Les deux mots de passe ne correspondent pas.', 400);
    }

    $invalidMsg = 'Code invalide ou expiré. Demandez un nouveau code.';
    $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $admin = $stmt->fetch();
    if (!$admin || !(bool)($admin['active'] ?? 1)) {
        recordAttempt($pdo, 'admin_reset_password');
        jsonError($invalidMsg, 400);
    }
    $adminId = (int)$admin['id'];

    $stmt = $pdo->prepare(
        'SELECT *, (expires_at > NOW()) AS is_valid FROM admin_otp_codes WHERE admin_id = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1'
    );
    $stmt->execute([$adminId, OTP_PURPOSE_RESET]);
    $otp = $stmt->fetch();
    if (!$otp || !(bool)$otp['is_valid']) {
        recordAttempt($pdo, 'admin_reset_password');
        jsonError($invalidMsg, 400);
    }
    if ((int)$otp['attempts'] >= (int)$otp['max_attempts']) {
        jsonError('Trop de codes incorrects. Demandez un nouveau code.', 429);
    }

    if (!hash_equals((string)$otp['code_hash'], otpHashCode($adminId, OTP_PURPOSE_RESET, $code))) {
        $pdo->prepare('UPDATE admin_otp_codes SET attempts = attempts + 1 WHERE id = ?')->execute([(int)$otp['id']]);
        $attempts = (int)$otp['attempts'] + 1;
        $remaining = max(0, (int)$otp['max_attempts'] - $attempts);
        recordAttempt($pdo, 'admin_reset_password');
        auditLog($pdo, adminActorFromRow($admin), 'otp_failed', 'auth', 'Code de réinitialisation incorrect pour ' . $email . " (tentative {$attempts}/" . (int)$otp['max_attempts'] . ')', [
            'resource_type' => 'admin_user',
            'resource_id' => (string)$adminId,
            'metadata' => ['purpose' => OTP_PURPOSE_RESET, 'attempts' => $attempts, 'remaining' => $remaining],
        ]);
        if ($remaining <= 0) {
            jsonError('Code incorrect. Trop de tentatives : demandez un nouveau code.', 429);
        }
        jsonError("Code incorrect. Il vous reste {$remaining} tentative" . ($remaining > 1 ? 's' : '') . '.', 400);
    }

    if (password_verify($newPassword, (string)$admin['password_hash'])) {
        jsonError('Le nouveau mot de passe doit être différent du mot de passe actuel.', 400);
    }

    $pdo->prepare('UPDATE admins SET password_hash = ?, must_change_password = 0 WHERE id = ?')
        ->execute([password_hash($newPassword, PASSWORD_BCRYPT), $adminId]);
    $pdo->prepare('UPDATE admin_otp_codes SET used_at = NOW() WHERE id = ?')->execute([(int)$otp['id']]);
    otpInvalidatePending($pdo, $adminId, OTP_PURPOSE_LOGIN);
    $revoked = trustedDeviceRevokeAll($pdo, $adminId);
    clearAttempts($pdo, 'admin_login');

    auditLog($pdo, adminActorFromRow($admin), 'password_reset_completed', 'auth', (string)formatAdminUserRow($admin)['name'] . ' a réinitialisé son mot de passe via le code OTP reçu par e-mail', [
        'resource_type' => 'admin_user',
        'resource_id' => (string)$adminId,
        'metadata' => ['trusted_devices_revoked' => $revoked],
    ]);

    jsonSuccess(['reset' => true, 'message' => 'Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.']);
}
