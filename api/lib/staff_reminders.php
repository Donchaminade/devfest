<?php
declare(strict_types=1);

/**
 * Rappels récurrents du staff DevFest (bénévoles, chefs de cellule, organisateurs).
 *
 * - Rappels « tous les N jours » (interval_days) envoyés à l'audience « staff ».
 * - Compte à rebours dynamique J-X calculé comme le hero du site public
 *   (jours entiers restants avant la date cible, Math.floor côté site).
 *
 * Toutes les migrations sont idempotentes : aucun SQL manuel n'est requis sur Hostinger.
 */

/** Date cible du compte à rebours du hero public (src/app/page.tsx : DEVFEST_2027_TARGET). */
const DEVFEST_HERO_COUNTDOWN_TARGET = '2027-11-27T08:30:00Z';
const DEVFEST_HERO_COUNTDOWN_NAME = 'DevFest Lomé 2027';

function staffReminderAddColumnIfMissing(PDO $pdo, string $table, string $column, string $definition): void {
    try {
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $stmt->execute([$table, $column]);
        if ((int)$stmt->fetchColumn() === 0) {
            $pdo->exec('ALTER TABLE `' . $table . '` ADD COLUMN `' . $column . '` ' . $definition);
        }
    } catch (Throwable $e) {
        // Colonne déjà présente ou ALTER restreint : non bloquant.
    }
}

function ensureStaffRemindersReady(PDO $pdo): void {
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;

    if (function_exists('ensureAutomationsReady')) {
        ensureAutomationsReady($pdo);
    }

    staffReminderAddColumnIfMissing($pdo, 'automation_rules', 'interval_days', 'INT NULL');
    staffReminderAddColumnIfMissing($pdo, 'automation_rules', 'last_run_at', 'DATETIME NULL');
    staffReminderAddColumnIfMissing($pdo, 'volunteers', 'email', 'VARCHAR(190) NULL');

    seedStaffReminderAutomations($pdo);
}

function getStaffReminderDefinitions(): array {
    $site = function_exists('publicSiteBaseUrl') ? publicSiteBaseUrl() : 'https://devfest-beta.vercel.app';
    return [
        [
            'rule_key' => 'staff_weekly_motivation',
            'name' => 'Rappel hebdomadaire · Motivation & plannings staff',
            'trigger_type' => 'staff_recurring',
            'category' => 'community',
            'description' => 'Chaque semaine : motive le staff, invite aux propositions et rappelle aux chefs de cellule de partager leurs plannings.',
            'enabled' => 1,
            'interval_days' => 7,
            'target' => 'staff',
            'template_subject' => '[GDG Lomé] Point staff de la semaine · {{edition_name}} ({{countdown_label}})',
            'template_body' => "Bonjour {{prenom}},\n\n"
                . "Merci pour ton engagement au sein de l'équipe {{edition_name}} ! Chaque contribution compte, et c'est grâce à vous, bénévoles, chefs de cellule et organisateurs, que le DevFest prend vie.\n\n"
                . "💡 Tes idées sont précieuses : n'hésite pas à faire des propositions (animations, logistique, communication, accueil, partenariats…). Aucune idée n'est trop petite, partage-la avec les organisateurs.\n\n"
                . "📋 Chefs de cellule de bénévoles : pensez à proposer le planning et la planification de votre cellule, à les partager avec les organisateurs, puis à en assurer le suivi chaque semaine (avancement, besoins, points bloquants).\n\n"
                . "⏳ Pour rappel, nous sommes à {{countdown_label}} avant {{edition_name}} ({{event_date}}). Continuons ensemble, pas à pas !\n\n"
                . "Merci à toutes et à tous,\nL'équipe organisatrice GDG Lomé",
            'cta_label' => 'Voir le site du DevFest',
            'cta_url' => $site,
        ],
        [
            'rule_key' => 'staff_countdown_10d',
            'name' => 'Compte à rebours DevFest · Rappel J-X (tous les 10 jours)',
            'trigger_type' => 'staff_countdown',
            'category' => 'community',
            'description' => 'Tous les 10 jours : rappelle au staff le nombre de jours restants avant le DevFest (même compte à rebours que le hero du site).',
            'enabled' => 1,
            'interval_days' => 10,
            'target' => 'staff',
            'template_subject' => '[{{countdown_label}}] {{jours_restants}} jours avant {{edition_name}} · Rappel staff',
            'template_body' => "Bonjour {{prenom}},\n\n"
                . "⏳ {{countdown_label}} avant {{edition_name}} !\n\n"
                . "Il reste {{jours_restants}} jours avant le grand rendez-vous du {{event_date}}. C'est le bon moment pour faire le point sur l'avancement de ta cellule, relancer les actions en cours et partager tes propositions avec les organisateurs.\n\n"
                . "Chefs de cellule : pensez à mettre à jour vos plannings et à les transmettre aux organisateurs pour le suivi.\n\n"
                . "Merci pour votre énergie et votre engagement !\nL'équipe organisatrice GDG Lomé",
            'cta_label' => 'Voir le compte à rebours',
            'cta_url' => $site,
        ],
    ];
}

