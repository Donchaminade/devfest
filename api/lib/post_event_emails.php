<?php
declare(strict_types=1);

/**
 * Emails post-événement en 3 temps (GDG Lomé).
 *
 * - Vague 1 · J+0 : « Merci d'être venu » + lien personnel vers le formulaire de feedback (+ photos).
 * - Vague 2 · J+1 : relance douce du feedback, uniquement pour ceux qui n'ont pas encore répondu.
 * - Vague 3 · J+2 : dernier appel feedback (+ ressources / prochain événement), uniquement pour les non-répondants.
 *
 * Un participant est considéré comme répondant dès qu'il clique sur son lien personnel de feedback
 * (GET /events/{id}/feedback-click?token=...) ou qu'un admin le marque « Feedback complété ».
 * Il est alors automatiquement exclu des relances J+1 et J+2.
 *
 * Chaque vague n'est envoyée qu'une seule fois par participant (UNIQUE event_id + registration_email + wave_day).
 * Toutes les migrations sont idempotentes : aucun SQL manuel n'est requis sur Hostinger.
 */

const POST_EVENT_WAVES = [0, 1, 2];
/** Fenêtre de rattrapage (en jours) si le cron n'a pas tourné le jour prévu. */
const POST_EVENT_CATCHUP_DAYS = 3;

