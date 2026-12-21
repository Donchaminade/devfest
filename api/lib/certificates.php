<?php
declare(strict_types=1);

/**
 * Générateur 100% dynamique d'attestations PDF A4 Paysage (297mm × 210mm) GDG Lomé.
 * - Zéro dépendance Composer (PDF 1.4 natif avec support PNG/JPEG XObjects + auto-scaling sponsors).
 * - Supporte ATTESTATION DE PARTICIPATION (participants) et ATTESTATION DE BÉNÉVOLAT (bénévoles).
 * - Suivi idempotent en base (certificate_deliveries) + envoi automatique J+3 pour les bénévoles.
 */

function certWinAnsi(string $text): string {
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $text = str_replace(
        ['—', '–', '’', '‘', '“', '”', '…', '•', 'œ', 'Œ', "\u{00A0}", "\u{202F}"],
        ['-', '-', "'", "'", '"', '"', '...', '*', 'oe', 'OE', ' ', ' '],
        $text
    );
    if (function_exists('iconv')) {
        $converted = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $text);
        if ($converted !== false) {
            return $converted;
        }
    }
    if (function_exists('mb_convert_encoding')) {
        return (string)@mb_convert_encoding($text, 'Windows-1252', 'UTF-8');
    }
    return preg_replace('/[^\x20-\x7E]/', '?', $text) ?? $text;
}

function certPdfEscape(string $winAnsi): string {
    return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $winAnsi);
}

function certHexToRgb(string $hex): array {
    $hex = ltrim(trim($hex), '#');
    if (strlen($hex) === 3) {
        $hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2];
    }
    if (strlen($hex) !== 6) {
        return [0.0, 0.0, 0.0];
    }
    return [
        round(hexdec(substr($hex, 0, 2)) / 255, 4),
        round(hexdec(substr($hex, 2, 2)) / 255, 4),
        round(hexdec(substr($hex, 4, 2)) / 255, 4),
    ];
}

function certEstimateWidth(string $winAnsi, float $fontSize, bool $bold = false, float $charSpace = 0.0): float {
    $narrow = "iIl1jft.,:;!'| ";
    $wide = "MWm@%#&";
    $units = 0.0;
    $len = strlen($winAnsi);
    for ($i = 0; $i < $len; $i++) {
        $c = $winAnsi[$i];
        $ord = ord($c);
        if (strpos($narrow, $c) !== false) {
            $units += 0.28;
        } elseif (strpos($wide, $c) !== false) {
            $units += 0.84;
        } elseif ($c >= 'A' && $c <= 'Z') {
            $units += 0.67;
        } elseif ($ord >= 192 && $ord <= 221) {
            $units += 0.67;
        } else {
            $units += 0.53;
        }
    }
    $extra = $len > 1 ? ($len - 1) * $charSpace : 0.0;
    return $units * $fontSize * ($bold ? 1.05 : 1.0) + $extra;
}

/**
 * @return string[]
 */
function certWrapText(string $utf8Text, float $fontSize, float $maxWidth, bool $bold = false): array {
    $paragraphs = explode("\n", trim($utf8Text));
    $lines = [];
    foreach ($paragraphs as $para) {
        $words = preg_split('/\s+/', trim($para)) ?: [];
        if (empty($words)) {
            continue;
        }
        $current = '';
        foreach ($words as $word) {
            $candidate = $current === '' ? $word : ($current . ' ' . $word);
            if (certEstimateWidth(certWinAnsi($candidate), $fontSize, $bold) <= $maxWidth || $current === '') {
                $current = $candidate;
            } else {
                $lines[] = $current;
                $current = $word;
            }
        }
        if ($current !== '') {
            $lines[] = $current;
        }
    }
    return $lines ?: [''];
}

/**
 * Parseur PNG pur PHP (RGB, RGBA composité sur fond blanc, Palette, Grayscale) -> flux FlateDecode DeviceRGB.
 */
function certDecodePngToPdfImage(string $bytes): ?array {
    if (strlen($bytes) < 33 || substr($bytes, 0, 8) !== "\x89PNG\r\n\x1a\n") {
        return null;
    }
    $pos = 8;
    $len = strlen($bytes);
    $w = 0;
    $h = 0;
    $bitDepth = 0;
    $colorType = 0;
    $interlace = 0;
    $palette = '';
    $trns = '';
    $idat = '';

    while ($pos + 8 <= $len) {
        $chunkLen = unpack('N', substr($bytes, $pos, 4))[1];
        $chunkType = substr($bytes, $pos + 4, 4);
        $dataStart = $pos + 8;
        if ($dataStart + $chunkLen > $len) {
            break;
        }
        $chunkData = substr($bytes, $dataStart, $chunkLen);
        $pos = $dataStart + $chunkLen + 4;

        if ($chunkType === 'IHDR' && $chunkLen >= 13) {
            $hdr = unpack('Nw/Nh/Cdepth/Cctype/Ccomp/Cfilt/Cinterlace', $chunkData);
            $w = (int)$hdr['w'];
            $h = (int)$hdr['h'];
            $bitDepth = (int)$hdr['depth'];
            $colorType = (int)$hdr['ctype'];
            $interlace = (int)$hdr['interlace'];
        } elseif ($chunkType === 'PLTE') {
            $palette = $chunkData;
        } elseif ($chunkType === 'tRNS') {
            $trns = $chunkData;
        } elseif ($chunkType === 'IDAT') {
            $idat .= $chunkData;
        } elseif ($chunkType === 'IEND') {
            break;
        }
    }

    if ($w <= 0 || $h <= 0 || $bitDepth !== 8 || $interlace !== 0 || $idat === '') {
        return null;
    }

    $bppMap = [0 => 1, 2 => 3, 3 => 1, 4 => 2, 6 => 4];
    if (!isset($bppMap[$colorType])) {
        return null;
    }
    $bpp = $bppMap[$colorType];

    $raw = @gzuncompress($idat);
    if ($raw === false) {
        return null;
    }
    $stride = $w * $bpp;
    if (strlen($raw) < $h * ($stride + 1)) {
        return null;
    }

    $prev = str_repeat("\x00", $stride);
    $rgbOut = '';
    $offset = 0;

    for ($y = 0; $y < $h; $y++) {
        $filter = ord($raw[$offset]);
        $offset++;
        $row = substr($raw, $offset, $stride);
        $offset += $stride;

        $recon = $row;
        if ($filter === 1) {
            for ($i = $bpp; $i < $stride; $i++) {
                $recon[$i] = chr((ord($recon[$i]) + ord($recon[$i - $bpp])) & 0xFF);
            }
        } elseif ($filter === 2) {
            for ($i = 0; $i < $stride; $i++) {
                $recon[$i] = chr((ord($recon[$i]) + ord($prev[$i])) & 0xFF);
            }
        } elseif ($filter === 3) {
            for ($i = 0; $i < $stride; $i++) {
                $left = $i >= $bpp ? ord($recon[$i - $bpp]) : 0;
                $up = ord($prev[$i]);
                $recon[$i] = chr((ord($recon[$i]) + (($left + $up) >> 1)) & 0xFF);
            }
        } elseif ($filter === 4) {
            for ($i = 0; $i < $stride; $i++) {
                $a = $i >= $bpp ? ord($recon[$i - $bpp]) : 0;
                $b = ord($prev[$i]);
                $c = $i >= $bpp ? ord($prev[$i - $bpp]) : 0;
                $p = $a + $b - $c;
                $pa = abs($p - $a);
                $pb = abs($p - $b);
                $pc = abs($p - $c);
                $pr = ($pa <= $pb && $pa <= $pc) ? $a : ($pb <= $pc ? $b : $c);
                $recon[$i] = chr((ord($recon[$i]) + $pr) & 0xFF);
            }
        }
        $prev = $recon;

        if ($colorType === 2) {
            $rgbOut .= $recon;
        } elseif ($colorType === 6) {
            $lineRgb = '';
            for ($x = 0; $x < $w; $x++) {
                $idx = $x * 4;
                $r = ord($recon[$idx]);
                $g = ord($recon[$idx + 1]);
                $b = ord($recon[$idx + 2]);
                $a = ord($recon[$idx + 3]);
                if ($a === 255) {
                    $lineRgb .= chr($r) . chr($g) . chr($b);
                } elseif ($a === 0) {
                    $lineRgb .= "\xFF\xFF\xFF";
                } else {
                    $inv = 255 - $a;
                    $nr = (int)(($r * $a + 255 * $inv) / 255);
                    $ng = (int)(($g * $a + 255 * $inv) / 255);
                    $nb = (int)(($b * $a + 255 * $inv) / 255);
                    $lineRgb .= chr($nr) . chr($ng) . chr($nb);
                }
            }
            $rgbOut .= $lineRgb;
        } elseif ($colorType === 0) {
            $lineRgb = '';
            for ($x = 0; $x < $w; $x++) {
                $v = $recon[$x];
                $lineRgb .= $v . $v . $v;
            }
            $rgbOut .= $lineRgb;
        } elseif ($colorType === 4) {
            $lineRgb = '';
            for ($x = 0; $x < $w; $x++) {
                $v = ord($recon[$x * 2]);
                $a = ord($recon[$x * 2 + 1]);
                $nv = (int)(($v * $a + 255 * (255 - $a)) / 255);
                $c = chr($nv);
                $lineRgb .= $c . $c . $c;
            }
            $rgbOut .= $lineRgb;
        } elseif ($colorType === 3) {
            $palLen = strlen($palette);
            $trnsLen = strlen($trns);
            $lineRgb = '';
            for ($x = 0; $x < $w; $x++) {
                $pi = ord($recon[$x]);
                $off = $pi * 3;
                $r = $off < $palLen ? ord($palette[$off]) : 255;
                $g = ($off + 1) < $palLen ? ord($palette[$off + 1]) : 255;
                $b = ($off + 2) < $palLen ? ord($palette[$off + 2]) : 255;
                $a = $pi < $trnsLen ? ord($trns[$pi]) : 255;
                if ($a < 255) {
                    $inv = 255 - $a;
                    $r = (int)(($r * $a + 255 * $inv) / 255);
                    $g = (int)(($g * $a + 255 * $inv) / 255);
                    $b = (int)(($b * $a + 255 * $inv) / 255);
                }
                $lineRgb .= chr($r) . chr($g) . chr($b);
            }
            $rgbOut .= $lineRgb;
        }
    }

    $compressed = gzcompress($rgbOut, 6);
    if ($compressed === false) {
        return null;
    }

    return [
        'width' => $w,
        'height' => $h,
        'filter' => '/FlateDecode',
        'colorSpace' => '/DeviceRGB',
        'bpc' => 8,
        'data' => $compressed,
    ];
}

