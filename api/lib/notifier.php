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
 * URL publique de la bannière email GDG Lomé par défaut (1200×400).
 * Dérivée de APP_API_URL / API_PUBLIC_URL, sinon de l'URL publique de l'API,
 * avec repli sur https://devfest-api.grosbit.com.
 */
function defaultEmailBannerUrl(): string {
    $base = '';
    foreach (['APP_API_URL', 'API_PUBLIC_URL'] as $key) {
        $configured = trim(envVal($key, ''));
        if ($configured !== '' && preg_match('#^https?://#i', $configured)) {
            $base = $configured;
            break;
        }
    }
    if ($base === '') {
        $base = apiPublicBaseUrl();
    }
    $base = rtrim(trim($base), '/');
    if ($base === '') {
        $base = 'https://devfest-api.grosbit.com';
    }
    return $base . '/assets/email-banner-default.png';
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
    // Aucune affiche d'événement : bannière GDG Lomé par défaut.
    $isDefaultBanner = $posterUrl === null;
    if ($isDefaultBanner) {
        $posterUrl = defaultEmailBannerUrl();
    }
    $posterBlock = '';
    if ($posterUrl !== null) {
        $safePoster = htmlspecialchars($posterUrl, ENT_QUOTES, 'UTF-8');
        $posterBlock = "<div style='margin:0 0 20px 0;'>"
            . "<img src='{$safePoster}' alt='" . ($isDefaultBanner ? 'GDG Lomé' : $title) . "' style='width:100%;" . ($isDefaultBanner ? 'height:auto;' : 'max-height:340px;object-fit:cover;') . "border-radius:12px;display:block;border:1px solid #E5E7EB;' />"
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
 * Retourne [code, texte] de la dernière réponse lue.
 */
function smtpReadResponse($fp): array {
    $code = 0;
    $text = '';
    while (!feof($fp)) {
        $line = fgets($fp, 2048);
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

function smtpCommand($fp, ?string $command, array $expectedCodes): array {
    if ($command !== null) {
        if (@fwrite($fp, $command . "\r\n") === false) {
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
    // RFC 2047: chunk UTF-8 strings so each encoded word stays <= 75 chars and ends with ?=
    $chunks = [];
    $len = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    $chunk = '';
    for ($i = 0; $i < $len; $i++) {
        $ch = function_exists('mb_substr') ? mb_substr($value, $i, 1, 'UTF-8') : $value[$i];
        if (strlen($chunk . $ch) > 42 && $chunk !== '') {
            $chunks[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
            $chunk = $ch;
        } else {
            $chunk .= $ch;
        }
    }
    if ($chunk !== '') {
        $chunks[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
    }
    return implode("\r\n ", $chunks);
}

function smtpLastError(?string $set = null): string {
    static $last = '';
    if ($set !== null) {
        $last = $set;
    }
    return $last;
}

function smtpLogFailure(string $stage, int $code, string $text): void {
    // Never log credentials; server replies do not contain them.
    $safe = substr(preg_replace('/\s+/', ' ', $text) ?? '', 0, 200);
    smtpLastError("{$stage} : {$safe}");
    error_log("[GDG SMTP] échec à l'étape {$stage} (code {$code}) : {$safe}");
}

/**
 * Construit les en-têtes MIME et le corps (HTML simple ou multipart/mixed avec pièces jointes).
 *
 * @param string[] $baseHeaders
 * @param array<int, array{filename:string, contentType?:string, data:string}> $attachments
 * @return array{headers: string[], body: string}
 */
function buildMimeEmailPayload(array $baseHeaders, string $html, array $attachments = [], ?string $text = null): array {
    $validAttachments = [];
    foreach ($attachments as $att) {
        if (!is_array($att)) continue;
        $data = (string)($att['data'] ?? '');
        $filename = trim((string)($att['filename'] ?? ''));
        if ($data === '' || $filename === '') continue;
        $safeFilename = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?: 'piece-jointe.pdf';
        $contentType = trim((string)($att['contentType'] ?? 'application/octet-stream')) ?: 'application/octet-stream';
        $validAttachments[] = [
            'filename' => $safeFilename,
            'contentType' => $contentType,
            'data' => $data,
        ];
    }

    $headers = $baseHeaders;
    $hasText = $text !== null && trim($text) !== '';
    if (empty($validAttachments) && $hasText) {
        $altBoundary = '----=_GDG_Lome_alt_' . bin2hex(random_bytes(12));
        $headers[] = 'Content-Type: multipart/alternative; boundary="' . $altBoundary . '"';
        $altBody = "--{$altBoundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode((string)$text), 76, "\r\n")
            . "\r\n--{$altBoundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html), 76, "\r\n")
            . "\r\n--{$altBoundary}--\r\n";
        return [
            'headers' => $headers,
            'body' => $altBody,
        ];
    }
    if (empty($validAttachments)) {
        $headers[] = 'Content-Type: text/html; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        return [
            'headers' => $headers,
            'body' => chunk_split(base64_encode($html), 76, "\r\n"),
        ];
    }

    $boundary = '----=_GDG_Lome_' . bin2hex(random_bytes(12));
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $boundary . '"';

    $parts = [];
    if ($hasText) {
        $altBoundary = '----=_GDG_Lome_alt_' . bin2hex(random_bytes(12));
        $parts[] = "--{$boundary}\r\n"
            . "Content-Type: multipart/alternative; boundary=\"{$altBoundary}\"\r\n\r\n"
            . "--{$altBoundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode((string)$text), 76, "\r\n")
            . "\r\n--{$altBoundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html), 76, "\r\n")
            . "\r\n--{$altBoundary}--\r\n";
    } else {
        $parts[] = "--{$boundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html), 76, "\r\n");
    }

    foreach ($validAttachments as $att) {
        $parts[] = "--{$boundary}\r\n"
            . "Content-Type: {$att['contentType']}; name=\"{$att['filename']}\"\r\n"
            . "Content-Disposition: attachment; filename=\"{$att['filename']}\"\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($att['data']), 76, "\r\n");
    }

    $body = implode("\r\n", $parts) . "\r\n--{$boundary}--\r\n";
    return [
        'headers' => $headers,
        'body' => $body,
    ];
}

function sendSmtpHtmlEmail(string $to, string $subject, string $html, ?string $unsubscribeUrl = null, array $attachments = [], ?string $text = null, ?string $replyTo = null): bool {
    $to = trim($to);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $to)) {
        return false;
    }
    $host = trim(envVal('SMTP_HOST'));
    $port = (int)envVal('SMTP_PORT', '465');
    $encryption = strtolower(trim(envVal('SMTP_ENCRYPTION', $port === 587 ? 'tls' : 'ssl')));
    $user = trim(envVal('SMTP_USER'));
    $pass = envVal('SMTP_PASS');
    $fromEmail = smtpFromEmail();
    $fromName = trim(envVal('SMTP_FROM_NAME', 'GDG Lomé')) ?: 'GDG Lomé';
    $timeout = max(5, (int)envVal('SMTP_TIMEOUT', '20'));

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
        return false;
    }
    stream_set_timeout($fp, $timeout);

    $ok = false;
    $stage = 'bannière';
    try {
        [, $text, $good] = smtpCommand($fp, null, [220]);
        if (!$good) {
            throw new RuntimeException($text);
        }

        $ehloName = 'gdglome.org';
        $stage = 'EHLO';
        [, $text, $good] = smtpCommand($fp, "EHLO {$ehloName}", [250]);
        if (!$good) {
            throw new RuntimeException($text);
        }

        if (!$implicitSsl && $encryption !== 'none') {
            $stage = 'STARTTLS';
            [, $text, $good] = smtpCommand($fp, 'STARTTLS', [220]);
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
                throw new RuntimeException('négociation TLS échouée');
            }
            $stage = 'EHLO (après STARTTLS)';
            [, $text, $good] = smtpCommand($fp, "EHLO {$ehloName}", [250]);
            if (!$good) {
                throw new RuntimeException($text);
            }
        }

        $stage = 'AUTH LOGIN';
        [, $text, $good] = smtpCommand($fp, 'AUTH LOGIN', [334]);
        if (!$good) {
            throw new RuntimeException($text);
        }
        $stage = 'AUTH utilisateur';
        [, $text, $good] = smtpCommand($fp, base64_encode($user), [334]);
        if (!$good) {
            throw new RuntimeException($text);
        }
        $stage = 'AUTH mot de passe';
        [$code, , $good] = smtpCommand($fp, base64_encode($pass), [235]);
        if (!$good) {
            throw new RuntimeException('authentification refusée (code ' . $code . ')');
        }

        $stage = 'MAIL FROM';
        [, $text, $good] = smtpCommand($fp, "MAIL FROM:<{$fromEmail}>", [250]);
        if (!$good) {
            throw new RuntimeException($text);
        }
        $stage = 'RCPT TO';
        [, $text, $good] = smtpCommand($fp, "RCPT TO:<{$to}>", [250, 251]);
        if (!$good) {
            throw new RuntimeException($text);
        }
        $stage = 'DATA';
        [, $text, $good] = smtpCommand($fp, 'DATA', [354]);
        if (!$good) {
            throw new RuntimeException($text);
        }

        $domain = substr(strrchr($fromEmail, '@') ?: '@gdglome.org', 1);
        $baseHeaders = [
            'Date: ' . date('r'),
            'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
            'From: ' . smtpEncodeHeader($fromName) . " <{$fromEmail}>",
            'Reply-To: <' . (($replyTo !== null && filter_var($replyTo, FILTER_VALIDATE_EMAIL) && !preg_match('/[\r\n]/', $replyTo)) ? trim($replyTo) : $fromEmail) . '>',
            "To: <{$to}>",
            'Subject: ' . smtpEncodeHeader($subject),
            'MIME-Version: 1.0',
            'X-Mailer: GDG Lome Notifier',
        ];
        if ($unsubscribeUrl !== null && trim($unsubscribeUrl) !== '') {
            $unsub = trim(preg_replace('/[\r\n<>]+/', '', $unsubscribeUrl) ?? '');
            if ($unsub !== '') {
                $baseHeaders[] = "List-Unsubscribe: <{$unsub}>";
            }
        }

        $mime = buildMimeEmailPayload($baseHeaders, $html, $attachments, $text);
        $message = implode("\r\n", $mime['headers']) . "\r\n\r\n" . $mime['body'];
        $message = preg_replace('/\r\n|\r|\n/', "\r\n", $message) ?? $message;
        // Dot-stuffing : une ligne commençant par « . » est doublée.
        $message = preg_replace('/^\./m', '..', $message) ?? $message;
        $message = rtrim($message, "\r\n") . "\r\n.\r\n";

        $stage = 'envoi du message';
        if (@fwrite($fp, $message) === false) {
            throw new RuntimeException('écriture impossible');
        }
        [$code, $text] = smtpReadResponse($fp);
        if ($code !== 250) {
            throw new RuntimeException($text !== '' ? $text : 'réponse ' . $code);
        }
        $ok = true;

        @fwrite($fp, "QUIT\r\n");
        smtpReadResponse($fp);
    } catch (Throwable $e) {
        smtpLogFailure($stage, 0, $e->getMessage());
        @fwrite($fp, "QUIT\r\n");
    } finally {
        @fclose($fp);
    }
    return $ok;
}

function sendHtmlEmail(string $to, string $subject, string $html, ?string $unsubscribeUrl = null, array $attachments = [], ?string $text = null, ?string $replyTo = null): bool {
    $to = trim($to);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $from = envVal('ALERT_FROM_EMAIL', 'no-reply@gdglome.org');
    $baseHeaders = [
        'From: ' . smtpEncodeHeader('GDG Lomé') . " <{$from}>",
        'Reply-To: ' . (($replyTo !== null && filter_var($replyTo, FILTER_VALIDATE_EMAIL) && !preg_match('/[\r\n]/', $replyTo)) ? trim($replyTo) : 'info@gdglome.org'),
        'MIME-Version: 1.0',
    ];
    if ($unsubscribeUrl !== null && trim($unsubscribeUrl) !== '') {
        $baseHeaders[] = 'List-Unsubscribe: <' . trim($unsubscribeUrl) . '>';
    }

    $captureFile = trim(envVal('MAIL_CAPTURE_FILE', ''));
    if ($captureFile !== '') {
        $attMeta = [];
        foreach ($attachments as $att) {
            if (!is_array($att)) continue;
            $attData = (string)($att['data'] ?? '');
            $attMeta[] = [
                'filename' => (string)($att['filename'] ?? ''),
                'contentType' => (string)($att['contentType'] ?? 'application/octet-stream'),
                'bytes' => strlen($attData),
                'is_pdf' => str_starts_with($attData, '%PDF-1.4'),
            ];
        }
        $mimePreview = buildMimeEmailPayload($baseHeaders, $html, $attachments, $text);
        $entry = json_encode([
            'to' => $to,
            'subject' => $subject,
            'unsubscribe_url' => $unsubscribeUrl,
            'html_length' => strlen($html),
            'has_poster' => str_contains($html, '<img '),
            'attachments' => $attMeta,
            'is_multipart' => str_contains(implode("\n", $mimePreview['headers']), 'multipart/mixed'),
            'is_alternative' => str_contains(implode("\n", $mimePreview['headers']), 'multipart/alternative'),
            'html' => $html,
            'text' => $text,
            'sent_at' => date('c'),
        ], JSON_UNESCAPED_UNICODE) . PHP_EOL;
        @file_put_contents($captureFile, $entry, FILE_APPEND);
        return true;
    }

    if (smtpConfigured()) {
        return sendSmtpHtmlEmail($to, $subject, $html, $unsubscribeUrl, $attachments, $text, $replyTo);
    }

    $mime = buildMimeEmailPayload($baseHeaders, $html, $attachments, $text);
    return @mail($to, smtpEncodeHeader($subject), $mime['body'], implode("\r\n", $mime['headers']));
}

function sendNotificationEmail(string $to, string $subject, string $body, ?string $posterUrl = null, ?array $extra = null, array $attachments = []): bool {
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
    return sendHtmlEmail($to, $subject, $html, $opts['unsubscribeUrl'] ?: null, $attachments);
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

function sendNewsletterWelcomeEmail(string $email, string $name, string $unsubscribeToken, ?PDO $pdo = null): bool {
    $prenom = trim($name) !== '' ? explode(' ', trim($name))[0] : 'cher membre';
    $greeting = trim($name) !== '' ? "Bonjour {$name}," : "Bonjour,";
    $unsubUrl = buildUnsubscribeUrl($unsubscribeToken);
    $subject = "[GDG Lomé] Bienvenue dans la newsletter de la communauté !";
    $body = "{$greeting}\n\n"
        . "Merci de vous être inscrit(e) à la newsletter officielle du GDG Lomé.\n"
        . "Vous recevrez désormais en avant-première nos nouveaux événements (DevFest, Build with AI, Cloud Study Jams, Meetups), nos appels à speakers et nos ressources communautaires.\n\n"
        . "À très bientôt dans la communauté !";
    $ctaLabel = "Découvrir l'agenda des événements";
    $ctaUrl = publicSiteBaseUrl() . '/agenda';
    $posterUrl = null;

    if ($pdo !== null) {
        $rule = findAutomationRule($pdo, 'newsletter_welcome');
        if ($rule !== null) {
            if (empty($rule['enabled'])) {
                return false;
            }
            $vars = [
                'prenom' => $prenom,
                'name' => trim($name) !== '' ? trim($name) : $prenom,
                'email' => $email,
                'event_url' => publicSiteBaseUrl() . '/agenda',
            ];
            if (trim((string)($rule['template_subject'] ?? '')) !== '') {
                $subject = renderTemplate((string)$rule['template_subject'], $vars);
            }
            if (trim((string)($rule['template_body'] ?? '')) !== '') {
                $body = renderTemplate((string)$rule['template_body'], $vars);
            }
            if (trim((string)($rule['cta_label'] ?? '')) !== '') {
                $ctaLabel = renderTemplate((string)$rule['cta_label'], $vars);
            }
            if (trim((string)($rule['cta_url'] ?? '')) !== '') {
                $ctaUrl = renderTemplate((string)$rule['cta_url'], $vars);
            }
            if (!empty($rule['poster_url'])) {
                $posterUrl = (string)$rule['poster_url'];
            }
        }
    }

    return sendNotificationEmail($email, $subject, $body, $posterUrl, [
        'title' => 'Bienvenue dans la communauté GDG Lomé',
        'badge' => 'Newsletter GDG Lomé',
        'badgeColor' => '#34A853',
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $ctaUrl,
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
    $ctaLabel = "S'inscrire à l'événement";

    $eventRule = findAutomationRule($pdo, 'new_event_published');
    if ($eventRule !== null) {
        if (empty($eventRule['enabled'])) {
            return ['total' => count($subscribers), 'sent' => 0, 'failed' => 0, 'skipped' => 'rule_disabled'];
        }
        $eVars = [
            'event_title' => $title,
            'event_date' => $dateFormatted,
            'start_time' => $startTime,
            'event_location' => $venueLine,
            'venue' => $venueLine,
            'description' => $shortDesc,
            'event_url' => $ctaUrl,
        ];
        if (trim((string)($eventRule['template_subject'] ?? '')) !== '') {
            $subject = renderTemplate((string)$eventRule['template_subject'], $eVars);
        }
        if (trim((string)($eventRule['template_body'] ?? '')) !== '') {
            $body = renderTemplate((string)$eventRule['template_body'], $eVars);
        }
        if (trim((string)($eventRule['cta_label'] ?? '')) !== '') {
            $ctaLabel = renderTemplate((string)$eventRule['cta_label'], $eVars);
        }
        if (trim((string)($eventRule['cta_url'] ?? '')) !== '') {
            $customUrl = trim(renderTemplate((string)$eventRule['cta_url'], $eVars));
            if (preg_match('#^https?://#i', $customUrl)) {
                $ctaUrl = $customUrl;
            }
        }
        if ($posterUrl === null && !empty($eventRule['poster_url'])) {
            $posterUrl = resolvePublicAssetUrl((string)$eventRule['poster_url']);
        }
    }

    $sent = 0;
    $failed = 0;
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
            'ctaLabel' => $ctaLabel,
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
function sendParticipantRegistrationEmail(array $event, array $registration, string $mode = 'confirmation', ?PDO $pdo = null, array $attachments = [], ?string $ticketPdfUrl = null): bool {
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

    $ctaLabel = "Voir la fiche de l'événement";
    if ($mode === 'confirmation' && !$isPending && $pdo !== null) {
        $pRule = findAutomationRule($pdo, 'participant_registration_confirm');
        if ($pRule !== null) {
            if (empty($pRule['enabled'])) {
                return false;
            }
            $prenom = trim($fullName) !== '' ? explode(' ', trim($fullName))[0] : 'Participant';
            $pVars = [
                'prenom' => $prenom,
                'name' => $fullName,
                'email' => $email,
                'event_title' => $eventTitle,
                'event_date' => $dateFormatted,
                'start_time' => $startTime,
                'event_location' => $venue,
                'venue' => $venue,
                'event_url' => $eventUrl,
            ];
            if (trim((string)($pRule['template_subject'] ?? '')) !== '') {
                $subject = renderTemplate((string)$pRule['template_subject'], $pVars);
            }
            if (trim((string)($pRule['template_body'] ?? '')) !== '') {
                $body = renderTemplate((string)$pRule['template_body'], $pVars);
            }
            if (trim((string)($pRule['cta_label'] ?? '')) !== '') {
                $ctaLabel = renderTemplate((string)$pRule['cta_label'], $pVars);
            }
            if (trim((string)($pRule['cta_url'] ?? '')) !== '') {
                $customUrl = trim(renderTemplate((string)$pRule['cta_url'], $pVars));
                if (preg_match('#^https?://#i', $customUrl)) {
                    $eventUrl = $customUrl;
                }
            }
            if ($posterUrl === null && !empty($pRule['poster_url'])) {
                $posterUrl = resolvePublicAssetUrl((string)$pRule['poster_url']);
            }
        }
    }

    $ticketCode = trim((string)($registration['ticket_code'] ?? $registration['ticketCode'] ?? ''));
    $meta = [
        'Référence' => $ticketCode !== '' ? $ticketCode : $ref,
        'Statut' => $statusLabel,
        'Date' => $dateFormatted,
        'Horaire' => "{$startTime} – {$endTime} (GMT)",
        'Lieu' => $venue,
    ];
    if ($ticketPdfUrl !== null && $ticketPdfUrl !== '' && $mode === 'confirmation') {
        $ctaLabel = 'Télécharger mon ticket PDF (QR Code)';
        $eventUrl = $ticketPdfUrl;
    }

    return sendNotificationEmail($email, $subject, $body, $posterUrl, [
        'title' => $eventTitle,
        'badge' => $badge,
        'badgeColor' => $badgeColor,
        'meta' => $meta,
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $eventUrl,
        'ctaColor' => $ctaColor,
    ], $attachments);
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
        if (is_file(__DIR__ . '/xai.php')) {
            require_once __DIR__ . '/xai.php';
            if (function_exists('xaiVaryEmailBeforeSend')) {
                $varied = xaiVaryEmailBeforeSend($pdo, $subject, $body, (string)($rule['name'] ?? $triggerType));
                $subject = (string)($varied['subject'] ?? $subject);
                $body = (string)($varied['body'] ?? $body);
            }
        }
        $target = (string)$rule['target'];
        $channel = (string)$rule['channel'];

        $sent = false;
        $ruleCtaLabel = trim((string)($rule['cta_label'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_label'], $vars) : '';
        $ruleCtaUrl = trim((string)($rule['cta_url'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_url'], $vars) : '';
        if ($channel === 'email' && filter_var($target, FILTER_VALIDATE_EMAIL)) {
            $sent = sendNotificationEmail($target, $subject, $body, $posterUrl, [
                'ctaLabel' => $ruleCtaLabel,
                'ctaUrl' => $ruleCtaUrl,
            ]);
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

function adminSiteBaseUrl(): string {
    return rtrim(envVal('ADMIN_SITE_URL', 'https://devfest-admin-nine.vercel.app'), '/');
}

function buildLostFoundPublicItemUrl(int $itemId): string {
    $base = publicSiteBaseUrl() . '/objets-perdus';
    return $itemId > 0 ? ($base . '?item=' . $itemId) : $base;
}

/**
 * Automatisation : Alerte Objets perdus & trouvés envoyée aux destinataires sélectionnés
 * (ou par défaut à tous les abonnés newsletter actifs si $customRecipientEmails est null).
 */
function sendLostFoundAlertToSubscribers(PDO $pdo, array $item, ?array $customRecipientEmails = null): array {
    $recipients = []; // array of ['email' => string, 'subscriber' => ?array]
    $subscriberByEmail = [];
    try {
        $stmt = $pdo->query("SELECT * FROM newsletter_subscribers WHERE active = 1");
        foreach ($stmt->fetchAll() as $sub) {
            $em = strtolower(trim((string)($sub['email'] ?? '')));
            if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL)) {
                $subscriberByEmail[$em] = $sub;
            }
        }
    } catch (Throwable $e) {
        // table may not exist yet
    }

    if ($customRecipientEmails !== null) {
        $seen = [];
        foreach ($customRecipientEmails as $rawEmail) {
            $em = strtolower(trim((string)$rawEmail));
            if ($em === '' || !filter_var($em, FILTER_VALIDATE_EMAIL) || isset($seen[$em])) {
                continue;
            }
            $seen[$em] = true;
            $recipients[] = [
                'email' => $em,
                'subscriber' => $subscriberByEmail[$em] ?? null,
            ];
        }
    } else {
        foreach ($subscriberByEmail as $em => $sub) {
            $recipients[] = [
                'email' => $em,
                'subscriber' => $sub,
            ];
        }
    }

    if (empty($recipients)) {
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
        $body = "Bonjour,\n\n"
            . "Lors de l'événement {$eventTitle}, {$who} a perdu {$itemTitle}. "
            . "Prière de nous envoyer un message si vous l'avez aperçu chez quelqu'un ou si vous-même l'avez pris par erreur."
            . ($description !== '' ? "\n\nDétails : {$description}" : '');
        $waText = "Bonjour GDG Lomé, j'ai une information concernant l'objet perdu « {$itemTitle} » ({$eventTitle}).";
    } else {
        $subject = "[Objet trouvé / égaré] {$itemTitle} — {$eventTitle} · GDG Lomé";
        $badge = 'Objet trouvé / égaré · GDG Lomé';
        $badgeColor = '#34A853';
        $headline = "Objet égaré retrouvé lors de {$eventTitle}";
        $body = "Bonjour,\n\n"
            . "Lors de l'événement {$eventTitle}, un objet égaré a été retrouvé : {$itemTitle}. "
            . "Si cet objet vous appartient ou si vous reconnaissez son propriétaire, prière de nous contacter rapidement."
            . ($description !== '' ? "\n\nDétails : {$description}" : '');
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

    $pageUrl = buildLostFoundPublicItemUrl($itemId);
    $lfCtaLabel = 'Voir la fiche sur GDG Lomé';
    $lfRule = findAutomationRule($pdo, 'lost_found_alert');
    if ($lfRule !== null) {
        if ($customRecipientEmails === null && empty($lfRule['enabled'])) {
            return ['total' => count($recipients), 'sent' => 0, 'failed' => 0, 'skipped' => 'rule_disabled'];
        }
        $lfVars = [
            'item_name' => $itemTitle,
            'item_title' => $itemTitle,
            'event_title' => $eventTitle,
            'prenom' => $personName !== '' ? $personName : 'un participant',
            'location_hint' => $locationHint,
            'description' => $description,
        ];
        if (trim((string)($lfRule['cta_label'] ?? '')) !== '') {
            $lfCtaLabel = renderTemplate((string)$lfRule['cta_label'], $lfVars);
        }
        if (trim((string)($lfRule['cta_url'] ?? '')) !== '') {
            $customLfUrl = trim(renderTemplate((string)$lfRule['cta_url'], $lfVars));
            if (preg_match('#^https?://#i', $customLfUrl)) {
                $pageUrl = $customLfUrl;
            }
        }
    }
    $whatsappUrl = 'https://wa.me/22899181625?text=' . rawurlencode($waText);

    $sent = 0;
    $failed = 0;
    foreach ($recipients as $rec) {
        $email = $rec['email'];
        $sub = $rec['subscriber'];
        $unsubUrl = '';
        if (is_array($sub)) {
            $token = ensureSubscriberUnsubscribeToken($pdo, $sub);
            $unsubUrl = buildUnsubscribeUrl($token);
        }
        $ok = sendNotificationEmail($email, $subject, $body, $posterUrl, [
            'title' => $headline,
            'badge' => $badge,
            'badgeColor' => $badgeColor,
            'meta' => $meta,
            'extraHtml' => $extraImagesHtml,
            'ctaLabel' => $lfCtaLabel,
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

    if ($itemId > 0 && $sent > 0) {
        try {
            $upd = $pdo->prepare('UPDATE lost_found_items SET notified_count = notified_count + ? WHERE id = ?');
            $upd->execute([$sent, $itemId]);
        } catch (Throwable $e) {
            // non-blocking
        }
    }

    try {
        $recipientLabel = $customRecipientEmails !== null
            ? ('selected_recipients (' . count($recipients) . ')')
            : ('newsletter_subscribers (' . count($recipients) . ')');
        $log = $pdo->prepare(
            'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
             VALUES (0, ?, ?, ?, ?, ?, NOW())'
        );
        $log->execute([
            $eventSlug !== '' ? $eventSlug : 'objets-perdus',
            $recipientLabel,
            'email',
            ($failed > 0 && $sent === 0) ? 'failed' : 'sent',
            safeSubstr("Alerte objet " . ($type === 'lost' ? 'perdu' : 'trouvé') . " '{$itemTitle}' ({$eventTitle}) : {$sent}/" . count($recipients) . " envoyé(s)", 0, 240),
        ]);
    } catch (Throwable $e) {
        // non-blocking
    }

    return ['total' => count($recipients), 'sent' => $sent, 'failed' => $failed];
}

/**
 * Notification aux administrateurs lorsqu'une déclaration publique d'objet perdu/trouvé est soumise.
 */
function sendLostFoundAdminNotificationEmail(PDO $pdo, array $item): array {
    $emails = [];
    try {
        $stmt = $pdo->query("SELECT email FROM admins WHERE active = 1");
        foreach ($stmt->fetchAll() as $row) {
            $em = strtolower(trim((string)($row['email'] ?? '')));
            if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL)) {
                $emails[$em] = true;
            }
        }
    } catch (Throwable $e) {
        // fallback to env emails below
    }

    foreach ([envVal('ADMIN_EMAIL', ''), envVal('CONTACT_EMAIL', '')] as $fallback) {
        $em = strtolower(trim((string)$fallback));
        if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL)) {
            $emails[$em] = true;
        }
    }

    $recipientList = array_keys($emails);
    if (empty($recipientList)) {
        return ['total' => 0, 'sent' => 0, 'failed' => 0];
    }

    $type = ((string)($item['type'] ?? 'lost')) === 'found' ? 'found' : 'lost';
    $typeLabel = $type === 'found' ? 'Objet retrouvé' : 'Objet perdu';
    $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
    $eventTitle = trim((string)($item['eventTitle'] ?? $item['event_title'] ?? 'Événement GDG Lomé'));
    $description = trim((string)($item['description'] ?? ''));
    $locationHint = trim((string)($item['locationHint'] ?? $item['location_hint'] ?? ''));
    $reporterName = trim((string)($item['reporterName'] ?? $item['reporter_name'] ?? ''));
    $reporterEmail = trim((string)($item['reporterEmail'] ?? $item['reporter_email'] ?? ''));
    $reporterPhone = trim((string)($item['reporterPhone'] ?? $item['reporter_phone'] ?? ''));

    $rawImages = $item['images'] ?? [];
    if (is_string($rawImages)) {
        $decoded = json_decode($rawImages, true);
        $rawImages = is_array($decoded) ? $decoded : [];
    }
    $posterUrl = null;
    if (is_array($rawImages) && !empty($rawImages)) {
        $posterUrl = resolvePublicAssetUrl(is_string($rawImages[0]) ? $rawImages[0] : null);
    }

    $subject = "[Modération Objets perdus] {$typeLabel} : {$itemTitle} ({$eventTitle})";
    $body = "Bonjour l'équipe GDG Lomé,\n\n"
        . "Une nouvelle déclaration publique d'objet " . ($type === 'found' ? 'retrouvé' : 'perdu') . " vient d'être soumise sur le site et attend votre validation avant publication.\n\n"
        . "Connectez-vous à la Console Admin (onglet Objets perdus & trouvés) pour consulter les détails, vérifier les coordonnées privées du déclarant, puis publier ou refuser cette fiche."
        . ($description !== '' ? "\n\nDescription fournie : {$description}" : '');

    $meta = [
        'Type' => $typeLabel,
        'Objet' => $itemTitle,
        'Événement' => $eventTitle,
    ];
    if ($locationHint !== '') {
        $meta['Lieu / Indice'] = $locationHint;
    }
    if ($reporterName !== '') {
        $meta['Déclarant (privé)'] = $reporterName;
    }
    if ($reporterEmail !== '') {
        $meta['E-mail déclarant (privé)'] = $reporterEmail;
    }
    if ($reporterPhone !== '') {
        $meta['Téléphone / WhatsApp (privé)'] = $reporterPhone;
    }

    $adminUrl = adminSiteBaseUrl() . '/';
    $sent = 0;
    $failed = 0;
    foreach ($recipientList as $adminEmail) {
        $ok = sendNotificationEmail($adminEmail, $subject, $body, $posterUrl, [
            'title' => "Nouvelle déclaration à modérer : {$itemTitle}",
            'badge' => 'Objets perdus · En attente de modération',
            'badgeColor' => '#F9AB00',
            'meta' => $meta,
            'ctaLabel' => 'Ouvrir la Console Admin',
            'ctaUrl' => $adminUrl,
            'ctaColor' => '#4285F4',
        ]);
        if ($ok) {
            $sent++;
        } else {
            $failed++;
        }
    }

    return ['total' => count($recipientList), 'sent' => $sent, 'failed' => $failed];
}

/**
 * E-mail envoyé au déclarant lorsque sa fiche est validée et publiée par l'équipe GDG Lomé.
 */
function sendLostFoundReporterValidatedEmail(PDO $pdo, array $item): bool {
    $reporterEmail = trim((string)($item['reporterEmail'] ?? $item['reporter_email'] ?? ''));
    if ($reporterEmail === '' || !filter_var($reporterEmail, FILTER_VALIDATE_EMAIL)) {
        return false;
    }

    $type = ((string)($item['type'] ?? 'lost')) === 'found' ? 'found' : 'lost';
    $typeLabel = $type === 'found' ? 'objet retrouvé' : 'objet perdu';
    $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
    $eventTitle = trim((string)($item['eventTitle'] ?? $item['event_title'] ?? 'Événement GDG Lomé'));
    $reporterName = trim((string)($item['reporterName'] ?? $item['reporter_name'] ?? ''));
    $locationHint = trim((string)($item['locationHint'] ?? $item['location_hint'] ?? ''));
    $itemId = isset($item['id']) ? (int)$item['id'] : 0;

    $greeting = $reporterName !== '' ? "Bonjour {$reporterName}," : "Bonjour,";
    $subject = "[GDG Lomé] Votre déclaration « {$itemTitle} » a été validée et publiée";
    $body = "{$greeting}\n\n"
        . "Bonne nouvelle ! L'équipe GDG Lomé a vérifié et publié votre déclaration d'{$typeLabel} concernant « {$itemTitle} » ({$eventTitle}).\n\n"
        . "Votre annonce est désormais visible sur la page publique Objets perdus & trouvés afin d'aider la communauté à vous contacter rapidement. Vos coordonnées personnelles restent strictement confidentielles.";

    $meta = [
        'Objet' => $itemTitle,
        'Type' => $type === 'found' ? 'Objet retrouvé' : 'Objet perdu',
        'Événement' => $eventTitle,
    ];
    if ($locationHint !== '') {
        $meta['Lieu / Indice'] = $locationHint;
    }

    $rawImages = $item['images'] ?? [];
    if (is_string($rawImages)) {
        $decoded = json_decode($rawImages, true);
        $rawImages = is_array($decoded) ? $decoded : [];
    }
    $posterUrl = (is_array($rawImages) && !empty($rawImages))
        ? resolvePublicAssetUrl(is_string($rawImages[0]) ? $rawImages[0] : null)
        : null;

    $itemUrl = buildLostFoundPublicItemUrl($itemId);

    return sendNotificationEmail($reporterEmail, $subject, $body, $posterUrl, [
        'title' => "Votre déclaration est en ligne !",
        'badge' => 'Déclaration validée · GDG Lomé',
        'badgeColor' => '#34A853',
        'meta' => $meta,
        'ctaLabel' => 'Voir mon annonce publiée',
        'ctaUrl' => $itemUrl,
        'ctaColor' => '#34A853',
    ]);
}

/**
 * E-mail envoyé au déclarant lorsque sa fiche est refusée par l'équipe GDG Lomé (avec motif obligatoire).
 */
function sendLostFoundReporterRejectedEmail(PDO $pdo, array $item, string $reason): bool {
    $reporterEmail = trim((string)($item['reporterEmail'] ?? $item['reporter_email'] ?? ''));
    if ($reporterEmail === '' || !filter_var($reporterEmail, FILTER_VALIDATE_EMAIL)) {
        return false;
    }

    $type = ((string)($item['type'] ?? 'lost')) === 'found' ? 'found' : 'lost';
    $typeLabel = $type === 'found' ? 'objet retrouvé' : 'objet perdu';
    $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
    $eventTitle = trim((string)($item['eventTitle'] ?? $item['event_title'] ?? 'Événement GDG Lomé'));
    $reporterName = trim((string)($item['reporterName'] ?? $item['reporter_name'] ?? ''));
    $cleanReason = trim($reason);

    $greeting = $reporterName !== '' ? "Bonjour {$reporterName}," : "Bonjour,";
    $subject = "[GDG Lomé] Suite à votre déclaration « {$itemTitle} »";
    $body = "{$greeting}\n\n"
        . "Nous avons bien examiné votre déclaration d'{$typeLabel} concernant « {$itemTitle} » ({$eventTitle}).\n\n"
        . "Malheureusement, nous n'avons pas pu la publier en l'état pour la raison suivante :\n"
        . $cleanReason . "\n\n"
        . "Vous pouvez soumettre une nouvelle déclaration complétée depuis la page Objets perdus & trouvés ou contacter directement l'équipe GDG Lomé si besoin.";

    $safeReasonHtml = nl2br(htmlspecialchars($cleanReason, ENT_QUOTES, 'UTF-8'));
    $reasonBlock = "<div style='margin:16px 0 20px 0;padding:14px 16px;background:#FEF2F2;border:1px solid #FECACA;border-left:4px solid #EA4335;border-radius:10px;'>"
        . "<p style='margin:0 0 6px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#B91C1C;'>Motif précisé par l'équipe GDG Lomé</p>"
        . "<p style='margin:0;font-size:14px;line-height:1.55;color:#7F1D1D;'>{$safeReasonHtml}</p>"
        . "</div>";

    $meta = [
        'Objet' => $itemTitle,
        'Type' => $type === 'found' ? 'Objet retrouvé' : 'Objet perdu',
        'Événement' => $eventTitle,
    ];

    return sendNotificationEmail($reporterEmail, $subject, $body, null, [
        'title' => "Votre déclaration n'a pas pu être publiée",
        'badge' => 'Objets perdus · Décision de modération',
        'badgeColor' => '#EA4335',
        'meta' => $meta,
        'extraHtml' => $reasonBlock,
        'ctaLabel' => 'Accéder à Objets perdus & trouvés',
        'ctaUrl' => publicSiteBaseUrl() . '/objets-perdus',
        'ctaColor' => '#4285F4',
    ]);
}


/**
 * Libellés lisibles des types d'appels à candidatures (call_configs.type).
 */
function callApplicationTypeLabel(string $callType): string {
    $t = strtolower(trim($callType));
    $labels = [
        'speakers' => 'Call for Speakers',
        'speaker' => 'Call for Speakers',
        'benevoles' => 'Call for Bénévoles',
        'benevole' => 'Call for Bénévoles',
        'volunteers' => 'Call for Bénévoles',
        'volunteer' => 'Call for Bénévoles',
        'partenariat' => 'Partenariat & Sponsoring',
        'sponsors' => 'Partenariat & Sponsoring',
        'sponsor' => 'Partenariat & Sponsoring',
        'sponsoring' => 'Partenariat & Sponsoring',
        'medias' => 'Call for Médias',
        'media' => 'Call for Médias',
        'community-partners' => 'Community Partners',
    ];
    if (isset($labels[$t])) {
        return $labels[$t];
    }
    $clean = trim(str_replace(['_', '-'], ' ', $callType));
    return $clean !== '' ? ucfirst($clean) : 'Appel à candidatures';
}

/**
 * Catégorie de candidature pour adapter le ton de l'e-mail : speaker | volunteer | sponsor | generic.
 */
function callApplicationCategory(string $callType): string {
    $t = strtolower(trim($callType));
    if (str_contains($t, 'speaker')) {
        return 'speaker';
    }
    if (str_contains($t, 'benevol') || str_contains($t, 'bénév') || str_contains($t, 'volunt')) {
        return 'volunteer';
    }
    if (str_contains($t, 'sponsor') || str_contains($t, 'partenariat')) {
        return 'sponsor';
    }
    return 'generic';
}

/**
 * Construit l'e-mail chaleureux envoyé automatiquement lorsqu'une candidature
 * (Speaker, Bénévole, Sponsor / Partenaire ou autre appel) est refusée.
 *
 * @return array{subject: string, html: string, text: string, category: string}
 */
function buildCallApplicationRejectionEmail(array $app, string $note = ''): array {
    $callType = (string)($app['call_type'] ?? $app['callType'] ?? '');
    $category = callApplicationCategory($callType);
    $callLabel = callApplicationTypeLabel($callType);
    $fullName = trim((string)($app['full_name'] ?? $app['fullName'] ?? ''));
    $note = trim($note);
    $siteUrl = publicSiteBaseUrl() ?: 'https://devfest-beta.vercel.app';

    $greeting = $fullName !== '' ? "Bonjour {$fullName}," : 'Bonjour,';

    switch ($category) {
        case 'speaker':
            $subject = '[GDG Lomé] Merci pour votre proposition au Call for Speakers';
            $title = 'Merci pour votre proposition de session';
            $intro = "Nous vous remercions sincèrement pour le temps consacré à votre proposition et pour l'intérêt que vous portez à GDG Lomé et à DevFest. Partager son savoir est un geste précieux pour notre communauté, et nous y sommes très sensibles.";
            $decision = "Nous avons reçu cette année un très grand nombre de propositions de grande qualité pour un nombre de créneaux limité. Après étude attentive, nous ne pouvons malheureusement pas retenir votre candidature pour cette édition. Ce choix ne remet nullement en cause la valeur de votre proposition.";
            $invite = "Nous serions très heureux de vous compter parmi nous lors de nos prochains événements et vous invitons chaleureusement à soumettre à nouveau une proposition lors des prochaines éditions du Call for Speakers.";
            break;
        case 'volunteer':
            $subject = '[GDG Lomé] Merci pour votre candidature au Call for Bénévoles';
            $title = 'Merci pour votre envie de vous engager';
            $intro = "Nous vous remercions sincèrement pour le temps consacré à votre candidature et pour votre envie de vous engager aux côtés de l'équipe GDG Lomé. Votre motivation nous touche beaucoup.";
            $decision = "Nous avons reçu un très grand nombre de candidatures de grande qualité pour un nombre de places limité au sein des équipes bénévoles. Nous ne pouvons donc malheureusement pas retenir votre candidature pour cette édition. Ce choix ne remet nullement en cause votre motivation ni vos qualités.";
            $invite = "Nous vous invitons chaleureusement à rester actif dans la communauté GDG Lomé, à participer à nos prochains événements et à candidater à nouveau lors des prochains appels à bénévoles.";
            break;
        case 'sponsor':
            $subject = '[GDG Lomé] Merci pour votre demande de partenariat';
            $title = 'Merci pour votre intérêt pour notre communauté';
            $intro = "Nous vous remercions sincèrement pour le temps consacré à votre demande de partenariat et pour l'intérêt que vous portez à GDG Lomé et à DevFest.";
            $decision = "Nous avons reçu un grand nombre de demandes pour un nombre de partenariats limité. Nous ne pouvons malheureusement pas donner suite à votre demande pour cette édition.";
            $invite = "Nous serions ravis de poursuivre nos échanges et vous invitons à rester en contact avec la communauté GDG Lomé, à participer à nos prochains événements et à nous recontacter pour les prochaines éditions.";
            break;
        default:
            $subject = "[GDG Lomé] Merci pour votre candidature ({$callLabel})";
            $title = 'Merci pour votre candidature';
            $intro = "Nous vous remercions sincèrement pour le temps consacré à votre candidature ({$callLabel}) et pour l'intérêt que vous portez à GDG Lomé et à DevFest.";
            $decision = "Nous avons reçu un très grand nombre de candidatures de grande qualité pour un nombre de places limité. Nous ne pouvons donc malheureusement pas retenir votre candidature pour cette édition.";
            $invite = "Nous vous invitons chaleureusement à rester actif dans la communauté GDG Lomé, à participer à nos prochains événements et à candidater à nouveau lors des prochaines éditions.";
            break;
    }

    $closing = "Avec toute notre gratitude,\nL'équipe GDG Lomé";

    $textParts = [$greeting, $intro, $decision];
    if ($note !== '') {
        $textParts[] = "Un mot de l'équipe GDG Lomé :\n{$note}";
    }
    $textParts[] = $invite;
    $textParts[] = "Suivez nos prochains événements : {$siteUrl}";
    $textParts[] = $closing;
    $text = implode("\n\n", $textParts);

    $p = static fn(string $s): string => "<p style='margin:0 0 14px 0;'>" . nl2br(htmlspecialchars($s, ENT_QUOTES, 'UTF-8')) . "</p>";
    $bodyHtml = $p($greeting) . $p($intro) . $p($decision);
    if ($note !== '') {
        $safeNote = nl2br(htmlspecialchars($note, ENT_QUOTES, 'UTF-8'));
        $bodyHtml .= "<div style='margin:4px 0 18px 0;padding:14px 16px;background:#F8FAFC;border:1px solid #E5E7EB;border-left:4px solid #4285F4;border-radius:10px;'>"
            . "<p style='margin:0 0 6px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#1A56DB;'>Un mot de l'équipe GDG Lomé</p>"
            . "<p style='margin:0;font-size:14px;line-height:1.6;color:#1F2937;'>{$safeNote}</p>"
            . "</div>";
    }
    $bodyHtml .= $p($invite);
    $bodyHtml .= "<p style='margin:6px 0 0 0;'>" . nl2br(htmlspecialchars($closing, ENT_QUOTES, 'UTF-8')) . "</p>";

    $html = buildGdgEmailHtml([
        'title' => $title,
        'badge' => 'GDG Lomé · ' . $callLabel,
        'badgeColor' => '#4285F4',
        'bodyHtml' => $bodyHtml,
        'meta' => [
            'Appel' => $callLabel,
            'Candidature' => (string)($app['id'] ?? ''),
        ],
        'ctaLabel' => 'Découvrir les prochains événements',
        'ctaUrl' => $siteUrl,
        'ctaColor' => '#4285F4',
    ]);

    return ['subject' => $subject, 'html' => $html, 'text' => $text, 'category' => $category];
}

/**
 * Envoie l'e-mail de refus chaleureux à un candidat. Ne lève jamais d'exception :
 * un échec SMTP est journalisé et renvoie false.
 */
function sendCallApplicationRejectionEmail(array $app, string $note = ''): bool {
    $email = trim((string)($app['email'] ?? ''));
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        error_log('[GDG Lomé] E-mail de refus candidature ignoré : adresse invalide (' . (string)($app['id'] ?? '') . ')');
        return false;
    }
    try {
        $built = buildCallApplicationRejectionEmail($app, $note);
        return sendHtmlEmail($email, $built['subject'], $built['html'], null, [], $built['text']);
    } catch (Throwable $e) {
        error_log('[GDG Lomé] Échec envoi e-mail de refus candidature ' . (string)($app['id'] ?? '') . ' : ' . $e->getMessage());
        return false;
    }
}


// =========================================================================
// Catalogue complet des 24 Automatisations Email (7 existantes + 17 nouvelles)
// =========================================================================

function getDefaultAutomationDefinitions(): array {
    $site = publicSiteBaseUrl();
    return [
        // --- 7 règles historiques (préservées et catégorisées) ---
        [
            'rule_key' => 'new_registration',
            'trigger_type' => 'new_registration',
            'category' => 'events',
            'days_before' => null,
            'name' => 'Alerte admin · Nouvelle inscription',
            'description' => "Notifie l'équipe organisatrice dès qu'un participant s'inscrit à un événement.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Nouvelle inscription : {{event_title}}',
            'template_body' => "Bonjour l'équipe,\n\nUne nouvelle inscription vient d'être enregistrée pour {{event_title}} ({{name}} · {{email}}).\n\nConsultez la console d'administration pour suivre la liste des participants.",
            'cta_label' => 'Ouvrir les inscriptions',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'new_sponsor',
            'trigger_type' => 'new_sponsor',
            'category' => 'partners',
            'days_before' => null,
            'name' => 'Alerte admin · Nouvelle demande Sponsor',
            'description' => "Alerte l'équipe dès qu'une entreprise soumet un dossier de sponsoring.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Nouvelle demande Sponsor — {{company}}',
            'template_body' => "Bonjour l'équipe,\n\nUn nouveau dossier de partenariat / sponsoring vient d'être reçu de la part de {{company}} ({{name}} · {{email}}).\n\nPensez à reprendre contact sous 48h.",
            'cta_label' => 'Voir les sponsors',
            'cta_url' => $site . '/sponsors',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'new_volunteer',
            'trigger_type' => 'new_volunteer',
            'category' => 'community',
            'days_before' => null,
            'name' => 'Alerte admin · Candidature bénévole',
            'description' => "Prévient les coordinateurs lorsqu'un membre candidate pour devenir bénévole.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Nouvelle candidature Bénévole — {{name}}',
            'template_body' => "Bonjour l'équipe,\n\nUne nouvelle candidature bénévole ({{name}} · {{email}}) attend votre validation dans la console d'administration.",
            'cta_label' => 'Gérer les bénévoles',
            'cta_url' => $site . '/benevoles',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'reminder_j7',
            'trigger_type' => 'event_j_minus',
            'category' => 'events',
            'days_before' => 7,
            'name' => 'Rappel événement J-7',
            'description' => "Envoyé 7 jours avant l'événement aux inscrits et organisateurs avec l'affiche.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[J-7] {{event_title}} approche à grands pas !',
            'template_body' => "Bonjour {{prenom}},\n\nPlus que 7 jours avant {{event_title}} !\n\nNous vous donnons rendez-vous le {{event_date}} à {{event_location}}. Préparez vos questions et votre énergie pour une journée tech mémorable avec la communauté GDG Lomé.",
            'cta_label' => 'Voir le programme',
            'cta_url' => $site . '/agenda',
            'require_poster' => 1,
        ],
        [
            'rule_key' => 'reminder_j3',
            'trigger_type' => 'event_j_minus',
            'category' => 'events',
            'days_before' => 3,
            'name' => 'Rappel événement J-3',
            'description' => "Rappel intermédiaire à J-3 avec les informations pratiques essentielles.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[J-3] Derniers préparatifs pour {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nDans 3 jours, c'est {{event_title}} à {{event_location}} !\n\nPensez à vérifier votre itinéraire, à charger votre ordinateur si vous participez aux ateliers pratiques, et à arriver dès l'ouverture des portes.",
            'cta_label' => 'Infos pratiques & accès',
            'cta_url' => $site . '/agenda',
            'require_poster' => 1,
        ],
        [
            'rule_key' => 'reminder_j1',
            'trigger_type' => 'event_j_minus',
            'category' => 'events',
            'days_before' => 1,
            'name' => 'Rappel événement J-1',
            'description' => "Rappel de la veille pour maximiser le taux de présence des inscrits.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[J-1] Demain : {{event_title}} à {{event_location}}',
            'template_body' => "Bonjour {{prenom}},\n\nC'est demain ! Toute l'équipe du GDG Lomé a hâte de vous accueillir pour {{event_title}} dès {{start_time}} à {{event_location}}.\n\nÀ demain !",
            'cta_label' => 'Consulter le programme',
            'cta_url' => $site . '/agenda',
            'require_poster' => 1,
        ],
        [
            'rule_key' => 'reminder_j0',
            'trigger_type' => 'event_j_minus',
            'category' => 'events',
            'days_before' => 0,
            'name' => 'Rappel Jour J',
            'description' => "Envoyé le matin même de l'événement avec l'adresse et l'heure d'ouverture.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => "[JOUR J] C'est aujourd'hui : {{event_title}} !",
            'template_body' => "Bonjour {{prenom}},\n\nLe grand jour est arrivé ! {{event_title}} démarre aujourd'hui à {{start_time}} à {{event_location}}.\n\nLes badges et l'accueil vous attendent sur place. Bonne journée avec GDG Lomé !",
            'cta_label' => "Voir le lieu et l'agenda",
            'cta_url' => $site . '/agenda',
            'require_poster' => 1,
        ],

        // --- Partenaires & Sponsors (4 nouvelles) ---
        [
            'rule_key' => 'sponsor_received',
            'trigger_type' => 'sponsor_received',
            'category' => 'partners',
            'days_before' => null,
            'name' => 'Accusé de réception Sponsor / Partenaire',
            'description' => "Envoyé automatiquement à l'entreprise dès la réception de sa demande de partenariat.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Merci pour votre demande de partenariat — {{company}}',
            'template_body' => "Bonjour {{prenom}},\n\nNous avons bien reçu la demande de partenariat de {{company}} pour soutenir les activités du GDG Lomé.\n\nNotre équipe partenariats étudie votre dossier et reviendra vers vous sous 48 heures ouvrées pour échanger sur les modalités de collaboration et la visibilité de votre marque.\n\nMerci pour votre confiance envers la communauté tech togolaise !",
            'cta_label' => 'Découvrir le dossier Sponsoring',
            'cta_url' => $site . '/sponsors',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'sponsor_approved',
            'trigger_type' => 'sponsor_approved',
            'category' => 'partners',
            'days_before' => null,
            'name' => 'Confirmation Partenaire validé',
            'description' => "Envoyé lors de la validation d'un sponsor : remerciement officiel + demande de logo HD.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Bienvenue parmi nos partenaires officiels, {{company}} !',
            'template_body' => "Bonjour {{prenom}},\n\nC'est officiel : nous sommes ravis de compter {{company}} parmi les partenaires officiels de {{event_title}} ({{tier}}) !\n\nPour préparer votre mise en avant sur le site, les supports imprimés et les réseaux sociaux, merci de nous transmettre en réponse :\n• Votre logo haute définition (SVG ou PNG transparent)\n• Un court texte de présentation (2 à 3 lignes)\n• Le lien vers votre site web ou page LinkedIn\n\nUn grand merci pour votre engagement auprès des développeurs de Lomé.",
            'cta_label' => 'Voir notre espace partenaires',
            'cta_url' => $site . '/sponsors',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'partner_logistics_reminder',
            'trigger_type' => 'partner_logistics_reminder',
            'category' => 'partners',
            'days_before' => 2,
            'name' => 'Rappel logistique Partenaires (J-7 / J-2)',
            'description' => "Horaires d'installation des stands, accès VIP et contacts de l'équipe sur place.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[Logistique Partenaire] Installation & accès — {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\n{{event_title}} approche à grands pas ! Voici les informations logistiques pour l'équipe {{company}} :\n\n• Lieu : {{event_location}}\n• Date : {{event_date}}\n• Installation des stands : dès 07h30 (accueil dédié partenaires)\n• Contact coordination sur place : +228 99 18 16 25\n\nN'hésitez pas à nous signaler tout besoin spécifique (prises électriques, badges supplémentaires, roll-ups).",
            'cta_label' => 'Consulter le programme',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'partner_post_event_thanks',
            'trigger_type' => 'partner_post_event_thanks',
            'category' => 'partners',
            'days_before' => -2,
            'name' => 'Remerciement & bilan Partenaires (J+2)',
            'description' => "Remerciement après l'événement avec lien vers la galerie photos et le bilan.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => 'Merci {{company}} ! Retour en images sur {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nAu nom de toute l'équipe du GDG Lomé et des centaines de participants, un immense merci à {{company}} pour avoir rendu {{event_title}} possible !\n\nLes photos officielles de l'événement sont déjà en ligne et notre rapport de bilan (fréquentation, portée sociale, temps forts) vous sera partagé très prochainement.\n\nNous serions ravis de poursuivre cette belle collaboration lors de nos prochains rendez-vous.",
            'cta_label' => 'Voir les photos officielles',
            'cta_url' => $site . '/galerie',
            'require_poster' => 0,
        ],

        // --- Speakers / Intervenants (5 nouvelles) ---
        [
            'rule_key' => 'speaker_cfp_received',
            'trigger_type' => 'speaker_cfp_received',
            'category' => 'speakers',
            'days_before' => null,
            'name' => 'Accusé de réception candidature Speaker (CFP)',
            'description' => "Confirme immédiatement la bonne réception d'une proposition de talk.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé · CFP] Proposition bien reçue : {{talk_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nMerci d'avoir soumis votre proposition de session « {{talk_title}} » pour {{event_title}} !\n\nNotre comité de sélection examine chaque candidature avec attention. Vous recevrez notre retour dès la clôture de la phase d'évaluation.\n\nMerci de contribuer au partage de connaissances dans la communauté tech à Lomé.",
            'cta_label' => "Découvrir l'événement",
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'speaker_selected',
            'trigger_type' => 'speaker_selected',
            'category' => 'speakers',
            'days_before' => null,
            'name' => 'Sélection Speaker validée',
            'description' => "Annonce la sélection du speaker et demande sa bio, photo HD et slides.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => 'Félicitations {{prenom}} ! Votre talk est retenu pour {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nExcellente nouvelle : votre session « {{talk_title}} » a été sélectionnée pour {{event_title}} le {{event_date}} à {{event_location}} !\n\nAfin de publier votre fiche speaker et préparer votre visuel d'annonce, merci de nous confirmer votre présence et de nous envoyer :\n• Votre photo portrait HD\n• Une courte bio (3 à 4 lignes)\n• Vos liens LinkedIn / X / GitHub\n\nBienvenue dans le line-up GDG Lomé !",
            'cta_label' => 'Voir la page événement',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'speaker_not_selected',
            'trigger_type' => 'speaker_not_selected',
            'category' => 'speakers',
            'days_before' => null,
            'name' => 'Réponse courtoise Speaker non retenu',
            'description' => "Message bienveillant avec invitation à assister à l'événement et aux prochains CFP.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé · CFP] Merci pour votre proposition pour {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nMerci sincèrement d'avoir proposé la session « {{talk_title}} » pour {{event_title}}.\n\nNous avons reçu un très grand nombre de propositions de grande qualité et, avec un nombre limité de créneaux, nous n'avons malheureusement pas pu retenir votre sujet pour cette édition.\n\nNous serions toutefois ravis de vous accueillir parmi nous le {{event_date}} et vous encourageons vivement à soumettre vos prochains sujets lors de nos meetups mensuels !",
            'cta_label' => 'Réserver ma place participant',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'speaker_slides_reminder',
            'trigger_type' => 'speaker_slides_reminder',
            'category' => 'speakers',
            'days_before' => 5,
            'name' => 'Rappel Speaker & soumission des slides (J-5)',
            'description' => "Rappel du créneau, du matériel disponible en salle et de l'envoi des slides.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[J-5 Speaker] Vos slides & infos techniques — {{event_title}}',
            'template_body' => "Bonjour {{prenom}},\n\nPlus que 5 jours avant votre intervention « {{talk_title}} » à {{event_title}} !\n\n• Créneau prévu : {{time_slot}}\n• Lieu : {{event_location}}\n• Équipement salle : vidéoprojecteur HDMI, micro sans fil et Wi-Fi dédié speakers\n\nMerci de nous transmettre une copie PDF ou lien Google Slides de votre support avant la veille afin d'assurer un passage fluide sur scène.",
            'cta_label' => 'Consulter le programme',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'speaker_post_event_thanks',
            'trigger_type' => 'speaker_post_event_thanks',
            'category' => 'speakers',
            'days_before' => -1,
            'name' => 'Remerciement Speaker (J+1)',
            'description' => "Remerciement chaleureux après la session avec lien vers les photos.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => 'Un grand merci {{prenom}} pour votre talk à {{event_title}} !',
            'template_body' => "Bonjour {{prenom}},\n\nMerci infiniment pour votre intervention « {{talk_title}} » lors de {{event_title}} ! Votre partage d'expérience a inspiré toute la communauté.\n\nRetrouvez dès maintenant les premiers clichés de l'événement dans notre galerie communautaire et n'hésitez pas à partager vos slides avec les participants.",
            'cta_label' => 'Voir les photos de la session',
            'cta_url' => $site . '/galerie',
            'require_poster' => 0,
        ],

        // --- Participants & Événements (4 nouvelles) ---
        [
            'rule_key' => 'participant_registration_confirm',
            'trigger_type' => 'participant_registration_confirm',
            'category' => 'events',
            'days_before' => null,
            'name' => "Confirmation d'inscription participant",
            'description' => "Confirmation immédiate envoyée au participant dès la validation de son inscription.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => "[GDG Lomé] Inscription confirmée : {{event_title}}",
            'template_body' => "Bonjour {{prenom}},\n\nVotre inscription à {{event_title}} est bien confirmée !\n\nNous vous donnons rendez-vous le {{event_date}} à {{event_location}}. Conservez cet email, il vous servira de référence lors de votre arrivée à l'accueil.\n\nÀ très vite !",
            'cta_label' => "Voir la fiche de l'événement",
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'new_event_published',
            'trigger_type' => 'new_event_published',
            'category' => 'events',
            'days_before' => null,
            'name' => "Annonce d'un nouvel événement (newsletter)",
            'description' => "Alerte envoyée aux abonnés newsletter dès la publication d'un nouvel événement.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Nouvel événement : {{event_title}}',
            'template_body' => "Bonjour,\n\nUn nouvel événement GDG Lomé vient d'être annoncé : {{event_title}} !\n\nRendez-vous le {{event_date}} à {{event_location}}. Les places étant limitées, réservez la vôtre dès maintenant pour ne rien manquer.",
            'cta_label' => "S'inscrire à l'événement",
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'post_event_feedback',
            'trigger_type' => 'post_event_feedback',
            'category' => 'events',
            'days_before' => -1,
            'name' => 'Remerciement & sondage de satisfaction (J+1)',
            'description' => "Recueil des retours participants le lendemain + lien vers la galerie photos.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => 'Merci pour votre participation à {{event_title}} ! Votre avis compte',
            'template_body' => "Bonjour {{prenom}},\n\nMerci d'avoir participé à {{event_title}} ! Votre présence et votre énergie font la force du GDG Lomé.\n\nPrenez 2 minutes pour partager votre avis afin de nous aider à rendre les prochains événements encore meilleurs, et revivez les meilleurs moments dans notre galerie photos.",
            'cta_label' => 'Voir la galerie photos',
            'cta_url' => $site . '/galerie',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'post_event_certificate',
            'trigger_type' => 'post_event_certificate',
            'category' => 'events',
            'days_before' => -2,
            'name' => 'Disponibilité des attestations / certificats (J+2)',
            'description' => "Notification envoyée aux participants dès que leurs attestations sont prêtes.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Votre attestation {{event_title}} est disponible',
            'template_body' => "Bonjour {{prenom}},\n\nBonne nouvelle ! Les attestations officielles de participation à {{event_title}} sont désormais disponibles.\n\nVous pouvez récupérer la vôtre et la partager sur LinkedIn en mentionnant @GDGLome. Encore bravo pour votre participation active !",
            'cta_label' => 'Accéder à mon attestation',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],

        // --- Bénévoles & Communauté (3 nouvelles) ---
        [
            'rule_key' => 'volunteer_received_welcome',
            'trigger_type' => 'volunteer_received_welcome',
            'category' => 'community',
            'days_before' => null,
            'name' => 'Accusé de réception & accueil Bénévole',
            'description' => "Confirme la candidature bénévole, puis accueille les membres acceptés (WhatsApp + briefing).",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Bienvenue dans la team Bénévoles, {{prenom}} !',
            'template_body' => "Bonjour {{prenom}},\n\nMerci de vous engager à nos côtés comme bénévole au sein du GDG Lomé !\n\nVotre profil a bien été enregistré. Une fois votre cellule confirmée, vous recevrez l'invitation au groupe WhatsApp des bénévoles ainsi que la date de notre session de briefing avant {{event_title}}.\n\nEnsemble, faisons rayonner la tech au Togo !",
            'cta_label' => 'Rejoindre la communauté',
            'cta_url' => $site . '/benevoles',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'newsletter_welcome',
            'trigger_type' => 'newsletter_welcome',
            'category' => 'community',
            'days_before' => null,
            'name' => 'Bienvenue abonné Newsletter',
            'description' => "Email d'accueil envoyé automatiquement dès l'inscription depuis le site.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[GDG Lomé] Bienvenue dans la newsletter de la communauté !',
            'template_body' => "Bonjour {{prenom}},\n\nMerci de vous être inscrit(e) à la newsletter officielle du GDG Lomé.\n\nVous recevrez désormais en avant-première nos prochains événements (DevFest, Build with AI, Cloud Study Jams, Meetups), nos appels à speakers et les actualités de la communauté.\n\nÀ très bientôt !",
            'cta_label' => "Découvrir l'agenda des événements",
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'lost_found_alert',
            'trigger_type' => 'lost_found_alert',
            'category' => 'community',
            'days_before' => null,
            'name' => 'Alerte Objet perdu / trouvé',
            'description' => "Modèle d'alerte communautaire envoyé aux abonnés lorsqu'un objet est signalé.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[Objet perdu / trouvé] {{item_name}} — {{event_title}} · GDG Lomé',
            'template_body' => "Bonjour,\n\nLors de l'événement {{event_title}}, un objet a été signalé : {{item_name}}.\n\nSi vous avez la moindre information ou si cet objet vous appartient, merci de nous contacter rapidement sur WhatsApp ou via la page dédiée.",
            'cta_label' => 'Voir la fiche Objets perdus',
            'cta_url' => $site . '/objets-perdus',
            'require_poster' => 0,
        ],

        // --- Boutique Goodies (1 nouvelle) ---
        [
            'rule_key' => 'goodies_promo_alert',
            'trigger_type' => 'goodies_promo_alert',
            'category' => 'shop',
            'days_before' => null,
            'name' => 'Alerte nouvelle collection / promo Goodies',
            'description' => "Annonce aux abonnés lorsqu'une nouvelle collection ou promo sort en boutique.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => 'info@gdglome.org',
            'template_subject' => '[Boutique GDG Lomé] Nouveauté : {{goodie_name}} disponible !',
            'template_body' => "Bonjour {{prenom}},\n\nLa boutique officielle GDG Lomé fait peau neuve ! Découvrez {{goodie_name}} (offre communauté : {{promo_price}}) disponible en quantité limitée.\n\nCommandez le vôtre dès aujourd'hui et portez fièrement les couleurs de la communauté tech de Lomé.",
            'cta_label' => 'Découvrir la boutique Goodies',
            'cta_url' => $site . '/boutique',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'order_reserved',
            'trigger_type' => 'order_reserved',
            'category' => 'shop',
            'days_before' => null,
            'name' => 'Confirmation réservation Goodies (+ reçu PDF)',
            'description' => "Envoyé automatiquement à l'acheteur dès sa réservation sur /boutique avec le reçu PDF EN ATTENTE DE PAIEMENT en pièce jointe.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => '{{customer_email}}',
            'template_subject' => '[GDG Lomé] Réservation {{order_number}} enregistrée (+ reçu PDF)',
            'template_body' => "Bonjour {{prenom}},\n\nMerci pour votre commande sur la Boutique officielle GDG Lomé !\n\nVotre réservation {{order_number}} ({{items_summary}}) d'un montant net de {{total_fcfa}} est bien enregistrée.\n\nVous trouverez en pièce jointe votre reçu PDF (statut : EN ATTENTE DE PAIEMENT). Un membre de l'équipe GDG Lomé vous contactera très rapidement par téléphone ou WhatsApp pour finaliser le règlement et organiser le retrait.",
            'cta_label' => 'Voir la boutique GDG Lomé',
            'cta_url' => $site . '/boutique',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'order_paid',
            'trigger_type' => 'order_paid',
            'category' => 'shop',
            'days_before' => null,
            'name' => 'Confirmation paiement Goodies (+ reçu PDF payé)',
            'description' => "Envoyé automatiquement quand l'admin coche « Payé », avec le nouveau reçu PDF PAYÉ en pièce jointe (précisant si livré ou en attente de livraison).",
            'enabled' => 1,
            'channel' => 'email',
            'target' => '{{customer_email}}',
            'template_subject' => '[GDG Lomé] Paiement confirmé — Commande {{order_number}} (+ reçu PDF PAYÉ)',
            'template_body' => "Bonjour {{prenom}},\n\nNous confirmons la réception de votre paiement de {{total_fcfa}} pour votre commande {{order_number}} ({{items_summary}}).\n\nStatut de livraison actuel : {{delivery_status_label}}.\n\nVous trouverez en pièce jointe votre nouveau reçu PDF officiel portant la mention PAYÉ. Merci infiniment pour votre soutien à la communauté GDG Lomé !",
            'cta_label' => 'Contacter l\'équipe sur WhatsApp',
            'cta_url' => 'https://wa.me/22899181625',
            'require_poster' => 0,
        ],
        [
            'rule_key' => 'order_delivered',
            'trigger_type' => 'order_delivered',
            'category' => 'shop',
            'days_before' => null,
            'name' => 'Confirmation livraison Goodies & Merci (+ reçu PDF final)',
            'description' => "Envoyé automatiquement quand l'admin coche « Livré », avec un message de remerciement et le reçu PDF final PAYÉ & LIVRÉ.",
            'enabled' => 1,
            'channel' => 'email',
            'target' => '{{customer_email}}',
            'template_subject' => '[GDG Lomé] Commande {{order_number}} livrée — Merci ! (+ reçu PDF)',
            'template_body' => "Bonjour {{prenom}},\n\nVotre commande {{order_number}} ({{items_summary}}) vous a bien été remise !\n\nUn grand merci pour votre soutien aux activités de la communauté GDG Lomé. Vous trouverez en pièce jointe votre reçu PDF final.\n\nN'hésitez pas à partager une photo avec vos goodies sur les réseaux en taguant @gdglome !",
            'cta_label' => 'Découvrir nos prochains événements',
            'cta_url' => $site . '/agenda',
            'require_poster' => 0,
        ],
    ];
}

function ensureAutomationsReady(PDO $pdo): void {
    static $ready = false;
    if ($ready) {
        return;
    }

    try {
        $cols = [];
        foreach ($pdo->query('SHOW COLUMNS FROM automation_rules')->fetchAll() as $c) {
            $cols[strtolower((string)$c['Field'])] = $c;
        }

        if (isset($cols['trigger_type']) && stripos((string)$cols['trigger_type']['Type'], 'enum') !== false) {
            $pdo->exec('ALTER TABLE automation_rules MODIFY COLUMN trigger_type VARCHAR(64) NOT NULL');
        }
        if (!isset($cols['rule_key'])) {
            $pdo->exec('ALTER TABLE automation_rules ADD COLUMN rule_key VARCHAR(64) NULL UNIQUE AFTER id');
        }
        if (!isset($cols['category'])) {
            $pdo->exec("ALTER TABLE automation_rules ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'events' AFTER trigger_type");
        }
        if (!isset($cols['description'])) {
            $pdo->exec('ALTER TABLE automation_rules ADD COLUMN description VARCHAR(255) NULL AFTER category');
        }
        if (!isset($cols['cta_label'])) {
            $pdo->exec('ALTER TABLE automation_rules ADD COLUMN cta_label VARCHAR(120) NULL AFTER template_body');
        }
        if (!isset($cols['cta_url'])) {
            $pdo->exec('ALTER TABLE automation_rules ADD COLUMN cta_url VARCHAR(500) NULL AFTER cta_label');
        }
    } catch (Throwable $e) {
        // Non-blocking if ALTER is restricted
    }

    $defs = getDefaultAutomationDefinitions();
    try {
        $existing = $pdo->query('SELECT id, rule_key, trigger_type, days_before, category, description, cta_label, cta_url FROM automation_rules')->fetchAll();
        $byKey = [];
        $byTriggerDays = [];
        foreach ($existing as $row) {
            if (!empty($row['rule_key'])) {
                $byKey[(string)$row['rule_key']] = $row;
            }
            $tdKey = (string)$row['trigger_type'] . '::' . ($row['days_before'] === null ? 'null' : (string)$row['days_before']);
            $byTriggerDays[$tdKey] = $row;
        }

        $updMeta = $pdo->prepare(
            "UPDATE automation_rules
             SET rule_key = ?,
                 category = ?,
                 description = COALESCE(NULLIF(description, ''), ?),
                 cta_label = COALESCE(NULLIF(cta_label, ''), ?),
                 cta_url = COALESCE(NULLIF(cta_url, ''), ?)
             WHERE id = ?"
        );

        $ins = $pdo->prepare(
            'INSERT IGNORE INTO automation_rules
             (rule_key, name, trigger_type, category, description, enabled, days_before, channel, target, template_subject, template_body, cta_label, cta_url, require_poster)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        );

        foreach ($defs as $def) {
            $rk = (string)$def['rule_key'];
            $tdKey = (string)$def['trigger_type'] . '::' . ($def['days_before'] === null ? 'null' : (string)$def['days_before']);
            if (isset($byKey[$rk])) {
                continue;
            }
            if (isset($byTriggerDays[$tdKey])) {
                $match = $byTriggerDays[$tdKey];
                $updMeta->execute([
                    $rk,
                    $def['category'],
                    $def['description'],
                    $def['cta_label'],
                    $def['cta_url'],
                    (int)$match['id'],
                ]);
                continue;
            }
            $ins->execute([
                $rk,
                $def['name'],
                $def['trigger_type'],
                $def['category'],
                $def['description'],
                (int)$def['enabled'],
                $def['days_before'],
                $def['channel'],
                $def['target'],
                $def['template_subject'],
                $def['template_body'],
                $def['cta_label'],
                $def['cta_url'],
                (int)$def['require_poster'],
            ]);
        }
    } catch (Throwable $e) {
        // Non-blocking
    }

    $ready = true;
}

function findAutomationRule(PDO $pdo, string $ruleKey): ?array {
    try {
        ensureAutomationsReady($pdo);
        $stmt = $pdo->prepare('SELECT * FROM automation_rules WHERE rule_key = ? OR trigger_type = ? LIMIT 1');
        $stmt->execute([$ruleKey, $ruleKey]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    } catch (Throwable $e) {
        return null;
    }
}

function formatAutomationRow(array $row): array {
    $enabled = (int)($row['enabled'] ?? 0) === 1;
    $requirePoster = (int)($row['require_poster'] ?? 0) === 1;
    $daysBefore = ($row['days_before'] === null || $row['days_before'] === '') ? null : (int)$row['days_before'];
    $category = trim((string)($row['category'] ?? '')) ?: 'events';
    $ruleKey = trim((string)($row['rule_key'] ?? '')) ?: (string)($row['trigger_type'] ?? '');
    return [
        'id' => (int)($row['id'] ?? 0),
        'rule_key' => $ruleKey,
        'type' => $ruleKey,
        'name' => (string)($row['name'] ?? ''),
        'trigger_type' => (string)($row['trigger_type'] ?? ''),
        'category' => $category,
        'description' => (string)($row['description'] ?? ''),
        'enabled' => $enabled ? 1 : 0,
        'days_before' => $daysBefore,
        'channel' => (string)($row['channel'] ?? 'email'),
        'target' => (string)($row['target'] ?? 'info@gdglome.org'),
        'template_subject' => (string)($row['template_subject'] ?? ''),
        'subject' => (string)($row['template_subject'] ?? ''),
        'template_body' => (string)($row['template_body'] ?? ''),
        'body' => (string)($row['template_body'] ?? ''),
        'cta_label' => isset($row['cta_label']) && $row['cta_label'] !== null ? (string)$row['cta_label'] : null,
        'ctaLabel' => isset($row['cta_label']) && $row['cta_label'] !== null ? (string)$row['cta_label'] : null,
        'cta_url' => isset($row['cta_url']) && $row['cta_url'] !== null ? (string)$row['cta_url'] : null,
        'ctaUrl' => isset($row['cta_url']) && $row['cta_url'] !== null ? (string)$row['cta_url'] : null,
        'poster_url' => !empty($row['poster_url']) ? (string)$row['poster_url'] : null,
        'posterUrl' => !empty($row['poster_url']) ? (string)$row['poster_url'] : null,
        'require_poster' => $requirePoster ? 1 : 0,
        'requirePoster' => $requirePoster,
        'updated_at' => $row['updated_at'] ?? null,
        'updatedAt' => $row['updated_at'] ?? null,
    ];
}

function getAutomationSampleVars(): array {
    $site = publicSiteBaseUrl();
    return [
        'prenom' => 'Kofi',
        'name' => 'Kofi Mensah',
        'full_name' => 'Kofi Mensah',
        'email' => 'kofi.mensah@example.tg',
        'event_title' => 'DevFest Lomé 2027',
        'event_date' => 'Samedi 12 décembre 2027 · 09h00',
        'start_time' => '09h00',
        'event_location' => 'Blue Zone Canal Olympia, Lomé',
        'venue' => 'Blue Zone Canal Olympia, Lomé',
        'company' => 'TechTogo SARL',
        'tier' => 'Gold Sponsor',
        'talk_title' => 'Construire des agents IA en production',
        'time_slot' => '11h00 – 11h45 (Salle A)',
        'item_name' => 'Chargeur USB-C 65W',
        'item_title' => 'Chargeur USB-C 65W',
        'location_hint' => 'Salle principale près du stand GDG',
        'goodie_name' => 'T-shirt DevFest Lomé Édition Limitée',
        'promo_price' => '5 000 FCFA',
        'event_url' => $site . '/agenda',
        'gallery_url' => $site . '/galerie',
        'whatsapp_url' => 'https://chat.whatsapp.com/gdglome',
    ];
}

function renderAutomationEmailPreview(array $rule, array $overrides = []): array {
    $vars = getAutomationSampleVars();

    // Rappels récurrents staff : variables du compte à rebours réelles (même calcul que le hero public).
    if (is_file(__DIR__ . '/staff_reminders.php')) {
        require_once __DIR__ . '/staff_reminders.php';
        if (function_exists('isStaffRecurringRule') && isStaffRecurringRule($rule)) {
            try {
                $c = devfestCountdownVars(getDb());
                $vars = array_merge($vars, $c, [
                    'prenom' => 'Afi',
                    'name' => 'Afi Staff',
                    'event_title' => $c['edition_name'],
                ]);
            } catch (Throwable $e) {
                // valeurs d'exemple conservées
            }
            $vars += ['countdown_label' => 'J-X', 'jours_restants' => '', 'days_remaining' => '', 'edition_name' => 'DevFest Lomé'];
            $rawSubject = (string)($overrides['subject'] ?? $overrides['template_subject'] ?? $rule['template_subject'] ?? '');
            $rawBody = (string)($overrides['body'] ?? $overrides['template_body'] ?? $rule['template_body'] ?? '');
            $subject = renderTemplate($rawSubject, $vars);
            $body = renderTemplate($rawBody, $vars);
            $ctaLabel = renderTemplate((string)($overrides['ctaLabel'] ?? $overrides['cta_label'] ?? $rule['cta_label'] ?? ''), $vars);
            $ctaUrl = renderTemplate((string)($overrides['ctaUrl'] ?? $overrides['cta_url'] ?? $rule['cta_url'] ?? ''), $vars);
            $posterUrl = $overrides['posterUrl'] ?? $overrides['poster_url'] ?? ($rule['poster_url'] ?? null);
            $posterUrl = is_string($posterUrl) && trim($posterUrl) !== '' ? resolvePublicAssetUrl(trim($posterUrl)) : null;
            $isCountdown = isStaffCountdownRule(array_merge($rule, ['template_subject' => $rawSubject, 'template_body' => $rawBody]));
            $html = buildGdgEmailHtml([
                'title' => $subject,
                'badge' => $isCountdown ? ((string)$vars['countdown_label'] . ' · Compte à rebours DevFest') : 'Staff DevFest · Rappel hebdomadaire',
                'badgeColor' => $isCountdown ? '#EA4335' : '#34A853',
                'body' => $body,
                'posterUrl' => $posterUrl,
                'ctaLabel' => $ctaLabel,
                'ctaUrl' => $ctaUrl,
                'ctaColor' => $isCountdown ? '#EA4335' : '#34A853',
            ]);
            return [
                'subject' => $subject,
                'body' => $body,
                'ctaLabel' => $ctaLabel,
                'ctaUrl' => $ctaUrl,
                'posterUrl' => $posterUrl,
                'html' => $html,
            ];
        }
    }

    $rawSubject = (string)($overrides['subject'] ?? $overrides['template_subject'] ?? $rule['template_subject'] ?? '[GDG Lomé] Notification');
    $rawBody = (string)($overrides['body'] ?? $overrides['template_body'] ?? $rule['template_body'] ?? '');
    $rawCtaLabel = (string)($overrides['ctaLabel'] ?? $overrides['cta_label'] ?? $rule['cta_label'] ?? '');
    $rawCtaUrl = (string)($overrides['ctaUrl'] ?? $overrides['cta_url'] ?? $rule['cta_url'] ?? '');
    $posterUrl = $overrides['posterUrl'] ?? $overrides['poster_url'] ?? ($rule['poster_url'] ?? null);
    $posterUrl = is_string($posterUrl) && trim($posterUrl) !== '' ? trim($posterUrl) : null;
    $category = (string)($overrides['category'] ?? $rule['category'] ?? 'events');

    $subject = renderTemplate($rawSubject, $vars);
    $body = renderTemplate($rawBody, $vars);
    $ctaLabel = renderTemplate($rawCtaLabel, $vars);
    $ctaUrl = renderTemplate($rawCtaUrl, $vars);

    $badgeMap = [
        'partners' => ['Partenaires & Sponsors', '#F9AB00'],
        'speakers' => ['Speakers · CFP GDG Lomé', '#EA4335'],
        'events' => ['Événements · GDG Lomé', '#4285F4'],
        'community' => ['Communauté GDG Lomé', '#34A853'],
        'shop' => ['Boutique Goodies GDG', '#4285F4'],
    ];
    [$badge, $badgeColor] = $badgeMap[$category] ?? ['GDG Lomé · Notification', '#4285F4'];

    $html = buildGdgEmailHtml([
        'title' => $subject,
        'badge' => $badge,
        'badgeColor' => $badgeColor,
        'body' => $body,
        'posterUrl' => $posterUrl,
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $ctaUrl,
        'ctaColor' => $badgeColor === '#F9AB00' ? '#111827' : $badgeColor,
    ]);

    return [
        'subject' => $subject,
        'body' => $body,
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $ctaUrl,
        'posterUrl' => $posterUrl,
        'html' => $html,
    ];
}

/**
 * Envoie un email d'automatisation de commande Goodies (order_reserved, order_paid, order_delivered)
 * avec le reçu PDF généré à la volée en pièce jointe.
 */
function sendGoodieOrderEmail(PDO $pdo, array $order, string $ruleKey): bool {
    require_once __DIR__ . '/pdf_receipt.php';
    ensureAutomationsReady($pdo);

    $customerEmail = trim((string)($order['customerEmail'] ?? $order['customer_email'] ?? ''));
    if (!filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
        return false;
    }

    $stmt = $pdo->prepare('SELECT * FROM automation_rules WHERE rule_key = ? LIMIT 1');
    $stmt->execute([$ruleKey]);
    $rule = $stmt->fetch();
    if ($rule && empty($rule['enabled'])) {
        return false;
    }

    $customerName = trim((string)($order['customerName'] ?? $order['customer_name'] ?? 'Membre GDG Lomé'));
    $firstName = explode(' ', $customerName)[0] ?: $customerName;
    $orderNumber = (string)($order['orderNumber'] ?? $order['order_number'] ?? '');
    $subtotal = (int)($order['subtotalFcfa'] ?? $order['subtotal_fcfa'] ?? 0);
    $discount = (int)($order['discountFcfa'] ?? $order['discount_fcfa'] ?? 0);
    $total = (int)($order['totalFcfa'] ?? $order['total_fcfa'] ?? 0);
    $promoCode = trim((string)($order['promoCode'] ?? $order['promo_code'] ?? ''));
    $paymentStatus = strtolower((string)($order['paymentStatus'] ?? $order['payment_status'] ?? 'pending'));
    $deliveryStatus = strtolower((string)($order['deliveryStatus'] ?? $order['delivery_status'] ?? 'pending'));

    $items = $order['items'] ?? [];
    if (!is_array($items)) {
        $decoded = json_decode((string)($order['items_json'] ?? '[]'), true);
        $items = is_array($decoded) ? $decoded : [];
    }
    $itemsParts = [];
    foreach ($items as $it) {
        if (!is_array($it)) continue;
        $qty = max(1, (int)($it['qty'] ?? 1));
        $name = trim((string)($it['name'] ?? 'Goodie'));
        $var = trim((string)($it['variant'] ?? ''));
        $itemsParts[] = $qty . '× ' . $name . ($var !== '' ? " ({$var})" : '');
    }
    $itemsSummary = !empty($itemsParts) ? implode(', ', $itemsParts) : 'Goodies GDG Lomé';

    $paymentLabel = $paymentStatus === 'paid' ? 'Payé' : ($paymentStatus === 'cancelled' ? 'Annulé' : 'En attente de paiement');
    $deliveryLabel = $deliveryStatus === 'delivered' ? 'Livré / Remis' : 'En attente de livraison / retrait';

    $vars = [
        'prenom' => $firstName,
        'customer_name' => $customerName,
        'customer_email' => $customerEmail,
        'order_number' => $orderNumber,
        'subtotal_fcfa' => number_format($subtotal, 0, ',', ' ') . ' FCFA',
        'discount_fcfa' => number_format($discount, 0, ',', ' ') . ' FCFA',
        'total_fcfa' => number_format($total, 0, ',', ' ') . ' FCFA',
        'promo_code' => $promoCode !== '' ? $promoCode : 'Aucun',
        'items_summary' => $itemsSummary,
        'payment_status_label' => $paymentLabel,
        'delivery_status_label' => $deliveryLabel,
    ];

    $defaultSubjects = [
        'order_reserved' => '[GDG Lomé] Réservation {{order_number}} enregistrée (+ reçu PDF)',
        'order_paid' => '[GDG Lomé] Paiement confirmé — Commande {{order_number}} (+ reçu PDF PAYÉ)',
        'order_delivered' => '[GDG Lomé] Commande {{order_number}} livrée — Merci ! (+ reçu PDF)',
    ];
    $defaultBodies = [
        'order_reserved' => "Bonjour {{prenom}},\n\nVotre réservation {{order_number}} ({{items_summary}}) d'un montant net de {{total_fcfa}} est bien enregistrée. Retrouvez votre reçu PDF en pièce jointe.",
        'order_paid' => "Bonjour {{prenom}},\n\nVotre paiement de {{total_fcfa}} pour la commande {{order_number}} est confirmé. Statut livraison : {{delivery_status_label}}. Votre reçu PDF PAYÉ est en pièce jointe.",
        'order_delivered' => "Bonjour {{prenom}},\n\nVotre commande {{order_number}} a bien été livrée ! Merci pour votre soutien à GDG Lomé. Votre reçu PDF final est en pièce jointe.",
    ];

    $subject = renderTemplate((string)($rule['template_subject'] ?? $defaultSubjects[$ruleKey] ?? 'Commande GDG Lomé'), $vars);
    $body = renderTemplate((string)($rule['template_body'] ?? $defaultBodies[$ruleKey] ?? ''), $vars);
    if (is_file(__DIR__ . '/xai.php')) {
        require_once __DIR__ . '/xai.php';
        if (function_exists('xaiVaryEmailBeforeSend')) {
            $varied = xaiVaryEmailBeforeSend($pdo, $subject, $body, (string)($rule['name'] ?? $ruleKey));
            $subject = (string)($varied['subject'] ?? $subject);
            $body = (string)($varied['body'] ?? $body);
        }
    }
    $ctaLabel = trim((string)($rule['cta_label'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_label'], $vars) : '';
    $ctaUrl = trim((string)($rule['cta_url'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_url'], $vars) : '';

    $badgeColor = $ruleKey === 'order_delivered' ? '#34A853' : ($ruleKey === 'order_paid' ? '#4285F4' : '#F9AB00');
    $badgeText = $ruleKey === 'order_delivered'
        ? 'Boutique GDG Lomé · Livraison confirmée'
        : ($ruleKey === 'order_paid' ? 'Boutique GDG Lomé · Paiement confirmé' : 'Boutique GDG Lomé · Réservation');

    $meta = [
        'N° Commande' => $orderNumber,
        'Articles' => $itemsSummary,
        'Sous-total' => $vars['subtotal_fcfa'],
    ];
    if ($promoCode !== '' && $discount > 0) {
        $meta['Code promo'] = $promoCode . ' (-' . $vars['discount_fcfa'] . ')';
    }
    $meta[$paymentStatus === 'paid' ? 'Montant payé' : 'Net à payer'] = $vars['total_fcfa'];
    $meta['Paiement'] = $paymentLabel;
    $meta['Livraison'] = $deliveryLabel;

    $pdfBytes = generateOrderReceiptPdf($order);
    $attachments = [
        [
            'filename' => 'recu-' . preg_replace('/[^A-Za-z0-9_-]/', '', $orderNumber) . '.pdf',
            'contentType' => 'application/pdf',
            'data' => $pdfBytes,
        ],
    ];

    $sent = sendNotificationEmail($customerEmail, $subject, $body, null, [
        'title' => $subject,
        'badge' => $badgeText,
        'badgeColor' => $badgeColor,
        'meta' => $meta,
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $ctaUrl,
        'ctaColor' => $badgeColor,
    ], $attachments);

    if ($rule && !empty($rule['id'])) {
        try {
            $logStmt = $pdo->prepare(
                'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())'
            );
            $logStmt->execute([
                (int)$rule['id'],
                $orderNumber,
                $customerEmail,
                'email',
                $sent ? 'sent' : 'failed',
                safeSubstr($subject . ' [PDF: ' . strlen($pdfBytes) . ' octets]', 0, 240),
            ]);
        } catch (Throwable $e) {
            // non-blocking log failure
        }
    }

    return $sent;
}

/** Longueur par défaut des mots de passe temporaires générés pour les nouveaux comptes. */
const ADMIN_TEMP_PASSWORD_LENGTH = 16;

/**
 * Génère un mot de passe temporaire fort (cryptographiquement sûr, random_int) :
 * majuscules, minuscules, chiffres et symboles, sans caractères ambigus (0/O, 1/l/I).
 */
function generateStrongAdminPassword(int $length = ADMIN_TEMP_PASSWORD_LENGTH): string {
    $length = max(14, min(32, $length));
    $upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    $lower = 'abcdefghijkmnopqrstuvwxyz';
    $digits = '23456789';
    $symbols = '!@#$%&*+-_=?';
    $all = $upper . $lower . $digits . $symbols;

    $pick = static fn(string $set): string => $set[random_int(0, strlen($set) - 1)];

    $chars = [$pick($upper), $pick($lower), $pick($digits), $pick($symbols)];
    while (count($chars) < $length) {
        $chars[] = $pick($all);
    }
    // Mélange de Fisher-Yates avec random_int.
    for ($i = count($chars) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$chars[$i], $chars[$j]] = [$chars[$j], $chars[$i]];
    }
    return implode('', $chars);
}

/** URL publique de la console d'administration. */
function adminConsoleUrl(): string {
    $url = trim(envVal('ADMIN_CONSOLE_URL', 'https://devfest-admin-nine.vercel.app'));
    return rtrim($url !== '' ? $url : 'https://devfest-admin-nine.vercel.app', '/');
}

/**
 * Construit l'email de bienvenue (HTML + texte brut) envoyé à un compte administrateur créé.
 *
 * @return array{subject:string, html:string, text:string}
 */
function buildAdminWelcomeEmail(string $name, string $email, string $temporaryPassword, ?string $roleLabel = null): array {
    $loginUrl = adminConsoleUrl();
    $firstName = trim($name) !== '' ? explode(' ', trim($name))[0] : '';
    $greeting = $firstName !== '' ? "Bonjour {$firstName}," : 'Bonjour,';
    $subject = 'Votre compte Console GDG Lomé · Administration est prêt';

    $safeGreeting = htmlspecialchars($greeting, ENT_QUOTES, 'UTF-8');
    $safeEmail = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
    $safePwd = htmlspecialchars($temporaryPassword, ENT_QUOTES, 'UTF-8');
    $safeUrl = htmlspecialchars($loginUrl, ENT_QUOTES, 'UTF-8');
    $roleRow = '';
    if ($roleLabel !== null && trim($roleLabel) !== '') {
        $safeRole = htmlspecialchars(trim($roleLabel), ENT_QUOTES, 'UTF-8');
        $roleRow = "<tr>"
            . "<td style='padding:10px 0 0 0;font-size:13px;color:#5F6368;vertical-align:top;width:42%;'>Rôle</td>"
            . "<td style='padding:10px 0 0 0;font-size:14px;font-weight:600;color:#111827;vertical-align:top;'>{$safeRole}</td>"
            . "</tr>";
    }

    $bodyHtml = "<p style='margin:0 0 14px 0;'>{$safeGreeting}</p>"
        . "<p style='margin:0 0 18px 0;'>Votre compte sur la <strong>Console GDG Lomé · Administration</strong> vient d'être créé. "
        . "Vous pouvez dès maintenant vous connecter avec les identifiants ci-dessous.</p>";

    $extraHtml = "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;margin:4px 0 18px 0;background:#F8FAFC;border:1px solid #DFE4ED;border-radius:12px;'>"
        . "<tr><td style='padding:16px 18px;'>"
        . "<div style='font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5F6368;margin:0 0 8px 0;'>Vos identifiants de connexion</div>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;border-collapse:collapse;'>"
        . "<tr>"
        . "<td style='padding:8px 0;border-bottom:1px solid #EEF1F6;font-size:13px;color:#5F6368;vertical-align:top;width:42%;'>Adresse e-mail</td>"
        . "<td style='padding:8px 0;border-bottom:1px solid #EEF1F6;font-size:14px;font-weight:600;color:#111827;vertical-align:top;word-break:break-all;'>{$safeEmail}</td>"
        . "</tr>"
        . "<tr>"
        . "<td style='padding:10px 0 0 0;font-size:13px;color:#5F6368;vertical-align:top;'>Mot de passe temporaire</td>"
        . "<td style='padding:10px 0 0 0;vertical-align:top;'><code style='display:inline-block;font-family:SFMono-Regular,Menlo,Consolas,monospace;font-size:15px;font-weight:700;letter-spacing:0.03em;color:#111827;background:#FFFFFF;border:1px solid #DFE4ED;border-radius:8px;padding:6px 10px;'>{$safePwd}</code></td>"
        . "</tr>"
        . $roleRow
        . "</table>"
        . "</td></tr></table>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;margin:0 0 6px 0;background:#FEF7E0;border:1px solid #F9AB00;border-radius:12px;'>"
        . "<tr><td style='padding:14px 16px;font-size:14px;line-height:1.55;color:#5F4300;'>"
        . "<strong>⚠️ Attention :</strong> ce mot de passe est temporaire. Pour la sécurité de votre compte, "
        . "<strong>modifiez ce mot de passe dès votre première connexion</strong>. La console vous le demandera automatiquement."
        . "</td></tr></table>"
        . "<p style='margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#5F6368;'>Lien de connexion : "
        . "<a href='{$safeUrl}' style='color:#1A73E8;text-decoration:underline;'>{$safeUrl}</a><br />"
        . "Si vous n'attendiez pas cet accès, contactez l'Admin Principal de GDG Lomé.</p>";

    $html = buildGdgEmailHtml([
        'title' => 'Votre compte est prêt',
        'badge' => 'Console GDG Lomé · Administration',
        'badgeColor' => '#1A73E8',
        'bodyHtml' => $bodyHtml,
        'extraHtml' => $extraHtml,
        'ctaLabel' => 'Se connecter à la console',
        'ctaUrl' => $loginUrl,
        'ctaColor' => '#1A73E8',
    ]);

    $text = $greeting . "\n\n"
        . "Votre compte sur la Console GDG Lomé · Administration vient d'être créé.\n"
        . "Vous pouvez dès maintenant vous connecter avec les identifiants ci-dessous.\n\n"
        . "VOS IDENTIFIANTS DE CONNEXION\n"
        . "Adresse e-mail : {$email}\n"
        . "Mot de passe temporaire : {$temporaryPassword}\n"
        . ($roleLabel !== null && trim($roleLabel) !== '' ? "Rôle : " . trim($roleLabel) . "\n" : '')
        . "\n"
        . "⚠️ ATTENTION : ce mot de passe est temporaire. Pour la sécurité de votre compte, "
        . "modifiez ce mot de passe dès votre première connexion. La console vous le demandera automatiquement.\n\n"
        . "Se connecter : {$loginUrl}\n\n"
        . "Si vous n'attendiez pas cet accès, contactez l'Admin Principal de GDG Lomé.\n\n"
        . "--\nGDG Lomé · Google Developer Group Lomé, Togo\n";

    return ['subject' => $subject, 'html' => $html, 'text' => $text];
}

/**
 * Envoie l'email de bienvenue d'un nouveau compte administrateur.
 *
 * @return array{sent:bool, transport:string, error:?string}
 */
function sendAdminWelcomeEmail(string $email, string $name, string $temporaryPassword, ?string $roleLabel = null): array {
    $mail = buildAdminWelcomeEmail($name, $email, $temporaryPassword, $roleLabel);

    $transport = 'native_mail';
    if (trim(envVal('MAIL_CAPTURE_FILE', '')) !== '') {
        $transport = 'capture';
    } elseif (smtpConfigured()) {
        $transport = 'smtp';
    }

    smtpLastError('');
    $sent = false;
    try {
        $sent = sendHtmlEmail($email, $mail['subject'], $mail['html'], null, [], $mail['text']);
    } catch (Throwable $e) {
        $sent = false;
        smtpLastError('exception : ' . substr($e->getMessage(), 0, 160));
    }

    $error = null;
    if (!$sent) {
        $detail = smtpLastError();
        $error = $transport === 'smtp'
            ? "L'envoi SMTP a échoué" . ($detail !== '' ? " ({$detail})" : '') . '.'
            : "Le serveur n'a pas pu envoyer l'email (fonction mail indisponible ou refusée).";
    }

    return ['sent' => (bool)$sent, 'transport' => $transport, 'error' => $error];
}

/**
 * Construit l'e-mail contenant un code OTP à 6 chiffres (connexion 2FA ou réinitialisation du mot de passe).
 *
 * @param 'login_2fa'|'password_reset' $purpose
 * @return array{subject:string, html:string, text:string}
 */
function buildAdminOtpEmail(string $name, string $code, string $purpose, string $ip, string $device, string $when): array {
    $isReset = $purpose === 'password_reset';
    $firstName = trim($name) !== '' ? explode(' ', trim($name))[0] : '';
    $greeting = $firstName !== '' ? "Bonjour {$firstName}," : 'Bonjour,';
    $subject = $isReset
        ? 'Code de réinitialisation de votre mot de passe · Console GDG Lomé'
        : 'Votre code de connexion · Console GDG Lomé';
    $intro = $isReset
        ? "Une demande de réinitialisation du mot de passe a été faite pour votre compte sur la <strong>Console GDG Lomé · Administration</strong>. Saisissez le code ci-dessous, puis choisissez votre nouveau mot de passe."
        : "Une connexion à votre compte sur la <strong>Console GDG Lomé · Administration</strong> vient d'être demandée. Saisissez le code ci-dessous pour terminer la connexion.";
    $introText = $isReset
        ? "Une demande de réinitialisation du mot de passe a été faite pour votre compte sur la Console GDG Lomé · Administration. Saisissez le code ci-dessous, puis choisissez votre nouveau mot de passe."
        : "Une connexion à votre compte sur la Console GDG Lomé · Administration vient d'être demandée. Saisissez le code ci-dessous pour terminer la connexion.";
    $warning = $isReset
        ? "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé. Ne communiquez jamais ce code à qui que ce soit."
        : "Si vous n'êtes pas à l'origine de cette connexion, ne communiquez pas ce code et modifiez votre mot de passe dès que possible, ou contactez l'Admin Principal de GDG Lomé.";

    $safeGreeting = htmlspecialchars($greeting, ENT_QUOTES, 'UTF-8');
    $safeCode = htmlspecialchars($code, ENT_QUOTES, 'UTF-8');
    $spacedCode = implode(' ', str_split($code));
    $safeSpaced = htmlspecialchars($spacedCode, ENT_QUOTES, 'UTF-8');

    $bodyHtml = "<p style='margin:0 0 14px 0;'>{$safeGreeting}</p>"
        . "<p style='margin:0 0 18px 0;'>{$intro}</p>";

    $extraHtml = "<div style='margin:4px 0 18px 0;text-align:center;background:#F8FAFC;border:1px solid #DFE4ED;border-radius:12px;padding:20px 16px;'>"
        . "<div style='font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5F6368;margin:0 0 10px 0;'>Votre code de vérification</div>"
        . "<div style='font-family:SFMono-Regular,Menlo,Consolas,monospace;font-size:36px;line-height:1.2;font-weight:700;letter-spacing:0.22em;color:#111827;'>{$safeSpaced}</div>"
        . "<div style='font-size:13px;color:#5F6368;margin:10px 0 0 0;'>Ce code expire dans <strong>10 minutes</strong> et ne peut être utilisé qu'une seule fois.</div>"
        . "</div>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;margin:0 0 16px 0;background:#FFFFFF;border:1px solid #DFE4ED;border-radius:12px;'>"
        . "<tr><td style='padding:14px 18px;'>"
        . "<div style='font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5F6368;margin:0 0 6px 0;'>Détails de la demande</div>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;border-collapse:collapse;'>"
        . "<tr><td style='padding:6px 0;font-size:13px;color:#5F6368;width:38%;'>Date et heure</td><td style='padding:6px 0;font-size:13px;font-weight:600;color:#111827;'>" . htmlspecialchars($when, ENT_QUOTES, 'UTF-8') . " (heure de Lomé)</td></tr>"
        . "<tr><td style='padding:6px 0;font-size:13px;color:#5F6368;'>Appareil</td><td style='padding:6px 0;font-size:13px;font-weight:600;color:#111827;'>" . htmlspecialchars($device, ENT_QUOTES, 'UTF-8') . "</td></tr>"
        . "<tr><td style='padding:6px 0;font-size:13px;color:#5F6368;'>Adresse IP</td><td style='padding:6px 0;font-size:13px;font-weight:600;color:#111827;'>" . htmlspecialchars($ip, ENT_QUOTES, 'UTF-8') . "</td></tr>"
        . "</table></td></tr></table>"
        . "<table role='presentation' cellpadding='0' cellspacing='0' style='width:100%;margin:0 0 6px 0;background:#FEF7E0;border:1px solid #F9AB00;border-radius:12px;'>"
        . "<tr><td style='padding:14px 16px;font-size:14px;line-height:1.55;color:#5F4300;'>"
        . "<strong>⚠️ Sécurité :</strong> " . htmlspecialchars($warning, ENT_QUOTES, 'UTF-8') . " L'équipe GDG Lomé ne vous demandera jamais ce code."
        . "</td></tr></table>";

    $html = buildGdgEmailHtml([
        'title' => $isReset ? 'Réinitialisation du mot de passe' : 'Vérification de connexion',
        'badge' => 'Console GDG Lomé · Administration',
        'badgeColor' => '#1A73E8',
        'bodyHtml' => $bodyHtml,
        'extraHtml' => $extraHtml,
    ]);

    $text = $greeting . "\n\n"
        . $introText . "\n\n"
        . "VOTRE CODE DE VÉRIFICATION : {$code}\n"
        . "Ce code expire dans 10 minutes et ne peut être utilisé qu'une seule fois.\n\n"
        . "DÉTAILS DE LA DEMANDE\n"
        . "Date et heure : {$when} (heure de Lomé)\n"
        . "Appareil : {$device}\n"
        . "Adresse IP : {$ip}\n\n"
        . "⚠️ SÉCURITÉ : {$warning} L'équipe GDG Lomé ne vous demandera jamais ce code.\n\n"
        . "--\nGDG Lomé · Google Developer Group Lomé, Togo\n";

    return ['subject' => $subject, 'html' => $html, 'text' => $text];
}

/**
 * Envoie un code OTP administrateur par e-mail.
 *
 * @return array{sent:bool, transport:string, error:?string}
 */
function sendAdminOtpEmail(string $email, string $name, string $code, string $purpose): array {
    $mail = buildAdminOtpEmail($name, $code, $purpose, clientIp(), otpDeviceLabel(), otpNowLome());

    $transport = 'native_mail';
    if (trim(envVal('MAIL_CAPTURE_FILE', '')) !== '') {
        $transport = 'capture';
    } elseif (smtpConfigured()) {
        $transport = 'smtp';
    }

    smtpLastError('');
    $sent = false;
    try {
        $sent = sendHtmlEmail($email, $mail['subject'], $mail['html'], null, [], $mail['text']);
    } catch (Throwable $e) {
        $sent = false;
        smtpLastError('exception : ' . substr($e->getMessage(), 0, 160));
    }

    $error = null;
    if (!$sent) {
        $detail = smtpLastError();
        $error = $transport === 'smtp'
            ? "L'envoi SMTP a échoué" . ($detail !== '' ? " ({$detail})" : '') . '.'
            : "Le serveur n'a pas pu envoyer l'email.";
    }
    return ['sent' => (bool)$sent, 'transport' => $transport, 'error' => $error];
}

/**
 * Email automatique envoyé aux personnes de la liste d'attente quand des places s'ouvrent.
 */
function sendWaitlistReopenedEmail(array $event, array $waiter): bool {
    $email = trim((string)($waiter['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $fullName = trim((string)($waiter['full_name'] ?? $waiter['fullName'] ?? 'Participant'));
    $eventTitle = trim((string)($event['title'] ?? 'Événement GDG Lomé'));
    $slug = (string)($event['slug'] ?? $event['id'] ?? '');
    $dateFormatted = formatFrenchEventDate((string)($event['event_date'] ?? $event['date'] ?? ''));
    $venue = trim((string)($event['venue'] ?? 'Lomé, Togo'));
    $posterUrl = resolvePublicAssetUrl((string)($event['image'] ?? $event['coverImage'] ?? ''));
    $eventUrl = publicSiteBaseUrl() . '/agenda/' . rawurlencode($slug);

    $subject = "[GDG Lomé] De nouvelles places viennent de s'ouvrir pour {$eventTitle} !";
    $body = "Bonjour {$fullName},

"
        . "Bonne nouvelle ! De nouvelles places viennent de s'ouvrir pour « {$eventTitle} ».
"
        . "Vous étiez inscrit(e) sur la liste d'attente : réservez vite votre billet avec QR code avant que la capacité maximale soit de nouveau atteinte.

"
        . "À très bientôt avec la communauté GDG Lomé !";

    return sendNotificationEmail($email, $subject, $body, $posterUrl, [
        'title' => $eventTitle,
        'badge' => 'Places disponibles',
        'badgeColor' => '#34A853',
        'meta' => [
            'Événement' => $eventTitle,
            'Date' => $dateFormatted,
            'Lieu' => $venue,
        ],
        'ctaLabel' => "Réserver ma place maintenant",
        'ctaUrl' => $eventUrl,
        'ctaColor' => '#34A853',
    ]);
}

/**
 * Email automatique de bienvenue envoyé au participant dès son check-in sur place.
 */
function sendCheckinWelcomeEmail(array $event, array $registration, int $dayNumber = 1, int $daysCount = 1): bool {
    $email = trim((string)($registration['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $fullName = trim((string)($registration['full_name'] ?? $registration['fullName'] ?? 'Participant'));
    $ticketCode = trim((string)($registration['ticket_code'] ?? $registration['ticketCode'] ?? $registration['id'] ?? ''));
    $eventTitle = trim((string)($event['title'] ?? 'Événement GDG Lomé'));
    $slug = (string)($event['slug'] ?? $event['id'] ?? '');
    $venue = trim((string)($event['venue'] ?? 'Lomé, Togo'));
    $posterUrl = resolvePublicAssetUrl((string)($event['image'] ?? $event['coverImage'] ?? ''));
    $eventUrl = publicSiteBaseUrl() . '/agenda/' . rawurlencode($slug);

    $isMultiDay = $daysCount >= 2;
    $welcomeHeading = $isMultiDay
        ? "Bienvenue au Jour {$dayNumber} de {$eventTitle} !"
        : "Bienvenue à {$eventTitle} !";

    $subject = "[GDG Lomé] {$welcomeHeading}";
    $body = "Bonjour {$fullName},

"
        . "{$welcomeHeading}

"
        . "Votre arrivée a bien été enregistrée par l'équipe d'accueil GDG Lomé.
"
        . ($isMultiDay
            ? "Profitez pleinement de cette journée #{$dayNumber} : sessions, rencontres et partage avec toute la communauté.

"
            : "Profitez pleinement de l'événement : conférences, échanges et networking avec la communauté tech de Lomé.

")
        . "Excellente journée avec GDG Lomé !";

    $meta = [
        'Participant' => $fullName,
        'Événement' => $eventTitle,
        'Lieu' => $venue,
    ];
    if ($isMultiDay) {
        $meta['Journée'] = "Jour {$dayNumber} / {$daysCount}";
    }
    if ($ticketCode !== '') {
        $meta['Ticket'] = $ticketCode;
    }

    return sendNotificationEmail($email, $subject, $body, $posterUrl, [
        'title' => $welcomeHeading,
        'badge' => $isMultiDay ? "Check-in Jour {$dayNumber} validé" : 'Check-in validé',
        'badgeColor' => '#34A853',
        'meta' => $meta,
        'ctaLabel' => "Voir le programme de l'événement",
        'ctaUrl' => $eventUrl,
        'ctaColor' => '#4285F4',
    ]);
}

/**
 * Destinataires de l'annonce de restitution d'un objet : tous les inscrits aux événements
 * et tous les abonnés newsletter actifs, dédoublonnés par adresse e-mail.
 * Une personne désabonnée de la newsletter (active = 0) n'est jamais relancée,
 * même si elle figure parmi les inscriptions.
 *
 * @return array<int, array{email: string, subscriber: ?array}>
 */
function collectLostFoundReturnedAnnouncementRecipients(PDO $pdo): array {
    $subscriberByEmail = [];
    $unsubscribed = [];
    try {
        foreach ($pdo->query('SELECT * FROM newsletter_subscribers')->fetchAll() as $sub) {
            $em = strtolower(trim((string)($sub['email'] ?? '')));
            if ($em === '' || !filter_var($em, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $isActive = !array_key_exists('active', $sub) || (int)$sub['active'] === 1;
            if ($isActive) {
                $subscriberByEmail[$em] = $sub;
            } else {
                $unsubscribed[$em] = true;
            }
        }
    } catch (Throwable $e) {
        // table absente : on continue avec les inscriptions
    }

    $emails = [];
    foreach ($subscriberByEmail as $em => $sub) {
        $emails[$em] = true;
    }
    try {
        // Inscriptions confirmées uniquement (ni en attente, ni refusées).
        $regSql = 'SELECT email FROM event_registrations';
        try {
            $regCols = [];
            foreach ($pdo->query('SHOW COLUMNS FROM event_registrations')->fetchAll() as $c) {
                $regCols[strtolower((string)($c['Field'] ?? ''))] = true;
            }
            if (isset($regCols['status'])) {
                $regSql .= " WHERE status IS NULL OR status IN ('approved', 'confirmed')";
            }
        } catch (Throwable $e) {
            // table absente
        }
        foreach ($pdo->query($regSql)->fetchAll() as $row) {
            $em = strtolower(trim((string)($row['email'] ?? '')));
            if ($em === '' || !filter_var($em, FILTER_VALIDATE_EMAIL) || isset($unsubscribed[$em])) {
                continue;
            }
            $emails[$em] = true;
        }
    } catch (Throwable $e) {
        // table absente
    }

    $recipients = [];
    foreach (array_keys($emails) as $em) {
        $recipients[] = [
            'email' => (string)$em,
            'subscriber' => $subscriberByEmail[$em] ?? null,
        ];
    }
    return $recipients;
}

/**
 * Contenu (sans aucune photo ni donnée personnelle) de l'e-mail « objet restitué ».
 */
function buildLostFoundReturnedAnnouncement(array $item): array {
    $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
    $eventTitle = trim((string)($item['eventTitle'] ?? $item['event_title'] ?? ''));
    $locationHint = trim((string)($item['locationHint'] ?? $item['location_hint'] ?? ''));

    $subject = "Bonne nouvelle — « {$itemTitle} » a été restitué à son propriétaire !";
    $where = $eventTitle !== '' ? "retrouvé lors de {$eventTitle}" : 'retrouvé lors d\'un de nos événements';
    if ($locationHint !== '') {
        $where .= " ({$locationHint})";
    }

    $body = "Bonjour,\n\n"
        . "Bonne nouvelle : l'objet « {$itemTitle} », {$where}, a bien été restitué à son propriétaire.\n\n"
        . "Merci à toute la communauté GDG Lomé pour sa vigilance et sa solidarité. C'est grâce à vous que les objets égarés retrouvent leur chemin.\n\n"
        . "Par mesure de confidentialité, les photos et les détails de cet objet ne sont plus consultables publiquement.\n\n"
        . "À très bientôt lors de nos prochains événements,\nL'équipe GDG Lomé";

    $meta = ['Objet' => $itemTitle];
    if ($eventTitle !== '') {
        $meta['Événement'] = $eventTitle;
    }
    $meta['Statut'] = 'Restitué à son propriétaire';

    return [
        'subject' => $subject,
        'body' => $body,
        'title' => 'Objet restitué à son propriétaire',
        'badge' => 'Bonne nouvelle · GDG Lomé',
        'badgeColor' => '#34A853',
        'meta' => $meta,
        'ctaLabel' => 'Voir les objets perdus & trouvés',
        'ctaUrl' => publicSiteBaseUrl() . '/objets-perdus',
    ];
}

/**
 * Envoie l'annonce de restitution à toute la communauté (inscrits + abonnés actifs).
 * La bannière GDG Lomé par défaut est utilisée : aucune photo de l'objet n'est jointe.
 */
function ensureLostFoundReturnedAnnouncementLog(PDO $pdo): void {
    try {
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS lost_found_returned_announcements (
                item_id INT UNSIGNED NOT NULL,
                email VARCHAR(190) NOT NULL,
                sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (item_id, email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
    } catch (Throwable $e) {
        // non-blocking
    }
}

/** Adresses ayant déjà reçu l'annonce de restitution de cet objet. */
function lostFoundReturnedAnnouncementAlreadySent(PDO $pdo, int $itemId): array {
    $done = [];
    try {
        $stmt = $pdo->prepare('SELECT email FROM lost_found_returned_announcements WHERE item_id = ?');
        $stmt->execute([$itemId]);
        foreach ($stmt->fetchAll() as $r) {
            $done[strtolower(trim((string)$r['email']))] = true;
        }
    } catch (Throwable $e) {
        // table absente
    }
    return $done;
}

/**
 * Envoie l'annonce. Chaque envoi réussi est journalisé : une nouvelle tentative
 * (après un échec partiel) ne renvoie jamais l'e-mail à quelqu'un qui l'a déjà reçu.
 * Retourne aussi 'remaining' : destinataires encore non servis après cette tentative.
 */
function sendLostFoundReturnedAnnouncement(PDO $pdo, array $item): array {
    $all = collectLostFoundReturnedAnnouncementRecipients($pdo);
    $itemIdForLog = isset($item['id']) ? (int)$item['id'] : 0;
    ensureLostFoundReturnedAnnouncementLog($pdo);
    $already = $itemIdForLog > 0 ? lostFoundReturnedAnnouncementAlreadySent($pdo, $itemIdForLog) : [];
    $recipients = [];
    foreach ($all as $rec) {
        if (!isset($already[$rec['email']])) {
            $recipients[] = $rec;
        }
    }
    $alreadyCount = count($all) - count($recipients);
    $content = buildLostFoundReturnedAnnouncement($item);
    $sent = 0;
    $failed = 0;

    if (!empty($recipients)) {
        @set_time_limit(0);
    }
    foreach ($recipients as $rec) {
        $unsubUrl = '';
        if (is_array($rec['subscriber'])) {
            try {
                $token = ensureSubscriberUnsubscribeToken($pdo, $rec['subscriber']);
                $unsubUrl = buildUnsubscribeUrl($token);
            } catch (Throwable $e) {
                $unsubUrl = '';
            }
        }
        $ok = sendNotificationEmail($rec['email'], $content['subject'], $content['body'], null, [
            'title' => $content['title'],
            'badge' => $content['badge'],
            'badgeColor' => $content['badgeColor'],
            'meta' => $content['meta'],
            'ctaLabel' => $content['ctaLabel'],
            'ctaUrl' => $content['ctaUrl'],
            'ctaColor' => '#4285F4',
            'unsubscribeUrl' => $unsubUrl,
        ]);
        if ($ok) {
            $sent++;
            if ($itemIdForLog > 0) {
                try {
                    $ins = $pdo->prepare('INSERT IGNORE INTO lost_found_returned_announcements (item_id, email, sent_at) VALUES (?, ?, NOW())');
                    $ins->execute([$itemIdForLog, $rec['email']]);
                } catch (Throwable $e) {
                    // non-blocking
                }
            }
        } else {
            $failed++;
        }
    }

    try {
        $eventSlug = trim((string)($item['eventSlug'] ?? $item['event_slug'] ?? ''));
        $itemTitle = trim((string)($item['itemTitle'] ?? $item['item_title'] ?? 'Objet'));
        $log = $pdo->prepare(
            'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
             VALUES (0, ?, ?, ?, ?, ?, NOW())'
        );
        $log->execute([
            $eventSlug !== '' ? $eventSlug : 'objets-perdus',
            'community (' . count($recipients) . ')',
            'email',
            ($failed > 0 && $sent === 0) ? 'failed' : 'sent',
            safeSubstr("Annonce restitution '{$itemTitle}' : {$sent}/" . count($recipients) . " envoyé(s)", 0, 240),
        ]);
    } catch (Throwable $e) {
        // non-blocking
    }

    return [
        'total' => count($all),
        'sent' => $sent,
        'failed' => $failed,
        'alreadySent' => $alreadyCount,
        'remaining' => $failed,
    ];
}
