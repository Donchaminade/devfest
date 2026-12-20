<?php
declare(strict_types=1);

function sendNotificationEmail(string $to, string $subject, string $body): bool {
    $from = envVal('ALERT_FROM_EMAIL', 'no-reply@gdglome.org');
    $headers = [
        "From: GDG Lome <{$from}>",
        "Reply-To: {$from}",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
    ];
    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("
", $headers));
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
    $stmt = $pdo->prepare(
        'SELECT * FROM automation_rules WHERE trigger_type = ? AND enabled = 1'
    );
    $stmt->execute([$triggerType]);
    $rules = $stmt->fetchAll();
    $results = [];

    foreach ($rules as $rule) {
        $subject = renderTemplate((string)$rule['template_subject'], $vars);
        $body = renderTemplate((string)$rule['template_body'], $vars);
        $target = (string)$rule['target'];
        $channel = (string)$rule['channel'];

        $sent = false;
        if ($channel === 'email' && filter_var($target, FILTER_VALIDATE_EMAIL)) {
            $sent = sendNotificationEmail($target, $subject, $body);
        } elseif ($channel === 'webhook' && filter_var($target, FILTER_VALIDATE_URL)) {
            $sent = sendWebhook($target, [
                'rule' => $rule['name'],
                'trigger' => $triggerType,
                'subject' => $subject,
                'message' => $body,
                'event_slug' => $eventSlug,
            ]);
        } else {
            $sent = true; // logged for whatsapp_link / manual dispatch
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