function seedStaffReminderAutomations(PDO $pdo): void {
    try {
        $check = $pdo->prepare('SELECT id FROM automation_rules WHERE rule_key = ? LIMIT 1');
        $ins = $pdo->prepare(
            'INSERT INTO automation_rules
             (rule_key, name, trigger_type, category, description, enabled, days_before, interval_days, channel, target, template_subject, template_body, cta_label, cta_url, require_poster)
             VALUES (?,?,?,?,?,?,NULL,?,?,?,?,?,?,?,0)'
        );
        foreach (getStaffReminderDefinitions() as $def) {
            $check->execute([$def['rule_key']]);
            if ($check->fetch()) {
                continue;
            }
            try {
                $ins->execute([
                    $def['rule_key'],
                    $def['name'],
                    $def['trigger_type'],
                    $def['category'],
                    $def['description'],
                    (int)$def['enabled'],
                    (int)$def['interval_days'],
                    'email',
                    $def['target'],
                    $def['template_subject'],
                    $def['template_body'],
                    $def['cta_label'],
                    $def['cta_url'],
                ]);
            } catch (Throwable $e) {
                // Insertion concurrente : la clé unique rule_key évite le doublon.
            }
        }
    } catch (Throwable $e) {
        // Non bloquant (table absente avant installation du schéma).
    }
}

function isStaffRecurringRule(array $rule): bool {
    $trigger = (string)($rule['trigger_type'] ?? '');
    if (in_array($trigger, ['staff_recurring', 'staff_countdown', 'recurring_interval'], true)) {
        return true;
    }
    return isset($rule['interval_days']) && $rule['interval_days'] !== null && $rule['interval_days'] !== '';
}

function isStaffCountdownRule(array $rule): bool {
    return (string)($rule['trigger_type'] ?? '') === 'staff_countdown';
}

function isValidStaffReminderTarget(string $target): bool {
    $t = strtolower(trim($target));
    return $t === 'staff' || filter_var($t, FILTER_VALIDATE_EMAIL) !== false;
}

/**
 * Normalise un intervalle reçu de l'admin : 7, "7", "every_7_days", "weekly", "every_10_days".
 * Retourne null si vide, false si invalide.
 */
function normalizeIntervalDays($value) {
    if ($value === null || $value === '') {
        return null;
    }
    if (is_int($value) || is_float($value) || (is_string($value) && ctype_digit(trim($value)))) {
        $n = (int)$value;
    } else {
        $s = strtolower(trim((string)$value));
        if (in_array($s, ['weekly', 'hebdomadaire', 'week', 'semaine'], true)) {
            $n = 7;
        } elseif (in_array($s, ['daily', 'quotidien'], true)) {
            $n = 1;
        } elseif (preg_match('/(\d+)/', $s, $m)) {
            $n = (int)$m[1];
        } else {
            return false;
        }
    }
    if ($n < 1 || $n > 365) {
        return false;
    }
    return $n;
}

/**
 * Date cible du compte à rebours : date de début de l'édition DevFest à venir / en cours si elle est
 * renseignée dans la console (Éditions), sinon la date cible du hero public.
 *
 * @return array{target:DateTimeImmutable, edition_name:string, source:string}
 */