function certDecodeJpegToPdfImage(string $bytes): ?array {
    $len = strlen($bytes);
    if ($len < 4 || substr($bytes, 0, 2) !== "\xFF\xD8") {
        return null;
    }
    $pos = 2;
    while ($pos + 4 < $len) {
        if (ord($bytes[$pos]) !== 0xFF) {
            break;
        }
        while ($pos < $len && ord($bytes[$pos]) === 0xFF) {
            $pos++;
        }
        if ($pos >= $len) {
            break;
        }
        $marker = ord($bytes[$pos]);
        $pos++;
        if ($marker === 0xD9 || $marker === 0xDA) {
            break;
        }
        if ($pos + 2 > $len) {
            break;
        }
        $segLen = unpack('n', substr($bytes, $pos, 2))[1];
        if (in_array($marker, [0xC0, 0xC1, 0xC2], true) && $pos + 8 <= $len) {
            $info = unpack('Cbpc/nh/nw/Ccomp', substr($bytes, $pos + 2, 6));
            $comp = (int)$info['comp'];
            $cs = $comp === 1 ? '/DeviceGray' : ($comp === 4 ? '/DeviceCMYK' : '/DeviceRGB');
            return [
                'width' => (int)$info['w'],
                'height' => (int)$info['h'],
                'filter' => '/DCTDecode',
                'colorSpace' => $cs,
                'bpc' => (int)$info['bpc'],
                'data' => $bytes,
            ];
        }
        $pos += $segLen;
    }
    return null;
}

function certDecodeImageBytes(string $bytes): ?array {
    if ($bytes === '') {
        return null;
    }
    if (substr($bytes, 0, 8) === "\x89PNG\r\n\x1a\n") {
        return certDecodePngToPdfImage($bytes);
    }
    if (substr($bytes, 0, 2) === "\xFF\xD8") {
        return certDecodeJpegToPdfImage($bytes);
    }
    if (substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP' && function_exists('imagecreatefromstring')) {
        $im = @imagecreatefromstring($bytes);
        if ($im !== false) {
            $w = imagesx($im);
            $h = imagesy($im);
            $canvas = imagecreatetruecolor($w, $h);
            $white = imagecolorallocate($canvas, 255, 255, 255);
            imagefill($canvas, 0, 0, $white);
            imagecopy($canvas, $im, 0, 0, 0, 0, $w, $h);
            ob_start();
            imagepng($canvas, null, 6);
            $pngBytes = (string)ob_get_clean();
            imagedestroy($im);
            imagedestroy($canvas);
            return certDecodePngToPdfImage($pngBytes);
        }
    }
    return null;
}

function certLoadLogoImage(string $logoUrl): ?array {
    $url = trim($logoUrl);
    if ($url === '') {
        return null;
    }

    $apiDir = dirname(__DIR__);
    $repoDir = dirname($apiDir);

    $pathOnly = parse_url($url, PHP_URL_PATH) ?: $url;
    $baseName = pathinfo($pathOnly, PATHINFO_FILENAME);
    $safeBase = preg_replace('/[^a-zA-Z0-9._-]/', '', (string)$baseName);

    $candidates = [];
    if ($safeBase !== '') {
        $candidates[] = $apiDir . '/assets/partners/' . $safeBase . '.png';
        $candidates[] = $apiDir . '/assets/logos/' . $safeBase . '.png';
    }

    $rel = ltrim((string)$pathOnly, '/');
    if (str_starts_with($rel, 'uploads/')) {
        $candidates[] = $apiDir . '/' . $rel;
    } elseif (str_starts_with($rel, 'api/uploads/')) {
        $candidates[] = $repoDir . '/' . $rel;
    } elseif (str_starts_with($rel, 'images/')) {
        $candidates[] = $repoDir . '/public/' . $rel;
    } elseif (is_file($url)) {
        $candidates[] = $url;
    }

    foreach ($candidates as $file) {
        if (is_file($file) && is_readable($file)) {
            $bytes = @file_get_contents($file);
            if ($bytes !== false) {
                $decoded = certDecodeImageBytes($bytes);
                if ($decoded !== null) {
                    return $decoded;
                }
            }
        }
    }

    if (preg_match('#^https?://#i', $url)) {
        $cacheFile = rtrim(sys_get_temp_dir(), '/\\') . '/gdg_cert_img_' . md5($url);
        $bytes = null;
        if (is_file($cacheFile) && (time() - (int)@filemtime($cacheFile)) < 86400) {
            $cached = @file_get_contents($cacheFile);
            if ($cached !== false && $cached !== '') {
                $bytes = $cached;
            }
        }
        if ($bytes === null) {
            $ctx = stream_context_create([
                'http' => ['timeout' => 3.0, 'follow_location' => 1, 'user_agent' => 'GDG-Lome-Certificates/1.0'],
                'ssl' => ['verify_peer' => false, 'verify_peer_name' => false],
            ]);
            $fetched = @file_get_contents($url, false, $ctx);
            if ($fetched !== false && strlen($fetched) > 64 && strlen($fetched) < 5 * 1024 * 1024) {
                $bytes = $fetched;
                @file_put_contents($cacheFile, $bytes);
            }
        }
        if ($bytes !== null) {
            return certDecodeImageBytes($bytes);
        }
    }

    return null;
}

/**
 * Moteur PDF 1.4 A4 Paysage (841.89 × 595.28 pt).
 */
final class GdgCertificatePdf {
    public float $width = 841.89;
    public float $height = 595.28;
    private string $stream = '';
    /** @var array<string, array> */
    private array $images = [];
    private int $imageSeq = 0;

    private function yPdf(float $yTop): float {
        return $this->height - $yTop;
    }

    public function rect(
        float $x,
        float $yTop,
        float $w,
        float $h,
        ?string $fillHex = null,
        ?string $strokeHex = null,
        float $lineWidth = 0.75
    ): void {
        $yBottom = $this->height - $yTop - $h;
        $this->stream .= "q\n";
        if ($fillHex !== null) {
            [$r, $g, $b] = certHexToRgb($fillHex);
            $this->stream .= sprintf("%.4F %.4F %.4F rg\n", $r, $g, $b);
        }
        if ($strokeHex !== null) {
            [$r, $g, $b] = certHexToRgb($strokeHex);
            $this->stream .= sprintf("%.4F %.4F %.4F RG\n%.2F w\n", $r, $g, $b, $lineWidth);
        }
        $op = ($fillHex !== null && $strokeHex !== null) ? 'B' : ($fillHex !== null ? 'f' : 'S');
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F re %s\nQ\n", $x, $yBottom, $w, $h, $op);
    }

