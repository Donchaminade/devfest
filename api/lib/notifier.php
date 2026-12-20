<?php
declare(strict_types=1);

function safeStrlen(string $s): int {
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

function safeSubstr(string $s, int $start, int $len): string {
    return function_exists('mb_substr') ? mb_substr($s, $start, $len, 'UTF-8') : substr($s, $start, $len);
}

function publicSiteBaseUrl(): string {
    return rtrim(envVal('PUBLIC_SITE_URL', 'https://devfest-beta.vercel.app'), '/');
}

function apiPublicBaseUrl(): string {
    $configured = trim(envVal('API_PUBLIC_URL', ''));
    if ($configured !== '') {
        return rtrim($configured, '/');
    }
    $host = $_SERVER['HTTP_HOST'] ?? '';
    if ($host !== '') {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        return $scheme . '://' . $host;
    }
    return 'https://devfest-api.grosbit.com';
}

function resolvePublicAssetUrl(?string $url): ?string {
    if ($url === null) {
        return null;
    }
    $trimmed = trim($url);
    if ($trimmed === '') {
        return null;
    }
    if (preg_match('#^https?://#i', $trimmed)) {
        return $trimmed;
    }
    if (str_starts_with($trimmed, '/uploads/')) {
        return apiPublicBaseUrl() . $trimmed;
    }
    if (str_starts_with($trimmed, '/')) {
        return publicSiteBaseUrl() . $trimmed;
    }
    return publicSiteBaseUrl() . '/' . ltrim($trimmed, '/');
}

/**
 * Construit un email HTML responsive sobre aux couleurs GDG Lomé.
 */
function buildGdgEmailHtml(array $opts): string {
    $title = htmlspecialchars((string)($opts['title'] ?? 'GDG Lomé'), ENT_QUOTES, 'UTF-8');
    $badge = htmlspecialchars((string)($opts['badge'] ?? 'GDG Lomé · Communauté'), ENT_QUOTES, 'UTF-8');
    $badgeColor = htmlspecialchars((string)($opts['badgeColor'] ?? '#4285F4'), ENT_QUOTES, 'UTF-8');
    $bodyText = (string)($opts['body'] ?? '');
    $bodyHtml = isset($opts['bodyHtml'])
        ? (string)$opts['bodyHtml']
        : nl2br(htmlspecialchars($bodyText, ENT_QUOTES, 'UTF-8'));

    $posterUrl = resolvePublicAssetUrl(isset($opts['posterUrl']) ? (string)$opts['posterUrl'] : null);
    $posterBlock = '';
    if ($posterUrl !== null) {
        $safePoster = htmlspecialchars($posterUrl, ENT_QUOTES, 'UTF-8');
        $posterBlock = "<div style='margin:0 0 20px 0;'>"
            . "<img src='{$safePoster}' alt='{$title}' style='width:100%;max-height:340px;object-fit:cover;border-radius:12px;display:block;border:1px solid #E5E7EB;' />"
            . "</div>";
    }

    $metaBlock = '';
    $metaRows = is_array($opts['meta'] ?? null) ? $opts['meta'] : [];
    if (!empty($metaRows)) {
        $rowsHtml = '';
        foreach ($metaRows as $label => $value) {
            if (trim((string)$value) === '') continue;
            $safeL = htmlspecialchars((string)$label, ENT_QUOTES, 'UTF-8');
            $safeV = htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
            $rowsHtml .= "<tr>"
                . "<td style='padding:6px 12px 6px 0;font-size:13px;font-weight:700;color:#4B5563;white-space:nowrap;vertical-align:top;'>{$safeL}</td>"
                . "<td style='padding:6px 0;font-size:13px;color:#111827;vertical-align:top;'>{$safeV}</td>"
                . "</tr>";
        }
        if ($rowsHtml !== '') {
            $metaBlock = "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;margin:0 0 20px 0;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:10px;padding:12px 16px;'>"
                . $rowsHtml
                . "</table>";
        }
    }

    $extraHtml = (string)($opts['extraHtml'] ?? '');

    $ctaButtons = [];
    $ctaLabel = trim((string)($opts['ctaLabel'] ?? ''));
    $ctaUrl = trim((string)($opts['ctaUrl'] ?? ''));
    if ($ctaLabel !== '' && $ctaUrl !== '') {
        $safeCtaLabel = htmlspecialchars($ctaLabel, ENT_QUOTES, 'UTF-8');
        $safeCtaUrl = htmlspecialchars($ctaUrl, ENT_QUOTES, 'UTF-8');
        $ctaColor = htmlspecialchars((string)($opts['ctaColor'] ?? '#4285F4'), ENT_QUOTES, 'UTF-8');
        $ctaButtons[] = "<a href='{$safeCtaUrl}' style='display:inline-block;background:{$ctaColor};color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px;margin:0 8px 8px 0;'>{$safeCtaLabel}</a>";
    }
    $secCtaLabel = trim((string)($opts['secondaryCtaLabel'] ?? ''));
    $secCtaUrl = trim((string)($opts['secondaryCtaUrl'] ?? ''));
    if ($secCtaLabel !== '' && $secCtaUrl !== '') {
        $safeSecLabel = htmlspecialchars($secCtaLabel, ENT_QUOTES, 'UTF-8');
        $safeSecUrl = htmlspecialchars($secCtaUrl, ENT_QUOTES, 'UTF-8');
        $secColor = htmlspecialchars((string)($opts['secondaryCtaColor'] ?? '#34A853'), ENT_QUOTES, 'UTF-8');
        $ctaButtons[] = "<a href='{$safeSecUrl}' style='display:inline-block;background:{$secColor};color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px;margin:0 8px 8px 0;'>{$safeSecLabel}</a>";
    }
    $ctaBlock = '';
    if (!empty($ctaButtons)) {
        $ctaBlock = "<div style='margin:24px 0 8px 0;'>" . implode('', $ctaButtons) . "</div>";
    }

    $unsubscribeBlock = '';
    $unsubscribeUrl = trim((string)($opts['unsubscribeUrl'] ?? ''));
    if ($unsubscribeUrl !== '') {
        $safeUnsub = htmlspecialchars($unsubscribeUrl, ENT_QUOTES, 'UTF-8');
        $unsubscribeBlock = " · <a href='{$safeUnsub}' style='color:#6B7280;text-decoration:underline;'>Se désinscrire</a>";
    }

    return "<!doctype html>"
        . "<html lang='fr'><head><meta charset='UTF-8' /><meta name='viewport' content='width=device-width,initial-scale=1.0' /></head>"
        . "<body style='margin:0;padding:24px 12px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#111827;'>"
        . "<div style='max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;'>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;height:4px;border-collapse:collapse;'><tr>"
        . "<td style='background:#4285F4;width:25%;'></td>"
        . "<td style='background:#EA4335;width:25%;'></td>"
        . "<td style='background:#F9AB00;width:25%;'></td>"
        . "<td style='background:#34A853;width:25%;'></td>"
        . "</tr></table>"
        . "<div style='padding:26px 24px 24px 24px;'>"
        . "<div style='margin:0 0 12px 0;'>"
        . "<span style='display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:{$badgeColor};background:#F1F5F9;padding:4px 10px;border-radius:999px;'>{$badge}</span>"
        . "</div>"
        . "<h1 style='margin:0 0 18px 0;font-size:21px;line-height:1.3;font-weight:800;color:#111827;'>{$title}</h1>"
        . $posterBlock
        . $metaBlock
        . "<div style='font-size:15px;line-height:1.65;color:#1F2937;'>{$bodyHtml}</div>"
        . $extraHtml
        . $ctaBlock
        . "</div>"
        . "<div style='padding:16px 24px;background:#F9FAFB;border-top:1px solid #E5E7EB;font-size:12px;line-height:1.5;color:#6B7280;'>"
        . "GDG Lomé · Google Developer Group Lomé, Togo"
        . $unsubscribeBlock
        . "</div>"
        . "</div>"
        . "</body></html>";
}

/**
 * Client SMTP natif (zéro dépendance) — SSL implicite (465) ou STARTTLS (587).
 * Réutilise une session SMTP authentifiée sur plusieurs envois au sein de la même requête.
 * Retourne [code, texte] de la dernière réponse lue.
 */
function smtpReadResponse($fp): array {
    $code = 0;
    $text = '';
    while (!feof($fp)) {
        $line = @fgets($fp, 2048);
        if ($line === false) {
            break;
        }
        $text .= $line;
        if (preg_match('/^(\d{3})( |-|$)/', $line, $m)) {
            $code = (int)$m[1];
            if ($m[2] !== '-') {
                break;
            }
        } else {
            break;
        }
    }
    return [$code, trim($text)];
}

function smtpWriteAll($fp, string $data): bool {
    $len = strlen($data);
    $written = 0;
    while ($written < $len) {
        $n = @fwrite($fp, substr($data, $written));
        if ($n === false || $n === 0) {
            return false;
        }
        $written += $n;
    }
    return true;
}

function smtpCommand($fp, ?string $command, array $expectedCodes): array {
    if ($command !== null) {
        if (!smtpWriteAll($fp, $command . "\r\n")) {
            return [0, 'write failed', false];
        }
    }
    [$code, $text] = smtpReadResponse($fp);
    return [$code, $text, in_array($code, $expectedCodes, true)];
}

function smtpConfigured(): bool {
    return trim(envVal('SMTP_HOST')) !== '' && trim(envVal('SMTP_USER')) !== '' && envVal('SMTP_PASS') !== '';
}

function smtpFromEmail(): string {
    $from = trim(envVal('SMTP_FROM_EMAIL'));
    if ($from === '' || !filter_var($from, FILTER_VALIDATE_EMAIL)) {
        $from = trim(envVal('SMTP_USER'));
    }
    if ($from === '' || !filter_var($from, FILTER_VALIDATE_EMAIL)) {
        $from = trim(envVal('ALERT_FROM_EMAIL', 'no-reply@gdglome.org'));
    }
    return $from;
}

function smtpEncodeHeader(string $value): string {
    $value = trim(preg_replace('/[\r\n]+/', ' ', $value) ?? $value);
    if (preg_match('/^[\x20-\x7E]*$/', $value)) {
        return $value;
    }
    return '=?UTF-8?B?' . base64_encode($value) . '?';
}

function smtpLogFailure(string $stage, int $code, string $text): void {
    // Never log credentials; server replies do not contain them.
    $safe = substr(preg_replace('/\s+/', ' ', $text) ?? '', 0, 200);
    error_log("[GDG SMTP] échec à l'étape {$stage} (code {$code}) : {$safe}");
}

function &smtpSessionState(): array {
    static $state = [
        'fp' => null,
        'configKey' => '',
        'sentInSession' => 0,
        'consecutiveConnectFailures' => 0,
        'connectFailedKey' => '',
        'authFailedKey' => '',
        'shutdownRegistered' => false,
    ];
    return $state;
}

function smtpDropSocket(bool $graceful = true): void {
    $state = &smtpSessionState();
    $fp = $state['fp'];
    $state['fp'] = null;
    $state['configKey'] = '';
    $state['sentInSession'] = 0;
    if (is_resource($fp)) {
        if ($graceful && !feof($fp)) {
            @stream_set_timeout($fp, 3);
            if (@fwrite($fp, "QUIT\r\n") !== false) {
                @smtpReadResponse($fp);
            }
        }
        @fclose($fp);
    }
}

function smtpCloseSession(bool $graceful = true): void {
    smtpDropSocket($graceful);
    $state = &smtpSessionState();
    $state['consecutiveConnectFailures'] = 0;
    $state['connectFailedKey'] = '';
    $state['authFailedKey'] = '';
}

function smtpResetOrDrop($fp): void {
    [, , $resetOk] = smtpCommand($fp, 'RSET', [250]);
    if (!$resetOk) {
        smtpDropSocket(false);
    }
}

function smtpLoadConfig(): array {
    $host = trim(envVal('SMTP_HOST'));
    $port = (int)envVal('SMTP_PORT', '465');
    $encryption = strtolower(trim(envVal('SMTP_ENCRYPTION', $port === 587 ? 'tls' : 'ssl')));
    $user = trim(envVal('SMTP_USER'));
    $pass = envVal('SMTP_PASS');
    $fromEmail = smtpFromEmail();
    $fromName = trim(envVal('SMTP_FROM_NAME', 'GDG Lomé')) ?: 'GDG Lomé';
    $timeout = max(5, (int)envVal('SMTP_TIMEOUT', '20'));
    $maxPerSession = max(1, (int)envVal('SMTP_MAX_PER_SESSION', '50'));
    $configKey = hash('sha256', implode("\0", [$host, (string)$port, $encryption, $user, $pass]));

    return [
        'host' => $host,
        'port' => $port,
        'encryption' => $encryption,
        'user' => $user,
        'pass' => $pass,
        'fromEmail' => $fromEmail,
        'fromName' => $fromName,
        'timeout' => $timeout,
        'maxPerSession' => $maxPerSession,
        'configKey' => $configKey,
    ];
}

function smtpGetSession(array $cfg) {
    $state = &smtpSessionState();
    if (!$state['shutdownRegistered']) {
        register_shutdown_function('smtpCloseSession');
        $state['shutdownRegistered'] = true;
    }

    if ($state['authFailedKey'] === $cfg['configKey']) {
        return null;
    }
    if ($state['connectFailedKey'] === $cfg['configKey'] && $state['consecutiveConnectFailures'] >= 2) {
        return null;
    }

    if ($state['fp'] !== null) {
        $alive = is_resource($state['fp']) && !feof($state['fp']);
        if ($alive && $state['configKey'] === $cfg['configKey'] && $state['sentInSession'] < $cfg['maxPerSession']) {
            return $state['fp'];
        }
        smtpDropSocket($alive);
    }

    $host = $cfg['host'];
    $port = $cfg['port'];
    $encryption = $cfg['encryption'];
    $timeout = $cfg['timeout'];

    $implicitSsl = ($encryption === 'ssl' || $encryption === 'smtps');
    $remote = ($implicitSsl ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => $host,
            'SNI_enabled' => true,
        ],
    ]);
    $errno = 0;
    $errstr = '';
    $fp = @stream_socket_client($remote, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
    if ($fp === false) {
        smtpLogFailure('connexion', $errno, $errstr);
        if ($state['connectFailedKey'] !== $cfg['configKey']) {
            $state['consecutiveConnectFailures'] = 0;
            $state['connectFailedKey'] = $cfg['configKey'];
        }
        $state['consecutiveConnectFailures']++;
        return null;
    }
    stream_set_timeout($fp, $timeout);

    $stage = 'bannière';
    $lastCode = 0;
    $authFailed = false;
    try {
        [$lastCode, $text, $good] = smtpCommand($fp, null, [220]);
        if (!$good) {
            throw new RuntimeException($text);
        }

        $ehloName = 'gdglome.org';
        $stage = 'EHLO';
        [$lastCode, $text, $good] = smtpCommand($fp, "EHLO {$ehloName}", [250]);
        if (!$good) {
            throw new RuntimeException($text);
        }

        if (!$implicitSsl && $encryption !== 'none') {
            $stage = 'STARTTLS';
            [$lastCode, $text, $good] = smtpCommand($fp, 'STARTTLS', [220]);
            if (!$good) {
                throw new RuntimeException($text);
            }
            $crypto = STREAM_CRYPTO_METHOD_TLS_CLIENT;
            if (defined('STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT')) {
                $crypto |= STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
            }
            if (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')) {
                $crypto |= STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
            }
            if (@stream_socket_enable_crypto($fp, true, $crypto) !== true) {
                $lastCode = 0;
                throw new RuntimeException('négociation TLS échouée');
            }
            $stage = 'EHLO (après STARTTLS)';
            [$lastCode, $text, $good] = smtpCommand($fp, "EHLO {$ehloName}", [250]);
            if (!$good) {
                throw new RuntimeException($text);
            }
        }

        $stage = 'AUTH LOGIN';
        [$lastCode, $text, $good] = smtpCommand($fp, 'AUTH LOGIN', [334]);
        if (!$good) {
            $authFailed = ($lastCode >= 500 && $lastCode < 600);
            throw new RuntimeException($text);
        }
        $stage = 'AUTH utilisateur';
        [$lastCode, $text, $good] = smtpCommand($fp, base64_encode($cfg['user']), [334]);
        if (!$good) {
            $authFailed = ($lastCode >= 500 && $lastCode < 600);
            throw new RuntimeException($text);
        }
        $stage = 'AUTH mot de passe';
        [$lastCode, , $good] = smtpCommand($fp, base64_encode($cfg['pass']), [235]);
        if (!$good) {
            $authFailed = ($lastCode >= 500 && $lastCode < 600);
            throw new RuntimeException('authentification refusée (code ' . $lastCode . ')');
        }
    } catch (Throwable $e) {
        smtpLogFailure($stage, $lastCode, $e->getMessage());
        if ($authFailed) {
            $state['authFailedKey'] = $cfg['configKey'];
        } else {
            if ($state['connectFailedKey'] !== $cfg['configKey']) {
                $state['consecutiveConnectFailures'] = 0;
                $state['connectFailedKey'] = $cfg['configKey'];
            }
            $state['consecutiveConnectFailures']++;
        }
        @fwrite($fp, "QUIT\r\n");
        @fclose($fp);
        return null;
    }

    $state['fp'] = $fp;
    $state['configKey'] = $cfg['configKey'];
    $state['sentInSession'] = 0;
    $state['consecutiveConnectFailures'] = 0;
    $state['connectFailedKey'] = '';
    return $fp;
}