function devfestCountdownTarget(PDO $pdo): array {
    $utc = new DateTimeZone('UTC');
    try {
        if (function_exists('ensureEditionsTable')) {
            ensureEditionsTable($pdo);
        }
        $rows = $pdo->query(
            "SELECT name, year, start_date, end_date, status FROM editions
             WHERE status IN ('upcoming','active','draft') AND start_date IS NOT NULL
             ORDER BY start_date ASC"
        )->fetchAll();
        $now = new DateTimeImmutable('now', $utc);
        $candidates = [];
        foreach ($rows as $row) {
            $start = new DateTimeImmutable((string)$row['start_date'], $utc);
            $end = !empty($row['end_date']) ? new DateTimeImmutable((string)$row['end_date'], $utc) : $start->modify('+2 days');
            if ($end < $now->modify('-1 day')) {
                continue; // édition terminée
            }
            $candidates[] = ['start' => $start, 'row' => $row];
        }
        if ($candidates) {
            usort($candidates, function ($a, $b) {
                $pa = in_array((string)$a['row']['status'], ['upcoming', 'active'], true) ? 0 : 1;
                $pb = in_array((string)$b['row']['status'], ['upcoming', 'active'], true) ? 0 : 1;
                if ($pa !== $pb) return $pa <=> $pb;
                return $a['start'] <=> $b['start'];
            });
            $best = $candidates[0];
            $name = trim((string)$best['row']['name']) ?: ('DevFest Lomé ' . (string)$best['row']['year']);
            return ['target' => $best['start'], 'edition_name' => $name, 'source' => 'edition'];
        }
    } catch (Throwable $e) {
        // Table editions absente : on retombe sur la cible du hero.
    }
    return [
        'target' => new DateTimeImmutable(DEVFEST_HERO_COUNTDOWN_TARGET),
        'edition_name' => DEVFEST_HERO_COUNTDOWN_NAME,
        'source' => 'hero',
    ];
}

/**
 * Variables dynamiques du compte à rebours.
 * days_remaining = jours entiers restants (identique au compteur « Jours » du hero).
 */
function devfestCountdownVars(PDO $pdo, ?DateTimeImmutable $now = null): array {
    $info = devfestCountdownTarget($pdo);
    $now = $now ?? new DateTimeImmutable('now', new DateTimeZone('UTC'));
    $diffSeconds = $info['target']->getTimestamp() - $now->getTimestamp();
    $days = (int)floor($diffSeconds / 86400);
    $daysLabel = $days < 0 ? 'J+' . abs($days) : 'J-' . $days;
    $months = [1 => 'janvier', 2 => 'février', 3 => 'mars', 4 => 'avril', 5 => 'mai', 6 => 'juin', 7 => 'juillet', 8 => 'août', 9 => 'septembre', 10 => 'octobre', 11 => 'novembre', 12 => 'décembre'];
    $t = $info['target']->setTimezone(new DateTimeZone('UTC'));
    $eventDate = ((int)$t->format('j')) . ' ' . $months[(int)$t->format('n')] . ' ' . $t->format('Y');
    return [
        'days_remaining' => (string)$days,
        'jours_restants' => (string)$days,
        'countdown_label' => $daysLabel,
        'edition_name' => $info['edition_name'],
        'event_date' => $eventDate,
        'countdown_target' => $t->format('c'),
        'countdown_source' => $info['source'],
        'countdown_passed' => $diffSeconds < 0,
    ];
}

/**
 * Audience « staff » : emails des comptes admin actifs + emails des bénévoles, dédupliqués sans tenir compte de la casse.
 *
 * @return array<int, array{email:string, name:string, source:string}>
 */
function staffReminderAudience(PDO $pdo): array {
    ensureStaffRemindersReady($pdo);
    $seen = [];
    $out = [];
    $add = function (string $email, string $name, string $source) use (&$seen, &$out): void {
        $email = trim($email);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return;
        }
        $key = strtolower($email);
        if (isset($seen[$key])) {
            return;
        }
        $seen[$key] = true;
        $out[] = ['email' => $key, 'name' => trim($name), 'source' => $source];
    };

    try {
        foreach ($pdo->query('SELECT * FROM admins')->fetchAll() as $a) {
            if (array_key_exists('active', $a) && !(bool)$a['active']) {
                continue;
            }
            $name = trim((string)($a['full_name'] ?? '')) ?: trim((string)($a['name'] ?? ''));
            $add((string)($a['email'] ?? ''), $name, 'admin');
        }
    } catch (Throwable $e) {
        // table admins absente
    }

    try {
        foreach ($pdo->query('SELECT * FROM volunteers')->fetchAll() as $v) {
            if (!empty($v['is_example'])) {
                continue;
            }
            $add((string)($v['email'] ?? ''), (string)($v['name'] ?? ''), 'volunteer');
        }
    } catch (Throwable $e) {
        // table ou colonne absente
    }

    return $out;
}

