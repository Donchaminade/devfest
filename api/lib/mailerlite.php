<?php
declare(strict_types=1);

/**
 * Pure PHP MailerLite v2 API client (https://connect.mailerlite.com/api/)
 * Syncs newsletter subscribers and schedules campaign broadcasts.
 */

function mailerliteApiKey(): string {
    return trim(envVal('MAILERLITE_API_KEY', ''));
}

function mailerliteConfigured(): bool {
    return mailerliteApiKey() !== '';
}

function mailerliteRequest(string $method, string $endpoint, ?array $payload = null): array {
    $key = mailerliteApiKey();
    if ($key === '') {
        return ['ok' => false, 'status' => 0, 'error' => 'MAILERLITE_API_KEY non configurée'];
    }
    $url = 'https://connect.mailerlite.com/api/' . ltrim($endpoint, '/');
    $ch = curl_init($url);
    $headers = [
        'Authorization: Bearer ' . $key,
        'Accept: application/json',
        'Content-Type: application/json',
    ];
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 20,
    ]);
    if ($payload !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE));
    }
    $raw = curl_exec($ch);
    $err = curl_error($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false) {
        return ['ok' => false, 'status' => $status, 'error' => $err ?: 'Erreur réseau cURL'];
    }
    $decoded = json_decode($raw, true);
    return [
        'ok' => $status >= 200 && $status < 300,
        'status' => $status,
        'data' => is_array($decoded) ? $decoded : ['raw' => $raw],
    ];
}

function mailerliteUpsertSubscriber(string $email, string $name = '', ?string $groupId = null): array {
    $gid = $groupId ?: trim(envVal('MAILERLITE_GROUP_ID', ''));
    $payload = [
        'email' => strtolower(trim($email)),
        'fields' => ['name' => trim($name)],
    ];
    if ($gid !== '') {
        $payload['groups'] = [$gid];
    }
    return mailerliteRequest('POST', 'subscribers', $payload);
}

function mailerliteCreateAndScheduleCampaign(string $subject, string $bodyText, ?string $posterUrl = null, ?string $groupId = null): array {
    $gid = $groupId ?: trim(envVal('MAILERLITE_GROUP_ID', ''));
    $fromEmail = trim(envVal('MAILERLITE_FROM_EMAIL', 'info@gdglome.org'));
    $fromName = trim(envVal('MAILERLITE_FROM_NAME', 'GDG Lomé'));

    $safeBody = nl2br(htmlspecialchars($bodyText, ENT_QUOTES, 'UTF-8'));
    $posterHtml = '';
    if ($posterUrl && filter_var($posterUrl, FILTER_VALIDATE_URL)) {
        $safePoster = htmlspecialchars($posterUrl, ENT_QUOTES, 'UTF-8');
        $posterHtml = '<p style="margin:18px 0;"><img src="' . $safePoster . '" alt="Affiche GDG Lomé" style="max-width:100%;border-radius:12px;" /></p>';
    }
    $html = '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1d1d1b;">'
        . '<h2 style="color:#4285F4;">' . htmlspecialchars($subject, ENT_QUOTES, 'UTF-8') . '</h2>'
        . $posterHtml
        . '<div style="font-size:15px;line-height:1.6;">' . $safeBody . '</div>'
        . '<hr style="margin:24px 0;border:none;border-top:1px solid #e2e6ee;" />'
        . '<p style="font-size:12px;color:#5f6368;">GDG Lomé · Communauté Google Developer Group, Togo</p>'
        . '</div>';

    $campaignPayload = [
        'name' => 'GDG Lomé - ' . date('Y-m-d H:i') . ' - ' . mb_substr($subject, 0, 60),
        'type' => 'regular',
        'emails' => [[
            'subject' => $subject,
            'from_name' => $fromName,
            'from' => $fromEmail,
            'content' => $html,
        ]],
    ];
    if ($gid !== '') {
        $campaignPayload['groups'] = [$gid];
    }

    $created = mailerliteRequest('POST', 'campaigns', $campaignPayload);
    if (!$created['ok']) {
        return $created;
    }
    $campaignId = (string)($created['data']['data']['id'] ?? '');
    if ($campaignId === '') {
        return ['ok' => false, 'status' => 500, 'error' => 'ID campagne MailerLite introuvable'];
    }
    $scheduled = mailerliteRequest('POST', 'campaigns/' . rawurlencode($campaignId) . '/schedule', [
        'delivery' => 'instant',
    ]);
    return [
        'ok' => $scheduled['ok'],
        'campaign_id' => $campaignId,
        'status' => $scheduled['status'],
        'data' => $scheduled['data'] ?? null,
    ];
}
