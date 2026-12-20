<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/notifier.php';

function runEventReminders(PDO $pdo): array {
    $rulesStmt = $pdo->query(
        "SELECT * FROM automation_rules WHERE trigger_type = 'event_j_minus' AND enabled = 1 AND days_before IS NOT NULL"
    );
    $rules = $rulesStmt->fetchAll();

    $eventsStmt = $pdo->query(
        "SELECT * FROM events WHERE status = 'upcoming' AND event_date >= CURDATE()"
    );
    $events = $eventsStmt->fetchAll();

    $today = new DateTimeImmutable('today');
    $fired = [];

    foreach ($events as $evt) {
        $evtDate = new DateTimeImmutable((string)$evt['event_date']);
        $daysLeft = (int)$today->diff($evtDate)->format('%r%a');

        foreach ($rules as $rule) {
            if ((int)$rule['days_before'] !== $daysLeft) {
                continue;
            }
            $dupStmt = $pdo->prepare(
                "SELECT id FROM automation_logs WHERE rule_id = ? AND event_slug = ? AND status = 'sent' LIMIT 1"
            );
            $dupStmt->execute([$rule['id'], $evt['slug']]);
            if ($dupStmt->fetch()) {
                continue;
            }

            $posterUrl = trim((string)($rule['poster_url'] ?? ''));
            $requirePoster = !empty($rule['require_poster']);
            $target = (string)$rule['target'];
            $channel = (string)$rule['channel'];

            if ($requirePoster && $posterUrl === '') {
                $skipStmt = $pdo->prepare(
                    'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                     VALUES (?, ?, ?, ?, ?, ?, NOW())'
                );
                $skipStmt->execute([
                    $rule['id'],
                    $evt['slug'],
                    $target,
                    $channel,
                    'skipped_no_poster',
                    'Envoi en attente : affiche J-' . $daysLeft . ' non encore uploadée.',
                ]);
                $fired[] = [
                    'rule' => $rule['name'],
                    'event' => $evt['slug'],
                    'days_left' => $daysLeft,
                    'status' => 'skipped_no_poster',
                ];
                continue;
            }

            $vars = [
                'event_title' => $evt['title'],
                'event_date' => $evt['event_date'],
                'start_time' => $evt['start_time'],
                'venue' => $evt['venue'],
                'days_left' => (string)$daysLeft,
            ];
            $subject = renderTemplate((string)$rule['template_subject'], $vars);
            $body = renderTemplate((string)$rule['template_body'], $vars);

            $ok = false;
            if ($channel === 'email' && filter_var($target, FILTER_VALIDATE_EMAIL)) {
                $ok = sendNotificationEmail($target, $subject, $body, $posterUrl !== '' ? $posterUrl : null);
            } elseif ($channel === 'webhook' && filter_var($target, FILTER_VALIDATE_URL)) {
                $ok = sendWebhook($target, [
                    'rule' => $rule['name'],
                    'days_before' => $daysLeft,
                    'event' => $evt['slug'],
                    'subject' => $subject,
                    'message' => $body,
                    'poster_url' => $posterUrl !== '' ? $posterUrl : null,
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
                $evt['slug'],
                $target,
                $channel,
                $ok ? 'sent' : 'failed',
                mb_substr($subject, 0, 240),
            ]);

            $fired[] = [
                'rule' => $rule['name'],
                'event' => $evt['slug'],
                'days_left' => $daysLeft,
                'poster_url' => $posterUrl !== '' ? $posterUrl : null,
                'status' => $ok ? 'sent' : 'failed',
            ];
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