function sendSmtpHtmlEmail(string $to, string $subject, string $html, ?string $unsubscribeUrl = null): bool {
    $to = trim($to);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $to)) {
        return false;
    }
    $cfg = smtpLoadConfig();
    $fromEmail = $cfg['fromEmail'];
    $fromName = $cfg['fromName'];

    $domain = substr(strrchr($fromEmail, '@') ?: '@gdglome.org', 1);
    $headers = [
        'Date: ' . date('r'),
        'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
        'From: ' . smtpEncodeHeader($fromName) . " <{$fromEmail}>",
        'Reply-To: <' . $fromEmail . '>',
        "To: <{$to}>",
        'Subject: ' . smtpEncodeHeader($subject),
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        'X-Mailer: GDG Lome Notifier',
    ];
    if ($unsubscribeUrl !== null && trim($unsubscribeUrl) !== '') {
        $unsub = trim(preg_replace('/[\r\n<>]+/', '', $unsubscribeUrl) ?? '');
        if ($unsub !== '') {
            $headers[] = "List-Unsubscribe: <{$unsub}>";
        }
    }

    $body = chunk_split(base64_encode($html), 76, "\r\n");
    $message = implode("\r\n", $headers) . "\r\n\r\n" . $body;
    $message = preg_replace('/\r\n|\r|\n/', "\r\n", $message) ?? $message;
    // Dot-stuffing : une ligne commençant par « . » est doublée.
    $message = preg_replace('/^\./m', '..', $message) ?? $message;
    $message = rtrim($message, "\r\n") . "\r\n.\r\n";

    $state = &smtpSessionState();
    for ($attempt = 0; $attempt < 2; $attempt++) {
        $reused = ($state['fp'] !== null && $state['configKey'] === $cfg['configKey'] && $state['sentInSession'] < $cfg['maxPerSession']);
        $fp = smtpGetSession($cfg);
        if ($fp === null) {
            return false;
        }

        [$code, $text, $good] = smtpCommand($fp, "MAIL FROM:<{$fromEmail}>", [250]);
        if (!$good) {
            if ($code === 0 || $code === 421) {
                smtpDropSocket(false);
                if ($reused && $attempt === 0) {
                    continue;
                }
            } else {
                smtpResetOrDrop($fp);
            }
            smtpLogFailure('MAIL FROM', $code, $text);
            return false;
        }

        [$code, $text, $good] = smtpCommand($fp, "RCPT TO:<{$to}>", [250, 251]);
        if (!$good) {
            if ($code === 0 || $code === 421) {
                smtpDropSocket(false);
                if ($reused && $attempt === 0) {
                    continue;
                }
            } else {
                smtpResetOrDrop($fp);
            }
            smtpLogFailure('RCPT TO', $code, $text);
            return false;
        }

        [$code, $text, $good] = smtpCommand($fp, 'DATA', [354]);
        if (!$good) {
            if ($code === 0 || $code === 421) {
                smtpDropSocket(false);
                if ($reused && $attempt === 0) {
                    continue;
                }
            } else {
                smtpResetOrDrop($fp);
            }
            smtpLogFailure('DATA', $code, $text);
            return false;
        }

        if (!smtpWriteAll($fp, $message)) {
            smtpDropSocket(false);
            smtpLogFailure('envoi du message', 0, 'écriture impossible');
            return false;
        }
        [$code, $text] = smtpReadResponse($fp);
        if ($code !== 250) {
            if ($code === 0 || $code === 421) {
                smtpDropSocket(false);
            }
            smtpLogFailure('envoi du message', $code, $text !== '' ? $text : 'réponse ' . $code);
            return false;
        }

        $state['sentInSession']++;
        return true;
    }

    return false;
}