function staffReminderFirstName(string $name): string {
    $name = trim($name);
    if ($name === '') {
        return 'cher membre du staff';
    }
    $parts = preg_split('/\s+/', $name) ?: [$name];
    return (string)$parts[0];
}

function staffReminderRenderEmail(array $rule, array $vars, array $recipient): array {
    $vars = array_merge($vars, [
        'prenom' => staffReminderFirstName((string)($recipient['name'] ?? '')),
        'name' => (string)($recipient['name'] ?? ''),
        'full_name' => (string)($recipient['name'] ?? ''),
        'email' => (string)($recipient['email'] ?? ''),
    ]);
    $subject = renderTemplate((string)($rule['template_subject'] ?? ''), $vars);
    $body = renderTemplate((string)($rule['template_body'] ?? ''), $vars);
    $ctaLabel = renderTemplate(trim((string)($rule['cta_label'] ?? '')), $vars);
    $ctaUrl = renderTemplate(trim((string)($rule['cta_url'] ?? '')), $vars);
    $countdown = isStaffCountdownRule($rule);
    $html = buildGdgEmailHtml([
        'title' => $subject,
        'badge' => $countdown ? ((string)($vars['countdown_label'] ?? '') . ' · Compte à rebours DevFest') : 'Staff DevFest · Rappel hebdomadaire',
        'badgeColor' => $countdown ? '#EA4335' : '#34A853',
        'body' => $body,
        'posterUrl' => !empty($rule['poster_url']) ? resolvePublicAssetUrl((string)$rule['poster_url']) : null,
        'ctaLabel' => $ctaLabel,
        'ctaUrl' => $ctaUrl,
        'ctaColor' => $countdown ? '#EA4335' : '#34A853',
    ]);
    return ['subject' => $subject, 'body' => $body, 'html' => $html, 'ctaLabel' => $ctaLabel, 'ctaUrl' => $ctaUrl];
}

/**
 * Exécute les rappels récurrents arrivés à échéance.
 *
 * @param bool $force Ignorer l'intervalle (déclenchement manuel).
 */