    public function roundedRect(
        float $x,
        float $yTop,
        float $w,
        float $h,
        float $r,
        ?string $fillHex = null,
        ?string $strokeHex = null,
        float $lineWidth = 0.75
    ): void {
        $r = min($r, $w / 2, $h / 2);
        $k = 0.5522847498 * $r;
        $x0 = $x;
        $x1 = $x + $w;
        $y0 = $this->height - $yTop - $h;
        $y1 = $this->height - $yTop;

        $this->stream .= "q\n";
        if ($fillHex !== null) {
            [$cr, $cg, $cb] = certHexToRgb($fillHex);
            $this->stream .= sprintf("%.4F %.4F %.4F rg\n", $cr, $cg, $cb);
        }
        if ($strokeHex !== null) {
            [$cr, $cg, $cb] = certHexToRgb($strokeHex);
            $this->stream .= sprintf("%.4F %.4F %.4F RG\n%.2F w\n", $cr, $cg, $cb, $lineWidth);
        }

        $p = sprintf("%.2F %.2F m\n", $x0 + $r, $y0);
        $p .= sprintf("%.2F %.2F l\n", $x1 - $r, $y0);
        $p .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $x1 - $r + $k, $y0, $x1, $y0 + $r - $k, $x1, $y0 + $r);
        $p .= sprintf("%.2F %.2F l\n", $x1, $y1 - $r);
        $p .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $x1, $y1 - $r + $k, $x1 - $r + $k, $y1, $x1 - $r, $y1);
        $p .= sprintf("%.2F %.2F l\n", $x0 + $r, $y1);
        $p .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $x0 + $r - $k, $y1, $x0, $y1 - $r + $k, $x0, $y1 - $r);
        $p .= sprintf("%.2F %.2F l\n", $x0, $y0 + $r);
        $p .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $x0, $y0 + $r - $k, $x0 + $r - $k, $y0, $x0 + $r, $y0);

        $op = ($fillHex !== null && $strokeHex !== null) ? 'B' : ($fillHex !== null ? 'f' : 'S');
        $this->stream .= $p . $op . "\nQ\n";
    }

    public function circle(float $cx, float $cyTop, float $r, string $fillHex): void {
        $cy = $this->yPdf($cyTop);
        $k = 0.5522847498 * $r;
        [$cr, $cg, $cb] = certHexToRgb($fillHex);
        $this->stream .= "q\n";
        $this->stream .= sprintf("%.4F %.4F %.4F rg\n", $cr, $cg, $cb);
        $this->stream .= sprintf("%.2F %.2F m\n", $cx + $r, $cy);
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $cx + $r, $cy + $k, $cx + $k, $cy + $r, $cx, $cy + $r);
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $cx - $k, $cy + $r, $cx - $r, $cy + $k, $cx - $r, $cy);
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $cx - $r, $cy - $k, $cx - $k, $cy - $r, $cx, $cy - $r);
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F %.2F %.2F c\n", $cx + $k, $cy - $r, $cx + $r, $cy - $k, $cx + $r, $cy);
        $this->stream .= "f\nQ\n";
    }

    public function line(
        float $x1,
        float $y1Top,
        float $x2,
        float $y2Top,
        string $strokeHex = '#E5E7EB',
        float $lineWidth = 0.75
    ): void {
        [$r, $g, $b] = certHexToRgb($strokeHex);
        $this->stream .= sprintf(
            "q\n%.4F %.4F %.4F RG\n%.2F w\n1 J\n%.2F %.2F m %.2F %.2F l S\nQ\n",
            $r, $g, $b, $lineWidth,
            $x1, $this->yPdf($y1Top),
            $x2, $this->yPdf($y2Top)
        );
    }

    public function chevron(float $cx, float $cyTop, float $size, string $direction, string $strokeHex, float $lineWidth = 3.0): void {
        $cy = $this->yPdf($cyTop);
        [$r, $g, $b] = certHexToRgb($strokeHex);
        $dx = $direction === 'left' ? $size : -$size;
        $this->stream .= sprintf(
            "q\n%.4F %.4F %.4F RG\n%.2F w\n1 J 1 j\n%.2F %.2F m %.2F %.2F l %.2F %.2F l S\nQ\n",
            $r, $g, $b, $lineWidth,
            $cx + $dx, $cy + $size * 0.75,
            $cx, $cy,
            $cx + $dx, $cy - $size * 0.75
        );
    }

    public function text(
        float $x,
        float $yTop,
        string $utf8Text,
        float $fontSize = 11.0,
        bool $bold = false,
        string $colorHex = '#1F2937',
        string $align = 'left',
        float $charSpace = 0.0,
        bool $italic = false
    ): void {
        $win = certWinAnsi($utf8Text);
        $w = certEstimateWidth($win, $fontSize, $bold, $charSpace);
        if ($align === 'right') {
            $x -= $w;
        } elseif ($align === 'center') {
            $x -= ($w / 2.0);
        }
        $fontRef = $bold ? '/F2' : ($italic ? '/F3' : '/F1');
        [$r, $g, $b] = certHexToRgb($colorHex);
        $escaped = certPdfEscape($win);
        $tc = $charSpace > 0.0 ? sprintf("%.2F Tc\n", $charSpace) : '';
        $this->stream .= sprintf(
            "q\n%.4F %.4F %.4F rg\nBT\n%s%s %.2F Tf\n%.2F %.2F Td\n(%s) Tj\nET\nQ\n",
            $r, $g, $b, $tc, $fontRef, $fontSize, $x, $this->yPdf($yTop), $escaped
        );
    }

    public function image(array $img, float $x, float $yTop, float $w, float $h): void {
        $this->imageSeq++;
        $name = 'Im' . $this->imageSeq;
        $this->images[$name] = $img;
        $yBottom = $this->height - $yTop - $h;
        $this->stream .= sprintf(
            "q\n%.2F 0 0 %.2F %.2F %.2F cm\n/%s Do\nQ\n",
            $w, $h, $x, $yBottom, $name
        );
    }

    public function output(): string {
        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        $objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';

        $xObjEntries = [];
        $nextObj = 8;
        foreach ($this->images as $name => $img) {
            $objId = $nextObj++;
            $xObjEntries[] = "/{$name} {$objId} 0 R";
            $dict = sprintf(
                "<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace %s /BitsPerComponent %d /Filter %s /Length %d >>",
                (int)$img['width'],
                (int)$img['height'],
                $img['colorSpace'],
                (int)$img['bpc'],
                $img['filter'],
                strlen($img['data'])
            );
            $objects[$objId] = $dict . "\nstream\n" . $img['data'] . "\nendstream";
        }

        $xObjDict = !empty($xObjEntries) ? (' /XObject << ' . implode(' ', $xObjEntries) . ' >>') : '';
        $objects[3] = sprintf(
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2F %.2F] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >>%s >> /Contents 7 0 R >>',
            $this->width,
            $this->height,
            $xObjDict
        );
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        $objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
        $objects[6] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>';

        $compressedStream = gzcompress($this->stream, 6);
        if ($compressedStream !== false) {
            $objects[7] = '<< /Filter /FlateDecode /Length ' . strlen($compressedStream) . " >>\nstream\n" . $compressedStream . "\nendstream";
        } else {
            $objects[7] = '<< /Length ' . strlen($this->stream) . " >>\nstream\n" . $this->stream . "\nendstream";
        }

        ksort($objects);
        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [0];
        foreach ($objects as $num => $body) {
            $offsets[$num] = strlen($pdf);
            $pdf .= $num . " 0 obj\n" . $body . "\nendobj\n";
        }
        $xrefPos = strlen($pdf);
        $count = count($objects) + 1;
        $pdf .= "xref\n0 {$count}\n0000000000 65535 f \n";
        for ($i = 1; $i < $count; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $pdf .= "trailer\n<< /Size {$count} /Root 1 0 R >>\nstartxref\n{$xrefPos}\n%%EOF";
        return $pdf;
    }
}

function certFormatFrenchDateRange(?string $startDate, ?string $endDate = null): string {
    $months = [
        1 => 'janvier', 2 => 'février', 3 => 'mars', 4 => 'avril',
        5 => 'mai', 6 => 'juin', 7 => 'juillet', 8 => 'août',
        9 => 'septembre', 10 => 'octobre', 11 => 'novembre', 12 => 'décembre',
    ];
    $s = trim((string)$startDate);
    if ($s === '') {
        return '';
    }
    try {
        $d1 = new DateTimeImmutable($s);
    } catch (Throwable $e) {
        return $s;
    }
    $m1 = $months[(int)$d1->format('n')] ?? $d1->format('m');
    $e = trim((string)$endDate);
    if ($e !== '' && $e !== $s) {
        try {
            $d2 = new DateTimeImmutable($e);
            if ($d2 > $d1) {
                $m2 = $months[(int)$d2->format('n')] ?? $d2->format('m');
                if ($d1->format('Y-m') === $d2->format('Y-m')) {
                    return sprintf('du %d au %d %s %s', (int)$d1->format('j'), (int)$d2->format('j'), $m1, $d1->format('Y'));
                }
                return sprintf('du %d %s au %d %s %s', (int)$d1->format('j'), $m1, (int)$d2->format('j'), $m2, $d2->format('Y'));
            }
        } catch (Throwable $ex) {
            // ignore
        }
    }
    return sprintf('le %d %s %s', (int)$d1->format('j'), $m1, $d1->format('Y'));
}

function certFormatFrenchIssueDate(?string $isoDate = null): string {
    $months = [
        1 => 'janvier', 2 => 'février', 3 => 'mars', 4 => 'avril',
        5 => 'mai', 6 => 'juin', 7 => 'juillet', 8 => 'août',
        9 => 'septembre', 10 => 'octobre', 11 => 'novembre', 12 => 'décembre',
    ];
    try {
        $tz = new DateTimeZone('Africa/Lome');
        $d = $isoDate ? new DateTimeImmutable($isoDate, $tz) : new DateTimeImmutable('now', $tz);
    } catch (Throwable $e) {
        $d = new DateTimeImmutable('now');
    }
    $m = $months[(int)$d->format('n')] ?? $d->format('m');
    return sprintf('%d %s %s', (int)$d->format('j'), $m, $d->format('Y'));
}

/**
 * Génère le PDF binaire d'une attestation A4 Paysage GDG Lomé.
 */
/**
 * Décodeur PNG pur PHP -> pixels RGBA bruts (8 bits, non entrelacé).
 * Retourne ['w' => int, 'h' => int, 'rgba' => string] ou null.
 */