function sendHtmlEmail(string $to, string $subject, string $html, ?string $unsubscribeUrl = null): bool {
    $to = trim($to);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $from = envVal('ALERT_FROM_EMAIL', 'no-reply@gdglome.org');
    $headers = [
        "From: GDG Lomé <{$from}>",
        "Reply-To: info@gdglome.org",
        "MIME-Version: 1.0",
        "Content-Type: text/html; charset=UTF-8",
    ];
    if ($unsubscribeUrl !== null && trim($unsubscribeUrl) !== '') {
        $headers[] = "List-Unsubscribe: <" . trim($unsubscribeUrl) . ">";
    }

    $captureFile = trim(envVal('MAIL_CAPTURE_FILE', ''));
    if ($captureFile !== '') {
        $entry = json_encode([
            'to' => $to,
            'subject' => $subject,
            'unsubscribe_url' => $unsubscribeUrl,
            'html_length' => strlen($html),
            'has_poster' => str_contains($html, '<img '),
            'sent_at' => date('c'),
        ], JSON_UNESCAPED_UNICODE) . PHP_EOL;
        @file_put_contents($captureFile, $entry, FILE_APPEND);
        return true;
    }

    if (smtpConfigured()) {
        return sendSmtpHtmlEmail($to, $subject, $html, $unsubscribeUrl);
    }

    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, implode("\r\n", $headers));
}

