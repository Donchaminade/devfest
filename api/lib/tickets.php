<?php
declare(strict_types=1);

/**
 * Pure-PHP Compact QR PDF Ticket Generator & Multi-Day Check-In / Waitlist Helpers
 * Zero Composer dependencies, zero external HTTP calls.
 */

// ---------------------------------------------------------------------------
// 1. Idempotent Schema Migrations
// ---------------------------------------------------------------------------

function ensureTicketsAndCheckinSchema(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }

    // 1a. events: max_capacity & days_count
    $addCol = static function (PDO $pdo, string $table, string $col, string $def): void {
        try {
            $chk = $pdo->prepare(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?"
            );
            $chk->execute([$table, $col]);
            if ((int)$chk->fetchColumn() === 0) {
                $pdo->exec("ALTER TABLE {$table} ADD COLUMN {$col} {$def}");
            }
        } catch (Throwable $e) {
            try {
                $pdo->exec("ALTER TABLE {$table} ADD COLUMN {$col} {$def}");
            } catch (Throwable $e2) {
                // column likely already present
            }
        }
    };

    $addCol($pdo, 'events', 'max_capacity', 'INT NULL DEFAULT NULL');
    $addCol($pdo, 'events', 'days_count', 'TINYINT NOT NULL DEFAULT 1');
    $addCol($pdo, 'events', 'registration_mode', "VARCHAR(20) NOT NULL DEFAULT 'external'");

    // 1b. event_registrations: ensure table & ticket_code column + unique index
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS event_registrations (
            id VARCHAR(80) PRIMARY KEY,
            event_id VARCHAR(80) NOT NULL,
            full_name VARCHAR(160) NOT NULL,
            email VARCHAR(190) NOT NULL,
            phone VARCHAR(60) NULL,
            organization VARCHAR(180) NULL,
            notes TEXT NULL,
            status VARCHAR(32) NOT NULL DEFAULT 'approved',
            ticket_code VARCHAR(64) NULL,
            decided_at DATETIME NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_reg_event (event_id),
            INDEX idx_reg_email (email),
            UNIQUE KEY uniq_reg_ticket_code (ticket_code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $addCol($pdo, 'event_registrations', 'status', "VARCHAR(32) NOT NULL DEFAULT 'approved'");
    $addCol($pdo, 'event_registrations', 'ticket_code', 'VARCHAR(64) NULL');
    $addCol($pdo, 'event_registrations', 'decided_at', 'DATETIME NULL');

    try {
        $idxChk = $pdo->prepare(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'event_registrations' AND INDEX_NAME = 'uniq_reg_ticket_code'"
        );
        $idxChk->execute();
        if ((int)$idxChk->fetchColumn() === 0) {
            $pdo->exec("ALTER TABLE event_registrations ADD UNIQUE KEY uniq_reg_ticket_code (ticket_code)");
        }
    } catch (Throwable $e) {
        // ignore if already indexed
    }

    // Backfill any legacy registrations missing ticket_code
    try {
        $missing = $pdo->query("SELECT id FROM event_registrations WHERE ticket_code IS NULL OR ticket_code = '' LIMIT 200")->fetchAll();
        if (!empty($missing)) {
            $upd = $pdo->prepare('UPDATE event_registrations SET ticket_code = ? WHERE id = ?');
            foreach ($missing as $row) {
                $code = generateUniqueTicketCode($pdo);
                $upd->execute([$code, (string)$row['id']]);
            }
        }
    } catch (Throwable $e) {
        // non-blocking
    }

    // 1c. event_waitlist
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS event_waitlist (
            id INT AUTO_INCREMENT PRIMARY KEY,
            event_id VARCHAR(80) NOT NULL,
            full_name VARCHAR(160) NOT NULL,
            email VARCHAR(190) NOT NULL,
            phone VARCHAR(60) NULL,
            notified_at DATETIME NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_event_waitlist_email (event_id, email),
            INDEX idx_waitlist_event_notified (event_id, notified_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    // 1d. event_checkins
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS event_checkins (
            id INT AUTO_INCREMENT PRIMARY KEY,
            event_id VARCHAR(80) NOT NULL,
            registration_id VARCHAR(80) NOT NULL,
            day_number TINYINT NOT NULL,
            checked TINYINT(1) NOT NULL DEFAULT 1,
            checked_in_by_id INT NULL,
            checked_in_by_name VARCHAR(160) NOT NULL DEFAULT '',
            checked_in_at DATETIME NULL,
            welcome_email_sent TINYINT(1) NOT NULL DEFAULT 0,
            UNIQUE KEY uniq_reg_day (registration_id, day_number),
            INDEX idx_checkins_event_day (event_id, day_number)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $addCol($pdo, 'event_checkins', 'checked', 'TINYINT(1) NOT NULL DEFAULT 1');

    $done = true;
}

function generateUniqueTicketCode(PDO $pdo): string {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $len = strlen($alphabet);
    for ($attempt = 0; $attempt < 12; $attempt++) {
        $rand = '';
        $bytes = random_bytes(6);
        for ($i = 0; $i < 6; $i++) {
            $rand .= $alphabet[ord($bytes[$i]) % $len];
        }
        $code = 'GDG-EVT-' . $rand;
        $chk = $pdo->prepare('SELECT COUNT(*) FROM event_registrations WHERE ticket_code = ?');
        $chk->execute([$code]);
        if ((int)$chk->fetchColumn() === 0) {
            return $code;
        }
    }
    return 'GDG-EVT-' . strtoupper(bin2hex(random_bytes(4)));
}

function getConfirmedRegistrationCount(PDO $pdo, string $eventId): int {
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM event_registrations
         WHERE event_id = ? AND (status IS NULL OR status IN ('approved', 'confirmed'))"
    );
    $stmt->execute([$eventId]);
    return (int)$stmt->fetchColumn();
}

function getEventWaitlistCount(PDO $pdo, string $eventId): int {
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM event_waitlist WHERE event_id = ? AND notified_at IS NULL');
    $stmt->execute([$eventId]);
    return (int)$stmt->fetchColumn();
}

// ---------------------------------------------------------------------------
// 2. Pure-PHP ISO/IEC 18004 QR Code Encoder (Byte Mode, ECC Level M, V1-V6)
// ---------------------------------------------------------------------------

function qrGfMul(int $a, int $b): int {
    $r = 0;
    while ($b > 0) {
        if ($b & 1) {
            $r ^= $a;
        }
        $a <<= 1;
        if ($a & 0x100) {
            $a ^= 0x11D;
        }
        $b >>= 1;
    }
    return $r;
}

/**
 * @param int[] $data
 * @return int[]
 */
function qrRsCompute(array $data, int $ecCount): array {
    $gen = [1];
    $alpha = 1;
    for ($i = 0; $i < $ecCount; $i++) {
        $next = array_fill(0, count($gen) + 1, 0);
        for ($j = 0; $j < count($gen); $j++) {
            $next[$j] ^= $gen[$j];
            $next[$j + 1] ^= qrGfMul($gen[$j], $alpha);
        }
        $gen = $next;
        $alpha = qrGfMul($alpha, 2);
    }

    $rem = array_fill(0, $ecCount, 0);
    foreach ($data as $byte) {
        $factor = $byte ^ array_shift($rem);
        $rem[] = 0;
        for ($i = 0; $i < $ecCount; $i++) {
            $rem[$i] ^= qrGfMul($gen[$i + 1], $factor);
        }
    }
    return $rem;
}

/**
 * Returns a square matrix of booleans (true = dark module) for the given text.
 * @return bool[][]
 */
function qrEncodeMatrix(string $text): array {
    $bytes = array_values(unpack('C*', $text) ?: []);
    $len = count($bytes);

    // Version specs for ECC Level M:
    // [version => [maxBytes, totalDataCodewords, ecPerBlock, numBlocks, alignmentCoords]]
    $specs = [
        1 => [14,  16, 10, 1, []],
        2 => [26,  28, 16, 1, [6, 18]],
        3 => [42,  44, 26, 1, [6, 22]],
        4 => [62,  64, 18, 2, [6, 26]],
        5 => [84,  86, 24, 2, [6, 30]],
        6 => [106, 108, 16, 4, [6, 34]],
    ];

    $version = 6;
    foreach ($specs as $v => $sp) {
        if ($len <= $sp[0]) {
            $version = $v;
            break;
        }
    }
    if ($len > $specs[6][0]) {
        $bytes = array_slice($bytes, 0, $specs[6][0]);
        $len = count($bytes);
    }

    [$maxBytes, $totalDataCw, $ecPerBlock, $numBlocks, $alignCoords] = $specs[$version];

    // Bit stream: Mode 0100 (Byte) + 8-bit length + bytes + terminator + pad
    $bits = [];
    $pushBits = static function (int $val, int $count) use (&$bits): void {
        for ($i = $count - 1; $i >= 0; $i--) {
            $bits[] = ($val >> $i) & 1;
        }
    };

    $pushBits(0b0100, 4);
    $pushBits($len, 8);
    foreach ($bytes as $b) {
        $pushBits($b, 8);
    }

    $maxBits = $totalDataCw * 8;
    $termLen = min(4, $maxBits - count($bits));
    $pushBits(0, $termLen);
    while ((count($bits) % 8) !== 0) {
        $bits[] = 0;
    }

    $dataCw = [];
    for ($i = 0; $i < count($bits); $i += 8) {
        $v = 0;
        for ($j = 0; $j < 8; $j++) {
            $v = ($v << 1) | $bits[$i + $j];
        }
        $dataCw[] = $v;
    }
    $padBytes = [0xEC, 0x11];
    $padIdx = 0;
    while (count($dataCw) < $totalDataCw) {
        $dataCw[] = $padBytes[$padIdx % 2];
        $padIdx++;
    }

    // Split into blocks & compute Reed-Solomon EC codewords
    $cwPerBlock = intdiv($totalDataCw, $numBlocks);
    $dataBlocks = [];
    $ecBlocks = [];
    $offset = 0;
    for ($b = 0; $b < $numBlocks; $b++) {
        $blk = array_slice($dataCw, $offset, $cwPerBlock);
        $offset += $cwPerBlock;
        $dataBlocks[] = $blk;
        $ecBlocks[] = qrRsCompute($blk, $ecPerBlock);
    }

    // Interleave data then EC codewords
    $finalCw = [];
    for ($i = 0; $i < $cwPerBlock; $i++) {
        for ($b = 0; $b < $numBlocks; $b++) {
            $finalCw[] = $dataBlocks[$b][$i];
        }
    }
    for ($i = 0; $i < $ecPerBlock; $i++) {
        for ($b = 0; $b < $numBlocks; $b++) {
            $finalCw[] = $ecBlocks[$b][$i];
        }
    }

    $finalBits = [];
    foreach ($finalCw as $cw) {
        for ($i = 7; $i >= 0; $i--) {
            $finalBits[] = ($cw >> $i) & 1;
        }
    }

    $size = 17 + 4 * $version;
    $modules = array_fill(0, $size, array_fill(0, $size, false));
    $isFunc = array_fill(0, $size, array_fill(0, $size, false));

    $setFunc = static function (int $r, int $c, bool $dark) use (&$modules, &$isFunc, $size): void {
        if ($r >= 0 && $r < $size && $c >= 0 && $c < $size) {
            $modules[$r][$c] = $dark;
            $isFunc[$r][$c] = true;
        }
    };

    // Finder patterns + 1-module white separator
    $drawFinder = static function (int $top, int $left) use ($setFunc): void {
        for ($dr = -1; $dr <= 7; $dr++) {
            for ($dc = -1; $dc <= 7; $dc++) {
                $r = $top + $dr;
                $c = $left + $dc;
                $inOuter = ($dr >= 0 && $dr <= 6 && $dc >= 0 && $dc <= 6);
                $isBorder = ($dr === 0 || $dr === 6 || $dc === 0 || $dc === 6);
                $isCenter = ($dr >= 2 && $dr <= 4 && $dc >= 2 && $dc <= 4);
                $setFunc($r, $c, $inOuter && ($isBorder || $isCenter));
            }
        }
    };
    $drawFinder(0, 0);
    $drawFinder(0, $size - 7);
    $drawFinder($size - 7, 0);

    // Alignment patterns (V2+)
    foreach ($alignCoords as $ar) {
        foreach ($alignCoords as $ac) {
            if ($isFunc[$ar][$ac]) {
                continue;
            }
            for ($dr = -2; $dr <= 2; $dr++) {
                for ($dc = -2; $dc <= 2; $dc++) {
                    $dist = max(abs($dr), abs($dc));
                    $setFunc($ar + $dr, $ac + $dc, $dist !== 1);
                }
            }
        }
    }

    // Timing patterns
    for ($i = 8; $i < $size - 8; $i++) {
        if (!$isFunc[6][$i]) {
            $setFunc(6, $i, ($i % 2) === 0);
        }
        if (!$isFunc[$i][6]) {
            $setFunc($i, 6, ($i % 2) === 0);
        }
    }

    // Reserve format info areas & dark module
    for ($i = 0; $i <= 8; $i++) {
        if ($i !== 6) {
            $isFunc[8][$i] = true;
            $isFunc[$i][8] = true;
        }
    }
    for ($i = $size - 8; $i < $size; $i++) {
        $isFunc[8][$i] = true;
        $isFunc[$i][8] = true;
    }
    $setFunc($size - 8, 8, true);

    // Place data bits in zigzag columns right-to-left
    $bitIdx = 0;
    $upward = true;
    for ($right = $size - 1; $right >= 1; $right -= 2) {
        if ($right === 6) {
            $right = 5;
        }
        for ($step = 0; $step < $size; $step++) {
            $r = $upward ? ($size - 1 - $step) : $step;
            for ($dx = 0; $dx < 2; $dx++) {
                $c = $right - $dx;
                if (!$isFunc[$r][$c]) {
                    $dark = ($bitIdx < count($finalBits)) ? ($finalBits[$bitIdx] === 1) : false;
                    $modules[$r][$c] = $dark;
                    $bitIdx++;
                }
            }
        }
        $upward = !$upward;
    }

    // Evaluate all 8 mask patterns and pick lowest penalty
    $bestPenalty = PHP_INT_MAX;
    $bestMatrix = $modules;

    for ($mask = 0; $mask < 8; $mask++) {
        $cand = $modules;
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size; $c++) {
                if ($isFunc[$r][$c]) {
                    continue;
                }
                $invert = match ($mask) {
                    0 => (($r + $c) % 2) === 0,
                    1 => ($r % 2) === 0,
                    2 => ($c % 3) === 0,
                    3 => (($r + $c) % 3) === 0,
                    4 => ((intdiv($r, 2) + intdiv($c, 3)) % 2) === 0,
                    5 => ((($r * $c) % 2) + (($r * $c) % 3)) === 0,
                    6 => (((($r * $c) % 2) + (($r * $c) % 3)) % 2) === 0,
                    7 => (((($r + $c) % 2) + (($r * $c) % 3)) % 2) === 0,
                };
                if ($invert) {
                    $cand[$r][$c] = !$cand[$r][$c];
                }
            }
        }

        // Write 15-bit format info for ECC Level M (00) + mask (3 bits)
        $fmtData = (0b00 << 3) | $mask;
        $rem = $fmtData;
        for ($i = 0; $i < 10; $i++) {
            $rem = ($rem << 1) ^ ((($rem >> 9) & 1) ? 0x537 : 0);
        }
        $fmtBits = (($fmtData << 10) | $rem) ^ 0x5412;

        // Place format bits (bit 0 = LSB, bit 14 = MSB)
        for ($i = 0; $i <= 5; $i++) {
            $cand[8][$i] = (($fmtBits >> (14 - $i)) & 1) === 1;
        }
        $cand[8][7] = (($fmtBits >> 8) & 1) === 1;
        $cand[8][8] = (($fmtBits >> 7) & 1) === 1;
        $cand[7][8] = (($fmtBits >> 6) & 1) === 1;
        for ($i = 9; $i < 15; $i++) {
            $cand[14 - $i][8] = (($fmtBits >> (14 - $i)) & 1) === 1;
        }
        for ($i = 0; $i < 8; $i++) {
            $cand[8][$size - 1 - $i] = (($fmtBits >> $i) & 1) === 1;
        }
        for ($i = 8; $i < 15; $i++) {
            $cand[$size - 15 + $i][8] = (($fmtBits >> $i) & 1) === 1;
        }

        // Penalty score
        $penalty = 0;
        $darkCount = 0;
        for ($r = 0; $r < $size; $r++) {
            $runLen = 1;
            if ($cand[$r][0]) $darkCount++;
            for ($c = 1; $c < $size; $c++) {
                if ($cand[$r][$c]) $darkCount++;
                if ($cand[$r][$c] === $cand[$r][$c - 1]) {
                    $runLen++;
                    if ($runLen === 5) $penalty += 3;
                    elseif ($runLen > 5) $penalty += 1;
                } else {
                    $runLen = 1;
                }
            }
        }
        for ($c = 0; $c < $size; $c++) {
            $runLen = 1;
            for ($r = 1; $r < $size; $r++) {
                if ($cand[$r][$c] === $cand[$r - 1][$c]) {
                    $runLen++;
                    if ($runLen === 5) $penalty += 3;
                    elseif ($runLen > 5) $penalty += 1;
                } else {
                    $runLen = 1;
                }
            }
        }
        for ($r = 0; $r < $size - 1; $r++) {
            for ($c = 0; $c < $size - 1; $c++) {
                $b = $cand[$r][$c];
                if ($b === $cand[$r][$c + 1] && $b === $cand[$r + 1][$c] && $b === $cand[$r + 1][$c + 1]) {
                    $penalty += 3;
                }
            }
        }
        $pct = ($darkCount * 100) / ($size * $size);
        $penalty += (int)(abs($pct - 50) / 5) * 10;

        if ($penalty < $bestPenalty) {
            $bestPenalty = $penalty;
            $bestMatrix = $cand;
        }
    }

    return $bestMatrix;
}

// ---------------------------------------------------------------------------
// 3. Compact Landscape Boarding-Pass PDF Ticket Generator (190mm x 85mm)
// ---------------------------------------------------------------------------

function generateGdgTicketPdf(array $event, array $registration): string {
    if (!function_exists('certWinAnsi') && is_file(__DIR__ . '/certificates.php')) {
        require_once __DIR__ . '/certificates.php';
    }

    // 190mm x 85mm landscape in PDF points (1 mm = 2.83464567 pt)
    $W = 538.58;
    $H = 240.94;

    $ticketCode = strtoupper(trim((string)($registration['ticket_code'] ?? $registration['ticketCode'] ?? $registration['id'] ?? 'GDG-EVT-000000')));
    $fullName = trim((string)($registration['full_name'] ?? $registration['fullName'] ?? 'Participant'));
    $email = trim((string)($registration['email'] ?? ''));
    $eventTitle = trim((string)($event['title'] ?? 'Événement GDG Lomé'));
    $startDate = (string)($event['event_date'] ?? $event['date'] ?? date('Y-m-d'));
    $endDate = $event['end_date'] ?? $event['endDate'] ?? null;
    $daysCount = max(1, (int)($event['days_count'] ?? $event['daysCount'] ?? 1));
    $startTime = substr(trim((string)($event['start_time'] ?? $event['startTime'] ?? '09:00')), 0, 5);
    $endTime = substr(trim((string)($event['end_time'] ?? $event['endTime'] ?? '16:00')), 0, 5);
    $venue = trim((string)($event['venue'] ?? 'Lomé, Togo'));

    $dateLabel = function_exists('certFormatFrenchDateRange')
        ? certFormatFrenchDateRange($startDate, is_string($endDate) ? $endDate : null)
        : $startDate;
    $durationLabel = $daysCount === 1 ? '1 jour' : "{$daysCount} jours";

    $toWin = static function (string $s): string {
        if (function_exists('certWinAnsi')) {
            return certWinAnsi($s);
        }
        $conv = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $s);
        return $conv !== false ? $conv : $s;
    };
    $esc = static function (string $win): string {
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $win);
    };
    $estWidth = static function (string $utf8, float $size, bool $bold = false) use ($toWin): float {
        $win = $toWin($utf8);
        if (function_exists('certEstimateWidth')) {
            return certEstimateWidth($win, $size, $bold);
        }
        return strlen($win) * $size * ($bold ? 0.56 : 0.52);
    };
    $wrap = static function (string $utf8, float $size, float $maxW, bool $bold = false): array {
        if (function_exists('certWrapText')) {
            return certWrapText($utf8, $size, $maxW, $bold);
        }
        return [mb_substr($utf8, 0, 48)];
    };

    // Helper: draw a filled circle (approximated with 4 cubic Beziers) for subtle ticket notches
    $drawCircle = static function (float $cx, float $cy, float $r, string $fillOp = 'f'): string {
        $k = $r * 0.55228475;
        return sprintf(
            '%.2f %.2f m %.2f %.2f %.2f %.2f %.2f %.2f c %.2f %.2f %.2f %.2f %.2f %.2f c %.2f %.2f %.2f %.2f %.2f %.2f c %.2f %.2f %.2f %.2f %.2f %.2f c %s',
            $cx + $r, $cy,
            $cx + $r, $cy + $k, $cx + $k, $cy + $r, $cx, $cy + $r,
            $cx - $k, $cy + $r, $cx - $r, $cy + $k, $cx - $r, $cy,
            $cx - $r, $cy - $k, $cx - $k, $cy - $r, $cx, $cy - $r,
            $cx + $k, $cy - $r, $cx + $r, $cy - $k, $cx + $r, $cy,
            $fillOp
        );
    };

    // Load GDG Lomé lockup logo
    $logoImg = null;
    $logoPath = dirname(__DIR__) . '/assets/logos/gdg-lome-lockup.png';
    if (is_file($logoPath) && function_exists('certDecodePngToPdfImage')) {
        $raw = @file_get_contents($logoPath);
        if (is_string($raw) && $raw !== '') {
            $logoImg = certDecodePngToPdfImage($raw);
        }
    }

    $yTop = static fn(float $top): float => $H - $top;
    $s = [];

    // Pure white ticket background + crisp outer border
    $s[] = sprintf('1 1 1 rg 0 0 %.2f %.2f re f', $W, $H);
    $s[] = sprintf('0.882 0.898 0.922 RG 0.8 w 0.4 0.4 %.2f %.2f re S', $W - 0.8, $H - 0.8);

    // Top thin 4-color Google accent bar across full width (height 4.5pt)
    $segW = $W / 4.0;
    $barColors = [
        [0.259, 0.522, 0.957], // #4285F4
        [0.918, 0.263, 0.208], // #EA4335
        [0.984, 0.737, 0.016], // #FBBC04
        [0.204, 0.659, 0.325], // #34A853
    ];
    foreach ($barColors as $idx => $rgb) {
        $s[] = sprintf(
            '%.3f %.3f %.3f rg %.2f %.2f %.2f 4.5 re f',
            $rgb[0], $rgb[1], $rgb[2],
            $idx * $segW, $H - 4.5, $segW + 0.5
        );
    }

    // Geometry: Left main section (~68% = 366pt), Right QR stub (~32% = 172.58pt)
    $tearX = 366.0;
    $leftPad = 20.0;
    $leftRight = $tearX - 18.0;
    $leftW = $leftRight - $leftPad; // 328pt

    // --- LEFT MAIN SECTION ---

    // Row 1: GDG Lomé logo (left) + BILLET D'ENTRÉE · CONFIRMÉ pill (right)
    $headerTop = 16.0;
    if ($logoImg !== null) {
        $aspect = $logoImg['width'] / max(1, $logoImg['height']);
        $logoH = 22.0;
        $logoW = min(132.0, $logoH * $aspect);
        $logoH = $logoW / $aspect;
        $logoY = $yTop($headerTop + $logoH);
        $s[] = sprintf('q %.2f 0 0 %.2f %.2f %.2f cm /ImLogo Do Q', $logoW, $logoH, $leftPad, $logoY);
    } else {
        $s[] = sprintf('0.067 0.094 0.153 rg BT /F2 12 Tf %.2f %.2f Td (GDG LOME) Tj ET', $leftPad, $yTop($headerTop + 14.0));
    }

    $pillText = "BILLET D'ENTRÉE · CONFIRMÉ";
    $ptw = $estWidth($pillText, 7.0, true);
    $pillW = $ptw + 18.0;
    $pillH = 16.0;
    $pillX = $leftRight - $pillW;
    $pillY = $yTop($headerTop + 3.0 + $pillH);
    $s[] = sprintf('0.910 0.941 0.996 rg %.2f %.2f %.2f %.2f re f', $pillX, $pillY, $pillW, $pillH);
    $s[] = sprintf(
        '0.098 0.404 0.824 rg BT /F2 7 Tf %.2f %.2f Td (%s) Tj ET',
        $pillX + 9.0,
        $pillY + 5.2,
        $esc($toWin($pillText))
    );

    // Event Title (up to 2 lines, bold 14pt)
    $titleTop = 50.0;
    $titleLines = array_slice($wrap($eventTitle, 14.0, $leftW, true), 0, 2);
    foreach ($titleLines as $line) {
        $s[] = sprintf(
            '0.067 0.094 0.153 rg BT /F2 14 Tf %.2f %.2f Td (%s) Tj ET',
            $leftPad,
            $yTop($titleTop + 13.0),
            $esc($toWin($line))
        );
        $titleTop += 17.5;
    }

    // Compact Event Meta Card (Date / Durée / Lieu / Horaire)
    $metaTop = max(76.0, $titleTop + 6.0);
    $metaH = 60.0;
    $metaY = $yTop($metaTop + $metaH);
    $s[] = sprintf('0.973 0.980 0.988 rg %.2f %.2f %.2f %.2f re f', $leftPad, $metaY, $leftW, $metaH);
    $s[] = sprintf('0.898 0.906 0.922 RG 0.6 w %.2f %.2f %.2f %.2f re S', $leftPad, $metaY, $leftW, $metaH);

    $drawMeta = static function (float $x, float $top, string $label, string $val, float $maxW) use (&$s, $yTop, $esc, $toWin, $wrap): void {
        $s[] = sprintf('0.420 0.447 0.502 rg BT /F2 6.2 Tf %.2f %.2f Td (%s) Tj ET', $x, $yTop($top + 6.2), $esc($toWin($label)));
        $vLines = $wrap($val, 8.6, $maxW, true);
        $vText = $vLines[0] ?? $val;
        $s[] = sprintf('0.067 0.094 0.153 rg BT /F2 8.6 Tf %.2f %.2f Td (%s) Tj ET', $x, $yTop($top + 16.5), $esc($toWin($vText)));
    };

    $c1X = $leftPad + 10.0;
    $c2X = $leftPad + $leftW * 0.63;
    $drawMeta($c1X, $metaTop + 7.0, 'DATE', $dateLabel, $leftW * 0.57);
    $drawMeta($c2X, $metaTop + 7.0, 'DURÉE', $durationLabel, $leftW * 0.33);
    $drawMeta($c1X, $metaTop + 34.0, 'LIEU', $venue, $leftW * 0.57);
    $drawMeta($c2X, $metaTop + 34.0, 'HORAIRE', "{$startTime} – {$endTime}", $leftW * 0.33);

    // Bottom-left Participant Block
    $partTop = $H - 54.0; // ~187pt from top
    $s[] = sprintf('0.420 0.447 0.502 rg BT /F2 6.5 Tf %.2f %.2f Td (PARTICIPANT) Tj ET', $leftPad, $yTop($partTop + 6.5));
    $nameLine = ($wrap($fullName, 12.0, $leftW, true))[0] ?? $fullName;
    $s[] = sprintf('0.067 0.094 0.153 rg BT /F2 12 Tf %.2f %.2f Td (%s) Tj ET', $leftPad, $yTop($partTop + 21.0), $esc($toWin($nameLine)));
    if ($email !== '') {
        $emailLine = ($wrap($email, 8.2, $leftW, false))[0] ?? $email;
        $s[] = sprintf('0.294 0.333 0.388 rg BT /F1 8.2 Tf %.2f %.2f Td (%s) Tj ET', $leftPad, $yTop($partTop + 34.0), $esc($toWin($emailLine)));
    }

    // --- VERTICAL DASHED TEAR-LINE + TOP & BOTTOM SEMICIRCULAR NOTCHES ---
    $s[] = sprintf('q 0.800 0.824 0.855 RG 0.9 w [3.5 3.5] 0 d %.2f 12 m %.2f %.2f l S Q', $tearX, $tearX, $H - 14.0);
    // Subtle top & bottom notches (white fill + crisp border stroke)
    $s[] = 'q 0.961 0.969 0.980 rg 0.882 0.898 0.922 RG 0.8 w ' . $drawCircle($tearX, 0.0, 7.5, 'B') . ' Q';
    $s[] = 'q 0.961 0.969 0.980 rg 0.882 0.898 0.922 RG 0.8 w ' . $drawCircle($tearX, $H - 4.5, 7.5, 'B') . ' Q';

    // --- RIGHT QR STUB ---
    $stubCx = $tearX + ($W - $tearX) / 2.0; // ~452.29pt

    $qrMatrix = qrEncodeMatrix($ticketCode);
    $qrN = count($qrMatrix);
    $qrBoxSize = 128.0;
    $quiet = 8.0;
    $qrInner = $qrBoxSize - 2.0 * $quiet;
    $modSize = $qrInner / max(1, $qrN);
    $qrBoxX = $stubCx - $qrBoxSize / 2.0;
    $qrBoxTop = 22.0;
    $qrBoxY = $yTop($qrBoxTop + $qrBoxSize);

    // Crisp QR Frame
    $s[] = sprintf('1 1 1 rg %.2f %.2f %.2f %.2f re f', $qrBoxX, $qrBoxY, $qrBoxSize, $qrBoxSize);
    $s[] = sprintf('0.898 0.906 0.922 RG 0.75 w %.2f %.2f %.2f %.2f re S', $qrBoxX, $qrBoxY, $qrBoxSize, $qrBoxSize);

    // Vector QR Modules
    $s[] = '0.067 0.094 0.153 rg';
    for ($r = 0; $r < $qrN; $r++) {
        for ($c = 0; $c < $qrN; $c++) {
            if ($qrMatrix[$r][$c]) {
                $mx = $qrBoxX + $quiet + $c * $modSize;
                $my = $qrBoxY + $quiet + ($qrN - 1 - $r) * $modSize;
                $s[] = sprintf('%.2f %.2f %.2f %.2f re f', $mx, $my, $modSize + 0.06, $modSize + 0.06);
            }
        }
    }

    // Monospace Ticket Code Pill below QR
    $codeTop = $qrBoxTop + $qrBoxSize + 10.0;
    $cw = $estWidth($ticketCode, 9.5, true);
    $codePillW = max($qrBoxSize, $cw + 18.0);
    $codePillH = 18.0;
    $codePillX = $stubCx - $codePillW / 2.0;
    $codePillY = $yTop($codeTop + $codePillH);
    $s[] = sprintf('0.945 0.961 0.976 rg %.2f %.2f %.2f %.2f re f', $codePillX, $codePillY, $codePillW, $codePillH);
    $s[] = sprintf(
        '0.067 0.094 0.153 rg BT /F3 9.5 Tf %.2f %.2f Td (%s) Tj ET',
        $stubCx - $cw / 2.0,
        $codePillY + 5.5,
        $esc($toWin($ticketCode))
    );

    // Short instruction below code
    $note1 = "Présenter à l'accueil";
    $n1w = $estWidth($note1, 7.2, false);
    $s[] = sprintf(
        '0.420 0.447 0.502 rg BT /F1 7.2 Tf %.2f %.2f Td (%s) Tj ET',
        $stubCx - $n1w / 2.0,
        $yTop($codeTop + $codePillH + 15.0),
        $esc($toWin($note1))
    );

    $note2 = 'GDG Lomé';
    $n2w = $estWidth($note2, 7.0, true);
    $s[] = sprintf(
        '0.294 0.333 0.388 rg BT /F2 7 Tf %.2f %.2f Td (%s) Tj ET',
        $stubCx - $n2w / 2.0,
        $yTop($codeTop + $codePillH + 26.0),
        $esc($toWin($note2))
    );

    $stream = implode("\n", $s);

    // Assemble PDF objects
    $objects = [];
    $addObj = static function (string $body) use (&$objects): int {
        $objects[] = $body;
        return count($objects);
    };

    $font1Id = $addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    $font2Id = $addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    $font3Id = $addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');

    $xobjects = [];
    if ($logoImg !== null && !empty($logoImg['data'])) {
        $logoData = (string)$logoImg['data'];
        $logoFilter = (string)($logoImg['filter'] ?? '/FlateDecode');
        $logoCs = (string)($logoImg['colorSpace'] ?? '/DeviceRGB');
        $logoBpc = (int)($logoImg['bpc'] ?? 8);
        $logoObjId = $addObj(
            sprintf(
                "<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace %s /BitsPerComponent %d /Filter %s /Length %d >>\nstream\n%s\nendstream",
                (int)$logoImg['width'],
                (int)$logoImg['height'],
                $logoCs,
                $logoBpc,
                $logoFilter,
                strlen($logoData),
                $logoData
            )
        );
        $xobjects['ImLogo'] = $logoObjId;
    }

    $compressed = gzcompress($stream);
    $contentId = $addObj(
        sprintf("<< /Filter /FlateDecode /Length %d >>\nstream\n%s\nendstream", strlen($compressed), $compressed)
    );

    $xobjDict = '';
    if (!empty($xobjects)) {
        $parts = [];
        foreach ($xobjects as $name => $id) {
            $parts[] = "/{$name} {$id} 0 R";
        }
        $xobjDict = ' /XObject << ' . implode(' ', $parts) . ' >>';
    }

    $pagesPlaceholderId = $addObj('');
    $pageId = $addObj(
        sprintf(
            '<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %.2f %.2f] /Resources << /Font << /F1 %d 0 R /F2 %d 0 R /F3 %d 0 R >>%s >> /Contents %d 0 R >>',
            $pagesPlaceholderId,
            $W,
            $H,
            $font1Id,
            $font2Id,
            $font3Id,
            $xobjDict,
            $contentId
        )
    );
    $objects[$pagesPlaceholderId - 1] = sprintf('<< /Type /Pages /Kids [%d 0 R] /Count 1 >>', $pageId);
    $catalogId = $addObj(sprintf('<< /Type /Catalog /Pages %d 0 R >>', $pagesPlaceholderId));

    $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    $offsets = [0];
    foreach ($objects as $idx => $body) {
        $offsets[] = strlen($pdf);
        $pdf .= ($idx + 1) . " 0 obj\n{$body}\nendobj\n";
    }
    $xrefPos = strlen($pdf);
    $pdf .= "xref\n0 " . (count($objects) + 1) . "\n0000000000 65535 f \n";
    for ($i = 1; $i <= count($objects); $i++) {
        $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
    }
    $pdf .= sprintf("trailer\n<< /Size %d /Root %d 0 R >>\nstartxref\n%d\n%%%%EOF\n", count($objects) + 1, $catalogId, $xrefPos);

    return $pdf;
}