function certDecodePngToRgba(string $bytes): ?array {
    if (strlen($bytes) < 33 || substr($bytes, 0, 8) !== "\x89PNG\r\n\x1a\n") {
        return null;
    }
    $pos = 8;
    $len = strlen($bytes);
    $w = 0; $h = 0; $bitDepth = 0; $colorType = 0; $interlace = 0;
    $palette = ''; $trns = ''; $idat = '';
    while ($pos + 8 <= $len) {
        $chunkLen = unpack('N', substr($bytes, $pos, 4))[1];
        $chunkType = substr($bytes, $pos + 4, 4);
        $dataStart = $pos + 8;
        if ($dataStart + $chunkLen > $len) {
            break;
        }
        $chunkData = substr($bytes, $dataStart, $chunkLen);
        $pos = $dataStart + $chunkLen + 4;
        if ($chunkType === 'IHDR' && $chunkLen >= 13) {
            $hdr = unpack('Nw/Nh/Cdepth/Cctype/Ccomp/Cfilt/Cinterlace', $chunkData);
            $w = (int)$hdr['w']; $h = (int)$hdr['h'];
            $bitDepth = (int)$hdr['depth']; $colorType = (int)$hdr['ctype']; $interlace = (int)$hdr['interlace'];
        } elseif ($chunkType === 'PLTE') {
            $palette = $chunkData;
        } elseif ($chunkType === 'tRNS') {
            $trns = $chunkData;
        } elseif ($chunkType === 'IDAT') {
            $idat .= $chunkData;
        } elseif ($chunkType === 'IEND') {
            break;
        }
    }
    if ($w <= 0 || $h <= 0 || $bitDepth !== 8 || $interlace !== 0 || $idat === '') {
        return null;
    }
    $bppMap = [0 => 1, 2 => 3, 3 => 1, 4 => 2, 6 => 4];
    if (!isset($bppMap[$colorType])) {
        return null;
    }
    $bpp = $bppMap[$colorType];
    $raw = @gzuncompress($idat);
    if ($raw === false) {
        return null;
    }
    $stride = $w * $bpp;
    if (strlen($raw) < $h * ($stride + 1)) {
        return null;
    }
    $prev = str_repeat("\x00", $stride);
    $rgba = '';
    $offset = 0;
    for ($y = 0; $y < $h; $y++) {
        $filter = ord($raw[$offset]);
        $offset++;
        $recon = substr($raw, $offset, $stride);
        $offset += $stride;
        if ($filter === 1) {
            for ($i = $bpp; $i < $stride; $i++) {
                $recon[$i] = chr((ord($recon[$i]) + ord($recon[$i - $bpp])) & 0xFF);
            }
        } elseif ($filter === 2) {
            for ($i = 0; $i < $stride; $i++) {
                $recon[$i] = chr((ord($recon[$i]) + ord($prev[$i])) & 0xFF);
            }
        } elseif ($filter === 3) {
            for ($i = 0; $i < $stride; $i++) {
                $left = $i >= $bpp ? ord($recon[$i - $bpp]) : 0;
                $recon[$i] = chr((ord($recon[$i]) + (($left + ord($prev[$i])) >> 1)) & 0xFF);
            }
        } elseif ($filter === 4) {
            for ($i = 0; $i < $stride; $i++) {
                $a = $i >= $bpp ? ord($recon[$i - $bpp]) : 0;
                $b = ord($prev[$i]);
                $c = $i >= $bpp ? ord($prev[$i - $bpp]) : 0;
                $p = $a + $b - $c;
                $pa = abs($p - $a); $pb = abs($p - $b); $pc = abs($p - $c);
                $pr = ($pa <= $pb && $pa <= $pc) ? $a : ($pb <= $pc ? $b : $c);
                $recon[$i] = chr((ord($recon[$i]) + $pr) & 0xFF);
            }
        }
        $prev = $recon;
        for ($x = 0; $x < $w; $x++) {
            if ($colorType === 6) {
                $rgba .= substr($recon, $x * 4, 4);
            } elseif ($colorType === 2) {
                $rgba .= substr($recon, $x * 3, 3) . "\xFF";
            } elseif ($colorType === 0) {
                $v = $recon[$x];
                $rgba .= $v . $v . $v . "\xFF";
            } elseif ($colorType === 4) {
                $v = $recon[$x * 2];
                $rgba .= $v . $v . $v . $recon[$x * 2 + 1];
            } else {
                $pi = ord($recon[$x]);
                $off = $pi * 3;
                $r = $off < strlen($palette) ? $palette[$off] : "\xFF";
                $g = ($off + 1) < strlen($palette) ? $palette[$off + 1] : "\xFF";
                $b = ($off + 2) < strlen($palette) ? $palette[$off + 2] : "\xFF";
                $a = $pi < strlen($trns) ? $trns[$pi] : "\xFF";
                $rgba .= $r . $g . $b . $a;
            }
        }
    }
    return ['w' => $w, 'h' => $h, 'rgba' => $rgba];
}

/** Boîte englobante des pixels dont l'alpha dépasse $minAlpha (recadrage des marges transparentes). */
function certRgbaAlphaBounds(array $img, int $minAlpha = 8): array {
    $w = $img['w']; $h = $img['h']; $d = $img['rgba'];
    $minX = $w; $minY = $h; $maxX = -1; $maxY = -1;
    for ($y = 0; $y < $h; $y++) {
        $rowOff = $y * $w * 4;
        for ($x = 0; $x < $w; $x++) {
            if (ord($d[$rowOff + $x * 4 + 3]) > $minAlpha) {
                if ($x < $minX) { $minX = $x; }
                if ($x > $maxX) { $maxX = $x; }
                if ($y < $minY) { $minY = $y; }
                if ($y > $maxY) { $maxY = $y; }
            }
        }
    }
    if ($maxX < 0) {
        return [0, 0, $w, $h];
    }
    return [$minX, $minY, $maxX - $minX + 1, $maxY - $minY + 1];
}

/**
 * Compose la signature manuscrite de Seti AFANOU et le cachet officiel GDG Lomé
 * sur un fond blanc, en respectant la transparence alpha (aucun fond noir ni halo).
 * Le cachet est posé à droite de la signature avec un léger chevauchement.
 * Retourne une image PDF (DeviceRGB / FlateDecode) ou null si un fichier manque.
 */
function certBuildOfficialSignatureBlock(): ?array {
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }
    $dir = dirname(__DIR__) . '/assets/signatures/';
    $sigBytes = @file_get_contents($dir . 'signature_seti.png');
    $stampBytes = @file_get_contents($dir . 'cachet_gdg_lome.png');
    if ($sigBytes === false || $stampBytes === false) {
        $cache = null;
        return null;
    }
    $sig = certDecodePngToRgba($sigBytes);
    $stamp = certDecodePngToRgba($stampBytes);
    if ($sig === null || $stamp === null) {
        $cache = null;
        return null;
    }

    // Résolution de travail : ~5 px par point PDF.
    $sigBox = certRgbaAlphaBounds($sig, 8);
    $stampBox = certRgbaAlphaBounds($stamp, 8);
    $sigTargetH = 330;                                   // hauteur signature (px)
    $stampTargetH = (int)round($sigTargetH * 46.0 / 66.0); // cachet un peu plus petit
    $overlapPx = (int)round($sigTargetH * 10.0 / 66.0);

    $sigW = max(1, (int)round($sigBox[2] * $sigTargetH / $sigBox[3]));
    $stampW = max(1, (int)round($stampBox[2] * $stampTargetH / $stampBox[3]));

    $canvasW = $sigW + $stampW - $overlapPx;
    $canvasH = max($sigTargetH, $stampTargetH);
    $canvas = array_fill(0, $canvasW * $canvasH * 3, 255);

    $layers = [
        [$sig, $sigBox, 0, (int)(($canvasH - $sigTargetH) / 2), $sigW, $sigTargetH],
        [$stamp, $stampBox, $sigW - $overlapPx, (int)(($canvasH - $stampTargetH) / 2), $stampW, $stampTargetH],
    ];

    foreach ($layers as [$src, $box, $dstX, $dstY, $dstW, $dstH]) {
        [$bx, $by, $bw, $bh] = $box;
        $sw = $src['w'];
        $sd = $src['rgba'];
        $scaleX = $bw / $dstW;
        $scaleY = $bh / $dstH;
        for ($y = 0; $y < $dstH; $y++) {
            $sy = $by + ($y + 0.5) * $scaleY - 0.5;
            $y0 = (int)floor($sy); $fy = $sy - $y0;
            $y1 = $y0 + 1;
            $y0 = max($by, min($by + $bh - 1, $y0));
            $y1 = max($by, min($by + $bh - 1, $y1));
            for ($x = 0; $x < $dstW; $x++) {
                $sx = $bx + ($x + 0.5) * $scaleX - 0.5;
                $x0 = (int)floor($sx); $fx = $sx - $x0;
                $x1 = $x0 + 1;
                $x0 = max($bx, min($bx + $bw - 1, $x0));
                $x1 = max($bx, min($bx + $bw - 1, $x1));

                $i00 = ($y0 * $sw + $x0) * 4;
                $i10 = ($y0 * $sw + $x1) * 4;
                $i01 = ($y1 * $sw + $x0) * 4;
                $i11 = ($y1 * $sw + $x1) * 4;
                $w00 = (1 - $fx) * (1 - $fy);
                $w10 = $fx * (1 - $fy);
                $w01 = (1 - $fx) * $fy;
                $w11 = $fx * $fy;

                // Interpolation prémultipliée par l'alpha (évite les franges sombres).
                $a00 = ord($sd[$i00 + 3]); $a10 = ord($sd[$i10 + 3]);
                $a01 = ord($sd[$i01 + 3]); $a11 = ord($sd[$i11 + 3]);
                $alpha = $a00 * $w00 + $a10 * $w10 + $a01 * $w01 + $a11 * $w11;
                if ($alpha < 0.5) {
                    continue;
                }
                $cx = $dstX + $x;
                $cy = $dstY + $y;
                if ($cx < 0 || $cy < 0 || $cx >= $canvasW || $cy >= $canvasH) {
                    continue;
                }
                $dstIdx = ($cy * $canvasW + $cx) * 3;
                $af = $alpha / 255.0;
                for ($ch = 0; $ch < 3; $ch++) {
                    $pre = ord($sd[$i00 + $ch]) * $a00 * $w00
                         + ord($sd[$i10 + $ch]) * $a10 * $w10
                         + ord($sd[$i01 + $ch]) * $a01 * $w01
                         + ord($sd[$i11 + $ch]) * $a11 * $w11;
                    $col = $pre / $alpha;
                    $canvas[$dstIdx + $ch] = (int)round($col * $af + $canvas[$dstIdx + $ch] * (1 - $af));
                }
            }
        }
    }

    $rgb = '';
    $count = $canvasW * $canvasH * 3;
    for ($i = 0; $i < $count; $i += 3) {
        $rgb .= chr($canvas[$i]) . chr($canvas[$i + 1]) . chr($canvas[$i + 2]);
    }
    $compressed = gzcompress($rgb, 6);
    if ($compressed === false) {
        $cache = null;
        return null;
    }
    $cache = [
        'width' => $canvasW,
        'height' => $canvasH,
        'filter' => '/FlateDecode',
        'colorSpace' => '/DeviceRGB',
        'bpc' => 8,
        'data' => $compressed,
    ];
    return $cache;
}