function sendNotificationEmail(string $to, string $subject, string $body, ?string $posterUrl = null, ?array $extra = null): bool {
    $opts = [
        'title' => (string)($extra['title'] ?? $subject),
        'badge' => (string)($extra['badge'] ?? 'GDG Lomé · Notification'),
        'badgeColor' => (string)($extra['badgeColor'] ?? '#4285F4'),
        'body' => $body,
        'posterUrl' => $posterUrl,
        'meta' => $extra['meta'] ?? [],
        'ctaLabel' => $extra['ctaLabel'] ?? '',
        'ctaUrl' => $extra['ctaUrl'] ?? '',
        'ctaColor' => $extra['ctaColor'] ?? '#4285F4',
        'secondaryCtaLabel' => $extra['secondaryCtaLabel'] ?? '',
        'secondaryCtaUrl' => $extra['secondaryCtaUrl'] ?? '',
        'secondaryCtaColor' => $extra['secondaryCtaColor'] ?? '#34A853',
        'extraHtml' => $extra['extraHtml'] ?? '',
        'unsubscribeUrl' => $extra['unsubscribeUrl'] ?? '',
    ];
    $html = buildGdgEmailHtml($opts);
    return sendHtmlEmail($to, $subject, $html, $opts['unsubscribeUrl'] ?: null);
}