function ensurePostEventEmailsReady(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS post_event_email_settings (
          scope_key VARCHAR(80) NOT NULL PRIMARY KEY,
          event_id VARCHAR(80) NULL,
          enabled TINYINT(1) NULL,
          waves_json LONGTEXT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_post_event_settings_event (event_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS event_feedback_completions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          event_id VARCHAR(80) NOT NULL,
          registration_email VARCHAR(220) NOT NULL,
          registration_id VARCHAR(80) NULL,
          source VARCHAR(32) NOT NULL DEFAULT 'link_click',
          completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_feedback_event_email (event_id, registration_email),
          INDEX idx_feedback_event (event_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS post_event_email_logs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          event_id VARCHAR(80) NOT NULL,
          registration_email VARCHAR(220) NOT NULL,
          wave_day TINYINT NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          subject VARCHAR(255) NOT NULL DEFAULT '',
          trigger_mode VARCHAR(20) NOT NULL DEFAULT 'cron',
          sent_at DATETIME NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_post_event_wave (event_id, registration_email, wave_day),
          INDEX idx_post_event_logs_event (event_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $pdo->prepare("INSERT IGNORE INTO post_event_email_settings (scope_key, event_id, enabled, waves_json) VALUES ('global', NULL, 1, ?)")
        ->execute([json_encode(postEventDefaultWaves(), JSON_UNESCAPED_UNICODE)]);
}

function postEventDefaultWaves(): array {
    return [
        '0' => [
            'enabled' => true,
            'subject' => "Merci d'être venu à {{event_title}} ! Votre avis compte",
            'body' => "Merci d'avoir participé à {{event_title}} le {{event_date}}.\n\nPour nous aider à améliorer les prochains événements GDG Lomé, prenez 2 minutes pour répondre à notre court formulaire de feedback. Votre retour est précieux pour toute l'équipe.\n\nÀ très bientôt,\nL'équipe GDG Lomé",
            'feedbackUrl' => '',
            'resourcesUrl' => '',
            'ctaLabel' => 'Donner mon avis (2 min)',
            'resourcesLabel' => 'Voir les photos',
        ],
        '1' => [
            'enabled' => true,
            'subject' => 'Petit rappel : votre avis sur {{event_title}}',
            'body' => "Nous ne voulions pas vous déranger, mais nous n'avons pas encore reçu votre retour sur {{event_title}}.\n\nSi ce n'est pas déjà fait, votre avis nous aiderait beaucoup à préparer la suite. Cela ne prend que 2 minutes.\n\nMerci encore pour votre participation,\nL'équipe GDG Lomé",
            'feedbackUrl' => '',
            'resourcesUrl' => '',
            'ctaLabel' => 'Répondre au feedback',
            'resourcesLabel' => 'Voir les photos',
        ],
        '2' => [
            'enabled' => true,
            'subject' => 'Dernier appel : partagez votre avis sur {{event_title}}',
            'body' => "C'est notre dernier rappel : le formulaire de feedback de {{event_title}} reste ouvert encore quelques jours.\n\nVous y trouverez également les ressources et photos de l'événement, ainsi que les informations sur nos prochains rendez-vous GDG Lomé.\n\nMerci et à très bientôt,\nL'équipe GDG Lomé",
            'feedbackUrl' => '',
            'resourcesUrl' => '',
            'ctaLabel' => 'Donner mon avis',
            'resourcesLabel' => 'Ressources & prochain événement',
        ],
    ];
}

function postEventWaveLabels(): array {
    return [
        0 => 'J+0 · Merci & Feedback',
        1 => 'J+1 · Relance non-répondants',
        2 => 'J+2 · Dernier rappel non-répondants',
    ];
}

function postEventCleanUrl($value): string {
    $url = trim((string)$value);
    if ($url === '') return '';
    if (!preg_match('#^https?://#i', $url)) return '';
    return safeSubstr($url, 0, 500);
}

/** Normalise une configuration de vagues (fusion avec les valeurs par défaut). */
function postEventNormalizeWaves($raw, ?array $base = null): array {
    $defaults = postEventDefaultWaves();
    $base = $base ?? $defaults;
    if (is_string($raw)) {
        $decoded = json_decode($raw, true);
        $raw = is_array($decoded) ? $decoded : [];
    }
    if (!is_array($raw)) $raw = [];
    $out = [];
    foreach (POST_EVENT_WAVES as $w) {
        $k = (string)$w;
        $src = is_array($raw[$k] ?? null) ? $raw[$k] : (is_array($raw[$w] ?? null) ? $raw[$w] : []);
        $b = $base[$k] ?? $defaults[$k];
        $wave = $b;
        if (array_key_exists('enabled', $src)) {
            $wave['enabled'] = filter_var($src['enabled'], FILTER_VALIDATE_BOOLEAN);
        }
        foreach (['subject', 'body', 'ctaLabel', 'resourcesLabel'] as $field) {
            if (array_key_exists($field, $src) && trim((string)$src[$field]) !== '') {
                $wave[$field] = safeSubstr(trim((string)$src[$field]), 0, $field === 'body' ? 4000 : 255);
            }
        }
        foreach (['feedbackUrl', 'resourcesUrl'] as $field) {
            if (array_key_exists($field, $src)) {
                $wave[$field] = postEventCleanUrl($src[$field]);
            }
        }
        $out[$k] = $wave;
    }
    return $out;
}

function postEventLoadScope(PDO $pdo, string $scopeKey): ?array {
    $stmt = $pdo->prepare('SELECT * FROM post_event_email_settings WHERE scope_key = ? LIMIT 1');
    $stmt->execute([$scopeKey]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function postEventGlobalConfig(PDO $pdo): array {
    ensurePostEventEmailsReady($pdo);
    $row = postEventLoadScope($pdo, 'global');
    return [
        'enabled' => $row ? (bool)(int)($row['enabled'] ?? 1) : true,
        'waves' => postEventNormalizeWaves($row['waves_json'] ?? null),
    ];
}

function postEventFindEvent(PDO $pdo, string $idOrSlug): ?array {
    $stmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
    $stmt->execute([$idOrSlug, $idOrSlug]);
    $row = $stmt->fetch();
    return $row ?: null;
}

/** Configuration effective d'un événement (surcharge événement > défauts globaux). */
function postEventEffectiveConfig(PDO $pdo, array $event): array {
    $global = postEventGlobalConfig($pdo);
    $row = postEventLoadScope($pdo, (string)$event['id']);
    $hasOverride = $row !== null;
    $enabled = $global['enabled'];
    $waves = $global['waves'];
    if ($hasOverride) {
        if ($row['enabled'] !== null) {
            $enabled = $enabled && (bool)(int)$row['enabled'];
        }
        if (!empty($row['waves_json'])) {
            $waves = postEventNormalizeWaves($row['waves_json'], $global['waves']);
        }
    }
    return [
        'enabled' => $enabled,
        'globalEnabled' => $global['enabled'],
        'hasOverride' => $hasOverride,
        'overrideEnabled' => $hasOverride && $row['enabled'] !== null ? (bool)(int)$row['enabled'] : null,
        'waves' => $waves,
    ];
}

function postEventSaveConfig(PDO $pdo, string $scopeKey, ?string $eventId, array $body): void {
    ensurePostEventEmailsReady($pdo);
    $current = postEventLoadScope($pdo, $scopeKey);
    $enabled = $current ? $current['enabled'] : ($scopeKey === 'global' ? 1 : null);
    if (array_key_exists('enabled', $body)) {
        $enabled = $body['enabled'] === null ? null : (filter_var($body['enabled'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0);
    }
    $wavesJson = $current['waves_json'] ?? null;
    if (array_key_exists('waves', $body) && is_array($body['waves'])) {
        $existing = $wavesJson ? (json_decode((string)$wavesJson, true) ?: []) : [];
        foreach (POST_EVENT_WAVES as $w) {
            $k = (string)$w;
            $incoming = $body['waves'][$k] ?? $body['waves'][$w] ?? null;
            if (!is_array($incoming)) continue;
            $merged = is_array($existing[$k] ?? null) ? $existing[$k] : [];
            foreach (['enabled', 'subject', 'body', 'feedbackUrl', 'resourcesUrl', 'ctaLabel', 'resourcesLabel'] as $f) {
                if (array_key_exists($f, $incoming)) $merged[$f] = $incoming[$f];
            }
            $existing[$k] = $merged;
        }
        $wavesJson = json_encode($existing, JSON_UNESCAPED_UNICODE);
    }
    $pdo->prepare(
        'INSERT INTO post_event_email_settings (scope_key, event_id, enabled, waves_json) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), waves_json = VALUES(waves_json)'
    )->execute([$scopeKey, $eventId, $enabled, $wavesJson]);
}

function postEventEndDate(array $event): DateTimeImmutable {
    $start = new DateTimeImmutable(substr((string)$event['event_date'], 0, 10));
    $endRaw = trim((string)($event['end_date'] ?? ''));
    if ($endRaw !== '' && $endRaw !== '0000-00-00') {
        $end = new DateTimeImmutable(substr($endRaw, 0, 10));
        if ($end >= $start) return $end;
    }
    $days = max(1, (int)($event['days_count'] ?? 1));
    return $start->modify('+' . ($days - 1) . ' days');
}

function postEventDaysAfter(array $event, DateTimeImmutable $today): int {
    $end = postEventEndDate($event);
    return (int)$end->diff($today)->format('%r%a');
}

/** Participants éligibles : inscriptions approuvées, dédupliquées par email. */
function postEventParticipants(PDO $pdo, array $event): array {
    $ids = array_values(array_unique([(string)$event['id'], (string)$event['slug']]));
    $place = implode(',', array_fill(0, count($ids), '?'));
    try {
        $stmt = $pdo->prepare(
            "SELECT id, full_name, email, status FROM event_registrations
             WHERE event_id IN ({$place}) AND (status IS NULL OR status = 'approved') ORDER BY created_at ASC"
        );
        $stmt->execute($ids);
        $rows = $stmt->fetchAll();
    } catch (Throwable $e) {
        $stmt = $pdo->prepare("SELECT id, full_name, email FROM event_registrations WHERE event_id IN ({$place})");
        $stmt->execute($ids);
        $rows = $stmt->fetchAll();
    }
    $seen = [];
    $out = [];
    foreach ($rows as $r) {
        $email = strtolower(trim((string)($r['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || isset($seen[$email])) continue;
        $seen[$email] = true;
        $out[] = [
            'id' => (string)$r['id'],
            'name' => trim((string)($r['full_name'] ?? '')) ?: 'Participant',
            'email' => $email,
        ];
    }
    return $out;
}

function postEventCompletedEmails(PDO $pdo, string $eventId): array {
    $stmt = $pdo->prepare('SELECT registration_email, source, completed_at FROM event_feedback_completions WHERE event_id = ?');
    $stmt->execute([$eventId]);
    $map = [];
    foreach ($stmt->fetchAll() as $r) {
        $map[strtolower(trim((string)$r['registration_email']))] = [
            'source' => (string)$r['source'],
            'completedAt' => (string)$r['completed_at'],
        ];
    }
    return $map;
}

function postEventMarkCompleted(PDO $pdo, string $eventId, string $email, string $source = 'admin', ?string $registrationId = null): bool {
    ensurePostEventEmailsReady($pdo);
    $email = strtolower(trim($email));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) return false;
    $pdo->prepare(
        'INSERT IGNORE INTO event_feedback_completions (event_id, registration_email, registration_id, source, completed_at)
         VALUES (?, ?, ?, ?, NOW())'
    )->execute([$eventId, $email, $registrationId, safeSubstr($source, 0, 32)]);
    return true;
}

function postEventUnmarkCompleted(PDO $pdo, string $eventId, string $email): void {
    ensurePostEventEmailsReady($pdo);
    $pdo->prepare('DELETE FROM event_feedback_completions WHERE event_id = ? AND registration_email = ?')
        ->execute([$eventId, strtolower(trim($email))]);
}

function postEventFeedbackToken(string $eventId, string $email): string {
    $email = strtolower(trim($email));
    $enc = rtrim(strtr(base64_encode($email), '+/', '-_'), '=');
    $sig = substr(hash_hmac('sha256', 'post-event-feedback|' . $eventId . '|' . $email, envVal('JWT_SECRET', 'dev-only-change-me')), 0, 32);
    return $enc . '.' . $sig;
}

function postEventVerifyFeedbackToken(string $eventId, string $token): ?string {
    $parts = explode('.', trim($token), 2);
    if (count($parts) !== 2) return null;
    $b64 = strtr($parts[0], '-_', '+/');
    $email = base64_decode($b64 . str_repeat('=', (4 - strlen($b64) % 4) % 4), true);
    if ($email === false) return null;
    $email = strtolower(trim($email));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) return null;
    $expected = postEventFeedbackToken($eventId, $email);
    return hash_equals($expected, trim($token)) ? $email : null;
}

function postEventTrackedFeedbackUrl(string $eventId, string $email, ?int $waveDay = null): string {
    $url = apiPublicBaseUrl() . '/events/' . rawurlencode($eventId) . '/feedback-click?token=' . rawurlencode(postEventFeedbackToken($eventId, $email));
    if ($waveDay !== null && in_array($waveDay, POST_EVENT_WAVES, true)) {
        $url .= '&wave=' . $waveDay;
    }
    return $url;
}

function postEventFirstName(string $name): string {
    $parts = preg_split('/\s+/', trim($name)) ?: [];
    return $parts[0] ?? $name;
}

function postEventRender(string $tpl, array $vars): string {
    return renderTemplate($tpl, $vars);
}

/** Construit l'email d'une vague pour un participant. */
function postEventBuildEmail(array $event, array $wave, int $waveDay, array $participant, ?string $feedbackHref): array {
    $vars = [
        'prenom' => postEventFirstName($participant['name']),
        'nom' => $participant['name'],
        'event_title' => (string)$event['title'],
        'event_date' => formatFrenchEventDate((string)$event['event_date']),
        'event_location' => (string)($event['venue'] ?? ''),
        'venue' => (string)($event['venue'] ?? ''),
    ];
    $subject = postEventRender((string)$wave['subject'], $vars);
    $body = 'Bonjour ' . $vars['prenom'] . ",\n\n" . postEventRender((string)$wave['body'], $vars);
    $labels = postEventWaveLabels();
    $colors = [0 => '#34A853', 1 => '#4285F4', 2 => '#EA4335'];
    $poster = resolvePublicAssetUrl(trim((string)($event['image'] ?? '')) !== '' ? (string)$event['image'] : null);

    $ctaUrl = '';
    if ($feedbackHref !== null && $feedbackHref !== '') {
        $ctaUrl = $feedbackHref;
    }
    $opts = [
        'title' => (string)$event['title'],
        'badge' => 'GDG Lomé · ' . ($labels[$waveDay] ?? ('J+' . $waveDay)),
        'badgeColor' => $colors[$waveDay] ?? '#4285F4',
        'meta' => [
            'Date' => formatFrenchEventDate((string)$event['event_date']),
            'Lieu' => (string)($event['venue'] ?? ''),
        ],
        'ctaLabel' => $ctaUrl !== '' ? (string)($wave['ctaLabel'] ?? 'Donner mon avis') : '',
        'ctaUrl' => $ctaUrl,
        'ctaColor' => '#4285F4',
        'secondaryCtaLabel' => trim((string)($wave['resourcesUrl'] ?? '')) !== '' ? (string)($wave['resourcesLabel'] ?? 'Voir les photos') : '',
        'secondaryCtaUrl' => trim((string)($wave['resourcesUrl'] ?? '')),
        'secondaryCtaColor' => '#34A853',
    ];
    return ['subject' => $subject, 'body' => $body, 'poster' => $poster, 'opts' => $opts];
}

function postEventSendWaveEmail(array $event, array $wave, int $waveDay, array $participant): bool {
    // Lien personnel toujours suivi : le clic enregistre la réponse même si le formulaire est configuré sur une autre vague.
    $href = postEventTrackedFeedbackUrl((string)$event['id'], $participant['email'], $waveDay);
    $mail = postEventBuildEmail($event, $wave, $waveDay, $participant, $href);
    return sendNotificationEmail($participant['email'], $mail['subject'], $mail['body'], $mail['poster'], $mail['opts']);
}

/**
 * Exécute les vagues post-événement.
 * Options : eventId, wave (0|1|2), dryRun (bool), force (bool, ignore la fenêtre de dates), today (Y-m-d), trigger.
 */
function runPostEventWaveEmails(PDO $pdo, array $options = []): array {
    ensurePostEventEmailsReady($pdo);
    $todayStr = trim((string)($options['today'] ?? ''));
    $today = preg_match('/^\d{4}-\d{2}-\d{2}$/', $todayStr) ? new DateTimeImmutable($todayStr) : new DateTimeImmutable('today');
    $dryRun = !empty($options['dryRun']);
    $force = !empty($options['force']);
    $onlyWave = isset($options['wave']) && $options['wave'] !== '' && $options['wave'] !== null ? (int)$options['wave'] : null;
    $trigger = (string)($options['trigger'] ?? 'cron');
    $eventFilter = trim((string)($options['eventId'] ?? ''));

    if ($eventFilter !== '') {
        $one = postEventFindEvent($pdo, $eventFilter);
        $events = $one ? [$one] : [];
    } else {
        $events = $pdo->query(
            "SELECT * FROM events WHERE event_date <= CURDATE() AND event_date >= DATE_SUB(CURDATE(), INTERVAL 60 DAY)"
        )->fetchAll();
    }

    $results = [];
    foreach ($events as $event) {
        $eventId = (string)$event['id'];
        $daysAfter = postEventDaysAfter($event, $today);
        if ($daysAfter < 0) {
            if ($eventFilter !== '') {
                $results[] = ['eventId' => $eventId, 'event' => $event['title'], 'daysAfter' => $daysAfter, 'status' => 'not_ended', 'waves' => []];
            }
            continue;
        }
        if (!$force && $daysAfter > 2 + POST_EVENT_CATCHUP_DAYS) {
            continue;
        }
        $config = postEventEffectiveConfig($pdo, $event);
        if (!$config['enabled']) {
            if ($eventFilter !== '') {
                $results[] = ['eventId' => $eventId, 'event' => $event['title'], 'daysAfter' => $daysAfter, 'status' => 'disabled', 'waves' => []];
            }
            continue;
        }

        $participants = postEventParticipants($pdo, $event);
        $completed = postEventCompletedEmails($pdo, $eventId);
        // Au plus une vague par participant et par exécution (évite d'empiler J+0 et J+1 le même jour après un rattrapage).
        $servedThisRun = [];
        $eventRes = [
            'eventId' => $eventId,
            'event' => (string)$event['title'],
            'daysAfter' => $daysAfter,
            'status' => 'ok',
            'participants' => count($participants),
            'dryRun' => $dryRun,
            'waves' => [],
        ];

        foreach (POST_EVENT_WAVES as $w) {
            if ($onlyWave !== null && $onlyWave !== $w) continue;
            $wave = $config['waves'][(string)$w];
            if (empty($wave['enabled'])) continue;
            if (!$force && !($daysAfter >= $w && $daysAfter <= $w + POST_EVENT_CATCHUP_DAYS)) continue;
            if ($force && $onlyWave === null && $daysAfter < $w) continue;

            $sent = 0; $skippedDup = 0; $excluded = 0; $failed = 0;
            $recipients = [];
            foreach ($participants as $p) {
                if ($w >= 1 && isset($completed[$p['email']])) {
                    $excluded++;
                    continue;
                }
                if (isset($servedThisRun[$p['email']])) {
                    continue;
                }
                $dup = $pdo->prepare("SELECT status, created_at FROM post_event_email_logs WHERE event_id = ? AND registration_email = ? AND wave_day = ? LIMIT 1");
                $dup->execute([$eventId, $p['email'], $w]);
                $existing = $dup->fetch();
                if ($existing && ($existing['status'] === 'sent' || ($existing['status'] === 'pending' && strtotime((string)$existing['created_at']) > time() - 900))) {
                    $skippedDup++;
                    continue;
                }
                if ($dryRun) {
                    $recipients[] = $p['email'];
                    $servedThisRun[$p['email']] = true;
                    $sent++;
                    continue;
                }
                if ($existing) {
                    // Échec précédent ou réservation expirée : on retente.
                    $claim = $pdo->prepare("UPDATE post_event_email_logs SET status = 'pending', created_at = NOW(), trigger_mode = ? WHERE event_id = ? AND registration_email = ? AND wave_day = ? AND (status = 'failed' OR (status = 'pending' AND created_at < DATE_SUB(NOW(), INTERVAL 15 MINUTE)))");
                    $claim->execute([$trigger, $eventId, $p['email'], $w]);
                    if ($claim->rowCount() === 0) { $skippedDup++; continue; }
                } else {
                    try {
                        $pdo->prepare("INSERT INTO post_event_email_logs (event_id, registration_email, wave_day, status, trigger_mode) VALUES (?, ?, ?, 'pending', ?)")
                            ->execute([$eventId, $p['email'], $w, $trigger]);
                    } catch (Throwable $e) {
                        // Violation d'unicité : un autre processus a déjà pris ce destinataire.
                        $skippedDup++;
                        continue;
                    }
                }
                $ok = false;
                try {
                    $ok = postEventSendWaveEmail($event, $wave, $w, $p);
                } catch (Throwable $e) {
                    error_log('[gdg-lome-post-event] send error: ' . $e->getMessage());
                }
                $pdo->prepare('UPDATE post_event_email_logs SET status = ?, subject = ?, sent_at = IF(? = 1, NOW(), NULL) WHERE event_id = ? AND registration_email = ? AND wave_day = ?')
                    ->execute([$ok ? 'sent' : 'failed', safeSubstr((string)$wave['subject'], 0, 250), $ok ? 1 : 0, $eventId, $p['email'], $w]);
                $servedThisRun[$p['email']] = true;
                if ($ok) { $sent++; $recipients[] = $p['email']; } else { $failed++; }
            }
            $eventRes['waves'][] = [
                'wave' => $w,
                'label' => postEventWaveLabels()[$w],
                'sent' => $sent,
                'alreadySent' => $skippedDup,
                'excludedResponded' => $excluded,
                'failed' => $failed,
                'recipients' => $recipients,
            ];
        }
        $results[] = $eventRes;
    }
    return $results;
}

function postEventStatsForEvent(PDO $pdo, array $event): array {
    $eventId = (string)$event['id'];
    $participants = postEventParticipants($pdo, $event);
    $completed = postEventCompletedEmails($pdo, $eventId);
    $sentByWave = ['0' => 0, '1' => 0, '2' => 0];
    $stmt = $pdo->prepare("SELECT wave_day, COUNT(*) AS c FROM post_event_email_logs WHERE event_id = ? AND status = 'sent' GROUP BY wave_day");
    $stmt->execute([$eventId]);
    foreach ($stmt->fetchAll() as $r) {
        $sentByWave[(string)(int)$r['wave_day']] = (int)$r['c'];
    }
    $logsStmt = $pdo->prepare('SELECT registration_email, wave_day, status, sent_at FROM post_event_email_logs WHERE event_id = ?');
    $logsStmt->execute([$eventId]);
    $perEmail = [];
    foreach ($logsStmt->fetchAll() as $r) {
        $perEmail[strtolower((string)$r['registration_email'])][(string)(int)$r['wave_day']] = [
            'status' => (string)$r['status'],
            'sentAt' => $r['sent_at'],
        ];
    }
    $responded = 0;
    $list = [];
    foreach ($participants as $p) {
        $done = isset($completed[$p['email']]);
        if ($done) $responded++;
        $list[] = [
            'id' => $p['id'],
            'name' => $p['name'],
            'email' => $p['email'],
            'feedbackCompleted' => $done,
            'feedbackSource' => $done ? $completed[$p['email']]['source'] : null,
            'feedbackCompletedAt' => $done ? $completed[$p['email']]['completedAt'] : null,
            'waves' => (object)($perEmail[$p['email']] ?? []),
        ];
    }
    $today = new DateTimeImmutable('today');
    return [
        'eventId' => $eventId,
        'slug' => (string)$event['slug'],
        'title' => (string)$event['title'],
        'eventDate' => substr((string)$event['event_date'], 0, 10),
        'endDate' => postEventEndDate($event)->format('Y-m-d'),
        'daysAfter' => postEventDaysAfter($event, $today),
        'participants' => count($participants),
        'responded' => $responded,
        'sentByWave' => (object)$sentByWave,
        'participantList' => $list,
    ];
}

function postEventAdminOverview(PDO $pdo, ?string $eventIdOrSlug = null): array {
    ensurePostEventEmailsReady($pdo);
    $global = postEventGlobalConfig($pdo);
    $events = $pdo->query('SELECT * FROM events ORDER BY event_date DESC LIMIT 200')->fetchAll();
    $summaries = [];
    $selected = null;
    foreach ($events as $ev) {
        $stats = postEventStatsForEvent($pdo, $ev);
        $cfg = postEventEffectiveConfig($pdo, $ev);
        $summary = $stats;
        unset($summary['participantList']);
        $summary['enabled'] = $cfg['enabled'];
        $summary['hasOverride'] = $cfg['hasOverride'];
        $summaries[] = $summary;
        if ($eventIdOrSlug !== null && ($eventIdOrSlug === (string)$ev['id'] || $eventIdOrSlug === (string)$ev['slug'])) {
            $selected = $stats;
            $selected['config'] = $cfg;
        }
    }
    foreach ([&$global] as &$g) { $g['waves'] = (object)$g['waves']; }
    unset($g);
    if ($selected !== null) {
        $selected['config']['waves'] = (object)$selected['config']['waves'];
    }
    if ($selected === null && $summaries !== []) {
        // Par défaut : l'événement terminé le plus récent, sinon le premier.
        $pick = null;
        foreach ($summaries as $s) {
            if ($s['daysAfter'] >= 0) { $pick = $s['eventId']; break; }
        }
        $pick = $pick ?? $summaries[0]['eventId'];
        foreach ($events as $ev) {
            if ((string)$ev['id'] === $pick) {
                $selected = postEventStatsForEvent($pdo, $ev);
                $selected['config'] = postEventEffectiveConfig($pdo, $ev);
                break;
            }
        }
    }
    if ($selected !== null) {
        $selected['config']['waves'] = (object)$selected['config']['waves'];
    }
    return [
        'global' => $global,
        'defaults' => (object)postEventDefaultWaves(),
        'waveLabels' => postEventWaveLabels(),
        'events' => $summaries,
        'selectedEvent' => $selected,
    ];
}

/** Page HTML de confirmation (si aucun formulaire de feedback n'est configuré). */
function postEventThanksHtml(string $eventTitle, bool $ok): string {
    $t = htmlspecialchars($eventTitle, ENT_QUOTES, 'UTF-8');
    $msg = $ok
        ? "Merci ! Votre participation au feedback de <strong>{$t}</strong> est bien enregistrée."
        : "Ce lien de feedback n'est pas valide ou a expiré.";
    return "<!doctype html><html lang='fr'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
        . "<title>Feedback · GDG Lomé</title></head>"
        . "<body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#111827;padding:20px;'>"
        . "<div style='max-width:440px;width:100%;background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:28px;text-align:center;'>"
        . "<div style='height:4px;display:flex;border-radius:4px;overflow:hidden;margin-bottom:20px;'><span style='flex:1;background:#4285F4'></span><span style='flex:1;background:#EA4335'></span><span style='flex:1;background:#F9AB00'></span><span style='flex:1;background:#34A853'></span></div>"
        . "<p style='font-size:15px;line-height:1.6;margin:0 0 12px;'>{$msg}</p>"
        . "<p style='font-size:12px;color:#6B7280;margin:0;'>GDG Lomé · Google Developer Group Lomé</p></div></body></html>";
}

/**
 * Routes HTTP des emails post-événement. Retourne true si la requête a été traitée.
 */
function handlePostEventEmailRoutes(PDO $pdo, string $method, string $path): bool {
    // Lien personnel de feedback : marque le participant comme répondant puis redirige vers le formulaire.
    if ($method === 'GET' && preg_match('#^/events/([^/]+)/feedback-click$#', $path, $m)) {
        ensurePostEventEmailsReady($pdo);
        $event = postEventFindEvent($pdo, rawurldecode($m[1]));
        $email = $event ? postEventVerifyFeedbackToken((string)$event['id'], (string)($_GET['token'] ?? '')) : null;
        if (!$event || $email === null) {
            http_response_code(400);
            header('Content-Type: text/html; charset=utf-8');
            echo postEventThanksHtml('', false);
            exit;
        }
        postEventMarkCompleted($pdo, (string)$event['id'], $email, 'link_click');
        $cfg = postEventEffectiveConfig($pdo, $event);
        $target = '';
        $clickedWave = (string)($_GET['wave'] ?? '');
        if (in_array($clickedWave, ['0', '1', '2'], true)) {
            // Priorité au formulaire configuré sur la vague d'où vient le clic.
            $target = trim((string)($cfg['waves'][$clickedWave]['feedbackUrl'] ?? ''));
        }
        foreach ($target !== '' ? [] : ['0', '1', '2'] as $k) {
            $u = trim((string)($cfg['waves'][$k]['feedbackUrl'] ?? ''));
            if ($u !== '') { $target = $u; break; }
        }
        if ($target !== '') {
            $sep = str_contains($target, '?') ? '&' : '?';
            header('Location: ' . $target . $sep . 'email=' . rawurlencode($email), true, 302);
            exit;
        }
        header('Content-Type: text/html; charset=utf-8');
        echo postEventThanksHtml((string)$event['title'], true);
        exit;
    }

    if ($path === '/admin/automations/post-event' || $path === '/automations/post-event') {
        requirePermission($pdo, 'manage_automations');
        ensurePostEventEmailsReady($pdo);
        if ($method === 'GET') {
            $ev = trim((string)($_GET['eventId'] ?? $_GET['event_id'] ?? ''));
            jsonSuccess(postEventAdminOverview($pdo, $ev !== '' ? $ev : null));
        }
        if ($method === 'PUT' || $method === 'POST') {
            $body = readJsonBody();
            $eventRef = trim((string)($body['eventId'] ?? ''));
            if ($eventRef !== '') {
                $event = postEventFindEvent($pdo, $eventRef);
                if (!$event) jsonError('Événement introuvable.', 404);
                if (!empty($body['resetOverride'])) {
                    $pdo->prepare('DELETE FROM post_event_email_settings WHERE scope_key = ?')->execute([(string)$event['id']]);
                } else {
                    postEventSaveConfig($pdo, (string)$event['id'], (string)$event['id'], $body);
                }
                jsonSuccess(postEventAdminOverview($pdo, (string)$event['id']));
            }
            postEventSaveConfig($pdo, 'global', null, $body);
            $ev = trim((string)($body['selectedEventId'] ?? ''));
            jsonSuccess(postEventAdminOverview($pdo, $ev !== '' ? $ev : null));
        }
        jsonError('Méthode non autorisée.', 405);
    }

    if ($method === 'POST' && ($path === '/admin/automations/post-event/run' || $path === '/automations/post-event/run')) {
        requirePermission($pdo, 'manage_automations');
        $body = readJsonBody();
        $opts = [
            'eventId' => trim((string)($body['eventId'] ?? '')),
            'dryRun' => !empty($body['dryRun']),
            'force' => array_key_exists('force', $body) ? !empty($body['force']) : true,
            'trigger' => 'manual',
        ];
        if (isset($body['wave']) && $body['wave'] !== '' && $body['wave'] !== null) {
            $w = (int)$body['wave'];
            if (!in_array($w, POST_EVENT_WAVES, true)) jsonError('Vague invalide (0, 1 ou 2).', 422);
            $opts['wave'] = $w;
        }
        if (!empty($body['respectSchedule'])) $opts['force'] = false;
        $res = runPostEventWaveEmails($pdo, $opts);
        jsonSuccess(['dryRun' => $opts['dryRun'], 'results' => $res]);
    }

    if ($method === 'POST' && ($path === '/admin/automations/post-event/preview' || $path === '/automations/post-event/preview')) {
        requirePermission($pdo, 'manage_automations');
        ensurePostEventEmailsReady($pdo);
        $body = readJsonBody();
        $w = (int)($body['wave'] ?? 0);
        if (!in_array($w, POST_EVENT_WAVES, true)) $w = 0;
        $event = !empty($body['eventId']) ? postEventFindEvent($pdo, (string)$body['eventId']) : null;
        if (!$event) {
            $event = ['id' => 'exemple', 'slug' => 'exemple', 'title' => 'Événement GDG Lomé', 'event_date' => date('Y-m-d'), 'venue' => 'Lomé', 'image' => ''];
        }
        $cfg = postEventEffectiveConfig($pdo, $event);
        $wave = $cfg['waves'][(string)$w];
        if (is_array($body['waveConfig'] ?? null)) {
            $wave = postEventNormalizeWaves([(string)$w => $body['waveConfig']], $cfg['waves'])[(string)$w];
        }
        $participant = ['id' => 'preview', 'name' => 'Afi Participant', 'email' => 'participant@example.com'];
        $href = postEventTrackedFeedbackUrl((string)$event['id'], $participant['email'], $w);
        $mail = postEventBuildEmail($event, $wave, $w, $participant, $href);
        $html = buildGdgEmailHtml(array_merge($mail['opts'], ['body' => $mail['body'], 'posterUrl' => $mail['poster']]));
        jsonSuccess(['subject' => $mail['subject'], 'html' => $html]);
    }

    if (preg_match('#^/admin/events/([^/]+)/feedback-completions$#', $path, $m)) {
        requirePermission($pdo, 'manage_automations');
        ensurePostEventEmailsReady($pdo);
        $event = postEventFindEvent($pdo, rawurldecode($m[1]));
        if (!$event) jsonError('Événement introuvable.', 404);
        $eventId = (string)$event['id'];
        if ($method === 'GET') {
            jsonSuccess(postEventStatsForEvent($pdo, $event));
        }
        if ($method === 'POST' || $method === 'PUT') {
            $body = readJsonBody();
            $emails = [];
            if (isset($body['email'])) $emails[] = (string)$body['email'];
            if (is_array($body['emails'] ?? null)) {
                foreach ($body['emails'] as $e) $emails[] = (string)$e;
            }
            if (isset($body['csv']) && is_string($body['csv'])) {
                foreach (preg_split('/[\s,;]+/', $body['csv']) ?: [] as $e) {
                    if (trim($e) !== '') $emails[] = trim($e);
                }
            }
            $completed = array_key_exists('completed', $body) ? filter_var($body['completed'], FILTER_VALIDATE_BOOLEAN) : true;
            $source = safeSubstr((string)($body['source'] ?? (count($emails) > 1 ? 'import' : 'admin')), 0, 32);
            $changed = 0; $invalid = [];
            foreach (array_unique(array_map(fn($e) => strtolower(trim($e)), $emails)) as $email) {
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { $invalid[] = $email; continue; }
                if ($completed) {
                    postEventMarkCompleted($pdo, $eventId, $email, $source);
                } else {
                    postEventUnmarkCompleted($pdo, $eventId, $email);
                }
                $changed++;
            }
            $stats = postEventStatsForEvent($pdo, $event);
            $stats['changed'] = $changed;
            $stats['invalid'] = $invalid;
            jsonSuccess($stats);
        }
        jsonError('Méthode non autorisée.', 405);
    }

    return false;
}