function generateGdgCertificatePdf(array $payload): string {
    $pdf = new GdgCertificatePdf();
    $W = $pdf->width;   // 841.89
    $H = $pdf->height;  // 595.28
    $cx = $W / 2.0;

    $type = ($payload['type'] ?? 'participant') === 'volunteer' ? 'volunteer' : 'participant';
    $recipientName = trim((string)($payload['recipientName'] ?? 'Participant GDG Lomé'));
    if ($recipientName === '') {
        $recipientName = $type === 'volunteer' ? 'Bénévole GDG Lomé' : 'Participant GDG Lomé';
    }
    $roleLabel = trim((string)($payload['roleLabel'] ?? ''));
    $eventTitle = trim((string)($payload['eventTitle'] ?? 'GDG Lomé'));
    $eventDate = trim((string)($payload['eventDate'] ?? ''));
    $eventEndDate = trim((string)($payload['eventEndDate'] ?? ''));
    $eventVenue = trim((string)($payload['eventVenue'] ?? 'Lomé, Togo'));
    $verificationCode = trim((string)($payload['verificationCode'] ?? 'GDGLOME-CERT-PREVIEW'));
    $verifyUrl = trim((string)($payload['verifyUrl'] ?? ''));
    $issuedDateFr = certFormatFrenchIssueDate($payload['issuedAt'] ?? null);
    $sponsors = is_array($payload['sponsors'] ?? null) ? array_values($payload['sponsors']) : [];

    // Charte officielle GDG Lomé
    $blue = '#4285F4';
    $red = '#EA4335';
    $yellow = '#FBBC04';
    $green = '#34A853';
    $ink = '#111827';
    $charcoal = '#1F2937';
    $muted = '#5F6368';
    $subtle = '#9AA0A6';
    $border = '#E5E7EB';
    $borderMid = '#D1D5DB';

    // 1. Papier blanc immaculé
    $pdf->rect(0, 0, $W, $H, '#FFFFFF');

    // 2. Cadre architectural double + barre supérieure 4 couleurs GDG
    $mOuter = 20.0;
    $mInner = 27.0;
    $pdf->rect($mOuter, $mOuter, $W - 2 * $mOuter, $H - 2 * $mOuter, null, $border, 0.9);
    $pdf->rect($mInner, $mInner, $W - 2 * $mInner, $H - 2 * $mInner, null, $borderMid, 0.55);

    $barW = ($W - 2 * $mInner) / 4.0;
    $barH = 4.5;
    $pdf->rect($mInner, $mInner, $barW, $barH, $blue);
    $pdf->rect($mInner + $barW, $mInner, $barW, $barH, $red);
    $pdf->rect($mInner + 2 * $barW, $mInner, $barW, $barH, $yellow);
    $pdf->rect($mInner + 3 * $barW, $mInner, $barW, $barH, $green);

    // Coins architecturaux L aux 4 angles
    $cLen = 18.0;
    $cPad = 35.0;
    $pdf->line($cPad, $cPad + 6, $cPad + $cLen, $cPad + 6, $blue, 1.5);
    $pdf->line($cPad, $cPad + 6, $cPad, $cPad + 6 + $cLen, $blue, 1.5);
    $pdf->line($W - $cPad - $cLen, $cPad + 6, $W - $cPad, $cPad + 6, $green, 1.5);
    $pdf->line($W - $cPad, $cPad + 6, $W - $cPad, $cPad + 6 + $cLen, $green, 1.5);
    $pdf->line($cPad, $H - $cPad, $cPad + $cLen, $H - $cPad, $yellow, 1.5);
    $pdf->line($cPad, $H - $cPad - $cLen, $cPad, $H - $cPad, $yellow, 1.5);
    $pdf->line($W - $cPad - $cLen, $H - $cPad, $W - $cPad, $H - $cPad, $red, 1.5);
    $pdf->line($W - $cPad, $H - $cPad - $cLen, $W - $cPad, $H - $cPad, $red, 1.5);

    // Motif discret < > GDG dans les marges latérales
    $pdf->chevron(56.0, 250.0, 14.0, 'left', '#F1F3F4', 3.2);
    $pdf->chevron($W - 56.0, 250.0, 14.0, 'right', '#F1F3F4', 3.2);

    // 3. En-tête officiel GDG Lomé
    $lockupImg = certLoadLogoImage('/images/logos/gdg-lome-lockup.png');
    if ($lockupImg !== null && $lockupImg['height'] > 0) {
        $targetH = 34.0;
        $ratio = $lockupImg['width'] / $lockupImg['height'];
        $targetW = $targetH * $ratio;
        $pdf->image($lockupImg, $cx - ($targetW / 2.0), 46.0, $targetW, $targetH);
    } else {
        $pdf->text($cx, 72.0, 'Google Developer Group Lomé', 18.0, true, $charcoal, 'center');
    }

    $pdf->text($cx, 95.0, 'GOOGLE DEVELOPER GROUP  ·  LOMÉ, TOGO', 8.0, false, $muted, 'center', 1.4);

    $miniW = 24.0;
    $miniStart = $cx - ($miniW * 2.0);
    $pdf->rect($miniStart, 105.0, $miniW, 2.2, $blue);
    $pdf->rect($miniStart + $miniW, 105.0, $miniW, 2.2, $red);
    $pdf->rect($miniStart + 2 * $miniW, 105.0, $miniW, 2.2, $yellow);
    $pdf->rect($miniStart + 3 * $miniW, 105.0, $miniW, 2.2, $green);

    // 4. Badge catégorie + Titre principal
    $eyebrowText = $type === 'volunteer' ? 'ENGAGEMENT COMMUNAUTAIRE' : 'CERTIFICAT OFFICIEL';
    $eyebrowBg = $type === 'volunteer' ? '#ECFDF5' : '#EFF6FF';
    $eyebrowBorder = $type === 'volunteer' ? '#A7F3D0' : '#BFDBFE';
    $eyebrowColor = $type === 'volunteer' ? '#15803D' : '#1D4ED8';
    $pillW = $type === 'volunteer' ? 196.0 : 154.0;
    $pdf->roundedRect($cx - $pillW / 2.0, 120.0, $pillW, 20.0, 10.0, $eyebrowBg, $eyebrowBorder, 0.7);
    $pdf->text($cx, 133.2, $eyebrowText, 7.8, true, $eyebrowColor, 'center', 1.1);

    $mainTitle = $type === 'volunteer' ? 'ATTESTATION DE BÉNÉVOLAT' : 'ATTESTATION DE PARTICIPATION';
    $pdf->text($cx, 170.0, $mainTitle, 25.5, true, $charcoal, 'center', 1.2);

    // 5. Destinataire
    $leadText = $type === 'volunteer'
        ? 'Décernée avec toute notre reconnaissance à'
        : 'Est officiellement décernée à';
    $pdf->text($cx, 196.0, $leadText, 10.5, false, $muted, 'center', 0.0, true);

    $nameSize = 31.0;
    $maxNameW = 640.0;
    while ($nameSize > 19.0 && certEstimateWidth(certWinAnsi($recipientName), $nameSize, true) > $maxNameW) {
        $nameSize -= 1.5;
    }
    $pdf->text($cx, 236.0, $recipientName, $nameSize, true, $ink, 'center');

    $nameLineW = min(420.0, max(240.0, certEstimateWidth(certWinAnsi($recipientName), $nameSize, true) + 44.0));
    $pdf->line($cx - $nameLineW / 2.0, 247.0, $cx + $nameLineW / 2.0, 247.0, $borderMid, 0.9);

    $bodyStartY = 273.0;
    if ($type === 'volunteer' && $roleLabel !== '') {
        $roleDisplay = 'Rôle : ' . $roleLabel;
        $rolePillW = min(460.0, max(160.0, certEstimateWidth(certWinAnsi($roleDisplay), 9.5, true) + 32.0));
        $pdf->roundedRect($cx - $rolePillW / 2.0, 255.0, $rolePillW, 21.0, 10.5, '#F8FAFC', '#CBD5E1', 0.7);
        $pdf->text($cx, 269.0, $roleDisplay, 9.5, true, $charcoal, 'center');
        $bodyStartY = 294.0;
    }

    // 6. Texte officiel dynamique de l'événement
    $datePhrase = certFormatFrenchDateRange($eventDate, $eventEndDate);
    $dateSegment = $datePhrase !== '' ? (' ' . $datePhrase) : '';
    $venueSegment = $eventVenue !== '' ? (' à ' . $eventVenue) : '';

    if ($type === 'volunteer') {
        $roleSentence = $roleLabel !== '' ? (" en qualité de « {$roleLabel} »") : '';
        $bodyText = "En reconnaissance de son engagement remarquable et de sa contribution bénévole{$roleSentence} lors de l'événement « {$eventTitle} », organisé par le Google Developer Group Lomé{$dateSegment}{$venueSegment}.";
    } else {
        $bodyText = "Pour sa participation active à l'événement « {$eventTitle} », organisé par le Google Developer Group Lomé{$dateSegment}{$venueSegment}.";
    }

    $lines = certWrapText($bodyText, 11.2, 620.0, false);
    $yCursor = $bodyStartY;
    foreach (array_slice($lines, 0, 3) as $line) {
        $pdf->text($cx, $yCursor, $line, 11.2, false, '#374151', 'center');
        $yCursor += 17.5;
    }

    // 7. Zone basse : lieu & date de délivrance (gauche) + signature officielle du Lead (droite)
    //    Signature manuscrite de Seti AFANOU + cachet officiel GDG Lomé (assets/signatures/).
    $sigTopY = 344.0;

    $leftX = 78.0;
    $markImg = certLoadLogoImage('/images/logos/gdg-mark.png');
    if ($markImg !== null && $markImg['height'] > 0) {
        $mH = 22.0;
        $mW = $mH * ($markImg['width'] / $markImg['height']);
        $pdf->image($markImg, $leftX, $sigTopY + 30.0, $mW, $mH);
        $leftTextX = $leftX + $mW + 12.0;
    } else {
        $leftTextX = $leftX;
    }
    $pdf->text($leftTextX, $sigTopY + 40.0, 'GDG Lomé', 13.0, true, $charcoal, 'left');
    $pdf->text($leftTextX, $sigTopY + 53.0, 'Google Developer Group Lomé  ·  Lomé, Togo', 8.2, false, $muted, 'left');
    $pdf->line($leftX, $sigTopY + 68.0, $leftX + 250.0, $sigTopY + 68.0, $borderMid, 0.8);
    $pdf->text($leftX, $sigTopY + 81.0, 'Délivré à Lomé, le ' . $issuedDateFr, 9.0, false, $muted, 'left');

    $signBlockW = 236.0;
    $signCenterX = $W - 78.0 - $signBlockW / 2.0;
    $signImg = certBuildOfficialSignatureBlock();
    $imgBottomY = $sigTopY + 64.0;
    if ($signImg !== null && $signImg['height'] > 0) {
        $imgH = 64.0;
        $imgW = $imgH * ($signImg['width'] / $signImg['height']);
        if ($imgW > $signBlockW + 30.0) {
            $imgW = $signBlockW + 30.0;
            $imgH = $imgW * ($signImg['height'] / $signImg['width']);
        }
        $pdf->image($signImg, $signCenterX - $imgW / 2.0, $imgBottomY - $imgH, $imgW, $imgH);
    }
    $pdf->line($signCenterX - $signBlockW / 2.0, $sigTopY + 68.0, $signCenterX + $signBlockW / 2.0, $sigTopY + 68.0, $borderMid, 0.8);
    $pdf->text($signCenterX, $sigTopY + 81.0, 'Seti AFANOU', 10.5, true, $charcoal, 'center');
    $pdf->text($signCenterX, $sigTopY + 93.0, 'Lead du GDG Lomé', 8.5, false, $muted, 'center', 0.0, true);

    // 8. Bandeau inférieur dédié Sponsors & Partenaires (auto-ajusté, zéro débordement)
    $stripTopY = 456.0;
    $pdf->line(52.0, $stripTopY, $W - 52.0, $stripTopY, $border, 0.8);

    if (empty($sponsors)) {
        $pdf->text($cx, 492.0, 'GOOGLE DEVELOPER GROUP LOMÉ  -  COMMUNAUTÉ DES DÉVELOPPEURS DU TOGO', 8.0, true, $muted, 'center', 1.0);
        $pdf->text($cx, 509.0, 'gdg.community.dev/gdg-lome', 8.5, false, $subtle, 'center');
    } else {
        $pdf->text($cx, $stripTopY + 14.0, 'AVEC LE SOUTIEN DE NOS SPONSORS & PARTENAIRES', 7.4, true, $muted, 'center', 1.1);

        $displaySponsors = array_slice($sponsors, 0, 24);
        $total = count($displaySponsors);

        $areaX = 54.0;
        $areaW = $W - 2 * $areaX;
        $areaTopY = $stripTopY + 21.0;
        $areaBottomY = $H - 41.0;
        $areaH = $areaBottomY - $areaTopY;

        if ($total <= 7) {
            $rowsCount = 1;
            $gapX = 16.0;
            $gapY = 0.0;
            $maxCellW = 104.0;
        } elseif ($total <= 16) {
            $rowsCount = 2;
            $gapX = 12.0;
            $gapY = 8.0;
            $maxCellW = 90.0;
        } else {
            $rowsCount = 3;
            $gapX = 9.0;
            $gapY = 5.0;
            $maxCellW = 78.0;
        }

        $perRow = (int)ceil($total / $rowsCount);
        $rowH = ($areaH - ($rowsCount - 1) * $gapY) / $rowsCount;
        $maxLogoH = min(38.0, max(15.0, $rowH - 4.0));
        $cellW = min($maxCellW, ($areaW - ($perRow - 1) * $gapX) / max(1, $perRow));

        $rows = array_chunk($displaySponsors, $perRow);
        $actualRows = count($rows);
        $totalGridH = $actualRows * $rowH + ($actualRows - 1) * $gapY;
        $gridStartY = $areaTopY + max(0.0, ($areaH - $totalGridH) / 2.0);

        foreach ($rows as $rIdx => $rowItems) {
            $nInRow = count($rowItems);
            $rowTotalW = $nInRow * $cellW + ($nInRow - 1) * $gapX;
            $rowStartX = $cx - ($rowTotalW / 2.0);
            $slotY = $gridStartY + $rIdx * ($rowH + $gapY);

            foreach ($rowItems as $cIdx => $sp) {
                $slotX = $rowStartX + $cIdx * ($cellW + $gapX);
                $spName = trim((string)($sp['name'] ?? 'Partenaire'));
                $spLogoUrl = trim((string)($sp['logoUrl'] ?? ($sp['logo_url'] ?? '')));

                $img = $spLogoUrl !== '' ? certLoadLogoImage($spLogoUrl) : null;
                if ($img !== null && $img['width'] > 0 && $img['height'] > 0) {
                    $boxInnerW = max(20.0, $cellW - 4.0);
                    $boxInnerH = $maxLogoH;
                    $scale = min($boxInnerW / $img['width'], $boxInnerH / $img['height']);
                    $drawW = $img['width'] * $scale;
                    $drawH = $img['height'] * $scale;
                    $imgX = $slotX + ($cellW - $drawW) / 2.0;
                    $imgY = $slotY + ($rowH - $drawH) / 2.0;
                    $pdf->image($img, $imgX, $imgY, $drawW, $drawH);
                } else {
                    $pillH = min(20.0, $maxLogoH);
                    $pillY = $slotY + ($rowH - $pillH) / 2.0;
                    $pdf->roundedRect($slotX + 1.0, $pillY, $cellW - 2.0, $pillH, 4.0, '#F8FAFC', '#E5E7EB', 0.6);
                    $label = strlen($spName) > 16 ? (substr($spName, 0, 14) . '..') : $spName;
                    $fSize = $rowsCount >= 3 ? 6.5 : 7.5;
                    $pdf->text($slotX + $cellW / 2.0, $pillY + ($pillH / 2.0) + ($fSize * 0.34), $label, $fSize, true, $charcoal, 'center');
                }
            }
        }
    }

    return $pdf->output();
}