function ensureSubscriberUnsubscribeToken(PDO $pdo, array $subscriber): string {
    $token = trim((string)($subscriber['unsubscribe_token'] ?? ''));
    if ($token !== '') {
        return $token;
    }
    $token = bin2hex(random_bytes(24));
    try {
        $upd = $pdo->prepare('UPDATE newsletter_subscribers SET unsubscribe_token = ? WHERE id = ?');
        $upd->execute([$token, $subscriber['id']]);
    } catch (Throwable $e) {
        // Column may not exist on older schema; ignore gracefully
    }
    return $token;
}

function buildUnsubscribeUrl(string $token): string {
    return apiPublicBaseUrl() . '/newsletter/unsubscribe?token=' . rawurlencode($token);
}

function sendNewsletterWelcomeEmail(string $email, string $name, string $unsubscribeToken): bool {
    $greeting = trim($name) !== '' ? "Bonjour {$name}," : "Bonjour,";
    $unsubUrl = buildUnsubscribeUrl($unsubscribeToken);
    $subject = "[GDG Lomé] Bienvenue dans la newsletter de la communauté !";
    $body = "{$greeting}\n\n"
        . "Merci de vous être inscrit(e) à la newsletter officielle du GDG Lomé.\n"
        . "Vous recevrez désormais en avant-première nos nouveaux événements (DevFest, Build with AI, Cloud Study Jams, Meetups), nos appels à speakers et nos ressources communautaires.\n\n"
        . "À très bientôt dans la communauté !";
    return sendNotificationEmail($email, $subject, $body, null, [
        'title' => 'Bienvenue dans la communauté GDG Lomé',
        'badge' => 'Newsletter GDG Lomé',
        'badgeColor' => '#34A853',
        'ctaLabel' => "Découvrir l'agenda des événements",
        'ctaUrl' => publicSiteBaseUrl() . '/agenda',
        'ctaColor' => '#4285F4',
        'unsubscribeUrl' => $unsubUrl,
    ]);
}

function formatFrenchEventDate(string $isoDate): string {
    $ts = strtotime($isoDate);
    if ($ts === false) {
        return $isoDate;
    }
    $months = [
        1 => 'janvier', 2 => 'février', 3 => 'mars', 4 => 'avril',
        5 => 'mai', 6 => 'juin', 7 => 'juillet', 8 => 'août',
        9 => 'septembre', 10 => 'octobre', 11 => 'novembre', 12 => 'décembre',
    ];
    $day = (int)date('j', $ts);
    $month = $months[(int)date('n', $ts)] ?? date('m', $ts);
    $year = date('Y', $ts);
    return "{$day} {$month} {$year}";
}

function buildEventRegistrationLink(array $event): string {
    $slug = (string)($event['slug'] ?? $event['id'] ?? '');
    $regUrl = trim((string)($event['registration_url'] ?? $event['registrationUrl'] ?? ''));
    $mode = (string)($event['registration_mode'] ?? $event['registrationMode'] ?? '');
    if ($mode !== 'internal' && $regUrl !== '' && preg_match('#^https?://#i', $regUrl)) {
        return $regUrl;
    }
    return publicSiteBaseUrl() . '/agenda/' . rawurlencode($slug);
}

/**
 * Automatisation 1 : Alerte automatique à tous les abonnés newsletter actifs lors de la création d'un événement.
 */
