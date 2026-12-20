<?php
declare(strict_types=1);

/**
 * Générateur de reçu PDF (PDF 1.4, zéro dépendance Composer) pour les commandes Goodies GDG Lomé.
 * Utilise Helvetica / Helvetica-Bold avec WinAnsiEncoding pour un rendu propre des accents français.
 */

function pdfWinAnsi(string $text): string {
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $text = str_replace(
        ['—', '–', '’', '‘', '“', '”', '…', '•', '·', 'œ', 'Œ', "\u{00A0}", "\u{202F}"],
        ['-', '-', "'", "'", '"', '"', '...', '*', '-', 'oe', 'OE', ' ', ' '],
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

function pdfEscape(string $winAnsi): string {
    return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $winAnsi);
}

function pdfFormatFcfa(int $amount): string {
    return number_format($amount, 0, ',', ' ') . ' FCFA';
}

function pdfEstimateWidth(string $winAnsi, float $fontSize, bool $bold = false): float {
    $narrow = "iIl1jft.,:;!'| ";
    $wide = "MWm@%#&";
    $units = 0.0;
    $len = strlen($winAnsi);
    for ($i = 0; $i < $len; $i++) {
        $c = $winAnsi[$i];
        if (strpos($narrow, $c) !== false) {
            $units += 0.30;
        } elseif (strpos($wide, $c) !== false) {
            $units += 0.80;
        } elseif ($c >= 'A' && $c <= 'Z') {
            $units += 0.64;
        } else {
            $units += 0.52;
        }
    }
    return $units * $fontSize * ($bold ? 1.05 : 1.0);
}

/**
 * Découpe un texte UTF-8 en lignes qui tiennent dans $maxWidth points.
 * @return string[]
 */
function pdfWrapText(string $utf8Text, float $fontSize, float $maxWidth, bool $bold = false): array {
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
            if (pdfEstimateWidth(pdfWinAnsi($candidate), $fontSize, $bold) <= $maxWidth || $current === '') {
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

function pdfHexToRgb(string $hex): array {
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

final class SimpleA4Pdf {
    private float $width = 595.0;
    private float $height = 842.0;
    private string $stream = '';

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
            [$r, $g, $b] = pdfHexToRgb($fillHex);
            $this->stream .= sprintf("%.4F %.4F %.4F rg\n", $r, $g, $b);
        }
        if ($strokeHex !== null) {
            [$r, $g, $b] = pdfHexToRgb($strokeHex);
            $this->stream .= sprintf("%.4F %.4F %.4F RG %.2F w\n", $r, $g, $b, $lineWidth);
        }
        $op = ($fillHex !== null && $strokeHex !== null) ? 'B' : ($fillHex !== null ? 'f' : 'S');
        $this->stream .= sprintf("%.2F %.2F %.2F %.2F re %s\n", $x, $yBottom, $w, $h, $op);
        $this->stream .= "Q\n";
    }

    public function line(float $x1, float $y1Top, float $x2, float $y2Top, string $hex = '#E5E7EB', float $lineWidth = 0.75): void {
        [$r, $g, $b] = pdfHexToRgb($hex);
        $this->stream .= sprintf(
            "q %.4F %.4F %.4F RG %.2F w %.2F %.2F m %.2F %.2F l S Q\n",
            $r, $g, $b, $lineWidth,
            $x1, $this->yPdf($y1Top),
            $x2, $this->yPdf($y2Top)
        );
    }

    public function text(
        float $x,
        float $yTopBaseline,
        string $utf8Text,
        float $fontSize = 10.0,
        bool $bold = false,
        string $hex = '#111827',
        string $align = 'L'
    ): void {
        $win = pdfWinAnsi($utf8Text);
        $drawX = $x;
        if ($align === 'R') {
            $drawX = $x - pdfEstimateWidth($win, $fontSize, $bold);
        } elseif ($align === 'C') {
            $drawX = $x - (pdfEstimateWidth($win, $fontSize, $bold) / 2.0);
        }
        [$r, $g, $b] = pdfHexToRgb($hex);
        $fontRef = $bold ? '/F2' : '/F1';
        $this->stream .= sprintf(
            "BT %.4F %.4F %.4F rg %s %.2F Tf %.2F %.2F Td (%s) Tj ET\n",
            $r, $g, $b,
            $fontRef, $fontSize,
            $drawX, $this->yPdf($yTopBaseline),
            pdfEscape($win)
        );
    }

    public function output(): string {
        $objects = [];
        $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        $objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
        $objects[3] = sprintf(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2F %.2F] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
            $this->width,
            $this->height
        );
        $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        $objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        $objects[6] = "<< /Length " . strlen($this->stream) . " >>\nstream\n" . $this->stream . "endstream";

        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [0];
        foreach ($objects as $num => $body) {
            $offsets[$num] = strlen($pdf);
            $pdf .= "{$num} 0 obj\n{$body}\nendobj\n";
        }
        $xrefOffset = strlen($pdf);
        $count = count($objects) + 1;
        $pdf .= "xref\n0 {$count}\n";
        $pdf .= "0000000000 65535 f \n";
        for ($i = 1; $i < $count; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $pdf .= "trailer\n<< /Size {$count} /Root 1 0 R >>\n";
        $pdf .= "startxref\n{$xrefOffset}\n%%EOF\n";
        return $pdf;
    }
}

/**
 * Génère le reçu PDF binaire (%PDF-1.4) pour une commande Goodies GDG Lomé.
 *
 * @param array<string, mixed> $order
 */
function generateOrderReceiptPdf(array $order): string {
    $pdf = new SimpleA4Pdf();

    $orderNumber = (string)($order['orderNumber'] ?? $order['order_number'] ?? 'GDG-2027-0000');
    $customerName = trim((string)($order['customerName'] ?? $order['customer_name'] ?? 'Client GDG Lomé'));
    $customerEmail = trim((string)($order['customerEmail'] ?? $order['customer_email'] ?? ''));
    $customerPhone = trim((string)($order['customerPhone'] ?? $order['customer_phone'] ?? ''));
    $customerNote = trim((string)($order['customerNote'] ?? $order['customer_note'] ?? ''));

    $items = $order['items'] ?? null;
    if (!is_array($items)) {
        $rawJson = (string)($order['items_json'] ?? '[]');
        $decoded = json_decode($rawJson, true);
        $items = is_array($decoded) ? $decoded : [];
    }

    $subtotal = (int)($order['subtotalFcfa'] ?? $order['subtotal_fcfa'] ?? 0);
    $promoCode = trim((string)($order['promoCode'] ?? $order['promo_code'] ?? ''));
    $discount = (int)($order['discountFcfa'] ?? $order['discount_fcfa'] ?? 0);
    $total = (int)($order['totalFcfa'] ?? $order['total_fcfa'] ?? max(0, $subtotal - $discount));

    $paymentStatus = strtolower(trim((string)($order['paymentStatus'] ?? $order['payment_status'] ?? 'pending')));
    $deliveryStatus = strtolower(trim((string)($order['deliveryStatus'] ?? $order['delivery_status'] ?? 'pending')));

    $createdAtRaw = (string)($order['createdAt'] ?? $order['created_at'] ?? date('Y-m-d H:i:s'));
    $ts = strtotime($createdAtRaw);
    $dateLabel = $ts ? date('d/m/Y à H:i', $ts) : date('d/m/Y à H:i');

    $paidAtRaw = (string)($order['paidAt'] ?? $order['paid_at'] ?? '');
    $deliveredAtRaw = (string)($order['deliveredAt'] ?? $order['delivered_at'] ?? '');

    // 1. 4 Google color stripe bars at the very top
    $segW = 595.0 / 4.0;
    $pdf->rect(0, 0, $segW, 7, '#4285F4');
    $pdf->rect($segW, 0, $segW, 7, '#EA4335');
    $pdf->rect($segW * 2, 0, $segW, 7, '#F9AB00');
    $pdf->rect($segW * 3, 0, $segW, 7, '#34A853');

    $margin = 42.0;
    $contentW = 595.0 - ($margin * 2);

    // 2. Header
    $pdf->text($margin, 48, 'GDG Lomé', 20, true, '#111827');
    $pdf->text($margin, 65, 'Boutique Officielle · Communauté Développeurs', 9.5, false, '#4B5563');

    $pdf->text(595.0 - $margin, 44, 'REÇU DE COMMANDE', 13, true, '#4285F4', 'R');
    $pdf->text(595.0 - $margin, 60, 'N° ' . $orderNumber, 11, true, '#111827', 'R');
    $pdf->text(595.0 - $margin, 74, 'Émis le ' . $dateLabel . ' (UTC)', 8.5, false, '#6B7280', 'R');

    $pdf->line($margin, 88, 595.0 - $margin, 88, '#E5E7EB', 0.8);

    // 3. Prominent Status Banner
    $bannerY = 104.0;
    $bannerH = 48.0;
    if ($paymentStatus === 'cancelled') {
        $bgHex = '#FCE8E6';
        $accentHex = '#C5221F';
        $statusTitle = 'STATUT : COMMANDE ANNULÉE';
        $statusSub = 'Cette commande a été annulée et ne sera pas facturée.';
    } elseif ($paymentStatus !== 'paid') {
        $bgHex = '#FEF7E0';
        $accentHex = '#B06000';
        $statusTitle = 'STATUT : RÉSERVATION — EN ATTENTE DE PAIEMENT';
        $statusSub = 'Notre équipe vous contactera par téléphone/WhatsApp pour finaliser le paiement et le retrait.';
    } elseif ($deliveryStatus !== 'delivered') {
        $bgHex = '#E8F0FE';
        $accentHex = '#1967D2';
        $statusTitle = 'STATUT : PAYÉ — EN ATTENTE DE LIVRAISON / RETRAIT';
        $statusSub = 'Paiement confirmé ! Vous serez informé dès la remise de votre commande.';
    } else {
        $bgHex = '#E6F4EA';
        $accentHex = '#137333';
        $statusTitle = 'STATUT : PAYÉ & LIVRÉ';
        $statusSub = 'Paiement confirmé et commande livrée. Merci pour votre soutien à GDG Lomé !';
    }

    $pdf->rect($margin, $bannerY, $contentW, $bannerH, $bgHex, $accentHex, 0.7);
    $pdf->rect($margin, $bannerY, 5.0, $bannerH, $accentHex);
    $pdf->text($margin + 16, $bannerY + 20, $statusTitle, 11, true, $accentHex);
    $pdf->text($margin + 16, $bannerY + 36, $statusSub, 8.8, false, '#374151');

    // 4. Buyer Info Box
    $y = 170.0;
    $pdf->text($margin, $y, 'INFORMATIONS ACHETEUR', 9, true, '#6B7280');
    $y += 10.0;

    $noteLines = $customerNote !== '' ? pdfWrapText($customerNote, 9.2, $contentW - 140, false) : [];
    $buyerBoxH = 66.0 + (count($noteLines) > 0 ? (14.0 * count($noteLines) + 6.0) : 0.0);
    $pdf->rect($margin, $y, $contentW, $buyerBoxH, '#F8FAFC', '#E5E7EB', 0.75);

    $innerY = $y + 18.0;
    $pdf->text($margin + 14, $innerY, 'Nom complet :', 9.2, true, '#4B5563');
    $pdf->text($margin + 125, $innerY, $customerName, 9.5, true, '#111827');

    $innerY += 17.0;
    $pdf->text($margin + 14, $innerY, 'Téléphone / WhatsApp :', 9.2, true, '#4B5563');
    $pdf->text($margin + 125, $innerY, $customerPhone !== '' ? $customerPhone : '—', 9.2, false, '#111827');

    $innerY += 17.0;
    $pdf->text($margin + 14, $innerY, 'Email :', 9.2, true, '#4B5563');
    $pdf->text($margin + 125, $innerY, $customerEmail !== '' ? $customerEmail : '—', 9.2, false, '#111827');

    if (!empty($noteLines)) {
        $innerY += 17.0;
        $pdf->text($margin + 14, $innerY, 'Note / Retrait :', 9.2, true, '#4B5563');
        foreach ($noteLines as $idx => $nl) {
            $pdf->text($margin + 125, $innerY + ($idx * 13.5), $nl, 9.0, false, '#374151');
        }
    }

    $y += $buyerBoxH + 24.0;

    // 5. Order Items Table
    $pdf->text($margin, $y, 'DÉTAIL DE LA COMMANDE', 9, true, '#6B7280');
    $y += 10.0;

    $colArticle = $margin + 10;
    $colVariant = $margin + 240;
    $colQty = $margin + 335;
    $colUnit = $margin + 425;
    $colLine = 595.0 - $margin - 10;

    $headerH = 24.0;
    $pdf->rect($margin, $y, $contentW, $headerH, '#F1F5F9', '#D1D5DB', 0.75);
    $pdf->text($colArticle, $y + 15.5, 'Article', 9, true, '#111827');
    $pdf->text($colVariant, $y + 15.5, 'Taille / Variante', 9, true, '#111827');
    $pdf->text($colQty, $y + 15.5, 'Qté', 9, true, '#111827', 'C');
    $pdf->text($colUnit, $y + 15.5, 'Prix unitaire', 9, true, '#111827', 'R');
    $pdf->text($colLine, $y + 15.5, 'Total ligne', 9, true, '#111827', 'R');
    $y += $headerH;

    $computedSubtotal = 0;
    if (empty($items)) {
        $pdf->rect($margin, $y, $contentW, 28, '#FFFFFF', '#E5E7EB', 0.5);
        $pdf->text($colArticle, $y + 17, 'Aucun article renseigné', 9, false, '#6B7280');
        $y += 28.0;
    } else {
        foreach ($items as $it) {
            if (!is_array($it)) continue;
            $name = trim((string)($it['name'] ?? 'Goodie GDG Lomé'));
            $variant = trim((string)($it['variant'] ?? $it['size'] ?? 'Standard')) ?: 'Standard';
            $qty = max(1, (int)($it['qty'] ?? $it['quantity'] ?? 1));
            $unit = max(0, (int)($it['unitPriceFcfa'] ?? $it['unit_price_fcfa'] ?? $it['price'] ?? 0));
            $lineTotal = (int)($it['lineTotalFcfa'] ?? $it['line_total_fcfa'] ?? ($unit * $qty));
            $computedSubtotal += $lineTotal;

            $nameLines = pdfWrapText($name, 9.2, 215.0, true);
            $rowH = max(26.0, 14.0 + count($nameLines) * 12.5);

            if ($y + $rowH > 630.0) {
                break;
            }

            $pdf->rect($margin, $y, $contentW, $rowH, '#FFFFFF', '#E5E7EB', 0.5);
            foreach ($nameLines as $li => $nl) {
                $pdf->text($colArticle, $y + 16.0 + ($li * 12.5), $nl, 9.2, true, '#111827');
            }
            $pdf->text($colVariant, $y + 16.0, $variant, 9.0, false, '#4B5563');
            $pdf->text($colQty, $y + 16.0, (string)$qty, 9.2, true, '#111827', 'C');
            $pdf->text($colUnit, $y + 16.0, pdfFormatFcfa($unit), 9.0, false, '#374151', 'R');
            $pdf->text($colLine, $y + 16.0, pdfFormatFcfa($lineTotal), 9.2, true, '#111827', 'R');

            $y += $rowH;
        }
    }

    if ($subtotal <= 0 && $computedSubtotal > 0) {
        $subtotal = $computedSubtotal;
        $total = max(0, $subtotal - $discount);
    }

    // 6. Financial Summary Box (right aligned)
    $y += 18.0;
    $sumW = 245.0;
    $sumX = 595.0 - $margin - $sumW;
    $hasPromo = ($promoCode !== '' && $discount > 0);
    $sumH = $hasPromo ? 92.0 : 70.0;

    $pdf->rect($sumX, $y, $sumW, $sumH, '#F8FAFC', '#D1D5DB', 0.75);

    $sy = $y + 20.0;
    $pdf->text($sumX + 14, $sy, 'Sous-total', 9.5, false, '#4B5563');
    $pdf->text($sumX + $sumW - 14, $sy, pdfFormatFcfa($subtotal), 9.5, true, '#111827', 'R');

    if ($hasPromo) {
        $sy += 20.0;
        $pdf->text($sumX + 14, $sy, 'Code promo (' . strtoupper($promoCode) . ')', 9.5, true, '#137333');
        $pdf->text($sumX + $sumW - 14, $sy, '-' . pdfFormatFcfa($discount), 9.5, true, '#137333', 'R');
    }

    $sy += 12.0;
    $pdf->line($sumX + 12, $sy, $sumX + $sumW - 12, $sy, '#D1D5DB', 0.75);

    $sy += 20.0;
    $totalLabel = ($paymentStatus === 'paid') ? 'MONTANT PAYÉ' : 'NET À PAYER';
    $totalColor = ($paymentStatus === 'paid') ? '#137333' : '#111827';
    $pdf->text($sumX + 14, $sy, $totalLabel, 10.5, true, $totalColor);
    $pdf->text($sumX + $sumW - 14, $sy, pdfFormatFcfa($total), 12.0, true, $totalColor, 'R');

    // Optional payment/delivery dates on the left of summary box
    $metaY = $y + 18.0;
    if ($paidAtRaw !== '' && ($pts = strtotime($paidAtRaw))) {
        $pdf->text($margin, $metaY, 'Paiement validé le :', 8.8, true, '#4B5563');
        $pdf->text($margin + 96, $metaY, date('d/m/Y à H:i', $pts) . ' (UTC)', 8.8, false, '#137333');
        $metaY += 16.0;
    }
    if ($deliveredAtRaw !== '' && ($dts = strtotime($deliveredAtRaw))) {
        $pdf->text($margin, $metaY, 'Livrée / remise le :', 8.8, true, '#4B5563');
        $pdf->text($margin + 96, $metaY, date('d/m/Y à H:i', $dts) . ' (UTC)', 8.8, false, '#1967D2');
    }

    // 7. Footer
    $footerY = 785.0;
    $pdf->line($margin, $footerY - 14, 595.0 - $margin, $footerY - 14, '#E5E7EB', 0.75);
    $pdf->text(
        595.0 / 2.0,
        $footerY,
        'GDG Lomé · info@gdglome.org · WhatsApp +228 99 18 16 25',
        8.5,
        true,
        '#4B5563',
        'C'
    );
    $pdf->text(
        595.0 / 2.0,
        $footerY + 14,
        'Merci pour votre soutien à la communauté ! Reçu officiel généré par la Boutique GDG Lomé.',
        8.0,
        false,
        '#6B7280',
        'C'
    );

    return $pdf->output();
}