/* ============================================================================
 * BASE DE DONNÉES, RÉSOLUTION DES ÉLIGIBLES & ENVOI (MANUEL + AUTO J+3)
 * ============================================================================ */

function ensureCertificatesReady(PDO $pdo): void {
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS certificate_deliveries (
            id VARCHAR(80) PRIMARY KEY,
            event_id VARCHAR(80) NOT NULL,
            edition_id VARCHAR(80) NULL,
            recipient_type ENUM('participant', 'volunteer') NOT NULL,
            recipient_id VARCHAR(120) NOT NULL,
            recipient_name VARCHAR(180) NOT NULL,
            recipient_email VARCHAR(220) NOT NULL,
            role_label VARCHAR(200) NOT NULL DEFAULT '',
            verification_code VARCHAR(80) NOT NULL UNIQUE,
            sent_at DATETIME NULL,
            trigger_mode ENUM('manual', 'auto_j3') NOT NULL DEFAULT 'manual',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_cert_event_recipient (event_id, recipient_type, recipient_email),
            INDEX idx_cert_event (event_id),
            INDEX idx_cert_code (verification_code),
            INDEX idx_cert_type (recipient_type)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    try {
        $chk = $pdo->prepare(
            "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_settings' AND COLUMN_NAME = 'auto_certificates_j3'"
        );
        $chk->execute();
        if ((int)$chk->fetchColumn() === 0) {
            $pdo->exec('ALTER TABLE site_settings ADD COLUMN auto_certificates_j3 TINYINT(1) NOT NULL DEFAULT 1');
        }
    } catch (Throwable $e) {
        // Ignore if site_settings doesn't exist yet
    }

    ensureEventCertificatesColumn($pdo);
}

/**
 * Auto-migration idempotente : events.certificates_enabled (attestations de participation par événement).
 */
function ensureEventCertificatesColumn(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    try {
        $chk = $pdo->prepare(
            "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events' AND COLUMN_NAME = 'certificates_enabled'"
        );
        $chk->execute();
        if ((int)$chk->fetchColumn() === 0) {
            $pdo->exec('ALTER TABLE events ADD COLUMN certificates_enabled TINYINT(1) NOT NULL DEFAULT 1');
        }
    } catch (Throwable $e) {
        // Colonne probablement déjà présente ou table events absente
    }
}

const CERT_PARTICIPATION_DISABLED_MESSAGE = 'Les attestations de participation sont désactivées pour cet événement. Activez-les dans la fiche événement pour les générer.';

/**
 * Indique si les attestations de participation sont activées pour un événement (activées par défaut).
 */
function certEventParticipationEnabled(PDO $pdo, array $event): bool {
    ensureEventCertificatesColumn($pdo);
    if (array_key_exists('certificates_enabled', $event) && $event['certificates_enabled'] !== null) {
        return (int)$event['certificates_enabled'] !== 0;
    }
    try {
        $stmt = $pdo->prepare('SELECT certificates_enabled FROM events WHERE id = ? LIMIT 1');
        $stmt->execute([(string)($event['id'] ?? '')]);
        $val = $stmt->fetchColumn();
        if ($val === false || $val === null) {
            return true;
        }
        return (int)$val !== 0;
    } catch (Throwable $e) {
        return true;
    }
}

/**
 * Convertit une valeur booléenne reçue (bool, 0/1, "false", "off"...) en 0/1.
 */
function certParseBoolFlag($value, int $default = 1): int {
    if ($value === null || $value === '') {
        return $default;
    }
    if (is_bool($value)) {
        return $value ? 1 : 0;
    }
    if (is_numeric($value)) {
        return ((int)$value) !== 0 ? 1 : 0;
    }
    $v = strtolower(trim((string)$value));
    if (in_array($v, ['false', 'off', 'no', 'non', 'disabled'], true)) {
        return 0;
    }
    if (in_array($v, ['true', 'on', 'yes', 'oui', 'enabled'], true)) {
        return 1;
    }
    return $default;
}

function isAutoCertificatesJ3Enabled(PDO $pdo): bool {
    ensureCertificatesReady($pdo);
    try {
        $val = $pdo->query('SELECT auto_certificates_j3 FROM site_settings WHERE id = 1')->fetchColumn();
        if ($val === false || $val === null) {
            return true;
        }
        return (bool)$val;
    } catch (Throwable $e) {
        return true;
    }
}

function certGenerateVerificationCode(string $eventDate = ''): string {
    $year = preg_match('/^(\d{4})/', $eventDate, $m) ? $m[1] : date('Y');
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $rand = '';
    for ($i = 0; $i < 6; $i++) {
        $rand .= $chars[random_int(0, strlen($chars) - 1)];
    }
    return "GDGLOME-{$year}-CERT-{$rand}";
}

function certSlugify(string $text): string {
    $text = certWinAnsi($text);
    $text = strtolower($text);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? 'attestation';
    return trim($text, '-') ?: 'attestation';
}

function certFetchEventSponsors(PDO $pdo, array $event): array {
    $evtId = (string)($event['id'] ?? '');
    $evtSlug = (string)($event['slug'] ?? '');
    try {
        $rows = $pdo->query('SELECT id, name, logo_url, tier, event_ids_json, is_global FROM sponsors WHERE active = 1 ORDER BY display_order ASC, name ASC')->fetchAll();
    } catch (Throwable $e) {
        return [];
    }

    $matched = [];
    $globals = [];
    foreach ($rows as $r) {
        $eventIds = json_decode((string)($r['event_ids_json'] ?? '[]'), true);
        if (!is_array($eventIds)) {
            $eventIds = [];
        }
        $item = [
            'id' => (string)$r['id'],
            'name' => (string)$r['name'],
            'logoUrl' => (string)$r['logo_url'],
            'tier' => (string)($r['tier'] ?? ''),
        ];
        if (($evtId !== '' && in_array($evtId, $eventIds, true)) || ($evtSlug !== '' && in_array($evtSlug, $eventIds, true))) {
            $matched[] = $item;
        } elseif (!empty($r['is_global'])) {
            $globals[] = $item;
        }
    }

    if (!empty($matched)) {
        return $matched;
    }
    return $globals;
}

function certListEligibleParticipants(PDO $pdo, array $event): array {
    ensureCertificatesReady($pdo);
    $evtId = (string)$event['id'];
    $evtSlug = (string)($event['slug'] ?? '');

    try {
        $stmt = $pdo->prepare(
            "SELECT id, full_name, email, organization, status, created_at
             FROM event_registrations
             WHERE (event_id = ? OR event_id = ?) AND (status IS NULL OR status = 'approved')
             ORDER BY full_name ASC"
        );
        $stmt->execute([$evtId, $evtSlug]);
        $rows = $stmt->fetchAll();
    } catch (Throwable $e) {
        $rows = [];
    }

    $sentMap = certGetDeliveriesMap($pdo, $evtId, 'participant');
    $seenEmails = [];
    $result = [];

    foreach ($rows as $r) {
        $email = strtolower(trim((string)($r['email'] ?? '')));
        if ($email === '' || isset($seenEmails[$email])) {
            continue;
        }
        $seenEmails[$email] = true;
        $deliv = $sentMap[$email] ?? null;
        $result[] = [
            'recipientId' => (string)$r['id'],
            'recipientType' => 'participant',
            'fullName' => trim((string)$r['full_name']) ?: 'Participant',
            'email' => $email,
            'roleLabel' => trim((string)($r['organization'] ?? '')),
            'sent' => $deliv !== null && !empty($deliv['sent_at']),
            'sentAt' => $deliv['sent_at'] ?? null,
            'triggerMode' => $deliv['trigger_mode'] ?? null,
            'verificationCode' => $deliv['verification_code'] ?? null,
        ];
    }
    return $result;
}

function certListEligibleVolunteers(PDO $pdo, array $event): array {
    ensureCertificatesReady($pdo);
    $evtId = (string)$event['id'];
    $evtSlug = (string)($event['slug'] ?? '');
    $evtYear = preg_match('/^(\d{4})/', (string)($event['event_date'] ?? ''), $ym) ? $ym[1] : '';

    $sentMap = certGetDeliveriesMap($pdo, $evtId, 'volunteer');
    $seenEmails = [];
    $result = [];

    // 1. Candidatures Bénévoles acceptées via Calls
    try {
        $stmt = $pdo->query(
            "SELECT id, full_name, email, role_or_title, organization, extra_json, decided_at, created_at
             FROM call_applications
             WHERE call_type = 'benevoles' AND status = 'accepted'
             ORDER BY full_name ASC"
        );
        foreach ($stmt->fetchAll() as $r) {
            $email = strtolower(trim((string)($r['email'] ?? '')));
            if ($email === '' || isset($seenEmails[$email])) {
                continue;
            }
            $extra = json_decode((string)($r['extra_json'] ?? '{}'), true);
            if (!is_array($extra)) {
                $extra = [];
            }
            $appEvt = trim((string)($extra['eventId'] ?? ($extra['event_id'] ?? ($extra['eventSlug'] ?? ''))));
            if ($appEvt !== '' && $appEvt !== $evtId && $appEvt !== $evtSlug) {
                continue;
            }
            $seenEmails[$email] = true;
            $roleParts = array_filter([
                trim((string)($r['role_or_title'] ?? '')),
                trim((string)($extra['cellule'] ?? ($extra['pole'] ?? ''))),
            ]);
            $roleLabel = !empty($roleParts) ? implode(' · ', array_unique($roleParts)) : 'Bénévole';
            $deliv = $sentMap[$email] ?? null;
            $result[] = [
                'recipientId' => 'call-' . (string)$r['id'],
                'recipientType' => 'volunteer',
                'fullName' => trim((string)$r['full_name']) ?: 'Bénévole',
                'email' => $email,
                'roleLabel' => $roleLabel,
                'source' => 'call_applications',
                'sent' => $deliv !== null && !empty($deliv['sent_at']),
                'sentAt' => $deliv['sent_at'] ?? null,
                'triggerMode' => $deliv['trigger_mode'] ?? null,
                'verificationCode' => $deliv['verification_code'] ?? null,
            ];
        }
    } catch (Throwable $e) {
        // ignore
    }

    // 2. Bénévoles enregistrés dans la table volunteers avec email renseigné
    try {
        $vRows = $pdo->query(
            "SELECT id, name, email, role, cellule, editions_json
             FROM volunteers
             WHERE is_example = 0 AND email IS NOT NULL AND TRIM(email) != ''
             ORDER BY name ASC"
        )->fetchAll();
        foreach ($vRows as $v) {
            $email = strtolower(trim((string)($v['email'] ?? '')));
            if ($email === '' || isset($seenEmails[$email])) {
                continue;
            }
            $editions = json_decode((string)($v['editions_json'] ?? '[]'), true);
            if (is_array($editions) && !empty($editions) && $evtYear !== '') {
                $edStr = implode(' ', array_map('strval', $editions));
                $matchesYear = str_contains($edStr, $evtYear) || str_contains(strtolower($edStr), strtolower((string)($event['title'] ?? '')));
                if (!$matchesYear && count($editions) > 0 && preg_match('/\b20\d{2}\b/', $edStr)) {
                    continue;
                }
            }
            $seenEmails[$email] = true;
            $roleParts = array_filter([
                trim((string)($v['role'] ?? '')),
                trim((string)($v['cellule'] ?? '')),
            ]);
            $roleLabel = !empty($roleParts) ? implode(' · ', array_unique($roleParts)) : 'Bénévole';
            $deliv = $sentMap[$email] ?? null;
            $result[] = [
                'recipientId' => 'vol-' . (string)$v['id'],
                'recipientType' => 'volunteer',
                'fullName' => trim((string)$v['name']) ?: 'Bénévole',
                'email' => $email,
                'roleLabel' => $roleLabel,
                'source' => 'volunteers',
                'sent' => $deliv !== null && !empty($deliv['sent_at']),
                'sentAt' => $deliv['sent_at'] ?? null,
                'triggerMode' => $deliv['trigger_mode'] ?? null,
                'verificationCode' => $deliv['verification_code'] ?? null,
            ];
        }
    } catch (Throwable $e) {
        // ignore
    }

    return $result;
}

function certGetDeliveriesMap(PDO $pdo, string $eventId, string $recipientType): array {
    $stmt = $pdo->prepare(
        'SELECT * FROM certificate_deliveries WHERE event_id = ? AND recipient_type = ?'
    );
    $stmt->execute([$eventId, $recipientType]);
    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[strtolower(trim((string)$row['recipient_email']))] = $row;
    }
    return $map;
}