function sendNewEventAlertToSubscribers(PDO $pdo, array $event): array {
    try {
        $stmt = $pdo->query("SELECT * FROM newsletter_subscribers WHERE active = 1");
        $subscribers = $stmt->fetchAll();
    } catch (Throwable $e) {
        return ['total' => 0, 'sent' => 0, 'failed' => 0];
    }

    $title = trim((string)($event['title'] ?? 'Nouvel événement GDG Lomé'));
    $slug = (string)($event['slug'] ?? $event['id'] ?? '');
    $dateRaw = (string)($event['event_date'] ?? $event['date'] ?? '');
    $dateFormatted = formatFrenchEventDate($dateRaw);
    $startTime = trim((string)($event['start_time'] ?? $event['startTime'] ?? '09:00'));
    $endTime = trim((string)($event['end_time'] ?? $event['endTime'] ?? '16:00'));
    $venue = trim((string)($event['venue'] ?? 'Lomé, Togo'));
    $address = trim((string)($event['address'] ?? ''));
    $venueLine = $address !== '' && stripos($venue, $address) === false ? "{$venue} — {$address}" : $venue;
    $category = trim((string)($event['category'] ?? 'Événement GDG'));
    $description = trim((string)($event['description'] ?? $event['subtitle'] ?? ''));
    $shortDesc = safeStrlen($description) > 360 ? safeSubstr($description, 0, 357) . '...' : $description;
    $posterUrl = resolvePublicAssetUrl((string)($event['image'] ?? $event['coverImage'] ?? ''));
    $ctaUrl = buildEventRegistrationLink($event);

    $subject = "[GDG Lomé] Nouvel événement : {$title}";
    $body = "Un nouvel événement GDG Lomé vient d'être annoncé !\n\n"
        . ($shortDesc !== '' ? $shortDesc . "\n\n" : '')
        . "Réservez votre place dès maintenant pour ne rien manquer.";

    $sent = 0;
    $failed = 0;
    if (!empty($subscribers)) {
        @ignore_user_abort(true);
    }
    try {
        foreach ($subscribers as $sub) {
            $email = trim((string)($sub['email'] ?? ''));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $token = ensureSubscriberUnsubscribeToken($pdo, $sub);
            $unsubUrl = buildUnsubscribeUrl($token);
            $ok = sendNotificationEmail($email, $subject, $body, $posterUrl, [
                'title' => $title,
                'badge' => "Nouvel événement · {$category}",
                'badgeColor' => '#4285F4',
                'meta' => [
                    'Date' => $dateFormatted,
                    'Horaire' => "{$startTime} – {$endTime} (GMT)",
                    'Lieu' => $venueLine,
                ],
                'ctaLabel' => "S'inscrire à l'événement",
                'ctaUrl' => $ctaUrl,
                'ctaColor' => '#4285F4',
                'unsubscribeUrl' => $unsubUrl,
            ]);
            if ($ok) {
                $sent++;
            } else {
                $failed++;
            }
        }
    } finally {
        smtpCloseSession();
    }

    try {
        $log = $pdo->prepare(
            'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
             VALUES (0, ?, ?, ?, ?, ?, NOW())'
        );
        $log->execute([
            $slug,
            'newsletter_subscribers (' . count($subscribers) . ')',
            'email',
            ($failed > 0 && $sent === 0) ? 'failed' : 'sent',
            safeSubstr("Alerte nouvel événement '{$title}' : {$sent}/" . count($subscribers) . " envoyé(s)", 0, 240),
        ]);
    } catch (Throwable $e) {
        // non-blocking log error
    }

    return ['total' => count($subscribers), 'sent' => $sent, 'failed' => $failed];
}

/**
 * Automatisation 2 : Confirmation ou approbation d'inscription participant.
 */