function runStaffRecurringReminders(PDO $pdo, bool $force = false, ?DateTimeImmutable $now = null): array {
    ensureStaffRemindersReady($pdo);
    $utc = new DateTimeZone('UTC');
    $now = $now ?? new DateTimeImmutable('now', $utc);
    $results = [];

    $lockName = 'gdg_staff_recurring_reminders';
    $lockAcquired = false;
    $isMysql = false;
    try {
        $isMysql = ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql');
    } catch (Throwable $e) {
    }
    if ($isMysql) {
        try {
            $lockStmt = $pdo->prepare('SELECT GET_LOCK(?, 0)');
            $lockStmt->execute([$lockName]);
            $lockVal = $lockStmt->fetchColumn();
            if ($lockVal !== null && $lockVal !== false && (int)$lockVal === 0) {
                return [['rule' => 'staff_recurring_reminders', 'status' => 'skipped_locked', 'sent' => 0]];
            }
            if ((int)$lockVal === 1) {
                $lockAcquired = true;
            }
        } catch (Throwable $e) {
            // Si GET_LOCK échoue (droits restreints), on poursuit sans bloquer.
        }
    }

    try {
        try {
            $rules = $pdo->query(
                "SELECT * FROM automation_rules
                 WHERE enabled = 1 AND (trigger_type IN ('staff_recurring','staff_countdown','recurring_interval') OR interval_days IS NOT NULL)"
            )->fetchAll();
        } catch (Throwable $e) {
            return $results;
        }

        $countdown = null;

        foreach ($rules as $rule) {
            $interval = normalizeIntervalDays($rule['interval_days'] ?? null);
            if (!is_int($interval)) {
                $interval = (string)($rule['trigger_type'] ?? '') === 'staff_countdown' ? 10 : 7;
            }
            $ruleId = (int)$rule['id'];
            $base = ['rule' => (string)$rule['name'], 'rule_id' => $ruleId, 'interval_days' => $interval];
            // Tolérance d'une heure pour absorber la dérive de l'heure d'exécution du cron.
            $windowSeconds = max(0, $interval * 86400 - 3600);
            $windowStart = $now->modify('-' . $windowSeconds . ' seconds')->format('Y-m-d H:i:s');

            // Vérifie si le dernier cycle complet (last_run_at) est encore dans l'intervalle.
            $lastRun = !empty($rule['last_run_at']) ? new DateTimeImmutable((string)$rule['last_run_at'], $utc) : null;
            if (!$force && $lastRun !== null) {
                $elapsed = $now->getTimestamp() - $lastRun->getTimestamp();
                if ($elapsed < $windowSeconds) {
                    $results[] = $base + [
                        'status' => 'skipped_not_due',
                        'last_run_at' => $lastRun->format('Y-m-d H:i:s'),
                        'next_run_at' => $lastRun->modify('+' . $interval . ' days')->format('Y-m-d H:i:s'),
                        'sent' => 0,
                    ];
                    continue;
                }
            }

            $countdown = $countdown ?? devfestCountdownVars($pdo, $now);
            if (isStaffCountdownRule($rule) && !empty($countdown['countdown_passed'])) {
                $results[] = $base + ['status' => 'skipped_event_passed', 'days_remaining' => (int)$countdown['days_remaining'], 'sent' => 0];
                continue;
            }

            $target = strtolower(trim((string)($rule['target'] ?? '')));
            if ($target === 'staff') {
                $recipients = staffReminderAudience($pdo);
            } elseif (filter_var($target, FILTER_VALIDATE_EMAIL)) {
                $recipients = [['email' => $target, 'name' => '', 'source' => 'target']];
            } else {
                $results[] = $base + ['status' => 'skipped_invalid_target', 'sent' => 0];
                continue;
            }

            if (!$recipients) {
                $results[] = $base + ['status' => 'skipped_no_recipients', 'sent' => 0];
                continue;
            }

            // Déduplication par destinataire sur la fenêtre en cours : permet de reprendre après timeout ou échec partiel sans doublon.
            $alreadySent = [];
            if (!$force) {
                try {
                    $sentStmt = $pdo->prepare(
                        "SELECT LOWER(recipient) FROM automation_logs
                         WHERE rule_id = ? AND status = 'sent'
                           AND (event_slug IS NULL OR event_slug <> 'test-preview')
                           AND sent_at >= ?"
                    );
                    $sentStmt->execute([$ruleId, $windowStart]);
                    foreach ($sentStmt->fetchAll(PDO::FETCH_COLUMN) as $addr) {
                        $alreadySent[(string)$addr] = true;
                    }
                } catch (Throwable $e) {
                }
            }

            $sent = 0;
            $skipped = 0;
            $failed = 0;
            $ins = $pdo->prepare(
                'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($recipients as $rcpt) {
                $emailKey = strtolower(trim((string)($rcpt['email'] ?? '')));
                if (!$force && isset($alreadySent[$emailKey])) {
                    $skipped++;
                    continue;
                }
                $mail = staffReminderRenderEmail($rule, $countdown, $rcpt);
                $ok = sendHtmlEmail($rcpt['email'], $mail['subject'], $mail['html']);
                $ins->execute([
                    $ruleId,
                    'staff-reminder',
                    $emailKey,
                    'email',
                    $ok ? 'sent' : 'failed',
                    safeSubstr('Staff (' . $rcpt['source'] . ') : ' . $mail['subject'], 0, 240),
                    $now->format('Y-m-d H:i:s'),
                ]);
                if ($ok) {
                    $sent++;
                    $alreadySent[$emailKey] = true;
                } else {
                    $failed++;
                }
            }

            if ($failed === 0 && ($sent > 0 || $skipped > 0)) {
                $completedAt = $now->format('Y-m-d H:i:s');
                if ($sent === 0 && $skipped > 0) {
                    try {
                        $maxStmt = $pdo->prepare(
                            "SELECT MAX(sent_at) FROM automation_logs
                             WHERE rule_id = ? AND status = 'sent'
                               AND (event_slug IS NULL OR event_slug <> 'test-preview')
                               AND sent_at >= ?"
                        );
                        $maxStmt->execute([$ruleId, $windowStart]);
                        $maxSentAt = $maxStmt->fetchColumn();
                        if ($maxSentAt) {
                            $completedAt = (string)$maxSentAt;
                        }
                    } catch (Throwable $e) {
                    }
                }
                $upd = $pdo->prepare('UPDATE automation_rules SET last_run_at = ? WHERE id = ?');
                $upd->execute([$completedAt, $ruleId]);
            }

            $status = $failed > 0
                ? ($sent > 0 ? 'partial' : 'failed')
                : ($sent > 0 ? 'sent' : 'skipped_not_due');
            $results[] = $base + [
                'status' => $status,
                'sent' => $sent,
                'skipped' => $skipped,
                'failed' => $failed,
                'recipients' => count($recipients),
                'days_remaining' => (int)$countdown['days_remaining'],
            ];
        }

        return $results;
    } finally {
        if ($lockAcquired) {
            try {
                $relStmt = $pdo->prepare('SELECT RELEASE_LOCK(?)');
                $relStmt->execute([$lockName]);
            } catch (Throwable $e) {
            }
        }
    }
}

