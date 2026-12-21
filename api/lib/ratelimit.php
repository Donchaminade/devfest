<?php
declare(strict_types=1);

/**
 * Simple MySQL-backed brute-force & public submission rate limiter.
 */
function checkRateLimit(PDO $pdo, string $bucket, int $maxAttempts, int $windowSeconds, ?string $ip = null): void {
    $ip = ($ip !== null && $ip !== '') ? $ip : clientIp();
    $since = date('Y-m-d H:i:s', time() - $windowSeconds);
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) AS cnt FROM login_attempts WHERE ip_address = ? AND bucket = ? AND attempted_at >= ?'
    );
    $stmt->execute([$ip, $bucket, $since]);
    $cnt = (int)($stmt->fetch()['cnt'] ?? 0);
    if ($cnt >= $maxAttempts) {
        jsonError('Trop de tentatives. Réessayez dans 15 minutes.', 429);
    }
}

function recordAttempt(PDO $pdo, string $bucket, ?string $ip = null): void {
    $ip = ($ip !== null && $ip !== '') ? $ip : clientIp();
    $stmt = $pdo->prepare(
        'INSERT INTO login_attempts (ip_address, bucket, attempted_at) VALUES (?, ?, NOW())'
    );
    $stmt->execute([$ip, $bucket]);
}

function clearAttempts(PDO $pdo, string $bucket, ?string $ip = null): void {
    $ip = ($ip !== null && $ip !== '') ? $ip : clientIp();
    $stmt = $pdo->prepare('DELETE FROM login_attempts WHERE ip_address = ? AND bucket = ?');
    $stmt->execute([$ip, $bucket]);
}
