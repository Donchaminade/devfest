<?php
declare(strict_types=1);

function base64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string {
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function issueJwt(array $claims): string {
    $secret = envVal('JWT_SECRET', 'dev-only-change-me');
    $ttl = (int)envVal('JWT_TTL_SECONDS', '43200');
    $header = base64UrlEncode((string)json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $now = time();
    $payload = array_merge($claims, [
        'iat' => $now,
        'exp' => $now + $ttl,
    ]);
    $body = base64UrlEncode((string)json_encode($payload));
    $sig = base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));
    return "{$header}.{$body}.{$sig}";
}

function verifyJwt(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$header, $body, $sig] = $parts;
    $secret = envVal('JWT_SECRET', 'dev-only-change-me');
    $expected = base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $payload = json_decode(base64UrlDecode($body), true);
    if (!is_array($payload) || ($payload['exp'] ?? 0) < time()) {
        return null;
    }
    return $payload;
}

function getBearerToken(): ?string {
    $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+(.+)$/i', trim($hdr), $m)) {
        return trim($m[1]);
    }
    return null;
}

function requireAdmin(): array {
    $token = getBearerToken();
    if ($token === null) {
        jsonError('Authentification requise.', 401);
    }
    $claims = verifyJwt($token);
    if ($claims === null) {
        jsonError('Session invalide ou expirée.', 401);
    }
    return $claims;
}
