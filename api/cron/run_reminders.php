<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/notifier.php';
require_once __DIR__ . '/../lib/xai.php';
require_once __DIR__ . '/../lib/staff_reminders.php';
require_once __DIR__ . '/../lib/certificates.php';
require_once __DIR__ . '/../lib/post_event_emails.php';

function runEventReminders(PDO $pdo): array {
    ensureAutomationsReady($pdo);
    $rulesStmt = $pdo->query(
        "SELECT * FROM automation_rules WHERE enabled = 1 AND days_before IS NOT NULL"
    );
    $rules = $rulesStmt->fetchAll();

    $eventsStmt = $pdo->query(
        "SELECT * FROM events WHERE event_date >= DATE_SUB(CURDATE(), INTERVAL 3 DAY)"
    );
    $events = $eventsStmt->fetchAll();

    $today = new DateTimeImmutable('today');
    $fired = [];

    foreach ($events as $evt) {
        $evtDate = new DateTimeImmutable((string)$evt['event_date']);
        $daysLeft = (int)$today->diff($evtDate)->format('%r%a');
        $evtSlug = (string)$evt['slug'];
        $evtId = (string)$evt['id'];

        foreach ($rules as $rule) {
            if ((int)$rule['days_before'] !== $daysLeft) {
                continue;
            }

            $rulePoster = trim((string)($rule['poster_url'] ?? ''));
            $eventCover = trim((string)($evt['image'] ?? ''));
            $effectivePoster = $rulePoster !== '' ? $rulePoster : $eventCover;
            $resolvedPoster = resolvePublicAssetUrl($effectivePoster !== '' ? $effectivePoster : null);
            $requirePoster = !empty($rule['require_poster']);
            $target = trim((string)$rule['target']);
            $channel = (string)$rule['channel'];

            if ($requirePoster && ($resolvedPoster === null || $resolvedPoster === '')) {
                $skipDup = $pdo->prepare(
                    "SELECT id FROM automation_logs WHERE rule_id = ? AND event_slug = ? AND recipient = ? AND status = 'skipped_no_poster' LIMIT 1"
                );
                $skipDup->execute([$rule['id'], $evtSlug, $target]);
                if (!$skipDup->fetch()) {
                    $skipStmt = $pdo->prepare(
                        'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                         VALUES (?, ?, ?, ?, ?, ?, NOW())'
                    );
                    $skipStmt->execute([
                        $rule['id'],
                        $evtSlug,
                        $target,
                        $channel,
                        'skipped_no_poster',
                        'Envoi en attente : affiche J-' . $daysLeft . ' non encore uploadée.',
                    ]);
                }
                $fired[] = [
                    'rule' => $rule['name'],
                    'event' => $evtSlug,
                    'days_left' => $daysLeft,
                    'status' => 'skipped_no_poster',
                    'participants_sent' => 0,
                ];
                continue;
            }

            $vars = [
                'event_title' => $evt['title'],
                'event_date' => formatFrenchEventDate((string)$evt['event_date']),
                'start_time' => $evt['start_time'],
                'end_time' => $evt['end_time'] ?? '16:00',
                'venue' => $evt['venue'],
                'event_location' => $evt['venue'],
                'days_left' => (string)$daysLeft,
            ];
            $subject = renderTemplate((string)$rule['template_subject'], $vars);
            $body = renderTemplate((string)$rule['template_body'], $vars);
            $eventUrl = publicSiteBaseUrl() . '/agenda/' . rawurlencode($evtSlug);
            $dayBadge = $daysLeft === 0
                ? 'Jour J · Rappel événement'
                : ($daysLeft > 0 ? "Rappel J-{$daysLeft}" : ('Suivi J+' . abs($daysLeft)));

            $meta = [
                'Date' => formatFrenchEventDate((string)$evt['event_date']),
                'Horaire' => trim((string)$evt['start_time']) . ' – ' . trim((string)($evt['end_time'] ?? '16:00')) . ' (GMT)',
                'Lieu' => (string)$evt['venue'],
            ];

            // 1. Notification à l'organisateur cible de la règle (dédupliquée par rule_id + event_slug + recipient)
            $organizerStatus = 'already_sent';
            $dupOrg = $pdo->prepare(
                "SELECT id FROM automation_logs WHERE rule_id = ? AND event_slug = ? AND recipient = ? AND status = 'sent' LIMIT 1"
            );
            $dupOrg->execute([$rule['id'], $evtSlug, $target]);
            if (!$dupOrg->fetch()) {
                $ok = false;
                if ($channel === 'email' && filter_var($target, FILTER_VALIDATE_EMAIL)) {
                    $ok = sendNotificationEmail($target, $subject, $body, $resolvedPoster, [
                        'title' => (string)$evt['title'],
                        'badge' => $dayBadge,
                        'badgeColor' => $daysLeft === 0 ? '#EA4335' : '#F9AB00',
                        'meta' => $meta,
                        'ctaLabel' => "Voir la fiche de l'événement",
                        'ctaUrl' => trim((string)($rule['cta_url'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_url'], $vars) : $eventUrl,
                        'ctaColor' => '#4285F4',
                    ]);
                } elseif ($channel === 'webhook' && filter_var($target, FILTER_VALIDATE_URL)) {
                    $ok = sendWebhook($target, [
                        'rule' => $rule['name'],
                        'days_before' => $daysLeft,
                        'event' => $evtSlug,
                        'subject' => $subject,
                        'message' => $body,
                        'poster_url' => $resolvedPoster,
                    ]);
                } else {
                    $ok = true;
                }

                $ins = $pdo->prepare(
                    'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                     VALUES (?, ?, ?, ?, ?, ?, NOW())'
                );
                $ins->execute([
                    $rule['id'],
                    $evtSlug,
                    $target,
                    $channel,
                    $ok ? 'sent' : 'failed',
                    safeSubstr($subject, 0, 240),
                ]);
                $organizerStatus = $ok ? 'sent' : 'failed';
            }

            // 2. Rappels automatiques aux participants inscrits approuvés/actifs (dédupliqués par rule_id + event_slug + email)
            $participantsSent = 0;
            $participantsSkipped = 0;
            $participantsFailed = 0;
            try {
                $regStmt = $pdo->prepare(
                    "SELECT id, full_name, email, status FROM event_registrations
                     WHERE (event_id = ? OR event_id = ?) AND (status IS NULL OR status = 'approved')"
                );
                $regStmt->execute([$evtId, $evtSlug]);
                $registrations = $regStmt->fetchAll();
            } catch (Throwable $e) {
                // Fallback si la colonne status n'existe pas encore
                $regStmt = $pdo->prepare(
                    "SELECT id, full_name, email FROM event_registrations WHERE event_id = ? OR event_id = ?"
                );
                $regStmt->execute([$evtId, $evtSlug]);
                $registrations = $regStmt->fetchAll();
            }

            $dupPart = $pdo->prepare(
                "SELECT id FROM automation_logs WHERE rule_id = ? AND event_slug = ? AND recipient = ? AND status = 'sent' LIMIT 1"
            );
            $insPart = $pdo->prepare(
                'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())'
            );

            // L'ancienne règle « Remerciement & sondage (J+1) » est remplacée par les emails post-événement en 3 temps :
            // on n'envoie plus ce sondage aux participants quand la nouvelle automatisation est active pour l'événement.
            $legacyFeedbackReplaced = false;
            if ((string)($rule['rule_key'] ?? '') === 'post_event_feedback' && function_exists('postEventEffectiveConfig')) {
                try {
                    $legacyFeedbackReplaced = (bool)postEventEffectiveConfig($pdo, $evt)['enabled'];
                } catch (Throwable $e) {
                    $legacyFeedbackReplaced = false;
                }
            }

            foreach ($legacyFeedbackReplaced ? [] : $registrations as $reg) {
                $pEmail = strtolower(trim((string)($reg['email'] ?? '')));
                if (!filter_var($pEmail, FILTER_VALIDATE_EMAIL)) {
                    continue;
                }
                $dupPart->execute([$rule['id'], $evtSlug, $pEmail]);
                if ($dupPart->fetch()) {
                    $participantsSkipped++;
                    continue;
                }
                $pName = trim((string)($reg['full_name'] ?? 'Participant'));
                $pBody = "Bonjour {$pName},\n\n" . $body . "\n\nRéférence d'inscription : " . (string)($reg['id'] ?? '');
                $pOk = sendNotificationEmail($pEmail, $subject, $pBody, $resolvedPoster, [
                    'title' => (string)$evt['title'],
                    'badge' => $dayBadge,
                    'badgeColor' => $daysLeft === 0 ? '#EA4335' : '#F9AB00',
                    'meta' => $meta,
                    'ctaLabel' => trim((string)($rule['cta_label'] ?? '')) !== '' ? renderTemplate((string)$rule['cta_label'], $vars) : "Infos pratiques & programme",
                    'ctaUrl' => $eventUrl,
                    'ctaColor' => '#4285F4',
                ]);
                $insPart->execute([
                    $rule['id'],
                    $evtSlug,
                    $pEmail,
                    'email',
                    $pOk ? 'sent' : 'failed',
                    safeSubstr("Participant ({$pName}) : {$subject}", 0, 240),
                ]);
                if ($pOk) {
                    $participantsSent++;
                } else {
                    $participantsFailed++;
                }
            }

            if ($organizerStatus !== 'already_sent' || $participantsSent > 0 || $participantsFailed > 0) {
                $fired[] = [
                    'rule' => $rule['name'],
                    'event' => $evtSlug,
                    'days_left' => $daysLeft,
                    'poster_url' => $resolvedPoster,
                    'status' => $organizerStatus,
                    'participants_sent' => $participantsSent,
                    'participants_skipped' => $participantsSkipped,
                    'participants_failed' => $participantsFailed,
                ];
            }
        }
    }

    // Régénération IA mensuelle des textes d'automatisations (1x/mois maximum, économie de tokens)
    if (function_exists('xaiMaybeRunMonthlyRegen')) {
        try {
            $monthlyRes = xaiMaybeRunMonthlyRegen($pdo);
            if (is_array($monthlyRes)) {
                $fired[] = [
                    'rule' => 'xai_monthly_email_regeneration',
                    'status' => 'completed',
                    'updated_count' => (int)($monthlyRes['updatedCount'] ?? 0),
                    'skipped_count' => (int)($monthlyRes['skippedCount'] ?? 0),
                    'failed_count' => (int)($monthlyRes['failedCount'] ?? 0),
                    'last_monthly_regen_at' => $monthlyRes['lastMonthlyRegenAt'] ?? null,
                ];
            }
        } catch (Throwable $e) {
            error_log('[gdg-lome-cron] xaiMaybeRunMonthlyRegen error: ' . $e->getMessage());
        }
    }

    // Rappels récurrents du staff (hebdomadaire tous les 7 jours, compte à rebours tous les 10 jours).
    if (function_exists('runStaffRecurringReminders')) {
        try {
            foreach (runStaffRecurringReminders($pdo) as $staffRes) {
                $fired[] = $staffRes;
            }
        } catch (Throwable $e) {
            error_log('[gdg-lome-cron] runStaffRecurringReminders error: ' . $e->getMessage());
        }
    }


    // Envoi automatique J+3 des attestations de bénévolat PDF (sans doublon).
    if (function_exists('runAutoVolunteerCertificatesJ3')) {
        try {
            foreach (runAutoVolunteerCertificatesJ3($pdo) as $certRes) {
                $fired[] = $certRes;
            }
        } catch (Throwable $e) {
            error_log('[gdg-lome-cron] runAutoVolunteerCertificatesJ3 error: ' . $e->getMessage());
        }
    }

    // Emails post-événement en 3 temps (J+0 merci & feedback, J+1 et J+2 relances des non-répondants), sans doublon.
    if (function_exists('runPostEventWaveEmails')) {
        try {
            foreach (runPostEventWaveEmails($pdo, ['trigger' => 'cron']) as $postRes) {
                $sentTotal = 0;
                foreach (($postRes['waves'] ?? []) as $waveRes) {
                    $sentTotal += (int)($waveRes['sent'] ?? 0);
                }
                if ($sentTotal > 0 || ($postRes['status'] ?? '') !== 'ok') {
                    $fired[] = [
                        'rule' => 'post_event_3_wave_emails',
                        'event' => $postRes['event'] ?? null,
                        'days_after' => $postRes['daysAfter'] ?? null,
                        'status' => $postRes['status'] ?? 'ok',
                        'waves' => $postRes['waves'] ?? [],
                    ];
                }
            }
        } catch (Throwable $e) {
            error_log('[gdg-lome-cron] runPostEventWaveEmails error: ' . $e->getMessage());
        }
    }

    return $fired;
}

if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    try {
        $pdo = getDb();
        $res = runEventReminders($pdo);
        echo json_encode(['ok' => true, 'fired' => $res], JSON_UNESCAPED_UNICODE) . PHP_EOL;
        exit(0);
    } catch (Throwable $e) {
        fwrite(STDERR, 'Cron error: ' . $e->getMessage() . PHP_EOL);
        exit(1);
    }
}