function certSendCertificatesForEvent(
    PDO $pdo,
    array $event,
    string $recipientType,
    array $filterRecipientIds = [],
    array $filterEmails = [],
    bool $force = false,
    string $triggerMode = 'manual',
    ?string $verifyBaseUrl = null
): array {
    ensureCertificatesReady($pdo);
    $type = $recipientType === 'volunteer' ? 'volunteer' : 'participant';
    $evtId = (string)$event['id'];
    if ($type === 'participant' && !certEventParticipationEnabled($pdo, $event)) {
        return [
            'eventId' => $evtId,
            'type' => 'participant',
            'sent' => 0,
            'skipped' => 0,
            'failed' => 0,
            'disabled' => true,
            'message' => CERT_PARTICIPATION_DISABLED_MESSAGE,
            'results' => [],
        ];
    }
    $evtTitle = (string)($event['title'] ?? 'Événement GDG Lomé');
    $evtSlug = (string)($event['slug'] ?? certSlugify($evtTitle));

    $eligible = $type === 'volunteer'
        ? certListEligibleVolunteers($pdo, $event)
        : certListEligibleParticipants($pdo, $event);

    $sponsors = certFetchEventSponsors($pdo, $event);
    $filterIdsNorm = array_map('strval', $filterRecipientIds);
    $filterEmailsNorm = array_map(static fn($e) => strtolower(trim((string)$e)), $filterEmails);
    $hasFilter = !empty($filterIdsNorm) || !empty($filterEmailsNorm);

    $sent = 0;
    $skipped = 0;
    $failed = 0;
    $results = [];

    foreach ($eligible as $person) {
        $email = strtolower(trim((string)$person['email']));
        $rid = (string)$person['recipientId'];
        if ($hasFilter) {
            $matchId = in_array($rid, $filterIdsNorm, true);
            $matchEmail = in_array($email, $filterEmailsNorm, true);
            if (!$matchId && !$matchEmail) {
                continue;
            }
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $failed++;
            $results[] = ['email' => $email, 'name' => $person['fullName'], 'status' => 'invalid_email'];
            continue;
        }
        if (!empty($person['sent']) && !$force) {
            $skipped++;
            $results[] = [
                'email' => $email,
                'name' => $person['fullName'],
                'status' => 'skipped_already_sent',
                'verificationCode' => $person['verificationCode'],
            ];
            continue;
        }

        $code = !empty($person['verificationCode'])
            ? (string)$person['verificationCode']
            : certGenerateVerificationCode((string)($event['event_date'] ?? ''));

        $verifyUrl = $verifyBaseUrl
            ? (rtrim($verifyBaseUrl, '/') . '/certificates/verify/' . rawurlencode($code))
            : ('https://devfest-beta.vercel.app');

        $pdfBytes = generateGdgCertificatePdf([
            'type' => $type,
            'recipientName' => $person['fullName'],
            'roleLabel' => $type === 'volunteer' ? (string)($person['roleLabel'] ?? '') : '',
            'eventTitle' => $evtTitle,
            'eventDate' => (string)($event['event_date'] ?? ''),
            'eventEndDate' => (string)($event['end_date'] ?? ''),
            'eventVenue' => (string)($event['venue'] ?? 'Lomé, Togo'),
            'verificationCode' => $code,
            'verifyUrl' => $verifyUrl,
            'sponsors' => $sponsors,
        ]);

        $filename = 'Attestation-GDG-Lome-' . certSlugify($evtSlug . '-' . $person['fullName']) . '.pdf';
        $subject = $type === 'volunteer'
            ? "Votre attestation de bénévolat — {$evtTitle} (GDG Lomé)"
            : "Votre attestation de participation — {$evtTitle} (GDG Lomé)";

        $roleLine = ($type === 'volunteer' && !empty($person['roleLabel']))
            ? " en tant que « {$person['roleLabel']} »"
            : '';

        $body = $type === 'volunteer'
            ? "Bonjour {$person['fullName']},\n\n"
              . "Un immense merci pour votre engagement et votre précieuse contribution bénévole{$roleLine} lors de « {$evtTitle} ».\n\n"
              . "Vous trouverez en pièce jointe votre attestation officielle de bénévolat GDG Lomé au format PDF (A4), prête à être conservée ou partagée sur LinkedIn.\n\n"
              . "Code de vérification d'authenticité : {$code}\n\n"
              . "Merci encore de faire rayonner la communauté tech togolaise !\n"
              . "L'équipe d'organisation — GDG Lomé"
            : "Bonjour {$person['fullName']},\n\n"
              . "Merci d'avoir participé à « {$evtTitle} » organisé par le Google Developer Group Lomé !\n\n"
              . "Vous trouverez en pièce jointe votre attestation officielle de participation au format PDF (A4), prête à être téléchargée ou partagée sur vos réseaux professionnels.\n\n"
              . "Code de vérification d'authenticité : {$code}\n\n"
              . "À très bientôt pour les prochains rendez-vous GDG Lomé !\n"
              . "L'équipe d'organisation — GDG Lomé";

        $attachments = [
            [
                'filename' => $filename,
                'contentType' => 'application/pdf',
                'data' => $pdfBytes,
            ],
        ];

        $ok = function_exists('sendNotificationEmail')
            ? sendNotificationEmail($email, $subject, $body, null, [
                'title' => $type === 'volunteer' ? 'Attestation de bénévolat' : 'Attestation de participation',
                'badge' => $type === 'volunteer' ? 'GDG Lomé · Merci à nos bénévoles' : 'GDG Lomé · Attestation officielle',
                'badgeColor' => $type === 'volunteer' ? '#34A853' : '#4285F4',
                'meta' => array_filter([
                    'Événement' => $evtTitle,
                    'Titulaire' => $person['fullName'],
                    'Rôle' => $type === 'volunteer' ? ($person['roleLabel'] ?? 'Bénévole') : null,
                    'Code de vérification' => $code,
                ]),
            ], $attachments)
            : false;

        if ($ok) {
            $delivId = 'cert-' . bin2hex(random_bytes(8));
            $upsert = $pdo->prepare(
                "INSERT INTO certificate_deliveries
                    (id, event_id, edition_id, recipient_type, recipient_id, recipient_name, recipient_email, role_label, verification_code, sent_at, trigger_mode)
                 VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, NOW(), ?)
                 ON DUPLICATE KEY UPDATE
                    recipient_name = VALUES(recipient_name),
                    role_label = VALUES(role_label),
                    sent_at = NOW(),
                    trigger_mode = VALUES(trigger_mode)"
            );
            $upsert->execute([
                $delivId,
                $evtId,
                $type,
                $rid,
                $person['fullName'],
                $email,
                (string)($person['roleLabel'] ?? ''),
                $code,
                $triggerMode === 'auto_j3' ? 'auto_j3' : 'manual',
            ]);
            $sent++;
            $results[] = [
                'email' => $email,
                'name' => $person['fullName'],
                'status' => 'sent',
                'verificationCode' => $code,
            ];
        } else {
            $failed++;
            $results[] = [
                'email' => $email,
                'name' => $person['fullName'],
                'status' => 'failed',
            ];
        }
    }

    return [
        'sent' => $sent,
        'skipped' => $skipped,
        'failed' => $failed,
        'results' => $results,
    ];
}

