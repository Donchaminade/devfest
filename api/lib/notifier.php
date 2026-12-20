<?php
declare(strict_types=1);

function safeStrlen(string $s): int {
    return function_exists('mb_strlen') ? safeStrlen($s, 'UTF-8') : strlen($s);
}

function safeSubstr(string $s, int $start, int $len): string {
    return function_exists('mb_substr') ? safeSubstr($s, $start, $len, 'UTF-8') : substr($s, $start, $len);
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

    $ctaBlock = '';
    $ctaLabel = trim((string)($opts['ctaLabel'] ?? ''));
    $ctaUrl = trim((string)($opts['ctaUrl'] ?? ''));
    if ($ctaLabel !== '' && $ctaUrl !== '') {
        $safeCtaLabel = htmlspecialchars($ctaLabel, ENT_QUOTES, 'UTF-8');
        $safeCtaUrl = htmlspecialchars($ctaUrl, ENT_QUOTES, 'UTF-8');
        $ctaBg = htmlspecialchars((string)($opts['ctaColor'] ?? '#4285F4'), ENT_QUOTES, 'UTF-8');
        $ctaBlock = "<div style='margin:24px 0 8px 0;'>"
            . "<a href='{$safeCtaUrl}' target='_blank' rel='noopener noreferrer' "
            . "style='display:inline-block;background:{$ctaBg};color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:10px;'>"
            . "{$safeCtaLabel}"
            . "</a>"
            . "</div>";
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
        . $ctaBlock
        . "</div>"
        . "<div style='padding:16px 24px;background:#F9FAFB;border-top:1px solid #E5E7EB;font-size:12px;line-height:1.5;color:#6B7280;'>"
        . "GDG Lomé · Google Developer Group Lomé, Togo"
        . $unsubscribeBlock
        . "</div>"
        . "</div>"
        . "</body></html>";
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