function sendParticipantRegistrationEmail(array $event, array $registration, string $mode = 'confirmation'): bool {
    $email = trim((string)($registration['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $fullName = trim((string)($registration['full_name'] ?? $registration['fullName'] ?? 'Participant'));
    $ref = trim((string)($registration['id'] ?? $registration['reference'] ?? ''));
    $status = trim((string)($registration['status'] ?? 'approved'));

    $eventTitle = trim((string)($event['title'] ?? 'Événement GDG Lomé'));
    $slug = (string)($event['slug'] ?? $event['id'] ?? '');
    $dateFormatted = formatFrenchEventDate((string)($event['event_date'] ?? $event['date'] ?? ''));
    $startTime = trim((string)($event['start_time'] ?? $event['startTime'] ?? '09:00'));
    $endTime = trim((string)($event['end_time'] ?? $event['endTime'] ?? '16:00'));
    $venue = trim((string)($event['venue'] ?? 'Lomé, Togo'));
    $posterUrl = resolvePublicAssetUrl((string)($event['image'] ?? $event['coverImage'] ?? ''));
    $eventUrl = publicSiteBaseUrl() . '/agenda/' . rawurlencode($slug);

    if ($mode === 'approved') {
        $subject = "[GDG Lomé] Votre inscription à {$eventTitle} est approuvée !";
        $badge = 'Inscription approuvée';
        $badgeColor = '#34A853';
        $ctaColor = '#34A853';
        $statusLabel = 'Approuvée';
        $body = "Bonjour {$fullName},\n\n"
            . "Bonne nouvelle ! Votre inscription à « {$eventTitle} » a été approuvée par l'équipe GDG Lomé.\n"
            . "Conservez votre référence d'inscription et présentez-vous le jour J.\n\n"
            . "Nous avons hâte de vous accueillir !";
    } elseif ($mode === 'rejected') {
        $subject = "[GDG Lomé] Mise à jour de votre inscription à {$eventTitle}";
        $badge = 'Mise à jour inscription';
        $badgeColor = '#EA4335';
        $ctaColor = '#4285F4';
        $statusLabel = 'Non retenue';
        $body = "Bonjour {$fullName},\n\n"
            . "Merci pour votre intérêt pour « {$eventTitle} ».\n"
            . "Malheureusement, nous ne pouvons pas confirmer votre place pour cette session (capacité atteinte ou critères non remplis).\n\n"
            . "Restez connecté(e) pour nos prochains événements GDG Lomé !";
    } else {
        $isPending = ($status === 'pending');
        $subject = $isPending
            ? "[GDG Lomé] Demande d'inscription reçue : {$eventTitle}"
            : "[GDG Lomé] Inscription confirmée : {$eventTitle}";
        $badge = $isPending ? 'Inscription enregistrée (en attente)' : 'Inscription confirmée';
        $badgeColor = $isPending ? '#F9AB00' : '#34A853';
        $ctaColor = '#4285F4';
        $statusLabel = $isPending ? 'En attente de validation' : 'Confirmée';
        $body = $isPending
            ? "Bonjour {$fullName},\n\nVotre demande d'inscription à « {$eventTitle} » a bien été enregistrée.\nNotre équipe va la valider très prochainement et vous recevrez un email dès son approbation."
            : "Bonjour {$fullName},\n\nVotre inscription à « {$eventTitle} » est bien confirmée !\nConservez votre référence ci-dessus pour l'accueil sur place.";
    }

    return sendNotificationEmail($email, $subject, $body, $posterUrl, [
        'title' => $eventTitle,
        'badge' => $badge,
        'badgeColor' => $badgeColor,
        'meta' => [
            'Référence' => $ref,
            'Statut' => $statusLabel,
            'Date' => $dateFormatted,
            'Horaire' => "{$startTime} – {$endTime} (GMT)",
            'Lieu' => $venue,
        ],
        'ctaLabel' => "Voir la fiche de l'événement",
        'ctaUrl' => $eventUrl,
        'ctaColor' => $ctaColor,
    ]);
}

function sendWebhook(string $url, array $payload): bool {
    if (!function_exists('curl_init') || !filter_var($url, FILTER_VALIDATE_URL)) {
        return false;
    }
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
    ]);
    $res = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $res !== false && $code >= 200 && $code < 300;
}

function fireAutomationRules(PDO $pdo, string $triggerType, array $vars, ?string $eventSlug = null): array {
    $stmt = $pdo->prepare('SELECT * FROM automation_rules WHERE trigger_type = ? AND enabled = 1');
    $stmt->execute([$triggerType]);
    $rules = $stmt->fetchAll();
    $results = [];

    foreach ($rules as $rule) {
        $posterUrl = !empty($rule['poster_url']) ? (string)$rule['poster_url'] : null;
        $subject = renderTemplate((string)$rule['template_subject'], $vars);
        $body = renderTemplate((string)$rule['template_body'], $vars);
        $target = (string)$rule['target'];
        $channel = (string)$rule['channel'];

        $sent = false;
        if ($channel === 'email' && filter_var($target, FILTER_VALIDATE_EMAIL)) {
            $sent = sendNotificationEmail($target, $subject, $body, $posterUrl);
        } elseif ($channel === 'webhook' && filter_var($target, FILTER_VALIDATE_URL)) {
            $sent = sendWebhook($target, [
                'rule' => $rule['name'],
                'trigger' => $triggerType,
                'subject' => $subject,
                'message' => $body,
                'poster_url' => $posterUrl,
                'event_slug' => $eventSlug,
            ]);
        } else {
            $sent = true;
        }

        $logStmt = $pdo->prepare(
            'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())'
        );
        $logStmt->execute([
            $rule['id'],
            $eventSlug,
            $target,
            $channel,
            $sent ? 'sent' : 'failed',
            safeSubstr($subject . ' — ' . $body, 0, 240),
        ]);

        $results[] = [
            'rule_id' => $rule['id'],
            'rule_name' => $rule['name'],
            'status' => $sent ? 'sent' : 'failed',
        ];
    }

    return $results;
}

function renderTemplate(string $tpl, array $vars): string {
    foreach ($vars as $k => $v) {
        $tpl = str_replace('{{' . $k . '}}', (string)$v, $tpl);
    }
    return $tpl;
}

/**
 * Automatisation : Alerte Objets perdus & trouvés envoyée à tous les abonnés newsletter actifs.
 */
function sendLostFoundAlertToSubscribers(PDO $pdo, array $item): array {
    try {
        $stmt = $pdo->query("SELECT * FROM newsletter_subscribers WHERE active = 1");
        $subscribers = $stmt->fetchAll();
    } catch (Throwable $e) {
        return ['total' => 0, 'sent' => 0, 'failed' => 0];
    }

    $type = ((string)($item['type'] ?? 'lost')) === 'found' ? 'found' : 'lost';
    $eventTitle = trim((string)($item['eventTitle'] ?? $item['event_title'] ?? 'Événement GDG Lomé'));
    $eventSlug = trim((string)($item['eventSlug'] ?? $item['event_slug'] ?? ''));
    $personName = trim((string)($item['personName'] ?? $item['person_name'] ?? ''));
    $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
    $description = trim((string)($item['description'] ?? ''));
    $locationHint = trim((string)($item['locationHint'] ?? $item['location_hint'] ?? ''));
    $contactNote = trim((string)($item['contactNote'] ?? $item['contact_note'] ?? ''));
    $itemId = isset($item['id']) ? (int)$item['id'] : 0;

    $rawImages = $item['images'] ?? [];
    if (is_string($rawImages)) {
        $decoded = json_decode($rawImages, true);
        $rawImages = is_array($decoded) ? $decoded : [];
    }
    $resolvedImages = [];
    if (is_array($rawImages)) {
        foreach ($rawImages as $img) {
            $u = resolvePublicAssetUrl(is_string($img) ? $img : null);
            if ($u !== null) {
                $resolvedImages[] = $u;
            }
        }
    }

    if ($type === 'lost') {
        $who = $personName !== '' ? $personName : 'un participant';
        $subject = "[Objet perdu] {$itemTitle} — {$eventTitle} · GDG Lomé";
        $badge = 'Objet perdu · Alerte Communauté';
        $badgeColor = '#EA4335';
        $headline = "Objet perdu lors de {$eventTitle}";
        $body = "Bonjour,

"
            . "Lors de l'événement {$eventTitle}, {$who} a perdu {$itemTitle}. "
            . "Prière de nous envoyer un message si vous l'avez aperçu chez quelqu'un ou si vous-même l'avez pris par erreur."
            . ($description !== '' ? "

Détails : {$description}" : '');
        $waText = "Bonjour GDG Lomé, j'ai une information concernant l'objet perdu « {$itemTitle} » ({$eventTitle}).";
    } else {
        $subject = "[Objet trouvé / égaré] {$itemTitle} — {$eventTitle} · GDG Lomé";
        $badge = 'Objet trouvé / égaré · GDG Lomé';
        $badgeColor = '#34A853';
        $headline = "Objet égaré retrouvé lors de {$eventTitle}";
        $body = "Bonjour,

"
            . "Lors de l'événement {$eventTitle}, un objet égaré a été retrouvé : {$itemTitle}. "
            . "Si cet objet vous appartient ou si vous reconnaissez son propriétaire, prière de nous contacter rapidement."
            . ($description !== '' ? "

Détails : {$description}" : '');
        $waText = "Bonjour GDG Lomé, je vous contacte au sujet de l'objet retrouvé « {$itemTitle} » ({$eventTitle}).";
    }

    $posterUrl = $resolvedImages[0] ?? null;
    $extraImagesHtml = '';
    if (count($resolvedImages) > 1) {
        $extraImagesHtml = "<div style='margin:18px 0 6px 0;'>"
            . "<p style='margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#4B5563;'>Autres photos de l'objet</p>"
            . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;border-collapse:separate;border-spacing:8px 8px;'><tr>";
        $additional = array_slice($resolvedImages, 1);
        foreach ($additional as $idx => $imgUrl) {
            $safeImg = htmlspecialchars($imgUrl, ENT_QUOTES, 'UTF-8');
            $safeAlt = htmlspecialchars($itemTitle . ' — photo ' . ($idx + 2), ENT_QUOTES, 'UTF-8');
            $extraImagesHtml .= "<td style='width:50%;vertical-align:top;padding:0;'>"
                . "<img src='{$safeImg}' alt='{$safeAlt}' style='width:100%;max-height:200px;object-fit:cover;border-radius:10px;border:1px solid #E5E7EB;display:block;' />"
                . "</td>";
            if (($idx + 1) % 2 === 0 && ($idx + 1) < count($additional)) {
                $extraImagesHtml .= "</tr><tr>";
            }
        }
        $extraImagesHtml .= "</tr></table></div>";
    }

    $meta = ['Événement' => $eventTitle, 'Objet' => $itemTitle];
    if ($personName !== '') {
        $meta[$type === 'lost' ? 'Signalé par' : 'Contact / Déclarant'] = $personName;
    }
    if ($locationHint !== '') {
        $meta['Lieu / Précision'] = $locationHint;
    }
    if ($contactNote !== '') {
        $meta['Note de contact'] = $contactNote;
    }

    $pageUrl = publicSiteBaseUrl() . '/objets-perdus';
    $whatsappUrl = 'https://wa.me/22899181625?text=' . rawurlencode($waText);

    $sent = 0;
    $failed = 0;
    if (!empty($subscribers)) {
        @ignore_user_abort(true);
    }
    try {
        foreach ($subscribers as $sub) {
            $email = trim((string)($sub['email'] ?? ''));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $token = ensureSubscriberUnsubscribeToken($pdo, $sub);
            $unsubUrl = buildUnsubscribeUrl($token);
            $ok = sendNotificationEmail($email, $subject, $body, $posterUrl, [
                'title' => $headline,
                'badge' => $badge,
                'badgeColor' => $badgeColor,
                'meta' => $meta,
                'extraHtml' => $extraImagesHtml,
                'ctaLabel' => 'Voir la fiche sur GDG Lomé',
                'ctaUrl' => $pageUrl,
                'ctaColor' => '#4285F4',
                'secondaryCtaLabel' => 'Envoyer un message sur WhatsApp',
                'secondaryCtaUrl' => $whatsappUrl,
                'secondaryCtaColor' => '#34A853',
                'unsubscribeUrl' => $unsubUrl,
            ]);
            if ($ok) {
                $sent++;
            } else {
                $failed++;
            }
        }
    } finally {
        smtpCloseSession();
    }

    if ($itemId > 0 && $sent > 0) {
        try {
            $upd = $pdo->prepare('UPDATE lost_found_items SET notified_count = notified_count + ? WHERE id = ?');
            $upd->execute([$sent, $itemId]);
        } catch (Throwable $e) {
            // non-blocking
        }
    }

    try {
        $log = $pdo->prepare(
            'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
             VALUES (0, ?, ?, ?, ?, ?, NOW())'
        );
        $log->execute([
            $eventSlug !== '' ? $eventSlug : 'objets-perdus',
            'newsletter_subscribers (' . count($subscribers) . ')',
            'email',
            ($failed > 0 && $sent === 0) ? 'failed' : 'sent',
            safeSubstr("Alerte objet " . ($type === 'lost' ? 'perdu' : 'trouvé') . " '{$itemTitle}' ({$eventTitle}) : {$sent}/" . count($subscribers) . " envoyé(s)", 0, 240),
        ]);
    } catch (Throwable $e) {
        // non-blocking
    }

    return ['total' => count($subscribers), 'sent' => $sent, 'failed' => $failed];
}