/**
 * Cron automatique J+3 après la date de fin d'un événement (heure Africa/Lome UTC+0) :
 * envoie l'ATTESTATION DE BÉNÉVOLAT PDF à chaque bénévole accepté qui ne l'a pas encore reçue.
 */
function runAutoVolunteerCertificatesJ3(PDO $pdo): array {
    ensureCertificatesReady($pdo);
    if (!isAutoCertificatesJ3Enabled($pdo)) {
        return [[
            'rule' => 'auto_volunteer_certificates_j3',
            'status' => 'disabled',
        ]];
    }

    $tz = new DateTimeZone('Africa/Lome');
    $today = new DateTimeImmutable('today', $tz);
    $cutoffJ3 = $today->modify('-3 days')->format('Y-m-d');
    $windowStart = $today->modify('-30 days')->format('Y-m-d');

    $stmt = $pdo->prepare(
        "SELECT * FROM events
         WHERE COALESCE(end_date, event_date) <= ?
           AND COALESCE(end_date, event_date) >= ?
         ORDER BY event_date DESC"
    );
    $stmt->execute([$cutoffJ3, $windowStart]);
    $events = $stmt->fetchAll();

    $fired = [];
    foreach ($events as $evt) {
        $summary = certSendCertificatesForEvent(
            $pdo,
            $evt,
            'volunteer',
            [],
            [],
            false,
            'auto_j3'
        );
        if ($summary['sent'] > 0 || $summary['failed'] > 0) {
            $fired[] = [
                'rule' => 'auto_volunteer_certificates_j3',
                'event' => (string)$evt['slug'],
                'event_title' => (string)$evt['title'],
                'sent' => $summary['sent'],
                'skipped' => $summary['skipped'],
                'failed' => $summary['failed'],
            ];
        }
    }

    return $fired;
}
