<?php
declare(strict_types=1);

function sendNotificationEmail(string $to, string $subject, string $body, ?string $posterUrl = null): bool {
    $from = envVal('ALERT_FROM_EMAIL', 'no-reply@gdglome.org');
    if ($posterUrl !== null && trim($posterUrl) !== '') {
        $safePoster = htmlspecialchars(trim($posterUrl), ENT_QUOTES, 'UTF-8');
        $safeBody = nl2br(htmlspecialchars($body, ENT_QUOTES, 'UTF-8'));
        $html = "<!doctype html><html><body style='font-family:Arial,sans-serif;color:#161519;background:#F5F7FD;padding:24px;'>"
            . "<div style='max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #DFE4ED;'>"
            . "<img src='{$safePoster}' alt='Affiche GDG Lome' style='width:100%;height:auto;border-radius:12px;margin-bottom:18px;display:block;' />"
            . "<p style='font-size:15px;line-height:1.6;margin:0;'>{$safeBody}</p>"
            . "</div></body></html>";
        $headers = [
            "From: GDG Lome <{$from}>",
            "Reply-To: {$from}",
            "MIME-Version: 1.0",
            "Content-Type: text/html; charset=UTF-8",
        ];
        return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, implode("\r\n", $headers));
    }

    $headers = [
        "From: GDG Lome <{$from}>",
        "Reply-To: {$from}",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
    ];
    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers));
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
            mb_substr($subject . ' — ' . $body, 0, 240),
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