/** Ajoute aux lignes d'automatisation formatées les infos de récurrence. */
function enrichAutomationRowsWithStaffInfo(PDO $pdo, array $rows): array {
    ensureStaffRemindersReady($pdo);
    $audienceCount = null;
    $raw = [];
    try {
        foreach ($pdo->query('SELECT * FROM automation_rules')->fetchAll() as $r) {
            $raw[(int)$r['id']] = $r;
        }
    } catch (Throwable $e) {
    }
    $utc = new DateTimeZone('UTC');
    foreach ($rows as &$row) {
        $src = $raw[(int)($row['id'] ?? 0)] ?? [];
        $recurring = $src ? isStaffRecurringRule($src) : false;
        $interval = normalizeIntervalDays($src['interval_days'] ?? null);
        $row['interval_days'] = is_int($interval) ? $interval : null;
        $row['intervalDays'] = $row['interval_days'];
        $row['is_recurring'] = $recurring;
        $row['isRecurring'] = $recurring;
        $row['is_countdown'] = $recurring && isStaffCountdownRule($src);
        $row['last_run_at'] = $src['last_run_at'] ?? null;
        $row['lastRunAt'] = $row['last_run_at'];
        $row['next_run_at'] = null;
        if ($recurring) {
            $target = strtolower(trim((string)($row['target'] ?? '')));
            if ($target === 'staff') {
                $audienceCount = $audienceCount ?? count(staffReminderAudience($pdo));
                $row['audience_count'] = $audienceCount;
            } elseif (filter_var($target, FILTER_VALIDATE_EMAIL)) {
                $row['audience_count'] = 1;
            } else {
                $row['audience_count'] = 0;
            }
            if (is_int($interval) && !empty($row['last_run_at'])) {
                $row['next_run_at'] = (new DateTimeImmutable((string)$row['last_run_at'], $utc))->modify('+' . $interval . ' days')->format('Y-m-d H:i:s');
            }
        }
    }
    unset($row);
    return $rows;
}

function staffCountdownPublicPayload(PDO $pdo): array {
    ensureStaffRemindersReady($pdo);
    $c = devfestCountdownVars($pdo);
    return [
        'daysRemaining' => (int)$c['days_remaining'],
        'label' => $c['countdown_label'],
        'editionName' => $c['edition_name'],
        'eventDate' => $c['event_date'],
        'target' => $c['countdown_target'],
        'source' => $c['countdown_source'],
        'passed' => (bool)$c['countdown_passed'],
        'staffAudienceCount' => count(staffReminderAudience($pdo)),
        'staffAudience' => array_map(fn($r) => ['email' => $r['email'], 'name' => $r['name'], 'source' => $r['source']], staffReminderAudience($pdo)),
    ];
}
