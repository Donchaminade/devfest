<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/lib/response.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/ratelimit.php';
require_once __DIR__ . '/lib/notifier.php';
require_once __DIR__ . '/lib/mailerlite.php';
require_once __DIR__ . '/lib/xai.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/staff_reminders.php';
require_once __DIR__ . '/lib/two_factor.php';
require_once __DIR__ . '/lib/certificates.php';
require_once __DIR__ . '/lib/tickets.php';
require_once __DIR__ . '/lib/post_event_emails.php';
require_once __DIR__ . '/lib/legal.php';
require_once __DIR__ . '/lib/maintenance.php';
require_once __DIR__ . '/lib/contact.php';
require_once __DIR__ . '/lib/impact.php';
require_once __DIR__ . '/cron/run_reminders.php';

function decodeJsonList($value): array {
    if ($value === null || $value === '') return [];
    if (is_array($value)) return array_values(array_filter(array_map('strval', $value), fn($x) => $x !== ''));
    $decoded = json_decode((string)$value, true);
    return is_array($decoded) ? array_values(array_filter(array_map('strval', $decoded), fn($x) => $x !== '')) : [];
}

function ensureVolunteerTaxonomyColumns(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $alters = [
        ['volunteers', 'roles_json', 'JSON NULL'],
        ['volunteers', 'cellules_json', 'JSON NULL'],
        ['volunteers', 'event_ids_json', 'JSON NULL'],
        ['volunteers', 'is_core_team', 'TINYINT(1) NOT NULL DEFAULT 0'],
        ['volunteers', 'linkedin_url', 'VARCHAR(500) NULL'],
        ['volunteers', 'x_url', 'VARCHAR(500) NULL'],
        ['volunteers', 'instagram_url', 'VARCHAR(500) NULL'],
        ['volunteers', 'github_url', 'VARCHAR(500) NULL'],
        ['volunteers', 'email', 'VARCHAR(190) NULL'],
        ['site_settings', 'volunteer_roles_json', 'JSON NULL'],
        ['site_settings', 'volunteer_cellules_json', 'JSON NULL'],
        ['call_applications', 'linkedin_url', 'VARCHAR(500) NULL'],
        ['call_applications', 'x_url', 'VARCHAR(500) NULL'],
        ['call_applications', 'instagram_url', 'VARCHAR(500) NULL'],
        ['call_applications', 'github_url', 'VARCHAR(500) NULL'],
    ];
    foreach ($alters as $item) {
        [$table, $column, $definition] = $item;
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
            $stmt->execute([$table, $column]);
            if ((int)$stmt->fetchColumn() === 0) {
                $pdo->exec('ALTER TABLE ' . $table . ' ADD COLUMN ' . $column . ' ' . $definition);
            }
        } catch (Throwable $e) {
            // Colonne deja presente ou ALTER restreint par l hebergeur.
        }
    }
}

function normalizeSocialUrl(string $platform, string $raw): string {
    $val = trim($raw);
    if ($val === '') return '';
    if (preg_match('#^(javascript|data|vbscript):#i', $val)) return '';
    if (preg_match('#^https?://#i', $val)) {
        return substr($val, 0, 500);
    }
    if (preg_match('#^(www\.|linkedin\.com|x\.com|twitter\.com|instagram\.com|github\.com)/#i', $val)) {
        return substr('https://' . ltrim($val, '/'), 0, 500);
    }
    $handle = ltrim($val, '@/ ');
    if ($handle === '') return '';
    return match ($platform) {
        'linkedin' => substr(str_starts_with($handle, 'in/') || str_starts_with($handle, 'company/') ? 'https://www.linkedin.com/' . $handle : 'https://www.linkedin.com/in/' . $handle, 0, 500),
        'x' => substr('https://x.com/' . $handle, 0, 500),
        'instagram' => substr('https://www.instagram.com/' . $handle, 0, 500),
        'github' => substr('https://github.com/' . $handle, 0, 500),
        default => substr('https://' . $handle, 0, 500),
    };
}

function extractSocialLinks(array $b, ?array $fallbackRow = null): array {
    $socialsIn = is_array($b['socials'] ?? null) ? $b['socials'] : [];
    $extraIn = is_array($b['extra'] ?? null) ? $b['extra'] : [];
    $existingSocials = [];
    if ($fallbackRow && !empty($fallbackRow['socials_json'])) {
        $dec = json_decode((string)$fallbackRow['socials_json'], true);
        if (is_array($dec)) $existingSocials = $dec;
    }

    $pick = static function (string $platform, array $keys, string $colName) use ($b, $socialsIn, $extraIn, $fallbackRow, $existingSocials): string {
        foreach ($keys as $k) {
            if (array_key_exists($k, $b)) {
                return normalizeSocialUrl($platform, (string)$b[$k]);
            }
        }
        if (array_key_exists($platform, $socialsIn)) {
            return normalizeSocialUrl($platform, (string)$socialsIn[$platform]);
        }
        if ($platform === 'x' && array_key_exists('twitter', $socialsIn)) {
            return normalizeSocialUrl($platform, (string)$socialsIn['twitter']);
        }
        foreach ($keys as $k) {
            if (array_key_exists($k, $extraIn)) {
                return normalizeSocialUrl($platform, (string)$extraIn[$k]);
            }
        }
        if (array_key_exists($platform, $extraIn)) {
            return normalizeSocialUrl($platform, (string)$extraIn[$platform]);
        }
        if ($fallbackRow !== null) {
            $colVal = trim((string)($fallbackRow[$colName] ?? ''));
            if ($colVal !== '') return normalizeSocialUrl($platform, $colVal);
            $exVal = trim((string)($existingSocials[$platform] ?? ($platform === 'x' ? ($existingSocials['twitter'] ?? '') : '')));
            if ($exVal !== '') return normalizeSocialUrl($platform, $exVal);
        }
        return '';
    };

    return [
        'linkedin' => $pick('linkedin', ['linkedinUrl', 'linkedin_url', 'linkedin'], 'linkedin_url'),
        'x' => $pick('x', ['xUrl', 'x_url', 'twitterUrl', 'twitter_url', 'twitter'], 'x_url'),
        'instagram' => $pick('instagram', ['instagramUrl', 'instagram_url', 'instagram'], 'instagram_url'),
        'github' => $pick('github', ['githubUrl', 'github_url', 'github'], 'github_url'),
    ];
}

function mapVolunteerRow(array $row): array {
    $roles = decodeJsonList($row['roles_json'] ?? null);
    $cellules = decodeJsonList($row['cellules_json'] ?? null);
    if (!$roles && !empty($row['role'])) $roles = [(string)$row['role']];
    if (!$cellules && !empty($row['cellule'])) $cellules = [(string)$row['cellule']];
    $socialsRaw = !empty($row['socials_json']) ? json_decode((string)$row['socials_json'], true) : [];
    if (!is_array($socialsRaw)) $socialsRaw = [];
    $linkedin = normalizeSocialUrl('linkedin', (string)($row['linkedin_url'] ?? $socialsRaw['linkedin'] ?? ''));
    $x = normalizeSocialUrl('x', (string)($row['x_url'] ?? $socialsRaw['x'] ?? $socialsRaw['twitter'] ?? ''));
    $instagram = normalizeSocialUrl('instagram', (string)($row['instagram_url'] ?? $socialsRaw['instagram'] ?? ''));
    $github = normalizeSocialUrl('github', (string)($row['github_url'] ?? $socialsRaw['github'] ?? ''));
    $socials = array_filter([
        'linkedin' => $linkedin,
        'x' => $x,
        'instagram' => $instagram,
        'github' => $github,
    ], static fn($v) => $v !== '');
    $isCoreTeam = !empty($row['is_core_team']);
    return [
        'id' => $row['id'],
        'slug' => $row['slug'],
        'name' => $row['name'],
        'role' => $row['role'],
        'roles' => $roles,
        'badge' => $row['badge'],
        'isCoreTeam' => $isCoreTeam,
        'memberType' => $isCoreTeam ? 'core_team' : 'volunteer',
        'isExample' => (bool)$row['is_example'],
        'photo' => $row['photo'],
        'cellule' => $row['cellule'],
        'cellules' => $cellules,
        'eventIds' => decodeJsonList($row['event_ids_json'] ?? null),
        'editions' => decodeJsonList($row['editions_json'] ?? null),
        'bio' => $row['bio'],
        'contribution' => $row['contribution'],
        'missions' => decodeJsonList($row['missions_json'] ?? null),
        'socials' => $socials ?: new stdClass(),
        'linkedinUrl' => $linkedin,
        'xUrl' => $x,
        'instagramUrl' => $instagram,
        'githubUrl' => $github,
    ];
}

function buildVolunteerProfilePayload(PDO $pdo, array $row): array {
    ensureVolunteerTaxonomyColumns($pdo);
    ensureCertificatesReady($pdo);

    $mapped = mapVolunteerRow($row);
    $volId = (string)$row['id'];
    $volEmail = strtolower(trim((string)($row['email'] ?? '')));
    $volNameNorm = strtolower(trim((string)($row['name'] ?? '')));

    // Collect all matching volunteer rows for this person (deduplicated by email when available)
    $relatedRows = [$row];
    if ($volEmail !== '') {
        try {
            $relStmt = $pdo->prepare('SELECT * FROM volunteers WHERE LOWER(email) = ? AND id <> ?');
            $relStmt->execute([$volEmail, $volId]);
            foreach ($relStmt->fetchAll() as $rr) {
                $relatedRows[] = $rr;
            }
        } catch (Throwable $e) {
            // ignore
        }
    }

    $relatedIds = array_values(array_unique(array_map(static fn($r) => (string)$r['id'], $relatedRows)));
    $linkedEventIds = [];
    $editionLabels = [];
    foreach ($relatedRows as $rr) {
        foreach (decodeJsonList($rr['event_ids_json'] ?? null) as $eid) {
            $linkedEventIds[$eid] = true;
        }
        foreach (decodeJsonList($rr['editions_json'] ?? null) as $ed) {
            $editionLabels[$ed] = true;
        }
    }

    // Fetch ALL certificates earned by this person across ALL events (volunteer & participant)
    $certRows = [];
    try {
        $conds = [];
        $params = [];
        if ($relatedIds) {
            $placeholders = implode(',', array_fill(0, count($relatedIds), '?'));
            $conds[] = "c.recipient_id IN ($placeholders)";
            $params = array_merge($params, $relatedIds);
        }
        if ($volEmail !== '') {
            $conds[] = 'LOWER(c.recipient_email) = ?';
            $params[] = $volEmail;
        } elseif ($volNameNorm !== '') {
            $conds[] = "LOWER(TRIM(c.recipient_name)) = ? AND c.recipient_type = 'volunteer'";
            $params[] = $volNameNorm;
        }
        if ($conds) {
            $sql = 'SELECT c.*, e.title AS event_title, e.slug AS event_slug, e.event_date, e.end_date, e.venue
                    FROM certificate_deliveries c
                    LEFT JOIN events e ON e.id = c.event_id
                    WHERE ' . implode(' OR ', $conds) . '
                    ORDER BY COALESCE(c.sent_at, c.created_at) DESC';
            $cStmt = $pdo->prepare($sql);
            $cStmt->execute($params);
            $certRows = $cStmt->fetchAll();
        }
    } catch (Throwable $e) {
        $certRows = [];
    }

    $baseUrl = apiPublicBaseUrl();
    $certificates = [];
    $seenCertCodes = [];
    foreach ($certRows as $c) {
        $code = (string)($c['verification_code'] ?? '');
        if ($code === '' || isset($seenCertCodes[$code])) continue;
        $seenCertCodes[$code] = true;
        $eid = (string)($c['event_id'] ?? '');
        if ($eid !== '') $linkedEventIds[$eid] = true;
        $certificates[] = [
            'id' => (string)$c['id'],
            'eventId' => $eid,
            'eventTitle' => (string)($c['event_title'] ?? 'Événement GDG Lomé'),
            'eventSlug' => (string)($c['event_slug'] ?? ''),
            'eventDate' => (string)($c['event_date'] ?? ''),
            'recipientType' => (string)($c['recipient_type'] ?? 'volunteer'),
            'roleLabel' => (string)($c['role_label'] ?? ''),
            'verificationCode' => $code,
            'issuedAt' => (string)($c['sent_at'] ?? $c['created_at'] ?? ''),
            'verifyUrl' => $baseUrl . '/certificates/verify/' . rawurlencode($code),
            'pdfUrl' => $baseUrl . '/certificates/verify/' . rawurlencode($code) . '/pdf',
        ];
    }

    // Build deduplicated list of contributed events/editions
    $eventsList = [];
    $seenEventKeys = [];
    $allEventsById = [];
    try {
        foreach ($pdo->query('SELECT id, slug, title, event_date, end_date, venue, category FROM events ORDER BY event_date DESC')->fetchAll() as $ev) {
            $allEventsById[(string)$ev['id']] = $ev;
        }
    } catch (Throwable $e) {
        // ignore
    }

    foreach (array_keys($linkedEventIds) as $eid) {
        if (isset($allEventsById[$eid])) {
            $ev = $allEventsById[$eid];
            $key = 'ev:' . $eid;
            if (isset($seenEventKeys[$key])) continue;
            $seenEventKeys[$key] = true;
            $dateStr = (string)($ev['event_date'] ?? '');
            $year = preg_match('/^(\d{4})/', $dateStr, $ym) ? $ym[1] : '';
            $normTitle = strtolower(trim((string)$ev['title']));
            $seenEventKeys['title:' . $normTitle] = true;
            $eventsList[] = [
                'id' => $eid,
                'slug' => (string)($ev['slug'] ?? ''),
                'title' => (string)$ev['title'],
                'date' => $dateStr,
                'year' => $year,
                'venue' => (string)($ev['venue'] ?? ''),
                'role' => $mapped['role'],
                'cellule' => $mapped['cellule'],
                'source' => 'event',
            ];
        }
    }

    foreach (array_keys($editionLabels) as $edLabel) {
        $edClean = trim((string)$edLabel);
        if ($edClean === '') continue;
        $normEd = strtolower($edClean);
        if (isset($seenEventKeys['title:' . $normEd])) continue;
        // Also avoid duplicate if an already-included event title contains this edition label (e.g. "DevFest 2026" vs "DevFest Lomé 2026")
        $alreadyMatched = false;
        foreach ($eventsList as $existingEv) {
            $existingTitleNorm = strtolower($existingEv['title']);
            if ($existingTitleNorm === $normEd || ($existingEv['year'] !== '' && str_contains($normEd, $existingEv['year']) && str_contains($existingTitleNorm, 'devfest') && str_contains($normEd, 'devfest'))) {
                $alreadyMatched = true;
                break;
            }
        }
        if ($alreadyMatched) continue;
        $seenEventKeys['title:' . $normEd] = true;
        $year = preg_match('/(20\d{2})/', $edClean, $ym) ? $ym[1] : '';
        $eventsList[] = [
            'id' => 'edition-' . preg_replace('/[^a-z0-9]+/i', '-', $normEd),
            'slug' => $year !== '' ? '/archives/' . $year : '',
            'title' => $edClean,
            'date' => $year !== '' ? $year . '-01-01' : '',
            'year' => $year,
            'venue' => 'Lomé, Togo',
            'role' => $mapped['role'],
            'cellule' => $mapped['cellule'],
            'source' => 'edition',
        ];
    }

    usort($eventsList, static function (array $a, array $b): int {
        return strcmp((string)($b['date'] ?? $b['year'] ?? ''), (string)($a['date'] ?? $a['year'] ?? ''));
    });

    $mapped['totalEvents'] = count($eventsList);
    $mapped['events'] = $eventsList;
    $mapped['certificates'] = $certificates;
    $mapped['totalCertificates'] = count($certificates);
    return $mapped;
}

function syncApprovedVolunteerApplication(PDO $pdo, array $app): ?array {
    if (strtolower(trim((string)($app['call_type'] ?? ''))) !== 'benevoles') {
        return null;
    }
    ensureVolunteerTaxonomyColumns($pdo);
    $email = strtolower(trim((string)($app['email'] ?? '')));
    $name = trim((string)($app['full_name'] ?? ''));
    if ($name === '') return null;

    $extra = !empty($app['extra_json']) ? json_decode((string)$app['extra_json'], true) : [];
    if (!is_array($extra)) $extra = [];

    $socials = extractSocialLinks([
        'linkedinUrl' => (string)($app['linkedin_url'] ?? $extra['linkedinUrl'] ?? $extra['linkedin'] ?? ''),
        'xUrl' => (string)($app['x_url'] ?? $extra['xUrl'] ?? $extra['x'] ?? $extra['twitter'] ?? ''),
        'instagramUrl' => (string)($app['instagram_url'] ?? $extra['instagramUrl'] ?? $extra['instagram'] ?? ''),
        'githubUrl' => (string)($app['github_url'] ?? $extra['githubUrl'] ?? $extra['github'] ?? ''),
    ]);
    $socialsFiltered = array_filter($socials, static fn($v) => $v !== '');
    $socialsJson = json_encode($socialsFiltered ?: new stdClass(), JSON_UNESCAPED_UNICODE);

    $cellule = trim((string)($extra['cellule'] ?? ''));
    $role = trim((string)($app['role_or_title'] ?? ''));
    if ($cellule === '') $cellule = $role !== '' ? $role : 'Organisation';
    if ($role === '') $role = 'Bénévole ' . $cellule;
    $bio = trim((string)($app['details'] ?? ''));
    $editionYear = 'GDG Lomé ' . date('Y');

    // Check existing volunteer by email
    $existing = null;
    if ($email !== '') {
        $chk = $pdo->prepare('SELECT * FROM volunteers WHERE LOWER(email) = ? LIMIT 1');
        $chk->execute([$email]);
        $existing = $chk->fetch() ?: null;
    }

    if ($existing) {
        $mergedSocials = extractSocialLinks($socials, $existing);
        $mergedFiltered = array_filter($mergedSocials, static fn($v) => $v !== '');
        $editions = decodeJsonList($existing['editions_json'] ?? null);
        if (!in_array($editionYear, $editions, true)) $editions[] = $editionYear;
        $upd = $pdo->prepare(
            'UPDATE volunteers SET linkedin_url=?, x_url=?, instagram_url=?, github_url=?, socials_json=?, editions_json=? WHERE id=?'
        );
        $upd->execute([
            $mergedSocials['linkedin'] ?: null,
            $mergedSocials['x'] ?: null,
            $mergedSocials['instagram'] ?: null,
            $mergedSocials['github'] ?: null,
            json_encode($mergedFiltered ?: new stdClass(), JSON_UNESCAPED_UNICODE),
            json_encode($editions, JSON_UNESCAPED_UNICODE),
            (string)$existing['id'],
        ]);
        $re = $pdo->prepare('SELECT * FROM volunteers WHERE id = ? LIMIT 1');
        $re->execute([(string)$existing['id']]);
        $fresh = $re->fetch();
        return $fresh ? mapVolunteerRow($fresh) : null;
    }

    $id = 'vol-' . bin2hex(random_bytes(4));
    $baseSlug = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name) ?: $name), '-'));
    if ($baseSlug === '') $baseSlug = $id;
    $slug = $baseSlug;
    $slugChk = $pdo->prepare('SELECT COUNT(*) FROM volunteers WHERE slug = ?');
    $slugChk->execute([$slug]);
    if ((int)$slugChk->fetchColumn() > 0) {
        $slug = $baseSlug . '-' . substr(bin2hex(random_bytes(2)), 0, 4);
    }

    $ins = $pdo->prepare(
        'INSERT INTO volunteers (id, slug, name, role, badge, is_core_team, is_example, photo, cellule, roles_json, cellules_json, event_ids_json, editions_json, bio, contribution, missions_json, socials_json, linkedin_url, x_url, instagram_url, github_url, email)
         VALUES (?,?,?,?,?,0,0,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    );
    $ins->execute([
        $id,
        $slug,
        $name,
        $role,
        'Bénévole',
        '',
        $cellule,
        json_encode([$role], JSON_UNESCAPED_UNICODE),
        json_encode([$cellule], JSON_UNESCAPED_UNICODE),
        json_encode([], JSON_UNESCAPED_UNICODE),
        json_encode([$editionYear], JSON_UNESCAPED_UNICODE),
        $bio !== '' ? $bio : 'Bénévole actif de la communauté GDG Lomé.',
        'Membre actif de la communauté GDG Lomé.',
        json_encode([], JSON_UNESCAPED_UNICODE),
        $socialsJson,
        $socials['linkedin'] ?: null,
        $socials['x'] ?: null,
        $socials['instagram'] ?: null,
        $socials['github'] ?: null,
        $email !== '' ? $email : null,
    ]);

    $re = $pdo->prepare('SELECT * FROM volunteers WHERE id = ? LIMIT 1');
    $re->execute([$id]);
    $fresh = $re->fetch();
    return $fresh ? mapVolunteerRow($fresh) : null;
}

/** L'email d'un bénévole (rappels staff) n'est jamais exposé publiquement. */
function volunteerEmailFromBody(array $b): ?string {
    $email = strtolower(trim((string)($b['email'] ?? '')));
    return $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
}

function volunteerViewerCanSeeEmails(PDO $pdo): bool {
    if (getBearerToken() === null) return false;
    try {
        $claims = verifyJwt(getBearerToken());
        if ($claims === null) return false;
        $sub = (string)($claims['sub'] ?? '');
        if ($sub === 'env-admin') return true;
        $stmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
        $stmt->execute([(int)$sub]);
        $row = $stmt->fetch();
        if (!$row || !(bool)($row['active'] ?? 1)) return false;
        $u = formatAdminUserRow($row);
        return $u['role'] === 'super_admin' || !empty($u['permissions']['manage_volunteers']) || !empty($u['permissions']['manage_automations']);
    } catch (Throwable $e) {
        return false;
    }
}

function decodeJsonArray($value): array {
    if (is_array($value)) return array_values($value);
    if ($value === null || $value === '') return [];
    $decoded = json_decode((string)$value, true);
    return is_array($decoded) ? array_values($decoded) : [];
}

function mapEventRow(array $row, array $speakers = [], array $stats = []): array {
    $pick = function (array $keys, $default = null) use ($row) {
        foreach ($keys as $k) {
            if (array_key_exists($k, $row) && $row[$k] !== null) return $row[$k];
        }
        return $default;
    };
    $toBool = fn($v) => is_bool($v) ? $v : (is_numeric($v) ? ((int)$v !== 0) : in_array(strtolower((string)$v), ['true', 'yes', 'on'], true));

    $capacity = $pick(['capacity']);
    $registrationMode = (string)$pick(['registrationMode', 'registration_mode'], '');
    $status = (string)$pick(['status'], 'upcoming');

    $mappedSpeakers = [];
    foreach ($speakers as $sp) {
        if (!is_array($sp)) continue;
        $mappedSpeakers[] = [
            'id' => (string)($sp['id'] ?? ''),
            'eventId' => (string)($sp['eventId'] ?? $sp['event_id'] ?? ($row['id'] ?? '')),
            'name' => (string)($sp['name'] ?? ''),
            'role' => (string)($sp['role'] ?? ''),
            'company' => (string)($sp['company'] ?? ''),
            'topic' => (string)($sp['topic'] ?? ''),
            'timeSlot' => (string)($sp['timeSlot'] ?? $sp['time_slot'] ?? ''),
            'bio' => (string)($sp['bio'] ?? ''),
            'photo' => (string)($sp['photo'] ?? ''),
        ];
    }

    $out = [
        'id' => (string)$pick(['id'], ''),
        'slug' => (string)$pick(['slug'], ''),
        'title' => (string)$pick(['title'], ''),
        'subtitle' => (string)$pick(['subtitle'], ''),
        'category' => (string)$pick(['category'], 'Meetup'),
        'date' => substr((string)$pick(['date', 'event_date'], ''), 0, 10),
        'endDate' => $pick(['endDate', 'end_date']) !== null ? substr((string)$pick(['endDate', 'end_date']), 0, 10) : null,
        'startTime' => substr((string)$pick(['startTime', 'start_time'], '09:00'), 0, 5),
        'endTime' => substr((string)$pick(['endTime', 'end_time'], '16:00'), 0, 5),
        'venue' => (string)$pick(['venue'], ''),
        'address' => (string)$pick(['address'], ''),
        'format' => (string)$pick(['format'], 'Présentiel'),
        'description' => (string)$pick(['description'], ''),
        'themes' => array_map('strval', decodeJsonArray($pick(['themes', 'themes_json'], []))),
        'capacity' => $capacity !== null && $capacity !== '' ? (int)$capacity : null,
        'registered' => (int)$pick(['registered', 'registeredCount', 'registered_count'], 0),
        'image' => (string)$pick(['image', 'coverImage', 'cover_image'], ''),
        'featured' => $toBool($pick(['featured'], 0)),
        'status' => $status === 'past' ? 'past' : 'upcoming',
        'registrationUrl' => (string)$pick(['registrationUrl', 'registration_url'], ''),
        'registrationLabel' => (string)$pick(['registrationLabel', 'registration_label'], ''),
        'registrationActive' => $toBool($pick(['registrationActive', 'registration_active'], 1)),
        'whatsappMessage' => (string)$pick(['whatsappMessage', 'whatsapp_message'], ''),
        'priceLabel' => (string)$pick(['priceLabel', 'price_label'], ''),
        'program' => decodeJsonArray($pick(['program', 'program_json'], [])),
        'speakers' => $mappedSpeakers,
    ];
    $rawMaxCap = $pick(['maxCapacity', 'max_capacity']);
    $maxCapacity = ($rawMaxCap !== null && $rawMaxCap !== '' && (int)$rawMaxCap > 0) ? (int)$rawMaxCap : null;
    $rawDays = $pick(['daysCount', 'days_count'], 1);
    $daysCount = max(1, min(14, (int)$rawDays));
    $confirmedCount = array_key_exists('confirmedCount', $stats)
        ? (int)$stats['confirmedCount']
        : $out['registered'];
    if (array_key_exists('confirmedCount', $stats)) {
        $out['registered'] = $confirmedCount;
    }
    $waitlistCount = (int)($stats['waitlistCount'] ?? 0);
    $remainingSpots = $maxCapacity !== null ? max(0, $maxCapacity - $confirmedCount) : null;
    $isFull = $maxCapacity !== null && $confirmedCount >= $maxCapacity;

    $out['maxCapacity'] = $maxCapacity;
    $out['daysCount'] = $daysCount;
    $out['remainingSpots'] = $remainingSpots;
    $out['isFull'] = $isFull;
    $out['waitlistCount'] = $waitlistCount;
    $rawCertsEnabled = $pick(['certificatesEnabled', 'certificates_enabled'], 1);
    $out['certificatesEnabled'] = certParseBoolFlag($rawCertsEnabled, 1) === 1;

    if ($registrationMode !== '') $out['registrationMode'] = $registrationMode;
    $out['registeredCount'] = $out['registered'];
    $out['coverImage'] = $out['image'];
    $out['highlights'] = $out['themes'];
    $out['agenda'] = $out['program'];
    if ($out['endDate'] === null) unset($out['endDate']);
    return $out;
}

function loadEventTicketStats(PDO $pdo): array {
    ensureTicketsAndCheckinSchema($pdo);
    $stats = [];
    try {
        foreach ($pdo->query("SELECT event_id, COUNT(*) AS cnt FROM event_registrations WHERE status IS NULL OR status IN ('approved', 'confirmed') GROUP BY event_id") as $r) {
            $eid = (string)$r['event_id'];
            $stats[$eid]['confirmedCount'] = (int)$r['cnt'];
        }
    } catch (Throwable $e) {
        // non-blocking
    }
    try {
        foreach ($pdo->query("SELECT event_id, COUNT(*) AS cnt FROM event_waitlist WHERE notified_at IS NULL GROUP BY event_id") as $r) {
            $eid = (string)$r['event_id'];
            $stats[$eid]['waitlistCount'] = (int)$r['cnt'];
        }
    } catch (Throwable $e) {
        // non-blocking
    }
    return $stats;
}

function loadEventSpeakersByEvent(PDO $pdo): array {
    $byEvent = [];
    try {
        foreach ($pdo->query('SELECT * FROM event_speakers ORDER BY created_at ASC')->fetchAll() as $sp) {
            $byEvent[(string)($sp['event_id'] ?? '')][] = $sp;
        }
    } catch (Throwable $e) {
        // Table absente : les evenements sont renvoyes sans speakers.
    }
    return $byEvent;
}

function mapGoodieRow(array $r): array {
    return [
        'id' => (string)($r['id'] ?? ''),
        'name' => (string)($r['name'] ?? ''),
        'category' => (string)($r['category'] ?? 'Textile'),
        'description' => (string)($r['description'] ?? ''),
        'price' => isset($r['price']) && $r['price'] !== null ? (int)$r['price'] : null,
        'priceLabel' => (string)($r['price_label'] ?? $r['priceLabel'] ?? ''),
        'promoPrice' => isset($r['promo_price_fcfa']) && $r['promo_price_fcfa'] !== null ? (int)$r['promo_price_fcfa'] : null,
        'promoPriceLabel' => (string)($r['promo_price_label'] ?? ''),
        'onPromo' => !empty($r['on_promo']),
        'status' => (string)($r['status'] ?? 'Disponible'),
        'sizes' => array_map('strval', decodeJsonArray($r['sizes_json'] ?? ($r['sizes'] ?? []))),
        'image' => (string)($r['image'] ?? ''),
        'edition' => (string)($r['edition'] ?? ''),
    ];
}

function mapArchiveRow(array $r): array {
    return [
        'year' => (int)($r['year'] ?? 0),
        'title' => (string)($r['title'] ?? ''),
        'theme' => (string)($r['theme'] ?? ''),
        'dates' => (string)($r['dates'] ?? ''),
        'venues' => array_map('strval', decodeJsonArray($r['venues_json'] ?? ($r['venues'] ?? []))),
        'summary' => (string)($r['summary'] ?? ''),
        'attendees' => (string)($r['attendees'] ?? ''),
        'sessionsCount' => (int)($r['sessions_count'] ?? $r['sessionsCount'] ?? 0),
        'speakersCount' => (int)($r['speakers_count'] ?? $r['speakersCount'] ?? 0),
        'coverImage' => (string)($r['cover_image'] ?? $r['coverImage'] ?? ''),
        'highlights' => array_map('strval', decodeJsonArray($r['highlights_json'] ?? ($r['highlights'] ?? []))),
        'days' => decodeJsonArray($r['days_json'] ?? ($r['days'] ?? [])),
        'speakers' => decodeJsonArray($r['speakers_json'] ?? ($r['speakers'] ?? [])),
        'gallery' => decodeJsonArray($r['gallery_json'] ?? ($r['gallery'] ?? [])),
        'sponsors' => decodeJsonArray($r['sponsors_json'] ?? ($r['sponsors'] ?? [])),
    ];
}

function volunteerListsFromBody(array $b): array {
    $roles = decodeJsonList($b['roles'] ?? null);
    $cellules = decodeJsonList($b['cellules'] ?? null);
    $role = trim((string)($b['role'] ?? ''));
    $cellule = trim((string)($b['cellule'] ?? ''));
    if (!$roles && $role !== '') $roles = [$role];
    if (!$cellules && $cellule !== '') $cellules = [$cellule];
    if ($role === '' && $roles) $role = implode(' · ', $roles);
    if ($cellule === '' && $cellules) $cellule = $cellules[0];
    if ($cellule === '') $cellule = 'Organisation';
    return [$role, $cellule, $roles, $cellules];
}



function ensureGalleryTable(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $exists = (int)$pdo->query("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_photos'")->fetchColumn() > 0;
        $pdo->exec("CREATE TABLE IF NOT EXISTS gallery_photos (
          id INT AUTO_INCREMENT PRIMARY KEY,
          src VARCHAR(500) NOT NULL,
          caption VARCHAR(255) NOT NULL,
          edition VARCHAR(80) NOT NULL DEFAULT 'DevFest 2026',
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        $cols = $pdo->query('SHOW COLUMNS FROM gallery_photos')->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('media_type', $cols, true)) {
            $pdo->exec("ALTER TABLE gallery_photos ADD COLUMN media_type VARCHAR(16) NOT NULL DEFAULT 'photo' AFTER edition");
        }
        if (!in_array('video_url', $cols, true)) {
            $pdo->exec("ALTER TABLE gallery_photos ADD COLUMN video_url VARCHAR(600) DEFAULT NULL AFTER media_type");
        }
        if (!in_array('video_provider', $cols, true)) {
            $pdo->exec("ALTER TABLE gallery_photos ADD COLUMN video_provider VARCHAR(24) DEFAULT NULL AFTER video_url");
        }
        if (!in_array('description', $cols, true)) {
            $pdo->exec("ALTER TABLE gallery_photos ADD COLUMN description TEXT DEFAULT NULL AFTER caption");
        }
        $count = (int)$pdo->query('SELECT COUNT(*) FROM gallery_photos')->fetchColumn();
        if ($count === 0 && !$exists) {
            // Premiere creation : on reprend les photos actuellement affichees sur /galerie.
            $seed = [
                ['/images/devfest-2026/devfest-2026-01.jpg', 'Photo de groupe DevFest Lomé 2026 — Blue Zone', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-02.jpg', 'Les participants réunis pour la photo de groupe', 'DevFest 2026'],
                ['/images/gallery/io-extended-2026-01.webp', 'Google I/O Extended Lomé 2026 · Atelier IA', 'Google I/O Extended'],
                ['/images/gallery/devfest-2025-01.webp', 'Communauté DevFest Lomé 2025', 'DevFest 2025'],
                ['/images/devfest-2026/devfest-2026-03.jpg', 'L\'équipe d\'organisation et les partenaires devant le mur des sponsors', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-04.jpg', 'Participants et organisateurs devant le photocall DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-05.jpg', 'Souvenirs au photocall DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-06.jpg', 'Intervention sur scène · DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-07.jpg', 'Session technique devant la bannière DevFest Lomé', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-08.jpg', 'Prise de parole d\'une intervenante', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-09.jpg', 'Conférence · DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-10.jpg', 'Keynote · DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-11.jpg', 'L\'auditorium de la Blue Zone pendant les conférences', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-12.jpg', 'Le public dans l\'auditorium', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-13.jpg', 'Participants attentifs pendant une session', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-14.jpg', 'Ambiance dans la salle · DevFest Lomé 2026', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-15.jpg', 'Accueil et enregistrement des participants', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-16.jpg', 'Les bénévoles GDG Lomé mobilisés', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-17.jpg', 'Pause conviviale et restauration', 'DevFest 2026'],
                ['/images/devfest-2026/devfest-2026-18.jpg', 'Networking et échanges entre participants', 'DevFest 2026'],
                ['/images/gallery/io-extended-2026-02.webp', 'Codelabs Gemini & Android — I/O Extended', 'Google I/O Extended'],
                ['/images/gallery/devfest-2025-02.webp', 'Conférence plénière DevFest Lomé 2025', 'DevFest 2025'],
                ['/images/gallery/devfest-2025-03.webp', 'Souvenirs DevFest Lomé 2025', 'DevFest 2025'],
            ];
            $ins = $pdo->prepare('INSERT INTO gallery_photos (src, caption, edition, sort_order) VALUES (?,?,?,?)');
            foreach ($seed as $i => $row) {
                $ins->execute([$row[0], $row[1], $row[2], $i]);
            }
        }
    } catch (Throwable $e) {
        // non bloquant
    }
}

function detectVideoMeta(string $url): array {
    $u = trim($url);
    if ($u === '') return ['provider' => 'direct', 'thumb' => ''];
    if (preg_match('#(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/)|youtu\.be/)([A-Za-z0-9_-]{6,20})#i', $u, $m)) {
        $id = $m[1];
        return [
            'provider' => 'youtube',
            'thumb' => 'https://img.youtube.com/vi/' . $id . '/hqdefault.jpg',
        ];
    }
    if (preg_match('#drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]{10,})#i', $u, $m)) {
        $id = $m[1];
        return [
            'provider' => 'drive',
            'thumb' => 'https://drive.google.com/thumbnail?id=' . $id . '&sz=w800',
        ];
    }
    if (preg_match('#vimeo\.com/(?:video/)?(\d+)#i', $u)) {
        return ['provider' => 'vimeo', 'thumb' => ''];
    }
    return ['provider' => 'direct', 'thumb' => ''];
}

function ensureSponsoringColumns(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $alters = [
        ['site_settings', 'home_ctas_json', 'JSON NULL'],
        ['site_settings', 'whatsapp_community_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'sponsor_deck_url', 'VARCHAR(500) NULL'],
        ['site_settings', 'sponsor_deck_enabled', 'TINYINT(1) NOT NULL DEFAULT 1'],
        ['site_settings', 'sponsor_tiers_json', 'JSON NULL'],
    ];
    foreach ($alters as $item) {
        [$table, $column, $definition] = $item;
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
            $stmt->execute([$table, $column]);
            if ((int)$stmt->fetchColumn() === 0) {
                $pdo->exec('ALTER TABLE ' . $table . ' ADD COLUMN ' . $column . ' ' . $definition);
            }
        } catch (Throwable $e) {
            // Colonne deja presente ou ALTER restreint par l hebergeur.
        }
    }
}

function defaultSponsorTiers(): array {
    return [
        [
            'id' => 'tier-startup',
            'name' => 'Startup',
            'price' => '100 000 FCFA',
            'subtitle' => 'Niveau 1 · Startups & acteurs de proximité',
            'accent' => 'red',
            'perks' => [
                "Placement du logo sur le site officiel de l'événement",
                'Placement du logo sur les bannières sur place',
                "Présence de la marque dans les campagnes d'e-mails",
                'Logo inclus dans nos supports de flyers numériques',
                '2 Pass VIP DevFest 2 jours',
            ],
        ],
        [
            'id' => 'tier-argent',
            'name' => 'Argent',
            'price' => '300 000 FCFA',
            'subtitle' => 'Niveau 2 · Visibilité renforcée & activation',
            'accent' => 'blue',
            'perks' => [
                'Inclut tous les avantages du pack Startup',
                'Un kakemono et des emblèmes dans la salle',
                'Publication dédiée sur les réseaux sociaux',
                "Distribution d'objets promotionnels de votre entreprise",
                '4 Pass VIP DevFest 2 jours',
            ],
        ],
        [
            'id' => 'tier-or',
            'name' => 'Or',
            'price' => '1 000 000 FCFA',
            'subtitle' => 'Niveau 3 · Leadership & prise de parole',
            'badge' => 'Recommandé',
            'accent' => 'yellow',
            'highlighted' => true,
            'perks' => [
                'Inclut tous les avantages du pack Argent',
                "Votre logo sur les cartes d'invitation",
                'Speech de 5 à 10 min pour présenter votre entreprise',
                'Votre logo dans les carnets goodies',
                '6 Pass VIP DevFest 2 jours',
            ],
        ],
        [
            'id' => 'tier-platine',
            'name' => 'Platine',
            'price' => '2 500 000 FCFA',
            'subtitle' => 'Sponsor Principal · Partenaire majeur',
            'accent' => 'green',
            'perks' => [
                'Inclut tous les avantages du pack Or',
                "Diffusion d'un spot vidéo de 2 min max",
                "Remise du fichier des participants à l'événement",
                '10 Pass VIP DevFest 2 jours',
            ],
        ],
    ];
}

function sanitizeSponsorTiers($value): array {
    if (is_string($value)) $value = json_decode($value, true);
    if (!is_array($value)) return [];
    $accents = ['blue', 'green', 'yellow', 'red'];
    $out = [];
    $i = 0;
    foreach ($value as $tier) {
        if (!is_array($tier)) continue;
        $i++;
        $accent = (string)($tier['accent'] ?? 'blue');
        $item = [
            'id' => trim((string)($tier['id'] ?? '')) ?: ('tier-' . $i),
            'name' => trim((string)($tier['name'] ?? '')),
            'price' => trim((string)($tier['price'] ?? '')),
            'subtitle' => trim((string)($tier['subtitle'] ?? '')),
            'accent' => in_array($accent, $accents, true) ? $accent : 'blue',
            'highlighted' => !empty($tier['highlighted']),
            'perks' => decodeJsonList($tier['perks'] ?? []),
        ];
        $badge = trim((string)($tier['badge'] ?? ''));
        if ($badge !== '') $item['badge'] = $badge;
        if ($item['name'] === '') continue;
        $out[] = $item;
    }
    return $out;
}

function ensureBoutiqueColumn(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
        $stmt->execute(['site_settings', 'boutique_enabled']);
        if ((int)$stmt->fetchColumn() === 0) {
            $pdo->exec('ALTER TABLE site_settings ADD COLUMN boutique_enabled TINYINT(1) NOT NULL DEFAULT 1');
        }
    } catch (Throwable $e) {
        // Colonne deja presente ou ALTER restreint par l hebergeur.
    }
}

/** Boutique Goodies ouverte au public ? (true par defaut si la colonne manque). */
function boutiqueEnabledFromDb(PDO $pdo): bool {
    try {
        ensureBoutiqueColumn($pdo);
        $v = $pdo->query('SELECT boutique_enabled FROM site_settings WHERE id = 1')->fetchColumn();
        if ($v === false || $v === null) return true;
        return (bool)(int)$v;
    } catch (Throwable $e) {
        return true;
    }
}

function sponsoringFromRow($row): array {
    $tiers = is_array($row) && !empty($row['sponsor_tiers_json']) ? sanitizeSponsorTiers($row['sponsor_tiers_json']) : [];
    if (!$tiers) $tiers = defaultSponsorTiers();
    $url = is_array($row) ? trim((string)($row['sponsor_deck_url'] ?? '')) : '';
    if ($url === '') $url = '/docs/dossier-partenariat-gdg-devfest-lome-2026.pdf';
    return [
        'sponsorDeckUrl' => $url,
        'sponsorDeckEnabled' => is_array($row) && array_key_exists('sponsor_deck_enabled', $row) && $row['sponsor_deck_enabled'] !== null ? (bool)$row['sponsor_deck_enabled'] : true,
        'sponsorTiers' => $tiers,
        'whatsappCommunityUrl' => is_array($row) ? (string)($row['whatsapp_community_url'] ?? '') : '',
    ];
}


// ---------------------------------------------------------------------------
// Cycle de vie des éditions GDG Lomé / DevFest (brouillon -> prochainement ->
// actif -> archive permanente). Table auto-créée, aucun SQL manuel requis.
// ---------------------------------------------------------------------------
function ensureEditionsTable(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("CREATE TABLE IF NOT EXISTS editions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        year INT UNIQUE NOT NULL,
        slug VARCHAR(64) UNIQUE NOT NULL,
        name VARCHAR(180) NOT NULL,
        theme VARCHAR(255) DEFAULT '',
        tagline VARCHAR(255) DEFAULT '',
        description TEXT NULL,
        start_date DATETIME NULL,
        end_date DATETIME NULL,
        location VARCHAR(255) DEFAULT '',
        cover_image VARCHAR(512) DEFAULT '',
        registration_url VARCHAR(512) DEFAULT '',
        status ENUM('draft','upcoming','active','archived') NOT NULL DEFAULT 'draft',
        program_json LONGTEXT NULL,
        gallery_json LONGTEXT NULL,
        stats_json LONGTEXT NULL,
        feedback_json LONGTEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    try {
        $cols = $pdo->query('SHOW COLUMNS FROM editions')->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('start_date', $cols, true)) {
            $pdo->exec('ALTER TABLE editions ADD COLUMN start_date DATETIME NULL AFTER description');
        }
        if (!in_array('end_date', $cols, true)) {
            $pdo->exec('ALTER TABLE editions ADD COLUMN end_date DATETIME NULL AFTER start_date');
        }
        if (!in_array('registration_url', $cols, true)) {
            $pdo->exec("ALTER TABLE editions ADD COLUMN registration_url VARCHAR(512) DEFAULT '' AFTER cover_image");
        }
    } catch (Throwable $e) {
        // non bloquant
    }
    seedEditionsIfEmpty($pdo);
}

function editionJsonEncode($value): string {
    return (string)json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function editionJsonDecode($value) {
    if (is_array($value)) return $value;
    if ($value === null || $value === '') return [];
    $decoded = json_decode((string)$value, true);
    return is_array($decoded) ? $decoded : [];
}

function seedEditionsIfEmpty(PDO $pdo): void {
    try {
        if ((int)$pdo->query('SELECT COUNT(*) FROM editions')->fetchColumn() > 0) return;
    } catch (Throwable $e) {
        return;
    }
    $insert = $pdo->prepare(
        "INSERT IGNORE INTO editions (year, slug, name, theme, tagline, description, start_date, end_date, location, cover_image, registration_url, status, program_json, gallery_json, stats_json, feedback_json)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
    );
    // 1. Reprend fidèlement les archives existantes (archive_editions) en statut archivé.
    $archives = [];
    try {
        $archives = $pdo->query('SELECT * FROM archive_editions ORDER BY year ASC')->fetchAll();
    } catch (Throwable $e) {
        $archives = [];
    }
    foreach ($archives as $a) {
        $arc = mapArchiveRow($a);
        $year = (int)$arc['year'];
        if ($year < 2000) continue;
        $venues = $arc['venues'];
        $stats = [
            'attendees' => $arc['attendees'],
            'sessionsCount' => $arc['sessionsCount'],
            'speakersCount' => $arc['speakersCount'],
            'partnersCount' => count($arc['sponsors']),
            'datesLabel' => $arc['dates'],
            'venues' => $venues,
            'highlights' => $arc['highlights'],
            'speakers' => $arc['speakers'],
            'sponsors' => $arc['sponsors'],
        ];
        $insert->execute([
            $year,
            'devfest-lome-' . $year,
            $arc['title'] !== '' ? $arc['title'] : "DevFest Lomé {$year}",
            $arc['theme'],
            '',
            $arc['summary'],
            null,
            null,
            implode(' · ', $venues),
            $arc['coverImage'],
            '',
            'archived',
            editionJsonEncode(['days' => $arc['days']]),
            editionJsonEncode($arc['gallery']),
            editionJsonEncode($stats),
            editionJsonEncode([]),
        ]);
    }
    // 2. Si aucune archive en base, reprend les éditions connues du site (2026 et 2023).
    if (!$archives) {
        $insert->execute([2026, 'devfest-lome-2026', 'DevFest Lomé 2026', "Bâtir l'avenir de l'Agritech grâce à la Tech", '',
            "Deux journées exceptionnelles combinant conférences techniques de haut niveau à la Blue Zone et rencontres stratégiques, fireside chats et networking à l'Hôtel SARAKAWA.",
            '2026-12-12 08:30:00', '2026-12-13 20:00:00', 'Blue Zone (ex-Canal Olympia Mide) · Hôtel SARAKAWA, Lomé', '/images/devfest-2026/devfest-2026-01.jpg', '', 'archived',
            editionJsonEncode(['days' => []]), editionJsonEncode([]),
            editionJsonEncode(['attendees' => '500+', 'sessionsCount' => 16, 'speakersCount' => 14, 'partnersCount' => 5, 'datesLabel' => '12 & 13 décembre 2026', 'venues' => ['Jour 1 : Blue Zone (ex-Canal Olympia Mide), Lomé', 'Jour 2 : Hôtel SARAKAWA, Lomé']]),
            editionJsonEncode([])]);
        $insert->execute([2023, 'devfest-lome-2023', 'DevFest Lomé 2023', '', '', '', null, null, 'Lomé, Togo', '/images/archives-2023/swags/single-shirt.webp', '', 'archived',
            editionJsonEncode(['days' => []]), editionJsonEncode([]),
            editionJsonEncode(['attendees' => '400+', 'sessionsCount' => 18, 'speakersCount' => 21, 'partnersCount' => 10, 'datesLabel' => 'Novembre 2023', 'venues' => ['Lomé, Togo']]),
            editionJsonEncode([])]);
    }
    // 3. Édition 2027 préparée en brouillon (invisible du public tant qu'elle n'est pas publiée).
    $insert->execute([2027, 'devfest-lome-2027', 'DevFest Lomé 2027', '', '', '', null, null, 'Lomé, Togo', '', '', 'draft',
        editionJsonEncode(['days' => []]), editionJsonEncode([]), editionJsonEncode([]), editionJsonEncode([])]);
}

function reconcileEditionLifecycle(PDO $pdo): void {
    ensureEditionsTable($pdo);
    // Bascule automatique en archive permanente dès que la date de fin est dépassée.
    $pdo->exec("UPDATE editions SET status = 'archived' WHERE status IN ('upcoming','active') AND end_date IS NOT NULL AND end_date < NOW()");
    // Une édition publiée dont la date de début est atteinte devient active.
    $pdo->exec("UPDATE editions SET status = 'active' WHERE status = 'upcoming' AND start_date IS NOT NULL AND start_date <= NOW() AND (end_date IS NULL OR end_date >= NOW())");
}

function editionProgramDays($program): array {
    if (is_array($program) && isset($program['days']) && is_array($program['days'])) return array_values($program['days']);
    return [];
}

function editionProgramSessions($program): array {
    if (!is_array($program)) return [];
    if (array_is_list($program)) return array_values($program);
    if (isset($program['sessions']) && is_array($program['sessions'])) return array_values($program['sessions']);
    return [];
}

function editionProgramCount($program): int {
    $count = count(editionProgramSessions($program));
    foreach (editionProgramDays($program) as $day) {
        if (is_array($day) && isset($day['slots']) && is_array($day['slots'])) $count += count($day['slots']);
    }
    return $count;
}

function editionIsEnded(array $r): bool {
    $status = strtolower((string)($r['status'] ?? 'draft'));
    if (in_array($status, ['archived', 'completed', 'past'], true)) return true;
    $endRaw = trim((string)($r['end_date'] ?? ''));
    if ($endRaw === '') return false;
    try {
        $tz = new DateTimeZone('Africa/Lome');
        $normalized = str_replace('T', ' ', $endRaw);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $normalized)) {
            $normalized .= ' 23:59:59';
        } elseif (preg_match('/^\d{4}-\d{2}-\d{2} 00:00:00$/', $normalized)) {
            $normalized = substr($normalized, 0, 10) . ' 23:59:59';
        }
        $endDt = new DateTimeImmutable($normalized, $tz);
        $nowDt = new DateTimeImmutable('now', $tz);
        return $endDt < $nowDt;
    } catch (Throwable $e) {
        $ts = strtotime($endRaw);
        return $ts !== false && $ts < time();
    }
}

function mapEditionRow(array $r): array {
    $program = editionJsonDecode($r['program_json'] ?? null);
    $gallery = editionJsonDecode($r['gallery_json'] ?? null);
    $stats = editionJsonDecode($r['stats_json'] ?? null);
    $feedback = editionJsonDecode($r['feedback_json'] ?? null);
    if (!is_array($gallery) || !array_is_list($gallery)) $gallery = [];
    if (!is_array($feedback) || !array_is_list($feedback)) $feedback = [];
    if (!is_array($stats) || array_is_list($stats)) $stats = [];

    $status = (string)($r['status'] ?? 'draft');
    $missing = [];
    if (trim((string)($r['theme'] ?? '')) === '') $missing[] = 'theme';
    if (editionProgramCount($program) === 0) $missing[] = 'program';
    if (trim((string)($r['cover_image'] ?? '')) === '' && count($gallery) === 0) $missing[] = 'images';
    $hasStats = false;
    foreach (['attendees', 'speakersCount', 'sessionsCount', 'partnersCount'] as $k) {
        if (isset($stats[$k]) && $stats[$k] !== '' && $stats[$k] !== 0 && $stats[$k] !== '0') { $hasStats = true; break; }
    }
    $checks = [
        'theme' => !in_array('theme', $missing, true),
        'program' => !in_array('program', $missing, true),
        'images' => !in_array('images', $missing, true),
        'stats' => $hasStats,
    ];
    $doneCount = count(array_filter($checks));
    $isComingSoon = count($missing) > 0 && $status !== 'archived' && $status !== 'draft';

    return [
        'id' => (int)$r['id'],
        'year' => (int)$r['year'],
        'slug' => (string)$r['slug'],
        'name' => (string)$r['name'],
        'theme' => (string)($r['theme'] ?? ''),
        'tagline' => (string)($r['tagline'] ?? ''),
        'description' => (string)($r['description'] ?? ''),
        'startDate' => $r['start_date'] ? str_replace(' ', 'T', (string)$r['start_date']) : null,
        'endDate' => $r['end_date'] ? str_replace(' ', 'T', (string)$r['end_date']) : null,
        'location' => (string)($r['location'] ?? ''),
        'coverImage' => (string)($r['cover_image'] ?? ''),
        'registrationUrl' => (string)($r['registration_url'] ?? ''),
        'status' => $status,
        'effectiveStatus' => $status,
        'isEnded' => editionIsEnded($r),
        'program' => $program ?: ['days' => []],
        'programCount' => editionProgramCount($program),
        'gallery' => $gallery,
        'stats' => (object)$stats,
        'feedback' => $feedback,
        'isComingSoon' => $isComingSoon,
        'missingFields' => $missing,
        'completeness' => ['checks' => $checks, 'percent' => (int)round($doneCount / 4 * 100)],
        'isPermanentArchive' => $status === 'archived',
        'createdAt' => (string)($r['created_at'] ?? ''),
        'updatedAt' => (string)($r['updated_at'] ?? ''),
    ];
}

function editionNormalizeDate($value): ?string {
    if ($value === null) return null;
    $s = trim((string)$value);
    if ($s === '') return null;
    $s = str_replace('T', ' ', $s);
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) $s .= ' 00:00:00';
    if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $s)) $s .= ':00';
    $ts = strtotime($s);
    if ($ts === false) jsonError('Date invalide.', 400);
    return date('Y-m-d H:i:s', $ts);
}

function editionSlugify(string $s, int $year): string {
    $s = strtolower(trim($s));
    $s = strtr($s, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'à' => 'a', 'ô' => 'o', 'ç' => 'c', 'û' => 'u', 'î' => 'i']);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
    $s = trim($s, '-');
    if ($s === '') $s = 'devfest-lome-' . $year;
    return substr($s, 0, 64);
}

function requireEditionsAdmin(PDO $pdo): array {
    $user = requireAdminUser($pdo);
    if ($user['role'] === 'super_admin') return $user;
    $perms = $user['permissions'] ?? [];
    if (!empty($perms['manage_archives']) || !empty($perms['manage_events'])) return $user;
    jsonError('Accès refusé : votre rôle ne permet pas de gérer les éditions.', 403);
}

function editionLoadById(PDO $pdo, int $id): array {
    $stmt = $pdo->prepare('SELECT * FROM editions WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) jsonError('Édition introuvable.', 404);
    return $row;
}

function editionApplyBody(PDO $pdo, array $b, ?array $existing): array {
    $year = isset($b['year']) ? (int)$b['year'] : (int)($existing['year'] ?? 0);
    if ($year < 2011 || $year > 2100) jsonError('Année invalide.', 400);
    $dup = $pdo->prepare('SELECT id FROM editions WHERE year = ? AND id <> ? LIMIT 1');
    $dup->execute([$year, (int)($existing['id'] ?? 0)]);
    if ($dup->fetch()) jsonError("Une édition {$year} existe déjà.", 409);

    $name = trim((string)($b['name'] ?? ($existing['name'] ?? '')));
    if ($name === '') $name = "DevFest Lomé {$year}";

    $slug = trim((string)($b['slug'] ?? ''));
    if ($slug === '') $slug = $existing ? (string)$existing['slug'] : editionSlugify($name, $year);
    $slug = editionSlugify($slug, $year);
    if ($existing && $year !== (int)$existing['year'] && !isset($b['slug']) && $slug === 'devfest-lome-' . (int)$existing['year']) {
        $slug = 'devfest-lome-' . $year;
    }
    $sd = $pdo->prepare('SELECT id FROM editions WHERE slug = ? AND id <> ? LIMIT 1');
    $sd->execute([$slug, (int)($existing['id'] ?? 0)]);
    if ($sd->fetch()) $slug = substr($slug, 0, 58) . '-' . $year;

    $pick = function (string $camel, string $snake, string $default = '') use ($b, $existing): string {
        if (array_key_exists($camel, $b)) return trim((string)$b[$camel]);
        if (array_key_exists($snake, $b)) return trim((string)$b[$snake]);
        return (string)($existing[$snake] ?? $default);
    };

    $status = (string)($b['status'] ?? ($existing['status'] ?? 'draft'));
    if (!in_array($status, ['draft', 'upcoming', 'active', 'archived'], true)) jsonError('Statut invalide.', 400);

    $start = array_key_exists('startDate', $b) ? editionNormalizeDate($b['startDate']) : ($existing['start_date'] ?? null);
    $end = array_key_exists('endDate', $b) ? editionNormalizeDate($b['endDate']) : ($existing['end_date'] ?? null);
    if ($start && $end && strtotime($end) < strtotime($start)) jsonError('La date de fin doit être après la date de début.', 400);

    $jsonField = function (string $key, string $column, $fallback) use ($b, $existing) {
        if (array_key_exists($key, $b)) {
            $v = $b[$key];
            if (is_string($v)) { $d = json_decode($v, true); $v = is_array($d) ? $d : []; }
            return editionJsonEncode(is_array($v) ? $v : []);
        }
        return (string)($existing[$column] ?? editionJsonEncode($fallback));
    };

    return [
        'year' => $year,
        'slug' => $slug,
        'name' => substr($name, 0, 180),
        'theme' => substr($pick('theme', 'theme'), 0, 255),
        'tagline' => substr($pick('tagline', 'tagline'), 0, 255),
        'description' => $pick('description', 'description'),
        'start_date' => $start,
        'end_date' => $end,
        'location' => substr($pick('location', 'location'), 0, 255),
        'cover_image' => substr($pick('coverImage', 'cover_image'), 0, 512),
        'registration_url' => substr($pick('registrationUrl', 'registration_url'), 0, 512),
        'status' => $status,
        'program_json' => $jsonField('program', 'program_json', ['days' => []]),
        'gallery_json' => $jsonField('gallery', 'gallery_json', []),
        'stats_json' => $jsonField('stats', 'stats_json', []),
        'feedback_json' => $jsonField('feedback', 'feedback_json', []),
    ];
}

function editionPickCurrent(array $editions): ?array {
    $active = array_values(array_filter($editions, fn($e) => $e['effectiveStatus'] === 'active'));
    if ($active) {
        usort($active, fn($a, $b) => $b['year'] <=> $a['year']);
        return $active[0];
    }
    $upcoming = array_values(array_filter($editions, fn($e) => $e['effectiveStatus'] === 'upcoming'));
    if (!$upcoming) return null;
    usort($upcoming, function ($a, $b) {
        $ta = $a['startDate'] ? strtotime($a['startDate']) : PHP_INT_MAX;
        $tb = $b['startDate'] ? strtotime($b['startDate']) : PHP_INT_MAX;
        if ($ta !== $tb) return $ta <=> $tb;
        return $a['year'] <=> $b['year'];
    });
    return $upcoming[0];
}

// ---------------------------------------------------------------------------
// Statistiques de fréquentation du site public (anonymes, sans cookies).
// Aucune adresse IP n'est conservée : seul un condensat SHA-256 renouvelé
// chaque jour (date + IP + navigateur + sel secret) identifie un visiteur.
// Table auto-créée, aucun SQL manuel requis.
// ---------------------------------------------------------------------------
function ensurePageViewsTable(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS page_views (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          visitor_hash VARCHAR(64) NOT NULL,
          path VARCHAR(255) NOT NULL,
          country VARCHAR(8) DEFAULT NULL,
          region VARCHAR(120) DEFAULT NULL,
          city VARCHAR(120) DEFAULT NULL,
          device_type VARCHAR(24) NOT NULL DEFAULT 'desktop',
          referrer_host VARCHAR(180) DEFAULT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_pv_created (created_at),
          INDEX idx_pv_country (country),
          INDEX idx_pv_path (path),
          INDEX idx_pv_visitor (visitor_hash)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e) {
        // non bloquant
    }
}

function analyticsCut(string $value, int $max): string {
    return function_exists('mb_substr') ? mb_substr($value, 0, $max, 'UTF-8') : substr($value, 0, $max);
}

/** IP du visiteur : premier élément de X-Forwarded-For (transmis par le site public), sinon REMOTE_ADDR. */
function analyticsClientIp(): string {
    $xff = (string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
    if ($xff !== '') {
        $first = trim(explode(',', $xff)[0]);
        if ($first !== '' && filter_var($first, FILTER_VALIDATE_IP)) return $first;
    }
    return clientIp();
}

function analyticsVisitorHash(string $ip, string $ua): string {
    $salt = envVal('ANALYTICS_SALT', envVal('JWT_SECRET', 'gdg-lome-analytics'));
    return hash('sha256', gmdate('Y-m-d') . '|' . $ip . '|' . $ua . '|' . $salt);
}

function analyticsSanitizePath($raw): string {
    $p = trim((string)$raw);
    if ($p === '') return '/';
    if (preg_match('#^https?://#i', $p)) {
        $p = (string)(parse_url($p, PHP_URL_PATH) ?: '/');
    }
    $p = substr($p, 0, strcspn($p, '?#'));
    if ($p === '' || $p[0] !== '/') $p = '/' . $p;
    $p = preg_replace('#/{2,}#', '/', $p) ?? $p;
    if (strlen($p) > 1) $p = rtrim($p, '/') ?: '/';
    $p = preg_replace('/[\x00-\x1F\x7F]/', '', $p) ?? '/';
    return analyticsCut($p, 255);
}

function analyticsSanitizeCountry($raw): ?string {
    if (!is_string($raw)) return null;
    $c = strtoupper(trim($raw));
    return preg_match('/^[A-Z]{2}$/', $c) === 1 && $c !== 'XX' ? $c : null;
}

function analyticsSanitizePlace($raw): ?string {
    if ($raw === null || !is_scalar($raw)) return null;
    $raw = (string)$raw;
    if (str_contains($raw, '%')) {
        $decoded = rawurldecode($raw);
        if (mb_check_encoding($decoded, 'UTF-8')) $raw = $decoded;
    }
    $v = trim(preg_replace('/\s+/u', ' ', (string)$raw) ?? '');
    if ($v === '') return null;
    return analyticsCut($v, 120);
}

/** Domaines du site lui-même : une navigation interne compte comme « Direct ». */
function analyticsIsOwnHost(string $host): bool {
    $own = ['devfest-beta.vercel.app', 'devfest.gdglome.org', 'gdglome.org', 'localhost', '127.0.0.1'];
    if (in_array($host, $own, true)) return true;
    if (str_ends_with($host, '.gdglome.org')) return true;
    if (preg_match('/^devfest[a-z0-9-]*\.vercel\.app$/', $host) === 1) return true;
    return false;
}

function analyticsReferrerHost($raw): ?string {
    if (!is_string($raw)) return null;
    $r = trim($raw);
    if ($r === '') return null;
    $host = parse_url($r, PHP_URL_HOST);
    if (!is_string($host) || $host === '') {
        if (preg_match('#^[a-z0-9.-]+\.[a-z]{2,}$#i', $r) === 1) $host = $r;
        else return null;
    }
    $host = strtolower($host);
    if (str_starts_with($host, 'www.')) $host = substr($host, 4);
    if (analyticsIsOwnHost($host)) return null;
    // Regroupe les variantes connues sous un nom lisible.
    $aliases = [
        'l.facebook.com' => 'facebook.com', 'lm.facebook.com' => 'facebook.com', 'm.facebook.com' => 'facebook.com', 'web.facebook.com' => 'facebook.com',
        'l.instagram.com' => 'instagram.com',
        't.co' => 'x.com', 'twitter.com' => 'x.com', 'mobile.twitter.com' => 'x.com',
        'lnkd.in' => 'linkedin.com', 'com.linkedin.android' => 'linkedin.com',
        'com.whatsapp' => 'whatsapp.com', 'api.whatsapp.com' => 'whatsapp.com', 'web.whatsapp.com' => 'whatsapp.com', 'wa.me' => 'whatsapp.com', 'chat.whatsapp.com' => 'whatsapp.com',
    ];
    if (isset($aliases[$host])) $host = $aliases[$host];
    if (preg_match('/(^|\.)google\.[a-z.]+$/', $host) === 1) $host = 'google.com';
    if (preg_match('/(^|\.)linkedin\.com$/', $host) === 1) $host = 'linkedin.com';
    return analyticsCut($host, 180);
}

function analyticsDeviceType(string $ua): string {
    if (preg_match('/ipad|tablet|playbook|silk|kindle|(android(?!.*mobile))/i', $ua) === 1) return 'tablet';
    if (preg_match('/mobile|android|iphone|ipod/i', $ua) === 1) return 'mobile';
    return 'desktop';
}

function analyticsIsBot(string $ua): bool {
    if (trim($ua) === '') return true;
    return preg_match('/bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|go-http-client/i', $ua) === 1;
}

function analyticsPct(int $part, int $total): float {
    return $total > 0 ? round($part * 100 / $total, 1) : 0.0;
}

function analyticsReply(array $payload): never {
    http_response_code(200);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

applyCorsAndSecurityHeaders();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = '/' . trim($uriPath, '/');
// Strip optional /api prefix if deployed inside a subfolder
if (str_starts_with($path, '/api/')) {
    $path = substr($path, 4);
} elseif ($path === '/api') {
    $path = '/';
}

try {
    // 1. Health check
    if ($method === 'GET' && ($path === '/' || $path === '/health')) {
        jsonSuccess(['status' => 'ok', 'service' => 'gdg-lome-api', 'time' => gmdate('c')]);
    }

    $pdo = getDb();

    // Journal d'activité : enregistre les mutations réussies des administrateurs authentifiés.
    auditBeginRequest($pdo, $method, $path);

    // 2. Auth & RBAC
    if ($method === 'POST' && $path === '/auth/login') {
        checkRateLimit($pdo, 'admin_login', 5, 900); // max 5 attempts per 15 min
        ensureAdminRbacColumns($pdo);
        $body = readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            auditLog($pdo, ['email' => $email !== '' ? $email : null], 'login_failed', 'auth', 'Échec de connexion' . ($email !== '' ? ' pour ' . $email : '') . ' : email ou mot de passe manquant', ['metadata' => ['reason' => 'missing_credentials', 'attempted_email' => $email]]);
            recordAttempt($pdo, 'admin_login');
            jsonError('Email et mot de passe requis.', 400);
        }

        // Check admins table first, then fallback to .env owner credentials
        $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $admin = $stmt->fetch();

        $userPayload = null;
        $jwtClaims = null;

        if ($admin && password_verify($password, (string)$admin['password_hash'])) {
            if (!(bool)($admin['active'] ?? 1)) {
                auditLog($pdo, ['id' => (int)$admin['id'], 'name' => (string)($admin['name'] ?? ''), 'email' => $email, 'role' => (string)($admin['role'] ?? '')], 'login_failed', 'auth', 'Échec de connexion pour ' . $email . ' : compte suspendu', ['resource_type' => 'admin_user', 'resource_id' => (string)$admin['id'], 'metadata' => ['reason' => 'account_suspended', 'attempted_email' => $email]]);
                jsonError("Ce compte administrateur est suspendu. Contactez l'Admin Principal.", 403);
            }
            $userPayload = formatAdminUserRow($admin);
            $jwtClaims = [
                'sub' => (string)$userPayload['id'],
                'email' => $userPayload['email'],
                'name' => $userPayload['name'],
                'role' => $userPayload['role'],
            ];
        } else {
            $envEmail = strtolower(trim(envVal('ADMIN_EMAIL')));
            $envHash = envVal('ADMIN_PASSWORD_HASH');
            if ($envEmail !== '' && $envHash !== '' && hash_equals($envEmail, $email) && password_verify($password, $envHash)) {
                if ($admin) {
                    if (!(bool)($admin['active'] ?? 1)) {
                        auditLog($pdo, ['id' => (int)$admin['id'], 'name' => (string)($admin['name'] ?? ''), 'email' => $email, 'role' => (string)($admin['role'] ?? '')], 'login_failed', 'auth', 'Échec de connexion pour ' . $email . ' : compte suspendu', ['resource_type' => 'admin_user', 'resource_id' => (string)$admin['id'], 'metadata' => ['reason' => 'account_suspended', 'attempted_email' => $email]]);
                        jsonError("Ce compte administrateur est suspendu. Contactez l'Admin Principal.", 403);
                    }
                    $pdo->prepare("UPDATE admins SET role = 'super_admin', password_hash = ? WHERE id = ?")
                        ->execute([$envHash, (int)$admin['id']]);
                    $stmt->execute([$email]);
                    $fresh = $stmt->fetch();
                    $userPayload = formatAdminUserRow($fresh ?: $admin);
                } else {
                    $defaultPermsJson = json_encode(roleDefaultPermissions('super_admin'), JSON_UNESCAPED_UNICODE);
                    $ownerName = 'Chaminade Adjolou';
                    try {
                        $ins = $pdo->prepare(
                            "INSERT INTO admins (name, full_name, email, password_hash, role, permissions_json, active)
                             VALUES (?, ?, ?, ?, 'super_admin', ?, 1)"
                        );
                        $ins->execute([$ownerName, $ownerName, $envEmail, $envHash, $defaultPermsJson]);
                        $newId = (int)$pdo->lastInsertId();
                        $userPayload = [
                            'id' => $newId,
                            'name' => $ownerName,
                            'email' => $envEmail,
                            'role' => 'super_admin',
                            'permissions' => roleDefaultPermissions('super_admin'),
                            'active' => true,
                            'mustChangePassword' => false,
                            'must_change_password' => false,
                            'lastLoginAt' => gmdate('Y-m-d H:i:s'),
                            'createdBy' => null,
                            'createdAt' => gmdate('Y-m-d H:i:s'),
                            'updatedAt' => gmdate('Y-m-d H:i:s'),
                        ];
                    } catch (Throwable $e) {
                        $userPayload = [
                            'id' => 'env-admin',
                            'name' => $ownerName,
                            'email' => $envEmail,
                            'role' => 'super_admin',
                            'permissions' => roleDefaultPermissions('super_admin'),
                            'active' => true,
                            'mustChangePassword' => false,
                            'must_change_password' => false,
                            'lastLoginAt' => gmdate('Y-m-d H:i:s'),
                            'createdBy' => null,
                            'createdAt' => null,
                            'updatedAt' => null,
                        ];
                    }
                }
                $jwtClaims = [
                    'sub' => (string)$userPayload['id'],
                    'email' => $userPayload['email'],
                    'name' => $userPayload['name'],
                    'role' => $userPayload['role'],
                ];
            }
        }

        if ($userPayload === null || $jwtClaims === null) {
            $failedActor = ['email' => $email];
            if ($admin) {
                $failedActor = ['id' => (int)$admin['id'], 'name' => (string)($admin['name'] ?? ''), 'email' => $email, 'role' => (string)($admin['role'] ?? '')];
            }
            auditLog($pdo, $failedActor, 'login_failed', 'auth', 'Échec de connexion pour ' . $email . ' : identifiants invalides', ['resource_type' => $admin ? 'admin_user' : null, 'resource_id' => $admin ? (string)$admin['id'] : null, 'metadata' => ['reason' => 'invalid_credentials', 'attempted_email' => $email, 'known_account' => (bool)$admin]]);
            recordAttempt($pdo, 'admin_login');
            jsonError('Identifiants invalides.', 401);
        }

        // 2FA par OTP e-mail : peut répondre requires_2fa ou terminer la connexion via un appareil de confiance.
        maybeStartLoginTwoFactor($pdo, $userPayload, $body);

        if (is_numeric($userPayload['id'] ?? null)) {
            $pdo->prepare('UPDATE admins SET last_login_at = NOW() WHERE id = ?')->execute([(int)$userPayload['id']]);
            $freshLogin = loadAdminRowById($pdo, (int)$userPayload['id']);
            if ($freshLogin) {
                $userPayload = formatAdminUserRow($freshLogin);
            }
        }
        clearAttempts($pdo, 'admin_login');
        auditLog($pdo, ['id' => $userPayload['id'] ?? null, 'name' => $userPayload['name'] ?? null, 'email' => $userPayload['email'] ?? $email, 'role' => $userPayload['role'] ?? null], 'login_success', 'auth', 'Connexion réussie de ' . (string)($userPayload['name'] ?? $email) . ' (' . adminRoleLabelFr((string)($userPayload['role'] ?? 'viewer')) . ')', ['resource_type' => 'admin_user', 'resource_id' => isset($userPayload['id']) ? (string)$userPayload['id'] : null, 'metadata' => ['must_change_password' => (bool)($userPayload['mustChangePassword'] ?? false)]]);
        $token = issueJwt($jwtClaims);
        jsonSuccess(['token' => $token, 'user' => $userPayload]);
    }

    if ($method === 'POST' && $path === '/auth/verify-2fa') {
        handleVerifyTwoFactor($pdo);
    }

    if ($method === 'POST' && $path === '/auth/resend-2fa') {
        handleResendTwoFactor($pdo);
    }

    if ($method === 'POST' && $path === '/auth/forgot-password') {
        handleForgotPassword($pdo);
    }

    if ($method === 'POST' && $path === '/auth/reset-password') {
        handleResetPassword($pdo);
    }

    if ($method === 'GET' && $path === '/auth/me') {
        $user = requireAdminUser($pdo);
        jsonSuccess(['user' => $user]);
    }

    // Changement de son propre mot de passe (tout compte connecté, y compris première connexion).
    if ($method === 'POST' && $path === '/auth/change-password') {
        $user = requireAdminUser($pdo);
        checkRateLimit($pdo, 'admin_change_password', 10, 900);
        $b = readJsonBody();
        $currentPassword = (string)($b['current_password'] ?? $b['currentPassword'] ?? '');
        $newPassword = (string)($b['new_password'] ?? $b['newPassword'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            jsonError('Mot de passe actuel et nouveau mot de passe requis.', 400);
        }
        if (strlen($newPassword) < 8) {
            jsonError('Le nouveau mot de passe doit contenir au moins 8 caractères.', 400);
        }
        if (strlen($newPassword) > 128) {
            jsonError('Le nouveau mot de passe ne doit pas dépasser 128 caractères.', 400);
        }
        if (hash_equals($currentPassword, $newPassword)) {
            jsonError('Le nouveau mot de passe doit être différent du mot de passe actuel.', 400);
        }

        $row = null;
        if (is_int($user['id'])) {
            $stmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
            $stmt->execute([(int)$user['id']]);
            $row = $stmt->fetch() ?: null;
        }
        if ($row === null && !empty($user['email'])) {
            $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
            $stmt->execute([strtolower((string)$user['email'])]);
            $row = $stmt->fetch() ?: null;
        }

        $currentOk = false;
        if ($row && password_verify($currentPassword, (string)$row['password_hash'])) {
            $currentOk = true;
        } else {
            // Compte propriétaire défini dans la configuration (.env) tant qu'il n'a pas de ligne en base.
            $envEmail = strtolower(trim(envVal('ADMIN_EMAIL')));
            $envHash = envVal('ADMIN_PASSWORD_HASH');
            if ($row === null && $envEmail !== '' && $envHash !== ''
                && hash_equals($envEmail, strtolower((string)$user['email']))
                && password_verify($currentPassword, $envHash)) {
                $currentOk = true;
            }
        }
        if (!$currentOk) {
            auditLog($pdo, $user, 'password_change_failed', 'auth', (string)$user['name'] . ' a échoué à modifier son mot de passe : mot de passe actuel incorrect', ['resource_type' => 'admin_user', 'resource_id' => (string)$user['id'], 'metadata' => ['reason' => 'wrong_current_password']]);
            recordAttempt($pdo, 'admin_change_password');
            jsonError('Le mot de passe actuel est incorrect.', 400);
        }

        $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
        if ($row) {
            $pdo->prepare('UPDATE admins SET password_hash = ?, must_change_password = 0 WHERE id = ?')
                ->execute([$newHash, (int)$row['id']]);
        } else {
            $ownerName = (string)($user['name'] ?? 'Admin Principal');
            $pdo->prepare(
                "INSERT INTO admins (name, full_name, email, password_hash, role, permissions_json, active, must_change_password)
                 VALUES (?, ?, ?, ?, 'super_admin', ?, 1, 0)"
            )->execute([
                $ownerName,
                $ownerName,
                strtolower((string)$user['email']),
                $newHash,
                json_encode(roleDefaultPermissions('super_admin'), JSON_UNESCAPED_UNICODE),
            ]);
        }

        $stmt = $pdo->prepare('SELECT * FROM admins WHERE email = ? LIMIT 1');
        $stmt->execute([strtolower((string)$user['email'])]);
        $fresh = $stmt->fetch();
        if ($fresh) {
            ensureTwoFactorSchema($pdo);
            trustedDeviceRevokeAll($pdo, (int)$fresh['id']);
        }
        $wasForced = !empty($user['mustChangePassword']);
        auditLog($pdo, $fresh ? formatAdminUserRow($fresh) : $user, 'password_changed', 'auth', (string)$user['name'] . ' a modifié son mot de passe' . ($wasForced ? ' (première connexion, mot de passe temporaire remplacé)' : ''), ['resource_type' => 'admin_user', 'resource_id' => (string)($fresh['id'] ?? $user['id']), 'metadata' => ['first_login_change' => $wasForced]]);
        jsonSuccess([
            'changed' => true,
            'user' => $fresh ? formatAdminUserRow($fresh) : array_merge($user, ['mustChangePassword' => false, 'must_change_password' => false]),
        ]);
    }

    // 2a. Journal d'activité (permission view_audit_logs : Admin Principal par défaut)
    if ($method === 'GET' && $path === '/admin/audit-logs') {
        requirePermission($pdo, 'view_audit_logs', "Accès refusé : vous n'avez pas la permission de consulter le journal d'activité.");
        auditListEndpoint($pdo);
    }

    // 2b. Admin Users & Roles Management (Super Admin only)
    if ($path === '/admin/users') {
        $currentAdmin = requireSuperAdmin($pdo);
        ensureTwoFactorSchema($pdo);

        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM admins ORDER BY FIELD(role, "super_admin", "admin", "organizer", "content_editor", "moderator", "viewer"), created_at ASC')->fetchAll();
            $users = array_map(static function (array $row) use ($pdo): array {
                $u = formatAdminUserRow($row);
                $u['trusted_devices_active'] = trustedDeviceCountActive($pdo, (int)$row['id']);
                return $u;
            }, $rows);
            jsonSuccess($users);
        }

        if ($method === 'POST') {
            $b = readJsonBody();
            $name = trim((string)($b['name'] ?? ''));
            $email = strtolower(trim((string)($b['email'] ?? '')));
            $password = (string)($b['password'] ?? '');
            $role = normalizeAdminRole((string)($b['role'] ?? 'organizer'));
            $active = array_key_exists('active', $b) ? ((bool)$b['active'] ? 1 : 0) : 1;
            $generate = filter_var($b['generate_password'] ?? false, FILTER_VALIDATE_BOOLEAN);
            $sendEmail = array_key_exists('send_email', $b)
                ? filter_var($b['send_email'], FILTER_VALIDATE_BOOLEAN)
                : true;
            $passwordGenerated = false;

            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                jsonError('Nom complet et adresse email valide requis.', 400);
            }
            if ($generate || trim($password) === '') {
                // Aucun mot de passe fourni : génération serveur d'un mot de passe temporaire fort.
                $password = generateStrongAdminPassword();
                $passwordGenerated = true;
            } elseif (strlen($password) < 8) {
                jsonError('Le mot de passe doit contenir au moins 8 caractères.', 400);
            }

            $exists = $pdo->prepare('SELECT id FROM admins WHERE email = ? LIMIT 1');
            $exists->execute([$email]);
            if ($exists->fetch()) {
                jsonError('Un compte administrateur existe déjà avec cette adresse email.', 409);
            }

            $permissions = resolveAdminPermissions($role, $b['permissions'] ?? null);
            $permsJson = json_encode($permissions, JSON_UNESCAPED_UNICODE);
            $hash = password_hash($password, PASSWORD_BCRYPT);
            $createdBy = is_int($currentAdmin['id']) ? $currentAdmin['id'] : null;

            // Le mot de passe initial est temporaire : l'utilisateur devra le modifier à sa première connexion.
            $stmt = $pdo->prepare(
                'INSERT INTO admins (name, full_name, email, password_hash, role, permissions_json, active, must_change_password, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)'
            );
            $stmt->execute([$name, $name, $email, $hash, $role, $permsJson, $active, $createdBy]);
            $newId = (int)$pdo->lastInsertId();

            $rowStmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
            $rowStmt->execute([$newId]);
            $createdRow = $rowStmt->fetch();

            $mailResult = ['sent' => false, 'transport' => null, 'error' => null];
            if ($sendEmail) {
                $mailResult = sendAdminWelcomeEmail($email, $name, $password, adminRoleLabelFr($role));
            }

            $payload = $createdRow ? formatAdminUserRow($createdRow) : ['id' => $newId];
            // Le mot de passe temporaire n'est renvoyé qu'à l'Admin Principal qui vient de créer le compte,
            // afin qu'il puisse le transmettre si l'email n'a pas pu être délivré.
            $payload['temporary_password'] = $password;
            $payload['password_generated'] = $passwordGenerated;
            $payload['email_sent'] = (bool)$mailResult['sent'];
            $payload['email_transport'] = $mailResult['transport'];
            $payload['email_error'] = $mailResult['error'];
            $payload['email_skipped'] = !$sendEmail;
            jsonSuccess($payload, 201);
        }
    }

    if (preg_match('#^/admin/users/(\d+)$#', $path, $m)) {
        $currentAdmin = requireSuperAdmin($pdo);
        ensureTwoFactorSchema($pdo);
        $targetId = (int)$m[1];

        $targetStmt = $pdo->prepare('SELECT * FROM admins WHERE id = ? LIMIT 1');
        $targetStmt->execute([$targetId]);
        $target = $targetStmt->fetch();
        if (!$target) {
            jsonError('Utilisateur administrateur introuvable.', 404);
        }
        $targetRole = normalizeAdminRole((string)$target['role']);
        $targetActive = (bool)($target['active'] ?? 1);
        $isSelf = is_int($currentAdmin['id']) && $currentAdmin['id'] === $targetId;

        if ($method === 'PUT') {
            $b = readJsonBody();
            $name = trim((string)($b['name'] ?? ($target['name'] ?: $target['full_name'])));
            $email = strtolower(trim((string)($b['email'] ?? $target['email'])));
            $nextRole = array_key_exists('role', $b) ? normalizeAdminRole((string)$b['role']) : $targetRole;
            $nextActive = array_key_exists('active', $b) ? (bool)$b['active'] : $targetActive;
            $password = (string)($b['password'] ?? '');

            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                jsonError('Nom complet et adresse email valide requis.', 400);
            }

            if ($isSelf && !$nextActive) {
                jsonError('Vous ne pouvez pas suspendre votre propre compte Admin Principal.', 400);
            }
            if ($targetRole === 'super_admin' && $targetActive && ($nextRole !== 'super_admin' || !$nextActive)) {
                if (countActiveSuperAdmins($pdo) <= 1) {
                    jsonError("Impossible de rétrograder ou suspendre le dernier Admin Principal actif.", 400);
                }
            }

            $dup = $pdo->prepare('SELECT id FROM admins WHERE email = ? AND id <> ? LIMIT 1');
            $dup->execute([$email, $targetId]);
            if ($dup->fetch()) {
                jsonError('Cette adresse email est déjà utilisée par un autre administrateur.', 409);
            }

            $rawPerms = array_key_exists('permissions', $b) ? $b['permissions'] : ($target['permissions_json'] ?? null);
            $permissions = resolveAdminPermissions($nextRole, $rawPerms);
            $permsJson = json_encode($permissions, JSON_UNESCAPED_UNICODE);

            if ($password !== '') {
                if (strlen($password) < 8) {
                    jsonError('Le nouveau mot de passe doit contenir au moins 8 caractères.', 400);
                }
                $hash = password_hash($password, PASSWORD_BCRYPT);
                $upd = $pdo->prepare(
                    'UPDATE admins SET name=?, full_name=?, email=?, password_hash=?, role=?, permissions_json=?, active=? WHERE id=?'
                );
                $upd->execute([$name, $name, $email, $hash, $nextRole, $permsJson, $nextActive ? 1 : 0, $targetId]);
                if (!$isSelf) {
                    // Mot de passe réinitialisé par l'Admin Principal : redevient temporaire.
                    $pdo->prepare('UPDATE admins SET must_change_password = 1 WHERE id = ?')->execute([$targetId]);
                } else {
                    $pdo->prepare('UPDATE admins SET must_change_password = 0 WHERE id = ?')->execute([$targetId]);
                }
            } else {
                $upd = $pdo->prepare(
                    'UPDATE admins SET name=?, full_name=?, email=?, role=?, permissions_json=?, active=? WHERE id=?'
                );
                $upd->execute([$name, $name, $email, $nextRole, $permsJson, $nextActive ? 1 : 0, $targetId]);
            }

            // 2FA par OTP e-mail : l'Admin Principal peut l'activer/désactiver par compte (secours si souci d'e-mail).
            $prevTwoFactor = !array_key_exists('two_factor_enabled', $target) || (bool)$target['two_factor_enabled'];
            $revokedDevices = 0;
            if (array_key_exists('two_factor_enabled', $b) || array_key_exists('twoFactorEnabled', $b)) {
                $nextTwoFactor = filter_var($b['two_factor_enabled'] ?? $b['twoFactorEnabled'], FILTER_VALIDATE_BOOLEAN);
                if ($nextTwoFactor !== $prevTwoFactor) {
                    $pdo->prepare('UPDATE admins SET two_factor_enabled = ? WHERE id = ?')->execute([$nextTwoFactor ? 1 : 0, $targetId]);
                    if (!$nextTwoFactor) {
                        $revokedDevices += trustedDeviceRevokeAll($pdo, $targetId);
                    }
                    auditLog($pdo, $currentAdmin, $nextTwoFactor ? 'two_factor_enabled' : 'two_factor_disabled', 'users',
                        (string)$currentAdmin['name'] . ($nextTwoFactor ? ' a activé' : ' a désactivé') . ' la double authentification (2FA) du compte ' . $email,
                        ['resource_type' => 'admin_user', 'resource_id' => (string)$targetId, 'metadata' => ['two_factor_enabled' => $nextTwoFactor]]);
                }
            }
            $revokeRequested = filter_var($b['revoke_trusted_devices'] ?? false, FILTER_VALIDATE_BOOLEAN);
            if ($password !== '' || $revokeRequested || ($targetActive && !$nextActive)) {
                // Mot de passe changé, compte suspendu ou révocation demandée : les appareils mémorisés ne sont plus valables.
                $revokedDevices += trustedDeviceRevokeAll($pdo, $targetId);
                if ($revokeRequested) {
                    auditLog($pdo, $currentAdmin, 'trusted_devices_revoked', 'users',
                        (string)$currentAdmin['name'] . ' a révoqué les appareils de confiance du compte ' . $email,
                        ['resource_type' => 'admin_user', 'resource_id' => (string)$targetId, 'metadata' => ['revoked' => $revokedDevices]]);
                }
            }

            $targetStmt->execute([$targetId]);
            $updated = $targetStmt->fetch();
            $updatedPayload = $updated ? formatAdminUserRow($updated) : ['updated' => true];
            if ($updated) {
                $updatedPayload['trusted_devices_active'] = trustedDeviceCountActive($pdo, $targetId);
            }
            jsonSuccess($updatedPayload);
        }

        if ($method === 'DELETE') {
            if ($isSelf) {
                jsonError('Vous ne pouvez pas supprimer votre propre compte Admin Principal.', 400);
            }
            if ($targetRole === 'super_admin' && $targetActive && countActiveSuperAdmins($pdo) <= 1) {
                jsonError("Impossible de supprimer le dernier Admin Principal actif.", 400);
            }
            $del = $pdo->prepare('DELETE FROM admins WHERE id = ?');
            $del->execute([$targetId]);
            try {
                $pdo->prepare('DELETE FROM admin_otp_codes WHERE admin_id = ?')->execute([$targetId]);
                $pdo->prepare('DELETE FROM admin_trusted_devices WHERE admin_id = ?')->execute([$targetId]);
            } catch (Throwable $e) {
                // tables absentes : rien à nettoyer
            }
            jsonSuccess(['deleted' => true]);
        }
    }

    // 3. Site Settings (Global Registration CTA toggle + URL + Label)
    if ($path === '/settings') {
        if ($method === 'GET') {
            // Mode maintenance : jamais mis en cache pour qu'une bascule depuis l'admin soit visible immédiatement.
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            ensureSponsoringColumns($pdo);
            ensureBoutiqueColumn($pdo);
            $row = $pdo->query('SELECT * FROM site_settings WHERE id = 1')->fetch();
            if (!$row) {
                jsonSuccess(array_merge([
                    'registrationUrl' => 'https://gdg.community.dev/gdg-lome/',
                    'registrationLabel' => "S'inscrire maintenant",
                    'registrationActive' => true,
                    'registrationClosedLabel' => 'Inscriptions bientôt ouvertes',
                ], sponsoringFromRow(null), ['boutiqueEnabled' => true], legalPagesFromDb($pdo), maintenanceFromDb($pdo), contactInfoFromDb($pdo)));
            }
            jsonSuccess([
                'registrationUrl' => $row['registration_url'],
                'registrationLabel' => $row['registration_label'],
                'registrationActive' => (bool)$row['registration_active'],
                'registrationClosedLabel' => $row['registration_closed_label'],
                'homeCtas' => !empty($row['home_ctas_json']) ? json_decode((string)$row['home_ctas_json'], true) : [],
                'volunteerRoles' => decodeJsonList($row['volunteer_roles_json'] ?? null),
                'volunteerCellules' => decodeJsonList($row['volunteer_cellules_json'] ?? null),
                'boutiqueEnabled' => !array_key_exists('boutique_enabled', $row) || $row['boutique_enabled'] === null ? true : (bool)(int)$row['boutique_enabled'],
            ] + sponsoringFromRow($row) + legalPagesFromDb($pdo) + maintenanceFromDb($pdo) + contactInfoFromDb($pdo));
        }
        if ($method === 'PUT') {
            $b = readJsonBody();
            // La gestion de la boutique (manage_goodies) peut activer/désactiver la boutique
            // sans avoir la permission manage_settings : dans ce cas seul boutiqueEnabled est écrit.
            $settingsUser = requireAdminUser($pdo);
            $canManageSettings = $settingsUser['role'] === 'super_admin' || !empty($settingsUser['permissions']['manage_settings']);
            $boutiqueOnly = false;
            if (!$canManageSettings) {
                if (array_key_exists('boutiqueEnabled', $b) && !empty($settingsUser['permissions']['manage_goodies'])) {
                    $boutiqueOnly = true;
                } else {
                    requirePermission($pdo, 'manage_settings');
                }
            }
            if ($boutiqueOnly) {
                ensureBoutiqueColumn($pdo);
                $pdo->exec('INSERT IGNORE INTO site_settings (id) VALUES (1)');
                $bq = $pdo->prepare('UPDATE site_settings SET boutique_enabled = ? WHERE id = 1');
                $bq->execute([!empty($b['boutiqueEnabled']) ? 1 : 0]);
                jsonSuccess(['updated' => true]);
            }
            // Pages légales seules (Mentions légales & Confidentialité) : ne pas écraser les réglages d'inscription.
            $legalOnly = $canManageSettings && legalHasAnyKey($b) && !array_key_exists('registrationUrl', $b) && !array_key_exists('registrationActive', $b)
                && !array_key_exists('registrationLabel', $b) && !array_key_exists('registrationClosedLabel', $b);
            // Mode maintenance seul : ne modifie que les champs de maintenance (jamais les réglages d'inscription,
            // de boutique, de sponsoring ou les pages légales). Réservé à manage_settings ($boutiqueOnly est déjà sorti plus haut).
            $maintenanceKeys = ['maintenanceMode', 'maintenanceTitle', 'maintenanceMessage', 'maintenanceEta', 'maintenanceOnly'];
            $otherKeys = array_diff(array_keys($b), $maintenanceKeys);
            $maintenanceOnly = $canManageSettings && maintenanceHasAnyKey($b)
                && (!empty($b['maintenanceOnly']) || count($otherKeys) === 0);
            if ($maintenanceOnly) {
                saveMaintenanceSettings($pdo, $b);
                jsonSuccess(['updated' => true] + maintenanceFromDb($pdo));
            }
            // Coordonnées & réseaux sociaux seuls (page Contact) : ne modifie que ces champs.
            $contactKeys = array_merge(array_keys(contactColumnMap()), ['contactPhone', 'contactOnly']);
            $contactOtherKeys = array_diff(array_keys($b), $contactKeys);
            $contactOnly = $canManageSettings && contactHasAnyKey($b)
                && (!empty($b['contactOnly']) || count($contactOtherKeys) === 0);
            if ($contactOnly) {
                saveContactSettings($pdo, $b);
                jsonSuccess(['updated' => true] + contactInfoFromDb($pdo));
            }
            if ($legalOnly) {
                saveLegalPages($pdo, $b);
                // Journal d'activité : enregistré automatiquement par auditBeginRequest (PUT /settings).
                jsonSuccess(['updated' => true] + legalPagesFromDb($pdo));
            }
            $stmt = $pdo->prepare(
                'INSERT INTO site_settings (id, registration_url, registration_label, registration_active, registration_closed_label)
                 VALUES (1, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   registration_url = VALUES(registration_url),
                   registration_label = VALUES(registration_label),
                   registration_active = VALUES(registration_active),
                   registration_closed_label = VALUES(registration_closed_label)'
            );
            $stmt->execute([
                trim((string)($b['registrationUrl'] ?? '')),
                trim((string)($b['registrationLabel'] ?? "S'inscrire maintenant")),
                !empty($b['registrationActive']) ? 1 : 0,
                trim((string)($b['registrationClosedLabel'] ?? 'Inscriptions bientôt ouvertes')),
            ]);
            if (array_key_exists('volunteerRoles', $b) || array_key_exists('volunteerCellules', $b)) {
                ensureVolunteerTaxonomyColumns($pdo);
                $tax = $pdo->prepare('UPDATE site_settings SET volunteer_roles_json = COALESCE(?, volunteer_roles_json), volunteer_cellules_json = COALESCE(?, volunteer_cellules_json) WHERE id = 1');
                $tax->execute([
                    array_key_exists('volunteerRoles', $b) ? json_encode(decodeJsonList($b['volunteerRoles'])) : null,
                    array_key_exists('volunteerCellules', $b) ? json_encode(decodeJsonList($b['volunteerCellules'])) : null,
                ]);
            }
            if (array_key_exists('homeCtas', $b) || array_key_exists('sponsorDeckUrl', $b) || array_key_exists('sponsorDeckEnabled', $b) || array_key_exists('sponsorTiers', $b) || array_key_exists('whatsappCommunityUrl', $b)) {
                ensureSponsoringColumns($pdo);
                $sp = $pdo->prepare('UPDATE site_settings SET home_ctas_json = COALESCE(?, home_ctas_json), sponsor_deck_url = COALESCE(?, sponsor_deck_url), sponsor_deck_enabled = COALESCE(?, sponsor_deck_enabled), sponsor_tiers_json = COALESCE(?, sponsor_tiers_json), whatsapp_community_url = COALESCE(?, whatsapp_community_url) WHERE id = 1');
                $sp->execute([
                    array_key_exists('homeCtas', $b) && is_array($b['homeCtas']) ? json_encode($b['homeCtas'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
                    array_key_exists('sponsorDeckUrl', $b) ? trim((string)$b['sponsorDeckUrl']) : null,
                    array_key_exists('sponsorDeckEnabled', $b) ? (!empty($b['sponsorDeckEnabled']) ? 1 : 0) : null,
                    array_key_exists('sponsorTiers', $b) ? json_encode(sanitizeSponsorTiers($b['sponsorTiers']), JSON_UNESCAPED_UNICODE) : null,
                    array_key_exists('whatsappCommunityUrl', $b) ? trim((string)$b['whatsappCommunityUrl']) : null,
                ]);
            }
            if (array_key_exists('boutiqueEnabled', $b)) {
                ensureBoutiqueColumn($pdo);
                $bq = $pdo->prepare('UPDATE site_settings SET boutique_enabled = ? WHERE id = 1');
                $bq->execute([!empty($b['boutiqueEnabled']) ? 1 : 0]);
            }
            // Les champs de maintenance ne sont écrits que par une sauvegarde dédiée (branche $maintenanceOnly
            // ci-dessus) : la console renvoie l'objet settings complet (issu de GET /settings) lors d'un
            // enregistrement des CTA, de la boutique, etc., et des valeurs périmées réactiveraient ou
            // désactiveraient sinon le mode maintenance à l'insu de l'administrateur.
            // Les pages légales ne sont écrites que par une sauvegarde dédiée (branche $legalOnly ci-dessus),
            // afin qu'un enregistrement des réglages généraux (CTA, boutique…) ne réécrase jamais un texte légal plus récent.
            jsonSuccess(['updated' => true]);
        }
    }

    // 3a-bis. Coordonnées & réseaux sociaux publics (page Contact, footer)
    if ($method === 'GET' && $path === '/contact-info') {
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        jsonSuccess(contactInfoFromDb($pdo));
    }

    // 3a-ter. Formulaire de contact public : stockage + notification email à l'équipe GDG Lomé
    if ($path === '/contact') {
        if ($method !== 'POST') {
            jsonError('Méthode non autorisée.', 405);
        }
        ensureContactSchema($pdo);
        $b = readJsonBody();
        // Pot de miel anti-spam : un robot remplit ce champ caché. On répond comme un succès sans rien enregistrer.
        // Nom neutre (gdg_extra) pour éviter tout remplissage automatique du navigateur ; « website » conservé par compatibilité.
        $trap = trim((string)($b['gdg_extra'] ?? $b['website'] ?? $b['company_website'] ?? ''));
        if ($trap !== '') {
            jsonSuccess(['ok' => true, 'id' => 0], 201);
        }
        // Limitation anti-spam (fenêtre de 15 minutes), vérifiée avant validation mais comptabilisée
        // uniquement pour les messages acceptés (une saisie invalide ne consomme pas le quota) :
        //  - 5 messages par visiteur. L'IP transmise par X-Forwarded-For n'est fiable que si elle vient du relais
        //    du site public ; pour empêcher un contournement en faisant varier cet en-tête, un plafond global
        //    par adresse de connexion (REMOTE_ADDR) et par adresse email s'applique aussi.
        $visitorIp = substr(analyticsClientIp(), 0, 40);
        $remoteIp = substr(clientIp(), 0, 40);
        $since = date('Y-m-d H:i:s', time() - 900);
        $rl = $pdo->prepare('SELECT COUNT(*) AS cnt FROM login_attempts WHERE ip_address = ? AND bucket = ? AND attempted_at >= ?');
        $tooMany = 'Trop de messages envoyés. Réessayez dans quelques minutes ou écrivez-nous directement par email.';
        foreach ([[$visitorIp, 'public_contact', 5], [$remoteIp, 'public_contact_src', 40]] as $rule) {
            [$key, $bucket, $max] = $rule;
            $rl->execute([$key, $bucket, $since]);
            if ((int)($rl->fetch()['cnt'] ?? 0) >= $max) jsonError($tooMany, 429);
        }
        $name = contactCut((string)($b['name'] ?? ''), 120);
        $email = strtolower(trim((string)($b['email'] ?? '')));
        $subject = contactCut((string)($b['subject'] ?? ''), 180);
        $message = contactCut((string)($b['message'] ?? ''), 5000);
        $name = trim(preg_replace('/[\r\n\t]+/', ' ', $name) ?? $name);
        $subject = trim(preg_replace('/[\r\n\t]+/', ' ', $subject) ?? $subject);
        $len = fn(string $v): int => function_exists('mb_strlen') ? mb_strlen($v, 'UTF-8') : strlen($v);
        if ($len($name) < 2) jsonError('Veuillez indiquer votre nom complet.', 422);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || preg_match('/[\r\n]/', $email)) {
            jsonError('Veuillez indiquer une adresse email valide.', 422);
        }
        if ($len($subject) < 3) jsonError('Veuillez indiquer le sujet de votre message (3 caractères minimum).', 422);
        if ($len($message) < 10) jsonError('Votre message doit contenir au moins 10 caractères.', 422);
        $emailKey = 'e:' . substr(hash('sha256', $email), 0, 40);
        $rl->execute([$emailKey, 'public_contact_email', $since]);
        if ((int)($rl->fetch()['cnt'] ?? 0) >= 5) jsonError($tooMany, 429);
        $ins = $pdo->prepare('INSERT INTO login_attempts (ip_address, bucket, attempted_at) VALUES (?, ?, NOW())');
        $ins->execute([$visitorIp, 'public_contact']);
        $ins->execute([$remoteIp, 'public_contact_src']);
        $ins->execute([$emailKey, 'public_contact_email']);
        $stmt = $pdo->prepare('INSERT INTO contact_messages (name, email, subject, message, status, ip_hash) VALUES (?, ?, ?, ?, ?, ?)');
        $stmt->execute([$name, $email, $subject, $message, 'new', contactIpHash()]);
        $id = (int)$pdo->lastInsertId();
        // Répond au visiteur dès que le message est enregistré, puis envoie la notification email
        // (l'envoi SMTP peut être lent : le visiteur ne doit pas croire à un échec et renvoyer le formulaire).
        $recipient = contactNotificationRecipient($pdo);
        if (function_exists('fastcgi_finish_request')) {
            http_response_code(201);
            echo json_encode(['ok' => true, 'data' => ['ok' => true, 'id' => $id]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            fastcgi_finish_request();
        } else {
            ignore_user_abort(true);
        }
        $sent = false;
        try {
            $sent = sendContactAdminNotificationEmail(['name' => $name, 'email' => $email, 'subject' => $subject, 'message' => $message], $recipient);
        } catch (Throwable $e) {
            $sent = false;
        }
        if ($sent) {
            try { $pdo->prepare('UPDATE contact_messages SET email_sent = 1 WHERE id = ?')->execute([$id]); } catch (Throwable $e) {}
        }
        if (function_exists('fastcgi_finish_request')) exit;
        jsonSuccess(['ok' => true, 'id' => $id, 'emailSent' => $sent], 201);
    }

    // 3a-quater. Messages de contact (console d'administration)
    if ($method === 'GET' && $path === '/admin/contact-messages') {
        requireAdminUser($pdo);
        ensureContactSchema($pdo);
        $status = trim((string)($_GET['status'] ?? ''));
        if ($status !== '' && in_array($status, ['new', 'read', 'replied', 'archived'], true)) {
            $stmt = $pdo->prepare('SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT 500');
            $stmt->execute([$status]);
            $rows = $stmt->fetchAll();
        } else {
            $rows = $pdo->query('SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 500')->fetchAll();
        }
        $counts = ['new' => 0, 'read' => 0, 'replied' => 0, 'archived' => 0];
        foreach ($pdo->query('SELECT status, COUNT(*) AS c FROM contact_messages GROUP BY status')->fetchAll() as $c) {
            $counts[(string)$c['status']] = (int)$c['c'];
        }
        jsonSuccess([
            'messages' => array_map('contactMessageRow', $rows),
            'unreadCount' => $counts['new'],
            'counts' => $counts,
            'total' => array_sum($counts),
        ]);
    }
    if (preg_match('#^/admin/contact-messages/(\d+)$#', $path, $m) && in_array($method, ['PATCH', 'PUT', 'DELETE'], true)) {
        $admin = requirePermission($pdo, 'manage_settings', 'Accès refusé : permission « Gérer les paramètres » requise.');
        ensureContactSchema($pdo);
        $id = (int)$m[1];
        $stmt = $pdo->prepare('SELECT * FROM contact_messages WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!is_array($row)) jsonError('Message introuvable.', 404);
        if ($method === 'DELETE') {
            $pdo->prepare('DELETE FROM contact_messages WHERE id = ?')->execute([$id]);
            jsonSuccess(['deleted' => true, 'id' => $id]);
        }
        $b = readJsonBody();
        $newStatus = trim((string)($b['status'] ?? ''));
        if (!in_array($newStatus, ['new', 'read', 'replied', 'archived'], true)) {
            jsonError('Statut invalide (new, read, replied ou archived).', 422);
        }
        $pdo->prepare('UPDATE contact_messages SET status = ? WHERE id = ?')->execute([$newStatus, $id]);
        $stmt->execute([$id]);
        jsonSuccess(contactMessageRow($stmt->fetch()));
    }

    // 3a-quinquies. Tableau d'impact public GDG Lomé (page /impact)
    if ($method === 'GET' && $path === '/impact') {
        header('Cache-Control: no-store, max-age=0');
        jsonSuccess(impactPublicPayload($pdo));
    }

    // 3a-sexies. Impact communautaire (console d'administration)
    if ($path === '/admin/impact') {
        if ($method === 'GET') {
            requireAdminUser($pdo);
            jsonSuccess(impactAdminPayload($pdo));
        }
        if ($method === 'POST') {
            impactUpsertEndpoint($pdo);
        }
    }
    if (preg_match('#^/admin/impact/(\d+)$#', $path, $m) && in_array($method, ['PUT', 'PATCH', 'DELETE'], true)) {
        if ($method === 'DELETE') {
            impactDeleteEndpoint($pdo, (int)$m[1]);
        }
        impactUpdateEndpoint($pdo, (int)$m[1]);
    }

    // 3a. Pages légales publiques (Mentions légales, Politique de confidentialité & RGPD)
    if ($method === 'GET' && $path === '/legal') {
        jsonSuccess(legalPagesFromDb($pdo));
    }

    // 3b. Bootstrap public (reglages du site, dont dossier de sponsoring et grille des packs)
    if ($method === 'GET' && $path === '/bootstrap') {
        ensureSponsoringColumns($pdo);
        ensureBoutiqueColumn($pdo);
        $row = $pdo->query('SELECT * FROM site_settings WHERE id = 1')->fetch();
        $settings = is_array($row) ? [
            'registrationUrl' => $row['registration_url'],
            'registrationLabel' => $row['registration_label'],
            'registrationActive' => (bool)$row['registration_active'],
            'registrationClosedLabel' => $row['registration_closed_label'],
            'homeCtas' => !empty($row['home_ctas_json']) ? json_decode((string)$row['home_ctas_json'], true) : [],
            'volunteerRoles' => decodeJsonList($row['volunteer_roles_json'] ?? null),
            'volunteerCellules' => decodeJsonList($row['volunteer_cellules_json'] ?? null),
        ] : [
            'registrationUrl' => 'https://gdg.community.dev/gdg-lome/',
            'registrationLabel' => "S'inscrire maintenant",
            'registrationActive' => true,
            'registrationClosedLabel' => 'Inscriptions bientôt ouvertes',
        ];
        $calls = [];
        try {
            $calls = $pdo->query('SELECT type, title, subtitle, description, active, starts_at AS startsAt, ends_at AS endsAt, closed_notice AS closedNotice, accent_color AS accentColor FROM call_configs')->fetchAll();
            foreach ($calls as &$c) { $c['active'] = (bool)$c['active']; }
            unset($c);
        } catch (Throwable $e) {
            $calls = [];
        }
        $settings = $settings + sponsoringFromRow(is_array($row) ? $row : null);
        $settings['boutiqueEnabled'] = is_array($row) && array_key_exists('boutique_enabled', $row) && $row['boutique_enabled'] !== null ? (bool)(int)$row['boutique_enabled'] : true;
        $settings['calls'] = $calls;
        $activeEdition = null;
        try {
            reconcileEditionLifecycle($pdo);
            $edRows = $pdo->query("SELECT * FROM editions WHERE status <> 'draft' ORDER BY year DESC")->fetchAll();
            $edList = array_map('mapEditionRow', $edRows);
            $picked = editionPickCurrent($edList) ?? ($edList[0] ?? null);
            if ($picked) {
                $activeEdition = [
                    'id' => $picked['id'],
                    'year' => $picked['year'],
                    'slug' => $picked['slug'],
                    'name' => $picked['name'],
                    'startDate' => $picked['startDate'],
                    'endDate' => $picked['endDate'],
                    'registrationUrl' => $picked['registrationUrl'],
                    'status' => $picked['status'],
                    'effectiveStatus' => $picked['effectiveStatus'],
                    'isEnded' => (bool)$picked['isEnded'],
                    'isComingSoon' => (bool)$picked['isComingSoon'],
                ];
            }
        } catch (Throwable $e) {
            $activeEdition = null;
        }
        jsonSuccess(['settings' => $settings, 'calls' => $calls, 'activeEdition' => $activeEdition]);
    }

    // 4. Events CRUD
    if ($path === '/events' || $path === '/admin/events') {
        if ($method === 'GET') {
            $where = [];
            $params = [];
            if (!empty($_GET['status']) && in_array($_GET['status'], ['upcoming', 'past'], true)) {
                $where[] = 'status = ?';
                $params[] = $_GET['status'];
            }
            if (!empty($_GET['month']) && preg_match('/^\d{4}-\d{2}$/', (string)$_GET['month'])) {
                $where[] = "DATE_FORMAT(event_date, '%Y-%m') = ?";
                $params[] = $_GET['month'];
            }
            if (!empty($_GET['year']) && preg_match('/^\d{4}$/', (string)$_GET['year'])) {
                $where[] = 'YEAR(event_date) = ?';
                $params[] = (int)$_GET['year'];
            }
            ensureCertificatesReady($pdo);
            $sql = 'SELECT * FROM events' . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY event_date ASC';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $speakersByEvent = loadEventSpeakersByEvent($pdo);
            $ticketStats = loadEventTicketStats($pdo);
            $rows = array_map(
                fn(array $r) => mapEventRow(
                    $r,
                    $speakersByEvent[(string)($r['id'] ?? '')] ?? [],
                    $ticketStats[(string)($r['id'] ?? '')] ?? ['confirmedCount' => 0, 'waitlistCount' => 0]
                ),
                $stmt->fetchAll()
            );
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requirePermission($pdo, 'manage_events');
            $b = readJsonBody();
            $title = trim((string)($b['title'] ?? ''));
            if ($title === '') {
                jsonError("Le titre de l'événement est requis.", 422);
            }
            $id = trim((string)($b['id'] ?? ('evt-' . bin2hex(random_bytes(5)))));
            $asciiTitle = strtr($title, [
                'à'=>'a','á'=>'a','â'=>'a','ã'=>'a','ä'=>'a','ç'=>'c',
                'è'=>'e','é'=>'e','ê'=>'e','ë'=>'e','ì'=>'i','í'=>'i','î'=>'i','ï'=>'i',
                'ñ'=>'n','ò'=>'o','ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
                'ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','ý'=>'y','ÿ'=>'y',
                'À'=>'a','Á'=>'a','Â'=>'a','Ã'=>'a','Ä'=>'a','Ç'=>'c',
                'È'=>'e','É'=>'e','Ê'=>'e','Ë'=>'e','Ì'=>'i','Í'=>'i','Î'=>'i','Ï'=>'i',
                'Ñ'=>'n','Ò'=>'o','Ó'=>'o','Ô'=>'o','Õ'=>'o','Ö'=>'o',
                'Ù'=>'u','Ú'=>'u','Û'=>'u','Ü'=>'u','Ý'=>'y',
            ]);
            $rawSlug = trim((string)($b['slug'] ?? strtolower(trim((string)preg_replace('/[^a-z0-9]+/i', '-', $asciiTitle), '-'))));
            $slug = $rawSlug !== '' ? $rawSlug : $id;
            $status = in_array((string)($b['status'] ?? 'upcoming'), ['upcoming', 'past'], true)
                ? (string)($b['status'] ?? 'upcoming')
                : 'upcoming';
            $image = trim((string)($b['image'] ?? $b['coverImage'] ?? $b['posterUrl'] ?? '/images/posters/build-with-ai-2027.svg'));
            if ($image === '') {
                $image = '/images/posters/build-with-ai-2027.svg';
            }
            $regMode = in_array((string)($b['registrationMode'] ?? $b['registration_mode'] ?? ''), ['internal', 'external'], true)
                ? (string)($b['registrationMode'] ?? $b['registration_mode'])
                : 'external';
            $eventDate = (string)($b['date'] ?? $b['event_date'] ?? date('Y-m-d'));
            $startTime = (string)($b['startTime'] ?? $b['start_time'] ?? '09:00');
            $endTime = (string)($b['endTime'] ?? $b['end_time'] ?? '16:00');
            $venue = (string)($b['venue'] ?? 'Lomé, Togo');
            $description = (string)($b['description'] ?? ($b['subtitle'] ?? $title));

            ensureTicketsAndCheckinSchema($pdo);
            $rawMaxCap = array_key_exists('maxCapacity', $b)
                ? $b['maxCapacity']
                : (array_key_exists('max_capacity', $b) ? $b['max_capacity'] : null);
            $maxCap = ($rawMaxCap !== null && $rawMaxCap !== '' && (int)$rawMaxCap > 0) ? (int)$rawMaxCap : null;
            $daysCount = max(1, min(14, (int)($b['daysCount'] ?? $b['days_count'] ?? 1)));
            ensureCertificatesReady($pdo);
            $certsEnabled = certParseBoolFlag($b['certificatesEnabled'] ?? $b['certificates_enabled'] ?? null, 1);
            $capVal = $maxCap ?? (($b['capacity'] ?? null) !== null && $b['capacity'] !== '' && (int)$b['capacity'] > 0 ? (int)$b['capacity'] : null);

            try {
                $stmt = $pdo->prepare(
                    'INSERT INTO events (id, slug, title, subtitle, category, event_date, end_date, start_time, end_time, venue, address, format, description, themes_json, capacity, max_capacity, days_count, registered, image, featured, status, registration_url, registration_label, registration_active, registration_mode, whatsapp_message, price_label, program_json)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
                );
                $stmt->execute([
                    $id, $slug, $title, $b['subtitle'] ?? null,
                    (string)($b['category'] ?? 'Meetup'), $eventDate, $b['endDate'] ?? null,
                    $startTime, $endTime,
                    $venue, $b['address'] ?? null,
                    (string)($b['format'] ?? 'Présentiel'), $description,
                    json_encode($b['themes'] ?? []), $capVal, $maxCap, $daysCount, (int)($b['registered'] ?? 0),
                    $image,
                    !empty($b['featured']) ? 1 : 0, $status,
                    $b['registrationUrl'] ?? null, $b['registrationLabel'] ?? null,
                    isset($b['registrationActive']) ? ($b['registrationActive'] ? 1 : 0) : 1,
                    $regMode,
                    $b['whatsappMessage'] ?? null, $b['priceLabel'] ?? null,
                    json_encode($b['program'] ?? []),
                ]);
            } catch (Throwable $colErr) {
                $stmt = $pdo->prepare(
                    'INSERT INTO events (id, slug, title, subtitle, category, event_date, end_date, start_time, end_time, venue, address, format, description, themes_json, capacity, registered, image, featured, status, registration_url, registration_label, registration_active, whatsapp_message, price_label, program_json)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
                );
                $stmt->execute([
                    $id, $slug, $title, $b['subtitle'] ?? null,
                    (string)($b['category'] ?? 'Meetup'), $eventDate, $b['endDate'] ?? null,
                    $startTime, $endTime,
                    $venue, $b['address'] ?? null,
                    (string)($b['format'] ?? 'Présentiel'), $description,
                    json_encode($b['themes'] ?? []), $b['capacity'] ?? null, (int)($b['registered'] ?? 0),
                    $image,
                    !empty($b['featured']) ? 1 : 0, $status,
                    $b['registrationUrl'] ?? null, $b['registrationLabel'] ?? null,
                    isset($b['registrationActive']) ? ($b['registrationActive'] ? 1 : 0) : 1,
                    $b['whatsappMessage'] ?? null, $b['priceLabel'] ?? null,
                    json_encode($b['program'] ?? []),
                ]);
            }

            try {
                $pdo->prepare('UPDATE events SET certificates_enabled = ? WHERE id = ?')->execute([$certsEnabled, $id]);
            } catch (Throwable $certColErr) {
                // Colonne certificates_enabled indisponible : valeur par défaut (activées)
            }

            $fetchEvt = $pdo->prepare('SELECT * FROM events WHERE id = ? LIMIT 1');
            $fetchEvt->execute([$id]);
            $createdRow = $fetchEvt->fetch() ?: [
                'id' => $id,
                'slug' => $slug,
                'title' => $title,
                'subtitle' => $b['subtitle'] ?? null,
                'category' => (string)($b['category'] ?? 'Meetup'),
                'event_date' => $eventDate,
                'start_time' => $startTime,
                'end_time' => $endTime,
                'venue' => $venue,
                'address' => $b['address'] ?? null,
                'description' => $description,
                'image' => $image,
                'status' => $status,
                'registration_url' => $b['registrationUrl'] ?? null,
                'registration_mode' => $regMode,
            ];

            $notifySubscribers = array_key_exists('notifySubscribers', $b)
                ? (bool)$b['notifySubscribers']
                : ($status === 'upcoming');
            $notificationsSent = 0;
            $notificationsTotal = 0;
            if ($notifySubscribers) {
                $notifRes = sendNewEventAlertToSubscribers($pdo, $createdRow);
                $notificationsSent = (int)($notifRes['sent'] ?? 0);
                $notificationsTotal = (int)($notifRes['total'] ?? 0);
            }

            jsonSuccess([
                'id' => $id,
                'slug' => $slug,
                'event' => mapEventRow($createdRow, []),
                'notificationsSent' => $notificationsSent,
                'notificationsTotal' => $notificationsTotal,
            ], 201);
        }
    }

    if (preg_match('#^/(?:admin/)?events/([^/]+)$#', $path, $m)) {
        $key = urldecode($m[1]);
        if ($method === 'GET') {
            ensureTicketsAndCheckinSchema($pdo);
            ensureCertificatesReady($pdo);
            $stmt = $pdo->prepare('SELECT * FROM events WHERE slug = ? OR id = ? LIMIT 1');
            $stmt->execute([$key, $key]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Événement introuvable.', 404);
            $eid = (string)($row['id'] ?? '');
            $speakersByEvent = loadEventSpeakersByEvent($pdo);
            $evStats = [
                'confirmedCount' => getConfirmedRegistrationCount($pdo, $eid),
                'waitlistCount' => getEventWaitlistCount($pdo, $eid),
            ];
            jsonSuccess(mapEventRow($row, $speakersByEvent[$eid] ?? [], $evStats));
        }
        if ($method === 'PUT') {
            requirePermission($pdo, 'manage_events');
            ensureTicketsAndCheckinSchema($pdo);
            $b = readJsonBody();

            $prevStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
            $prevStmt->execute([$key, $key]);
            $prevRow = $prevStmt->fetch();
            if (!$prevRow) {
                jsonError('Événement introuvable.', 404);
            }
            $eventId = (string)$prevRow['id'];
            $oldMaxCap = ($prevRow['max_capacity'] !== null && (int)$prevRow['max_capacity'] > 0)
                ? (int)$prevRow['max_capacity']
                : null;

            $hasMaxCapKey = array_key_exists('maxCapacity', $b) || array_key_exists('max_capacity', $b);
            if ($hasMaxCapKey) {
                $rawMaxCap = array_key_exists('maxCapacity', $b) ? $b['maxCapacity'] : $b['max_capacity'];
                $newMaxCap = ($rawMaxCap !== null && $rawMaxCap !== '' && (int)$rawMaxCap > 0) ? (int)$rawMaxCap : null;
            } else {
                $newMaxCap = $oldMaxCap;
            }
            $newDaysCount = array_key_exists('daysCount', $b) || array_key_exists('days_count', $b)
                ? max(1, min(14, (int)($b['daysCount'] ?? $b['days_count'] ?? 1)))
                : max(1, min(14, (int)($prevRow['days_count'] ?? 1)));
            $newCapVal = $newMaxCap ?? (array_key_exists('capacity', $b)
                ? (($b['capacity'] !== null && $b['capacity'] !== '' && (int)$b['capacity'] > 0) ? (int)$b['capacity'] : null)
                : ($prevRow['capacity'] !== null ? (int)$prevRow['capacity'] : null));
            $newRegMode = in_array((string)($b['registrationMode'] ?? $b['registration_mode'] ?? ''), ['internal', 'external'], true)
                ? (string)($b['registrationMode'] ?? $b['registration_mode'])
                : (string)($prevRow['registration_mode'] ?? 'external');
            ensureCertificatesReady($pdo);
            $hasCertsKey = array_key_exists('certificatesEnabled', $b) || array_key_exists('certificates_enabled', $b);
            $newCertsEnabled = $hasCertsKey
                ? certParseBoolFlag(array_key_exists('certificatesEnabled', $b) ? $b['certificatesEnabled'] : $b['certificates_enabled'], 1)
                : (array_key_exists('certificates_enabled', $prevRow) && $prevRow['certificates_enabled'] !== null ? (int)$prevRow['certificates_enabled'] : 1);
            $newEndDate = array_key_exists('endDate', $b) || array_key_exists('end_date', $b)
                ? (($b['endDate'] ?? $b['end_date']) ?: null)
                : ($prevRow['end_date'] ?? null);

            $stmt = $pdo->prepare(
                'UPDATE events SET title=?, subtitle=?, category=?, event_date=?, end_date=?, start_time=?, end_time=?, venue=?, format=?, description=?, themes_json=?, capacity=?, max_capacity=?, days_count=?, image=?, featured=?, status=?, registration_url=?, registration_label=?, registration_active=?, registration_mode=?, price_label=? WHERE id=?'
            );
            $stmt->execute([
                (string)($b['title'] ?? $prevRow['title'] ?? ''),
                array_key_exists('subtitle', $b) ? $b['subtitle'] : ($prevRow['subtitle'] ?? null),
                (string)($b['category'] ?? $prevRow['category'] ?? 'Meetup'),
                (string)($b['date'] ?? $b['event_date'] ?? $prevRow['event_date'] ?? date('Y-m-d')),
                $newEndDate,
                (string)($b['startTime'] ?? $b['start_time'] ?? $prevRow['start_time'] ?? '09:00'),
                (string)($b['endTime'] ?? $b['end_time'] ?? $prevRow['end_time'] ?? '16:00'),
                (string)($b['venue'] ?? $prevRow['venue'] ?? ''),
                (string)($b['format'] ?? $prevRow['format'] ?? 'Présentiel'),
                (string)($b['description'] ?? $prevRow['description'] ?? ''),
                array_key_exists('themes', $b) ? json_encode($b['themes'] ?? []) : ($prevRow['themes_json'] ?? '[]'),
                $newCapVal,
                $newMaxCap,
                $newDaysCount,
                (string)($b['image'] ?? $prevRow['image'] ?? ''),
                array_key_exists('featured', $b) ? (!empty($b['featured']) ? 1 : 0) : (int)($prevRow['featured'] ?? 0),
                (string)($b['status'] ?? $prevRow['status'] ?? 'upcoming'),
                array_key_exists('registrationUrl', $b) ? $b['registrationUrl'] : ($prevRow['registration_url'] ?? null),
                array_key_exists('registrationLabel', $b) ? $b['registrationLabel'] : ($prevRow['registration_label'] ?? null),
                array_key_exists('registrationActive', $b) ? ($b['registrationActive'] ? 1 : 0) : (int)($prevRow['registration_active'] ?? 1),
                $newRegMode,
                array_key_exists('priceLabel', $b) ? $b['priceLabel'] : ($prevRow['price_label'] ?? null),
                $eventId,
            ]);

            try {
                $pdo->prepare('UPDATE events SET certificates_enabled = ? WHERE id = ?')->execute([$newCertsEnabled, $eventId]);
            } catch (Throwable $certColErr) {
                // Colonne certificates_enabled indisponible
            }

            // Auto-notify waitlist when capacity increases (or becomes unlimited) and spots are now open
            $waitlistNotified = 0;
            $capacityIncreased = ($oldMaxCap !== null) && ($newMaxCap === null || $newMaxCap > $oldMaxCap);
            if ($capacityIncreased) {
                $confirmedNow = getConfirmedRegistrationCount($pdo, $eventId);
                $hasOpenSpots = ($newMaxCap === null) || ($confirmedNow < $newMaxCap);
                if ($hasOpenSpots) {
                    $updatedStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? LIMIT 1');
                    $updatedStmt->execute([$eventId]);
                    $updatedEvt = $updatedStmt->fetch() ?: $prevRow;

                    $wlStmt = $pdo->prepare('SELECT * FROM event_waitlist WHERE event_id = ? AND notified_at IS NULL ORDER BY created_at ASC');
                    $wlStmt->execute([$eventId]);
                    $waiters = $wlStmt->fetchAll();
                    $markNotified = $pdo->prepare('UPDATE event_waitlist SET notified_at = NOW() WHERE id = ?');
                    foreach ($waiters as $waiter) {
                        $sent = sendWaitlistReopenedEmail($updatedEvt, $waiter);
                        if ($sent) {
                            $markNotified->execute([(int)$waiter['id']]);
                            $waitlistNotified++;
                        }
                    }
                }
            }

            jsonSuccess(['updated' => true, 'waitlistNotified' => $waitlistNotified]);
        }
        if ($method === 'DELETE') {
            requirePermission($pdo, 'manage_events');
            requirePermission($pdo, 'can_delete');
            $stmt = $pdo->prepare('DELETE FROM events WHERE id = ? OR slug = ?');
            $stmt->execute([$key, $key]);
            jsonSuccess(['deleted' => true]);
        }
    }

    // 5. Goodies CRUD
    if ($path === '/goodies') {
        if ($method === 'GET') {
            $rows = array_map('mapGoodieRow', $pdo->query('SELECT * FROM goodies ORDER BY created_at DESC')->fetchAll());
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requirePermission($pdo, 'manage_goodies');
            $b = readJsonBody();
            $id = trim((string)($b['id'] ?? ('gd-' . bin2hex(random_bytes(4)))));
            $stmt = $pdo->prepare(
                'INSERT INTO goodies (id, name, category, description, price, price_label, promo_price_label, on_promo, status, sizes_json, image, edition)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $id, (string)($b['name'] ?? ''), (string)($b['category'] ?? 'Textile'),
                (string)($b['description'] ?? ''), $b['price'] ?? null,
                (string)($b['priceLabel'] ?? 'Sur demande'),
                ($b['promoPriceLabel'] ?? null) !== null && trim((string)$b['promoPriceLabel']) !== '' ? trim((string)$b['promoPriceLabel']) : null,
                !empty($b['onPromo']) ? 1 : 0,
                (string)($b['status'] ?? 'Disponible'),
                json_encode($b['sizes'] ?? []), (string)($b['image'] ?? ''), $b['edition'] ?? null,
            ]);
            jsonSuccess(['id' => $id], 201);
        }
    }

    if (preg_match('#^/goodies/([^/]+)$#', $path, $m)) {
        $id = urldecode($m[1]);
        if ($method === 'PUT') {
            requirePermission($pdo, 'manage_goodies');
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'UPDATE goodies SET name=?, category=?, description=?, price=?, price_label=?, promo_price_label=?, on_promo=?, status=?, sizes_json=?, image=?, edition=? WHERE id=?'
            );
            $stmt->execute([
                (string)($b['name'] ?? ''), (string)($b['category'] ?? 'Textile'),
                (string)($b['description'] ?? ''), $b['price'] ?? null,
                (string)($b['priceLabel'] ?? ''),
                ($b['promoPriceLabel'] ?? null) !== null && trim((string)$b['promoPriceLabel']) !== '' ? trim((string)$b['promoPriceLabel']) : null,
                !empty($b['onPromo']) ? 1 : 0,
                (string)($b['status'] ?? 'Disponible'),
                json_encode($b['sizes'] ?? []), (string)($b['image'] ?? ''), $b['edition'] ?? null, $id,
            ]);
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            requirePermission($pdo, 'manage_goodies');
            requirePermission($pdo, 'can_delete');
            $stmt = $pdo->prepare('DELETE FROM goodies WHERE id = ?');
            $stmt->execute([$id]);
            jsonSuccess(['deleted' => true]);
        }
    }

    // 6. Volunteers CRUD + Public Profile
    if ($path === '/volunteers') {
        if ($method === 'GET') {
            ensureVolunteerTaxonomyColumns($pdo);
            $withEmail = volunteerViewerCanSeeEmails($pdo);
            $rows = array_map(function ($row) use ($withEmail) {
                $m = mapVolunteerRow($row);
                if ($withEmail) $m['email'] = !empty($row['email']) ? (string)$row['email'] : '';
                return $m;
            }, $pdo->query('SELECT * FROM volunteers ORDER BY is_core_team DESC, is_example ASC, name ASC')->fetchAll());
            if (!empty($_GET['cellule'])) {
                $cel = (string)$_GET['cellule'];
                $rows = array_values(array_filter($rows, fn($v) => in_array($cel, $v['cellules'], true) || $v['cellule'] === $cel));
            }
            if (!empty($_GET['edition'])) {
                $ed = (string)$_GET['edition'];
                $rows = array_values(array_filter($rows, fn($v) => !empty($v['isCoreTeam']) || in_array($ed, $v['editions'], true)));
            }
            if (!empty($_GET['eventId'])) {
                $evId = (string)$_GET['eventId'];
                $rows = array_values(array_filter($rows, fn($v) => !empty($v['isCoreTeam']) || in_array($evId, $v['eventIds'], true)));
            }
            if (isset($_GET['coreTeam']) && $_GET['coreTeam'] !== '') {
                $wantCore = in_array(strtolower((string)$_GET['coreTeam']), ['1', 'true', 'yes'], true);
                $rows = array_values(array_filter($rows, fn($v) => (bool)$v['isCoreTeam'] === $wantCore));
            }
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requirePermission($pdo, 'manage_volunteers');
            $b = readJsonBody();
            $id = trim((string)($b['id'] ?? ('vol-' . bin2hex(random_bytes(4)))));
            $slug = trim((string)($b['slug'] ?? strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string)($b['name'] ?? $id)))));
            ensureVolunteerTaxonomyColumns($pdo);
            [$role, $cellule, $roles, $cellules] = volunteerListsFromBody($b);
            $isCoreTeam = !empty($b['isCoreTeam']) || !empty($b['is_core_team']) || (($b['memberType'] ?? '') === 'core_team') ? 1 : 0;
            $eventIds = decodeJsonList($b['eventIds'] ?? $b['event_ids'] ?? []);
            $socials = extractSocialLinks($b);
            $socialsFiltered = array_filter($socials, static fn($v) => $v !== '');
            $stmt = $pdo->prepare(
                'INSERT INTO volunteers (id, slug, name, role, badge, is_core_team, is_example, photo, cellule, roles_json, cellules_json, event_ids_json, editions_json, bio, contribution, missions_json, socials_json, linkedin_url, x_url, instagram_url, github_url, email)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $id, $slug, (string)($b['name'] ?? ''), $role,
                (string)($b['badge'] ?? ($isCoreTeam ? 'Organisateur' : 'Bénévole')), $isCoreTeam, !empty($b['isExample']) ? 1 : 0,
                (string)($b['photo'] ?? ''), $cellule, json_encode($roles, JSON_UNESCAPED_UNICODE), json_encode($cellules, JSON_UNESCAPED_UNICODE),
                json_encode($eventIds, JSON_UNESCAPED_UNICODE),
                json_encode($b['editions'] ?? [], JSON_UNESCAPED_UNICODE), (string)($b['bio'] ?? ''),
                (string)($b['contribution'] ?? ''), json_encode($b['missions'] ?? [], JSON_UNESCAPED_UNICODE),
                json_encode($socialsFiltered ?: new stdClass(), JSON_UNESCAPED_UNICODE),
                $socials['linkedin'] ?: null,
                $socials['x'] ?: null,
                $socials['instagram'] ?: null,
                $socials['github'] ?: null,
                volunteerEmailFromBody($b),
            ]);
            jsonSuccess(['id' => $id, 'slug' => $slug], 201);
        }
    }

    if (preg_match('#^/(?:volunteers/([^/]+)/profile|public/volunteers/([^/]+))$#', $path, $m)) {
        if ($method !== 'GET') jsonError('Méthode non autorisée.', 405);
        ensureVolunteerTaxonomyColumns($pdo);
        $key = urldecode((string)($m[1] !== '' ? $m[1] : $m[2]));
        $stmt = $pdo->prepare('SELECT * FROM volunteers WHERE slug = ? OR id = ? LIMIT 1');
        $stmt->execute([$key, $key]);
        $row = $stmt->fetch();
        if (!$row) jsonError('Bénévole introuvable.', 404);
        jsonSuccess(buildVolunteerProfilePayload($pdo, $row));
    }

    if (preg_match('#^/volunteers/([^/]+)$#', $path, $m)) {
        $key = urldecode($m[1]);
        if ($method === 'GET') {
            ensureVolunteerTaxonomyColumns($pdo);
            $stmt = $pdo->prepare('SELECT * FROM volunteers WHERE slug = ? OR id = ? LIMIT 1');
            $stmt->execute([$key, $key]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Bénévole introuvable.', 404);
            jsonSuccess(mapVolunteerRow($row));
        }
        if ($method === 'PUT') {
            requirePermission($pdo, 'manage_volunteers');
            $b = readJsonBody();
            ensureVolunteerTaxonomyColumns($pdo);
            $prevStmt = $pdo->prepare('SELECT * FROM volunteers WHERE id = ? OR slug = ? LIMIT 1');
            $prevStmt->execute([$key, $key]);
            $prevRow = $prevStmt->fetch() ?: null;
            [$role, $cellule, $roles, $cellules] = volunteerListsFromBody($b);
            $hasCoreKey = array_key_exists('isCoreTeam', $b) || array_key_exists('is_core_team', $b) || array_key_exists('memberType', $b);
            $isCoreTeam = $hasCoreKey
                ? ((!empty($b['isCoreTeam']) || !empty($b['is_core_team']) || (($b['memberType'] ?? '') === 'core_team')) ? 1 : 0)
                : (int)($prevRow['is_core_team'] ?? 0);
            $eventIds = (array_key_exists('eventIds', $b) || array_key_exists('event_ids', $b))
                ? decodeJsonList($b['eventIds'] ?? $b['event_ids'] ?? [])
                : decodeJsonList($prevRow['event_ids_json'] ?? null);
            $socials = extractSocialLinks($b, $prevRow);
            $socialsFiltered = array_filter($socials, static fn($v) => $v !== '');
            $stmt = $pdo->prepare(
                'UPDATE volunteers SET name=?, role=?, badge=?, is_core_team=?, photo=?, cellule=?, roles_json=?, cellules_json=?, event_ids_json=?, editions_json=?, bio=?, contribution=?, missions_json=?, socials_json=?, linkedin_url=?, x_url=?, instagram_url=?, github_url=? WHERE id=? OR slug=?'
            );
            $stmt->execute([
                (string)($b['name'] ?? ''), $role, (string)($b['badge'] ?? ($isCoreTeam ? 'Organisateur' : 'Bénévole')),
                $isCoreTeam,
                (string)($b['photo'] ?? ''), $cellule, json_encode($roles, JSON_UNESCAPED_UNICODE), json_encode($cellules, JSON_UNESCAPED_UNICODE),
                json_encode($eventIds, JSON_UNESCAPED_UNICODE),
                json_encode($b['editions'] ?? [], JSON_UNESCAPED_UNICODE), (string)($b['bio'] ?? ''),
                (string)($b['contribution'] ?? ''), json_encode($b['missions'] ?? [], JSON_UNESCAPED_UNICODE),
                json_encode($socialsFiltered ?: new stdClass(), JSON_UNESCAPED_UNICODE),
                $socials['linkedin'] ?: null,
                $socials['x'] ?: null,
                $socials['instagram'] ?: null,
                $socials['github'] ?: null,
                $key, $key,
            ]);
            // Email facultatif : mis à jour seulement s'il est transmis (les anciens clients ne l'effacent pas).
            if (array_key_exists('email', $b)) {
                $em = $pdo->prepare('UPDATE volunteers SET email = ? WHERE id = ? OR slug = ?');
                $em->execute([volunteerEmailFromBody($b), $key, $key]);
            }
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            requirePermission($pdo, 'manage_volunteers');
            requirePermission($pdo, 'can_delete');
            $stmt = $pdo->prepare('DELETE FROM volunteers WHERE id = ? OR slug = ?');
            $stmt->execute([$key, $key]);
            jsonSuccess(['deleted' => true]);
        }
    }

    // 7. Archives CRUD
    if ($path === '/archives') {
        if ($method === 'GET') {
            $rows = array_map('mapArchiveRow', $pdo->query('SELECT * FROM archive_editions ORDER BY year DESC')->fetchAll());
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requirePermission($pdo, 'manage_archives');
            $b = readJsonBody();
            $year = (int)($b['year'] ?? 0);
            if ($year < 2011 || $year > 2100) jsonError('Année invalide.', 400);
            $stmt = $pdo->prepare(
                'INSERT INTO archive_editions (year, title, theme, dates, venues_json, summary, attendees, sessions_count, speakers_count, cover_image, highlights_json, days_json, speakers_json, gallery_json, sponsors_json)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE title=VALUES(title), theme=VALUES(theme), dates=VALUES(dates), summary=VALUES(summary), attendees=VALUES(attendees)'
            );
            $stmt->execute([
                $year, (string)($b['title'] ?? "DevFest Lomé {$year}"), (string)($b['theme'] ?? ''),
                (string)($b['dates'] ?? ''), json_encode($b['venues'] ?? []), (string)($b['summary'] ?? ''),
                (string)($b['attendees'] ?? '300+'), (int)($b['sessionsCount'] ?? 0), (int)($b['speakersCount'] ?? 0),
                (string)($b['coverImage'] ?? ''), json_encode($b['highlights'] ?? []),
                json_encode($b['days'] ?? []), json_encode($b['speakers'] ?? []),
                json_encode($b['gallery'] ?? []), json_encode($b['sponsors'] ?? []),
            ]);
            jsonSuccess(['year' => $year], 201);
        }
    }

    // 8. Public Inquiries (Sponsors, Partners, Registrations, Volunteers) -> Fires Automations!
    if ($path === '/inquiries') {
        if ($method === 'POST') {
            checkRateLimit($pdo, 'public_inquiry', 10, 900);
            recordAttempt($pdo, 'public_inquiry');
            $b = readJsonBody();
            $type = (string)($b['type'] ?? 'inscription');
            if (!in_array($type, ['inscription', 'sponsor', 'partenaire', 'benevole', 'goodie'], true)) {
                jsonError('Type de demande invalide.', 400);
            }
            $name = trim((string)($b['name'] ?? ''));
            $email = trim((string)($b['email'] ?? ''));
            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                jsonError('Nom et email valides requis.', 400);
            }
            $stmt = $pdo->prepare(
                'INSERT INTO inquiries (type, name, email, phone, organization, event_slug, message) VALUES (?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $type, $name, $email, $b['phone'] ?? null, $b['organization'] ?? null,
                $b['eventSlug'] ?? null, $b['message'] ?? null,
            ]);
            $id = (int)$pdo->lastInsertId();

            $triggerMap = [
                'inscription' => 'new_registration',
                'sponsor' => 'new_sponsor',
                'partenaire' => 'new_partner',
                'benevole' => 'new_volunteer',
            ];
            $alerts = [];
            if (isset($triggerMap[$type])) {
                $alerts = fireAutomationRules($pdo, $triggerMap[$type], [
                    'name' => $name,
                    'email' => $email,
                    'phone' => (string)($b['phone'] ?? ''),
                    'organization' => (string)($b['organization'] ?? ''),
                    'event_slug' => (string)($b['eventSlug'] ?? 'GDG Lomé'),
                    'message' => (string)($b['message'] ?? ''),
                ], $b['eventSlug'] ?? null);
            }
            jsonSuccess(['id' => $id, 'alertsFired' => $alerts], 201);
        }
        if ($method === 'GET') {
            requireAdminUser($pdo);
            $rows = $pdo->query('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 200')->fetchAll();
            jsonSuccess($rows);
        }
    }

    // 9. Automations & Alerts CRUD + Live Preview + Test Send + Logs + Manual Reminder Trigger
    if ($path === '/automations' || $path === '/admin/automations') {
        requirePermission($pdo, 'manage_automations');
        ensureAutomationsReady($pdo);
        if ($method === 'GET') {
            ensureStaffRemindersReady($pdo);
            $rows = $pdo->query('SELECT * FROM automation_rules ORDER BY id ASC')->fetchAll();
            jsonSuccess(enrichAutomationRowsWithStaffInfo($pdo, array_map('formatAutomationRow', $rows)));
        }
        if ($method === 'POST') {
            $b = readJsonBody();
            ensureStaffRemindersReady($pdo);
            $triggerType = trim((string)($b['trigger_type'] ?? $b['type'] ?? 'event_j_minus'));
            $ruleKey = trim((string)($b['rule_key'] ?? '')) ?: null;
            $intervalRaw = $b['interval_days'] ?? $b['intervalDays'] ?? $b['interval'] ?? null;
            $intervalDays = normalizeIntervalDays($intervalRaw);
            if ($intervalDays === false) {
                jsonError("Intervalle invalide : indiquez un nombre de jours entre 1 et 365.", 422);
            }
            if ($intervalDays !== null && !in_array($triggerType, ['staff_recurring', 'staff_countdown', 'recurring_interval'], true)) {
                $triggerType = !empty($b['is_countdown']) ? 'staff_countdown' : 'staff_recurring';
            }
            $stmt = $pdo->prepare(
                'INSERT INTO automation_rules (rule_key, name, trigger_type, category, description, enabled, days_before, channel, target, template_subject, template_body, cta_label, cta_url, poster_url, require_poster)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $ruleKey,
                (string)($b['name'] ?? 'Nouvelle règle'),
                $triggerType,
                trim((string)($b['category'] ?? 'events')) ?: 'events',
                isset($b['description']) ? (string)$b['description'] : null,
                !empty($b['enabled']) ? 1 : 0,
                isset($b['days_before']) && $b['days_before'] !== '' ? (int)$b['days_before'] : null,
                (string)($b['channel'] ?? 'email'),
                (string)($b['target'] ?? 'info@gdglome.org'),
                (string)($b['template_subject'] ?? $b['subject'] ?? ''),
                (string)($b['template_body'] ?? $b['body'] ?? ''),
                isset($b['cta_label']) || isset($b['ctaLabel']) ? (string)($b['cta_label'] ?? $b['ctaLabel']) : null,
                isset($b['cta_url']) || isset($b['ctaUrl']) ? (string)($b['cta_url'] ?? $b['ctaUrl']) : null,
                $b['poster_url'] ?? $b['posterUrl'] ?? null,
                !empty($b['require_poster'] ?? $b['requirePoster'] ?? false) ? 1 : 0,
            ]);
            $newId = (int)$pdo->lastInsertId();
            if ($intervalDays !== null) {
                $pdo->prepare('UPDATE automation_rules SET interval_days = ? WHERE id = ?')->execute([$intervalDays, $newId]);
            }
            jsonSuccess(['id' => $newId], 201);
        }
    }

    // Compte à rebours DevFest (même calcul que le hero) + audience staff, pour la console.
    if ($method === 'GET' && ($path === '/automations/staff-countdown' || $path === '/admin/automations/staff-countdown')) {
        requirePermission($pdo, 'manage_automations');
        jsonSuccess(staffCountdownPublicPayload($pdo));
    }

    if (preg_match('#^/(?:admin/)?automations/(\d+)/preview$#', $path, $m) && $method === 'POST') {
        requirePermission($pdo, 'manage_automations');
        ensureAutomationsReady($pdo);
        $ruleId = (int)$m[1];
        $stmt = $pdo->prepare('SELECT * FROM automation_rules WHERE id = ?');
        $stmt->execute([$ruleId]);
        $rule = $stmt->fetch();
        if (!$rule) {
            jsonError('Automatisation introuvable.', 404);
        }
        $b = readJsonBody();
        $preview = renderAutomationEmailPreview($rule, $b);
        jsonSuccess([
            'subject' => $preview['subject'],
            'html' => $preview['html'],
            'ctaLabel' => $preview['ctaLabel'],
            'ctaUrl' => $preview['ctaUrl'],
        ]);
    }

    if (preg_match('#^/(?:admin/)?automations/(\d+)/test$#', $path, $m) && $method === 'POST') {
        requirePermission($pdo, 'manage_automations');
        ensureAutomationsReady($pdo);
        $ruleId = (int)$m[1];
        $stmt = $pdo->prepare('SELECT * FROM automation_rules WHERE id = ?');
        $stmt->execute([$ruleId]);
        $rule = $stmt->fetch();
        if (!$rule) {
            jsonError('Automatisation introuvable.', 404);
        }
        $b = readJsonBody();
        $to = trim((string)($b['to'] ?? $b['email'] ?? ''));
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            jsonError('Veuillez renseigner une adresse email destinataire valide.', 400);
        }
        $preview = renderAutomationEmailPreview($rule, $b);
        $testSubject = '[TEST] ' . $preview['subject'];
        $sent = sendHtmlEmail($to, $testSubject, $preview['html']);

        try {
            $log = $pdo->prepare(
                'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())'
            );
            $log->execute([
                $ruleId,
                'test-preview',
                $to,
                'email',
                $sent ? 'sent' : 'failed',
                safeSubstr('Test : ' . $preview['subject'], 0, 240),
            ]);
        } catch (Throwable $e) {
            // non-blocking
        }

        if (!$sent) {
            jsonError("L'envoi de l'email de test a échoué. Vérifiez la configuration SMTP.", 500);
        }
        jsonSuccess([
            'sent' => true,
            'to' => $to,
            'subject' => $testSubject,
        ]);
    }

    if (preg_match('#^/(?:admin/)?automations/(\d+)$#', $path, $m)) {
        requirePermission($pdo, 'manage_automations');
        ensureAutomationsReady($pdo);
        $ruleId = (int)$m[1];
        if ($method === 'PUT') {
            $b = readJsonBody();
            $curStmt = $pdo->prepare('SELECT * FROM automation_rules WHERE id = ?');
            $curStmt->execute([$ruleId]);
            $cur = $curStmt->fetch();
            if (!$cur) {
                jsonError('Automatisation introuvable.', 404);
            }
            $name = array_key_exists('name', $b) ? (string)$b['name'] : (string)$cur['name'];
            $enabled = array_key_exists('enabled', $b) ? (!empty($b['enabled']) ? 1 : 0) : (int)$cur['enabled'];
            $daysBefore = array_key_exists('days_before', $b)
                ? (($b['days_before'] !== '' && $b['days_before'] !== null) ? (int)$b['days_before'] : null)
                : ($cur['days_before'] !== null ? (int)$cur['days_before'] : null);
            $channel = array_key_exists('channel', $b) ? (string)$b['channel'] : (string)$cur['channel'];
            $target = array_key_exists('target', $b) ? (string)$b['target'] : (string)$cur['target'];
            $subject = array_key_exists('template_subject', $b)
                ? (string)$b['template_subject']
                : (array_key_exists('subject', $b) ? (string)$b['subject'] : (string)$cur['template_subject']);
            $body = array_key_exists('template_body', $b)
                ? (string)$b['template_body']
                : (array_key_exists('body', $b) ? (string)$b['body'] : (string)$cur['template_body']);
            $ctaLabel = array_key_exists('cta_label', $b)
                ? ($b['cta_label'] !== null ? (string)$b['cta_label'] : null)
                : (array_key_exists('ctaLabel', $b) ? ($b['ctaLabel'] !== null ? (string)$b['ctaLabel'] : null) : ($cur['cta_label'] ?? null));
            $ctaUrl = array_key_exists('cta_url', $b)
                ? ($b['cta_url'] !== null ? (string)$b['cta_url'] : null)
                : (array_key_exists('ctaUrl', $b) ? ($b['ctaUrl'] !== null ? (string)$b['ctaUrl'] : null) : ($cur['cta_url'] ?? null));
            $posterUrl = array_key_exists('poster_url', $b)
                ? ($b['poster_url'] ? (string)$b['poster_url'] : null)
                : (array_key_exists('posterUrl', $b) ? ($b['posterUrl'] ? (string)$b['posterUrl'] : null) : ($cur['poster_url'] ?? null));
            $requirePoster = array_key_exists('require_poster', $b)
                ? (!empty($b['require_poster']) ? 1 : 0)
                : (array_key_exists('requirePoster', $b) ? (!empty($b['requirePoster']) ? 1 : 0) : (int)$cur['require_poster']);
            $category = array_key_exists('category', $b) ? (string)$b['category'] : (string)($cur['category'] ?? 'events');
            $description = array_key_exists('description', $b) ? (string)$b['description'] : ($cur['description'] ?? null);
            ensureStaffRemindersReady($pdo);
            $intervalUpdate = null;
            $hasInterval = array_key_exists('interval_days', $b) || array_key_exists('intervalDays', $b) || array_key_exists('interval', $b);
            if ($hasInterval) {
                $intervalUpdate = normalizeIntervalDays($b['interval_days'] ?? $b['intervalDays'] ?? $b['interval'] ?? null);
                if ($intervalUpdate === false) {
                    jsonError("Intervalle invalide : indiquez un nombre de jours entre 1 et 365.", 422);
                }
            }

            $stmt = $pdo->prepare(
                'UPDATE automation_rules
                 SET name=?, category=?, description=?, enabled=?, days_before=?, channel=?, target=?, template_subject=?, template_body=?, cta_label=?, cta_url=?, poster_url=?, require_poster=?
                 WHERE id=?'
            );
            $stmt->execute([
                $name,
                $category,
                $description,
                $enabled,
                $daysBefore,
                $channel,
                $target,
                $subject,
                $body,
                $ctaLabel,
                $ctaUrl,
                $posterUrl,
                $requirePoster,
                $ruleId,
            ]);
            if ($hasInterval && isStaffRecurringRule($cur)) {
                $pdo->prepare('UPDATE automation_rules SET interval_days = ? WHERE id = ?')->execute([$intervalUpdate, $ruleId]);
            }
            $curStmt->execute([$ruleId]);
            $updatedRow = $curStmt->fetch();
            $formatted = $updatedRow ? enrichAutomationRowsWithStaffInfo($pdo, [formatAutomationRow($updatedRow)])[0] : null;
            jsonSuccess(['updated' => true, 'rule' => $formatted]);
        }
        if ($method === 'DELETE') {
            requirePermission($pdo, 'can_delete');
            $stmt = $pdo->prepare('DELETE FROM automation_rules WHERE id = ?');
            $stmt->execute([$ruleId]);
            jsonSuccess(['deleted' => true]);
        }
    }

    if ($method === 'GET' && $path === '/automations/logs') {
        requirePermission($pdo, 'manage_automations');
        $rows = $pdo->query('SELECT * FROM automation_logs ORDER BY sent_at DESC LIMIT 100')->fetchAll();
        jsonSuccess($rows);
    }

    if (($method === 'POST' && $path === '/automations/run-reminders') || ($method === 'GET' && $path === '/cron/reminders')) {
        $cronKey = envVal('CRON_KEY');
        $provided = (string)($_GET['key'] ?? $_GET['cron_key'] ?? '');
        if ($provided !== '' && $cronKey !== '' && hash_equals($cronKey, $provided)) {
            jsonSuccess(['fired' => runEventReminders($pdo)]);
        }
        requirePermission($pdo, 'manage_automations');
        jsonSuccess(['fired' => runEventReminders($pdo)]);
    }

    // 10. Authenticated Secure Image Upload
    if ($method === 'POST' && ($path === '/upload' || $path === '/admin/upload')) {
        $uploader = requireAdminUser($pdo);
        if ($uploader['role'] === 'viewer') {
            jsonError('Accès refusé : le rôle Lecteur ne peut pas téléverser de fichiers.', 403);
        }
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            jsonError('Fichier manquant ou erreur d upload.', 400);
        }
        $file = $_FILES['file'];
        if ($file['size'] > 5 * 1024 * 1024) {
            jsonError('Taille maximale dépassée (5 Mo).', 413);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = (string)$finfo->file($file['tmp_name']);
        $allowedMimes = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        if (!isset($allowedMimes[$mime])) {
            jsonError('Format non autorisé (JPG, PNG ou WebP uniquement).', 415);
        }
        $ext = $allowedMimes[$mime];
        $dir = __DIR__ . '/' . trim(envVal('UPLOAD_DIR', 'uploads'), '/');
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $filename = 'img-' . bin2hex(random_bytes(8)) . '.' . $ext;
        $target = $dir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            jsonError('Impossible de sauvegarder le fichier.', 500);
        }
        $publicBase = rtrim(envVal('PUBLIC_UPLOAD_URL', '/uploads'), '/');
        jsonSuccess(['url' => $publicBase . '/' . $filename], 201);
    }

    // 11. Speakers par événement
    if ($method === 'GET' && $path === '/speakers') {
        $rows = $pdo->query('SELECT * FROM event_speakers ORDER BY created_at DESC')->fetchAll();
        jsonSuccess($rows);
    }
    if ($method === 'POST' && $path === '/admin/speakers') {
        requirePermission($pdo, 'manage_speakers');
        $b = readJsonBody();
        $id = trim((string)($b['id'] ?? ('spk-' . bin2hex(random_bytes(4)))));
        $stmt = $pdo->prepare('REPLACE INTO event_speakers (id, event_id, name, role, company, topic, time_slot, bio, photo) VALUES (?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            $id,
            (string)($b['eventId'] ?? ''),
            (string)($b['name'] ?? ''),
            (string)($b['role'] ?? ''),
            (string)($b['company'] ?? ''),
            (string)($b['topic'] ?? ''),
            (string)($b['timeSlot'] ?? ''),
            (string)($b['bio'] ?? ''),
            (string)($b['photo'] ?? ''),
        ]);
        jsonSuccess(['id' => $id], 201);
    }
    if ($method === 'DELETE' && preg_match('#^/admin/speakers/([^/]+)$#', $path, $m)) {
        requirePermission($pdo, 'manage_speakers');
        requirePermission($pdo, 'can_delete');
        $stmt = $pdo->prepare('DELETE FROM event_speakers WHERE id = ?');
        $stmt->execute([$m[1]]);
        jsonSuccess(['deleted' => true]);
    }

    // 12. Ticket PDF QR public (GET /tickets/{ticketCode}/pdf)
    if ($method === 'GET' && preg_match('#^/tickets/([A-Za-z0-9_-]+)/pdf$#', $path, $m)) {
        ensureTicketsAndCheckinSchema($pdo);
        $ticketCode = strtoupper(trim($m[1]));
        $regStmt = $pdo->prepare('SELECT * FROM event_registrations WHERE ticket_code = ? OR id = ? LIMIT 1');
        $regStmt->execute([$ticketCode, $ticketCode]);
        $reg = $regStmt->fetch();
        if (!$reg) {
            jsonError('Ticket introuvable.', 404);
        }
        $evStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evStmt->execute([(string)$reg['event_id'], (string)$reg['event_id']]);
        $ev = $evStmt->fetch() ?: [
            'id' => (string)$reg['event_id'],
            'slug' => (string)$reg['event_id'],
            'title' => 'Événement GDG Lomé',
            'event_date' => date('Y-m-d'),
            'days_count' => 1,
            'start_time' => '09:00',
            'end_time' => '16:00',
            'venue' => 'Lomé, Togo',
        ];
        $pdfBytes = generateGdgTicketPdf($ev, $reg);
        $safeCode = preg_replace('/[^A-Za-z0-9_-]+/', '', (string)($reg['ticket_code'] ?: $ticketCode));
        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="ticket-gdg-' . $safeCode . '.pdf"');
        header('Content-Length: ' . strlen($pdfBytes));
        header('Cache-Control: private, max-age=300');
        echo $pdfBytes;
        exit;
    }

    // 12b. Liste d'attente publique (POST /events/{id}/waitlist)
    if ($method === 'POST' && preg_match('#^/events/([^/]+)/waitlist$#', $path, $m)) {
        ensureTicketsAndCheckinSchema($pdo);
        $eventKey = urldecode($m[1]);
        $b = readJsonBody();
        $fullName = trim((string)($b['fullName'] ?? $b['full_name'] ?? ''));
        $email = strtolower(trim((string)($b['email'] ?? '')));
        $phone = trim((string)($b['phone'] ?? ''));
        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Nom complet et email valide requis pour la liste d\'attente.', 422);
        }

        $evtStmt = $pdo->prepare('SELECT * FROM events WHERE slug = ? OR id = ? LIMIT 1');
        $evtStmt->execute([$eventKey, $eventKey]);
        $evtRow = $evtStmt->fetch();
        if (!$evtRow) {
            jsonError('Événement introuvable.', 404);
        }
        $eventId = (string)$evtRow['id'];

        $stmt = $pdo->prepare(
            'INSERT INTO event_waitlist (event_id, full_name, email, phone, notified_at, created_at)
             VALUES (?, ?, ?, ?, NULL, NOW())
             ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = COALESCE(NULLIF(VALUES(phone), ""), phone), notified_at = NULL'
        );
        $stmt->execute([$eventId, $fullName, $email, $phone !== '' ? $phone : null]);

        jsonSuccess([
            'waitlisted' => true,
            'eventId' => $eventId,
            'waitlistCount' => getEventWaitlistCount($pdo, $eventId),
            'message' => "Vous êtes inscrit(e) sur la liste d'attente. Nous vous écrirons dès que des places se libèrent.",
        ], 201);
    }

    // 12c. Inscription interne directe + capacité max + Ticket PDF QR
    if ($method === 'POST' && preg_match('#^/events/([^/]+)/register$#', $path, $m)) {
        ensureTicketsAndCheckinSchema($pdo);
        $eventKey = urldecode($m[1]);
        $b = readJsonBody();
        $fullName = trim((string)($b['fullName'] ?? $b['full_name'] ?? ''));
        $email = strtolower(trim((string)($b['email'] ?? '')));
        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Nom complet et email valide requis.', 422);
        }

        $evtStmt = $pdo->prepare('SELECT * FROM events WHERE slug = ? OR id = ? LIMIT 1');
        $evtStmt->execute([$eventKey, $eventKey]);
        $evtRow = $evtStmt->fetch();

        $eventId = $evtRow ? (string)$evtRow['id'] : $eventKey;
        $eventSlug = $evtRow ? (string)$evtRow['slug'] : $eventKey;
        $eventTitle = $evtRow ? (string)$evtRow['title'] : $eventKey;
        $maxCap = ($evtRow && $evtRow['max_capacity'] !== null && (int)$evtRow['max_capacity'] > 0)
            ? (int)$evtRow['max_capacity']
            : null;
        $daysCount = $evtRow ? max(1, min(14, (int)($evtRow['days_count'] ?? 1))) : 1;

        // Build public base URL for PDF ticket link
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = (string)($_SERVER['HTTP_HOST'] ?? 'api.gdglome.tg');
        $scriptDir = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? ''))), '/');
        $apiBase = $scheme . '://' . $host . ($scriptDir !== '' && $scriptDir !== '.' ? $scriptDir : '');

        // Check if already confirmed for this event (avoid taking 2 seats)
        $dupStmt = $pdo->prepare(
            "SELECT * FROM event_registrations
             WHERE event_id = ? AND LOWER(email) = ? AND (status IS NULL OR status IN ('approved', 'confirmed'))
             LIMIT 1"
        );
        $dupStmt->execute([$eventId, $email]);
        $existingReg = $dupStmt->fetch();
        if ($existingReg) {
            $existingCode = (string)($existingReg['ticket_code'] ?? '');
            if ($existingCode === '') {
                $existingCode = generateUniqueTicketCode($pdo);
                $pdo->prepare('UPDATE event_registrations SET ticket_code = ? WHERE id = ?')->execute([$existingCode, (string)$existingReg['id']]);
            }
            $confirmedNow = getConfirmedRegistrationCount($pdo, $eventId);
            $remaining = $maxCap !== null ? max(0, $maxCap - $confirmedNow) : null;
            $ticketPdfUrl = $apiBase . '/tickets/' . rawurlencode($existingCode) . '/pdf';
            jsonSuccess([
                'alreadyRegistered' => true,
                'reference' => (string)$existingReg['id'],
                'ticketCode' => $existingCode,
                'ticketPdfUrl' => $ticketPdfUrl,
                'status' => 'approved',
                'remaining' => $remaining,
                'maxCapacity' => $maxCap,
                'daysCount' => $daysCount,
                'registration' => [
                    'id' => (string)$existingReg['id'],
                    'eventId' => $eventId,
                    'fullName' => (string)$existingReg['full_name'],
                    'email' => (string)$existingReg['email'],
                    'ticketCode' => $existingCode,
                    'status' => 'approved',
                ],
                'participantEmailSent' => false,
            ], 200);
        }

        // Enforce max_capacity strictly (zero overbooking!)
        $confirmedBefore = getConfirmedRegistrationCount($pdo, $eventId);
        if ($maxCap !== null && $confirmedBefore >= $maxCap) {
            http_response_code(409);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'ok' => false,
                'full' => true,
                'remaining' => 0,
                'maxCapacity' => $maxCap,
                'message' => 'Complet — Places terminées',
                'error' => 'Complet — Places terminées',
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // Direct registration is immediately confirmed
        $regStatus = 'approved';
        $ref = 'GDG-' . strtoupper(bin2hex(random_bytes(4)));
        $ticketCode = generateUniqueTicketCode($pdo);
        $phone = trim((string)($b['phone'] ?? ''));
        $organization = trim((string)($b['organization'] ?? ''));
        $notes = trim((string)($b['notes'] ?? ''));

        $stmt = $pdo->prepare(
            'INSERT INTO event_registrations (id, event_id, full_name, email, phone, organization, notes, status, ticket_code)
             VALUES (?,?,?,?,?,?,?,?,?)'
        );
        $stmt->execute([$ref, $eventId, $fullName, $email, $phone, $organization, $notes, $regStatus, $ticketCode]);

        $confirmedAfter = getConfirmedRegistrationCount($pdo, $eventId);
        if ($evtRow) {
            try {
                $pdo->prepare('UPDATE events SET registered = ? WHERE id = ?')->execute([$confirmedAfter, $eventId]);
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        // Alerte équipe organisatrice via règles d'automatisation existantes
        try {
            fireAutomationRules($pdo, 'new_registration', [
                'event_title' => $eventTitle,
                'full_name' => $fullName,
                'name' => $fullName,
                'email' => $email,
                'reference' => $ticketCode,
            ], $eventSlug);
        } catch (Throwable $e) {
            // non-blocking
        }

        $eventForTicket = $evtRow ?: [
            'id' => $eventId,
            'slug' => $eventSlug,
            'title' => $eventTitle,
            'event_date' => date('Y-m-d'),
            'days_count' => $daysCount,
            'start_time' => '09:00',
            'end_time' => '16:00',
            'venue' => 'Lomé, Togo',
            'image' => '',
        ];
        $regForTicket = [
            'id' => $ref,
            'ticket_code' => $ticketCode,
            'full_name' => $fullName,
            'email' => $email,
            'status' => $regStatus,
        ];

        $ticketPdfUrl = $apiBase . '/tickets/' . rawurlencode($ticketCode) . '/pdf';
        $attachments = [];
        try {
            $pdfBytes = generateGdgTicketPdf($eventForTicket, $regForTicket);
            $attachments[] = [
                'filename' => "ticket-gdg-{$ticketCode}.pdf",
                'contentType' => 'application/pdf',
                'data' => $pdfBytes,
            ];
        } catch (Throwable $e) {
            // continue even if PDF attachment fails
        }

        $participantEmailSent = sendParticipantRegistrationEmail(
            $eventForTicket,
            $regForTicket,
            'confirmation',
            $pdo,
            $attachments,
            $ticketPdfUrl
        );

        try {
            $pdo->prepare(
                'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                 VALUES (0, ?, ?, ?, ?, ?, NOW())'
            )->execute([
                $eventSlug,
                $email,
                'email',
                $participantEmailSent ? 'sent' : 'failed',
                safeSubstr("Confirmation + Ticket PDF ({$ticketCode}) : {$eventTitle}", 0, 240),
            ]);
        } catch (Throwable $e) {
            // non-blocking
        }

        $remaining = $maxCap !== null ? max(0, $maxCap - $confirmedAfter) : null;

        jsonSuccess([
            'reference' => $ref,
            'ticketCode' => $ticketCode,
            'ticketPdfUrl' => $ticketPdfUrl,
            'status' => $regStatus,
            'remaining' => $remaining,
            'maxCapacity' => $maxCap,
            'daysCount' => $daysCount,
            'registration' => [
                'id' => $ref,
                'eventId' => $eventId,
                'fullName' => $fullName,
                'email' => $email,
                'phone' => $phone,
                'organization' => $organization,
                'ticketCode' => $ticketCode,
                'status' => $regStatus,
            ],
            'participantEmailSent' => $participantEmailSent,
        ], 201);
    }

    // 12d. Admin Check-in multi-jours (super_admin, manage_events, ou manage_checkin)
    if ($method === 'GET' && preg_match('#^/admin/events/([^/]+)/checkin-list$#', $path, $m)) {
        $admin = requireAdminUser($pdo);
        $perms = $admin['permissions'] ?? [];
        if (($admin['role'] ?? '') !== 'super_admin' && empty($perms['manage_events']) && empty($perms['manage_checkin'])) {
            jsonError('Permission requise : manage_checkin ou manage_events.', 403);
        }
        ensureTicketsAndCheckinSchema($pdo);

        $eventKey = urldecode($m[1]);
        $evtStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evtStmt->execute([$eventKey, $eventKey]);
        $evtRow = $evtStmt->fetch();
        if (!$evtRow) {
            jsonError('Événement introuvable.', 404);
        }

        $eventId = (string)$evtRow['id'];
        $daysCount = max(1, min(14, (int)($evtRow['days_count'] ?? 1)));
        $maxCap = ($evtRow['max_capacity'] !== null && (int)$evtRow['max_capacity'] > 0)
            ? (int)$evtRow['max_capacity']
            : null;
        $q = trim((string)($_GET['q'] ?? ''));

        $sql = "SELECT * FROM event_registrations
                WHERE (event_id = ? OR event_id = ?)
                  AND (status IS NULL OR status IN ('approved', 'confirmed'))";
        $params = [$eventId, (string)$evtRow['slug']];
        if ($q !== '') {
            $like = '%' . $q . '%';
            $sql .= ' AND (full_name LIKE ? OR email LIKE ? OR ticket_code LIKE ? OR phone LIKE ? OR id LIKE ?)';
            array_push($params, $like, $like, $like, $like, $like);
        }
        $sql .= ' ORDER BY full_name ASC, created_at DESC';
        $regStmt = $pdo->prepare($sql);
        $regStmt->execute($params);
        $regs = $regStmt->fetchAll();

        $chkStmt = $pdo->prepare('SELECT * FROM event_checkins WHERE event_id = ?');
        $chkStmt->execute([$eventId]);
        $allCheckins = $chkStmt->fetchAll();

        $checkinsByReg = [];
        $dayCounts = [];
        for ($d = 1; $d <= $daysCount; $d++) {
            $dayCounts[$d] = 0;
        }
        foreach ($allCheckins as $c) {
            $rid = (string)$c['registration_id'];
            $dn = (int)$c['day_number'];
            $isChecked = !isset($c['checked']) || (int)$c['checked'] === 1;
            if ($isChecked && !empty($c['checked_in_at'])) {
                if (isset($dayCounts[$dn])) {
                    $dayCounts[$dn]++;
                }
                $checkinsByReg[$rid][(string)$dn] = [
                    'checkedInAt' => (string)$c['checked_in_at'],
                    'by' => (string)($c['checked_in_by_name'] ?? ''),
                    'welcomeEmailSent' => (bool)(int)($c['welcome_email_sent'] ?? 0),
                ];
            }
        }

        $totalRegistered = getConfirmedRegistrationCount($pdo, $eventId);
        $waitlistCount = getEventWaitlistCount($pdo, $eventId);

        $participants = array_map(static function (array $r) use ($checkinsByReg): array {
            $rid = (string)$r['id'];
            return [
                'id' => $rid,
                'ticketCode' => (string)($r['ticket_code'] ?: $rid),
                'fullName' => (string)$r['full_name'],
                'email' => (string)$r['email'],
                'phone' => (string)($r['phone'] ?? ''),
                'organization' => (string)($r['organization'] ?? ''),
                'registeredAt' => (string)($r['created_at'] ?? ''),
                'checkins' => $checkinsByReg[$rid] ?? (object)[],
            ];
        }, $regs);

        $dayStats = [];
        for ($d = 1; $d <= $daysCount; $d++) {
            $dayStats[] = [
                'dayNumber' => $d,
                'checkedInCount' => $dayCounts[$d],
            ];
        }

        jsonSuccess([
            'event' => [
                'id' => $eventId,
                'slug' => (string)$evtRow['slug'],
                'title' => (string)$evtRow['title'],
                'date' => substr((string)$evtRow['event_date'], 0, 10),
                'endDate' => !empty($evtRow['end_date']) ? substr((string)$evtRow['end_date'], 0, 10) : null,
                'venue' => (string)($evtRow['venue'] ?? ''),
                'daysCount' => $daysCount,
                'maxCapacity' => $maxCap,
                'registeredCount' => $totalRegistered,
                'remainingSpots' => $maxCap !== null ? max(0, $maxCap - $totalRegistered) : null,
                'waitlistCount' => $waitlistCount,
            ],
            'dayStats' => $dayStats,
            'participants' => $participants,
        ]);
    }

    if ($method === 'POST' && preg_match('#^/admin/events/([^/]+)/checkin$#', $path, $m)) {
        $admin = requireAdminUser($pdo);
        $perms = $admin['permissions'] ?? [];
        if (($admin['role'] ?? '') !== 'super_admin' && empty($perms['manage_events']) && empty($perms['manage_checkin'])) {
            jsonError('Permission requise : manage_checkin ou manage_events.', 403);
        }
        ensureTicketsAndCheckinSchema($pdo);

        $eventKey = urldecode($m[1]);
        $evtStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evtStmt->execute([$eventKey, $eventKey]);
        $evtRow = $evtStmt->fetch();
        if (!$evtRow) {
            jsonError('Événement introuvable.', 404);
        }

        $eventId = (string)$evtRow['id'];
        $daysCount = max(1, min(14, (int)($evtRow['days_count'] ?? 1)));
        $b = readJsonBody();

        $dayNumber = (int)($b['dayNumber'] ?? $b['day_number'] ?? 1);
        if ($dayNumber < 1 || $dayNumber > $daysCount) {
            jsonError("Jour invalide (1 à {$daysCount}).", 422);
        }
        $checked = array_key_exists('checked', $b) ? (bool)$b['checked'] : true;

        $registrationId = trim((string)($b['registrationId'] ?? $b['registration_id'] ?? ''));
        $rawTicketCode = trim((string)($b['ticketCode'] ?? $b['ticket_code'] ?? ''));
        if ($rawTicketCode !== '' && preg_match('/(GDG-EVT-[A-Z0-9]+)/i', $rawTicketCode, $tm)) {
            $rawTicketCode = strtoupper($tm[1]);
        }

        $reg = null;
        if ($registrationId !== '') {
            $rStmt = $pdo->prepare('SELECT * FROM event_registrations WHERE id = ? AND (event_id = ? OR event_id = ?) LIMIT 1');
            $rStmt->execute([$registrationId, $eventId, (string)$evtRow['slug']]);
            $reg = $rStmt->fetch();
        } elseif ($rawTicketCode !== '') {
            $rStmt = $pdo->prepare('SELECT * FROM event_registrations WHERE (UPPER(ticket_code) = ? OR UPPER(id) = ?) AND (event_id = ? OR event_id = ?) LIMIT 1');
            $rStmt->execute([strtoupper($rawTicketCode), strtoupper($rawTicketCode), $eventId, (string)$evtRow['slug']]);
            $reg = $rStmt->fetch();
        } else {
            jsonError('registrationId ou ticketCode requis.', 422);
        }

        if (!$reg) {
            jsonError('Participant introuvable pour cet événement.', 404);
        }

        $rid = (string)$reg['id'];
        $staffId = isset($admin['id']) && is_numeric($admin['id']) ? (int)$admin['id'] : null;
        $staffName = trim((string)($admin['name'] ?? $admin['full_name'] ?? $admin['email'] ?? 'Équipe Check-in'));
        // Africa/Lome is UTC+0
        $nowUtc = gmdate('Y-m-d H:i:s');

        $existingChk = $pdo->prepare('SELECT * FROM event_checkins WHERE registration_id = ? AND day_number = ? LIMIT 1');
        $existingChk->execute([$rid, $dayNumber]);
        $chkRow = $existingChk->fetch();

        $welcomeEmailSent = false;
        if ($checked) {
            $alreadySentWelcome = $chkRow && (int)($chkRow['welcome_email_sent'] ?? 0) === 1;
            if ($chkRow) {
                $pdo->prepare(
                    'UPDATE event_checkins SET checked = 1, checked_in_by_id = ?, checked_in_by_name = ?, checked_in_at = ? WHERE id = ?'
                )->execute([$staffId, $staffName, $nowUtc, (int)$chkRow['id']]);
            } else {
                $pdo->prepare(
                    'INSERT INTO event_checkins (event_id, registration_id, day_number, checked, checked_in_by_id, checked_in_by_name, checked_in_at, welcome_email_sent)
                     VALUES (?, ?, ?, 1, ?, ?, ?, 0)'
                )->execute([$eventId, $rid, $dayNumber, $staffId, $staffName, $nowUtc]);
            }

            if (!$alreadySentWelcome) {
                $sent = sendCheckinWelcomeEmail($evtRow, $reg, $dayNumber, $daysCount);
                if ($sent) {
                    $pdo->prepare(
                        'UPDATE event_checkins SET welcome_email_sent = 1 WHERE registration_id = ? AND day_number = ?'
                    )->execute([$rid, $dayNumber]);
                    $welcomeEmailSent = true;
                }
            }
        } else {
            if ($chkRow) {
                // Keep welcome_email_sent intact so re-checking NEVER sends a duplicate email!
                $pdo->prepare(
                    'UPDATE event_checkins SET checked = 0, checked_in_at = NULL WHERE id = ?'
                )->execute([(int)$chkRow['id']]);
            }
        }

        jsonSuccess([
            'checked' => $checked,
            'dayNumber' => $dayNumber,
            'checkedInAt' => $checked ? $nowUtc : null,
            'checkedInBy' => $checked ? $staffName : null,
            'welcomeEmailSent' => $welcomeEmailSent,
            'participant' => [
                'id' => $rid,
                'ticketCode' => (string)($reg['ticket_code'] ?: $rid),
                'fullName' => (string)$reg['full_name'],
                'email' => (string)$reg['email'],
            ],
        ]);
    }

    if ($method === 'GET' && preg_match('#^/admin/events/([^/]+)/registrations$#', $path, $m)) {
        requireAdminUser($pdo);
        $key = urldecode($m[1]);
        $evtStmt = $pdo->prepare('SELECT id, slug FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evtStmt->execute([$key, $key]);
        $evtRow = $evtStmt->fetch();
        if ($evtRow) {
            $stmt = $pdo->prepare('SELECT * FROM event_registrations WHERE event_id = ? OR event_id = ? ORDER BY created_at DESC');
            $stmt->execute([$evtRow['id'], $evtRow['slug']]);
        } else {
            $stmt = $pdo->prepare('SELECT * FROM event_registrations WHERE event_id = ? ORDER BY created_at DESC');
            $stmt->execute([$key]);
        }
        $rows = array_map(static function (array $r): array {
            $r['fullName'] = $r['full_name'] ?? '';
            $r['eventId'] = $r['event_id'] ?? '';
            $r['createdAt'] = $r['created_at'] ?? '';
            $r['status'] = $r['status'] ?? 'approved';
            return $r;
        }, $stmt->fetchAll());
        jsonSuccess($rows);
    }

    if ($method === 'PUT' && preg_match('#^/admin/registrations/([^/]+)$#', $path, $m)) {
        requirePermission($pdo, 'manage_events');
        $regId = urldecode($m[1]);
        $b = readJsonBody();
        $newStatus = strtolower(trim((string)($b['status'] ?? '')));
        if (!in_array($newStatus, ['approved', 'rejected', 'pending'], true)) {
            jsonError('Statut invalide (approved, rejected ou pending attendu).', 422);
        }
        $stmt = $pdo->prepare('SELECT * FROM event_registrations WHERE id = ? LIMIT 1');
        $stmt->execute([$regId]);
        $reg = $stmt->fetch();
        if (!$reg) {
            jsonError('Inscription introuvable.', 404);
        }

        try {
            $upd = $pdo->prepare('UPDATE event_registrations SET status = ?, decided_at = NOW() WHERE id = ?');
            $upd->execute([$newStatus, $regId]);
        } catch (Throwable $e) {
            jsonError("Mise à jour impossible : veuillez appliquer migration-automations.sql.", 500);
        }

        $evtStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evtStmt->execute([$reg['event_id'], $reg['event_id']]);
        $evtRow = $evtStmt->fetch() ?: [
            'id' => $reg['event_id'],
            'slug' => $reg['event_id'],
            'title' => 'Événement GDG Lomé',
            'event_date' => date('Y-m-d'),
            'start_time' => '09:00',
            'end_time' => '16:00',
            'venue' => 'Lomé, Togo',
            'image' => '',
        ];

        $emailSent = false;
        if ($newStatus === 'approved' || $newStatus === 'rejected') {
            $reg['status'] = $newStatus;
            $emailSent = sendParticipantRegistrationEmail($evtRow, $reg, $newStatus, $pdo);
            try {
                $pdo->prepare(
                    'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                     VALUES (0, ?, ?, ?, ?, ?, NOW())'
                )->execute([
                    (string)$evtRow['slug'],
                    (string)$reg['email'],
                    'email',
                    $emailSent ? 'sent' : 'failed',
                    safeSubstr("Inscription {$newStatus} : {$evtRow['title']} [{$regId}]", 0, 240),
                ]);
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        jsonSuccess([
            'id' => $regId,
            'status' => $newStatus,
            'email_sent' => $emailSent,
        ]);
    }

    // 13. Calls & Candidatures + Emails auto Retenu / Recalé
    if ($method === 'GET' && $path === '/calls') {
        $rows = $pdo->query("SELECT type, title, subtitle, description, active, starts_at AS startsAt, ends_at AS endsAt, closed_notice AS closedNotice, accent_color AS accentColor FROM call_configs ORDER BY FIELD(type, 'partenariat', 'benevoles', 'speakers', 'medias', 'community-partners'), type ASC")->fetchAll();
        foreach ($rows as &$r) {
            $r['active'] = (bool)$r['active'];
        }
        unset($r);
        jsonSuccess($rows);
    }
    if ($method === 'PUT' && (preg_match('#^/admin/calls/([^/]+)$#', $path, $m) || preg_match('#^/calls/([^/]+)$#', $path, $m))) {
        requirePermission($pdo, 'manage_calls');
        $type = $m[1];
        $b = readJsonBody();
        $isActive = array_key_exists('active', $b) ? !empty($b['active']) : !empty($b['enabled']);
        $stmt = $pdo->prepare('REPLACE INTO call_configs (type, title, subtitle, description, active, starts_at, ends_at, closed_notice, accent_color) VALUES (?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            $type,
            (string)($b['title'] ?? $type),
            (string)($b['subtitle'] ?? ''),
            (string)($b['description'] ?? ''),
            $isActive ? 1 : 0,
            (string)($b['startsAt'] ?? $b['starts_at'] ?? ''),
            (string)($b['endsAt'] ?? $b['ends_at'] ?? ''),
            (string)($b['closedNotice'] ?? $b['closed_notice'] ?? ''),
            (string)($b['accentColor'] ?? $b['accent_color'] ?? '#4285F4'),
        ]);
        jsonSuccess(['updated' => true, 'type' => $type, 'active' => $isActive]);
    }
    if ($method === 'POST' && $path === '/applications') {
        $b = readJsonBody();
        $fullName = trim((string)($b['fullName'] ?? ''));
        $email = strtolower(trim((string)($b['email'] ?? '')));
        $callType = trim((string)($b['callType'] ?? ''));
        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $callType === '') {
            jsonError('Champs obligatoires manquants.', 422);
        }
        $cfgStmt = $pdo->prepare('SELECT active, starts_at, ends_at FROM call_configs WHERE type = ? LIMIT 1');
        $cfgStmt->execute([$callType]);
        $callCfg = $cfgStmt->fetch();
        if ($callCfg) {
            if (!(bool)$callCfg['active']) {
                jsonError('Les candidatures pour cet appel sont fermées ou le délai est atteint.', 403);
            }
            $now = new DateTimeImmutable('now');
            $startsAt = trim((string)($callCfg['starts_at'] ?? ''));
            $endsAt = trim((string)($callCfg['ends_at'] ?? ''));
            if ($startsAt !== '') {
                try {
                    if ($now < new DateTimeImmutable($startsAt)) {
                        jsonError('Les candidatures pour cet appel sont fermées ou le délai est atteint.', 403);
                    }
                } catch (Throwable $e) {
                    // ignore unparseable date
                }
            }
            if ($endsAt !== '') {
                try {
                    if ($now > new DateTimeImmutable($endsAt)) {
                        jsonError('Les candidatures pour cet appel sont fermées ou le délai est atteint.', 403);
                    }
                } catch (Throwable $e) {
                    // ignore unparseable date
                }
            }
        }
        ensureVolunteerTaxonomyColumns($pdo);
        $socials = extractSocialLinks($b);
        $extraPayload = is_array($b['extra'] ?? null) ? $b['extra'] : [];
        if ($socials['linkedin'] !== '') $extraPayload['linkedinUrl'] = $socials['linkedin'];
        if ($socials['x'] !== '') $extraPayload['xUrl'] = $socials['x'];
        if ($socials['instagram'] !== '') $extraPayload['instagramUrl'] = $socials['instagram'];
        if ($socials['github'] !== '') $extraPayload['githubUrl'] = $socials['github'];
        $ref = 'APP-' . strtoupper(bin2hex(random_bytes(4)));
        $stmt = $pdo->prepare('INSERT INTO call_applications (id, call_type, full_name, email, phone, organization, role_or_title, details, links, linkedin_url, x_url, instagram_url, github_url, extra_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            $ref,
            $callType,
            $fullName,
            $email,
            trim((string)($b['phone'] ?? '')),
            trim((string)($b['organization'] ?? '')),
            trim((string)($b['roleOrTitle'] ?? '')),
            trim((string)($b['details'] ?? '')),
            trim((string)($b['links'] ?? '')),
            $socials['linkedin'] ?: null,
            $socials['x'] ?: null,
            $socials['instagram'] ?: null,
            $socials['github'] ?: null,
            json_encode($extraPayload ?: new stdClass(), JSON_UNESCAPED_UNICODE),
        ]);
        jsonSuccess(['reference' => $ref], 201);
    }
    if ($method === 'GET' && $path === '/admin/applications') {
        requireAdminUser($pdo);
        ensureVolunteerTaxonomyColumns($pdo);
        $rows = $pdo->query('SELECT id, call_type AS callType, full_name AS fullName, email, phone, organization, role_or_title AS roleOrTitle, details, links, linkedin_url, x_url, instagram_url, github_url, extra_json, status, decided_at AS decidedAt, created_at AS createdAt FROM call_applications ORDER BY created_at DESC')->fetchAll();
        foreach ($rows as &$r) {
            $extra = !empty($r['extra_json']) ? json_decode((string)$r['extra_json'], true) : [];
            if (!is_array($extra)) $extra = [];
            $r['extra'] = $extra;
            $linkedin = normalizeSocialUrl('linkedin', (string)($r['linkedin_url'] ?? $extra['linkedinUrl'] ?? $extra['linkedin'] ?? ''));
            $x = normalizeSocialUrl('x', (string)($r['x_url'] ?? $extra['xUrl'] ?? $extra['x'] ?? $extra['twitter'] ?? ''));
            $instagram = normalizeSocialUrl('instagram', (string)($r['instagram_url'] ?? $extra['instagramUrl'] ?? $extra['instagram'] ?? ''));
            $github = normalizeSocialUrl('github', (string)($r['github_url'] ?? $extra['githubUrl'] ?? $extra['github'] ?? ''));
            $r['linkedinUrl'] = $linkedin;
            $r['xUrl'] = $x;
            $r['instagramUrl'] = $instagram;
            $r['githubUrl'] = $github;
            $soc = array_filter(['linkedin' => $linkedin, 'x' => $x, 'instagram' => $instagram, 'github' => $github], static fn($v) => $v !== '');
            $r['socials'] = $soc ?: new stdClass();
            unset($r['extra_json'], $r['linkedin_url'], $r['x_url'], $r['instagram_url'], $r['github_url']);
        }
        unset($r);
        jsonSuccess($rows);
    }

    $handleApplicationDecision = static function (PDO $pdo, string $appId, array $b): void {
        $rawStatus = strtolower(trim((string)($b['status'] ?? $b['decision'] ?? '')));
        if ($rawStatus === 'approved') {
            $rawStatus = 'accepted';
        }
        if ($rawStatus === 'refused' || $rawStatus === 'declined') {
            $rawStatus = 'rejected';
        }
        if (!in_array($rawStatus, ['accepted', 'rejected', 'pending'], true)) {
            jsonError('Décision invalide (approved, accepted, rejected ou pending attendu).', 422);
        }
        $stmt = $pdo->prepare('SELECT * FROM call_applications WHERE id = ?');
        $stmt->execute([$appId]);
        $app = $stmt->fetch();
        if (!$app) {
            jsonError('Candidature introuvable.', 404);
        }
        $previousStatus = strtolower(trim((string)($app['status'] ?? 'pending')));
        // Message personnalisé optionnel saisi par l'admin dans la confirmation de refus.
        $reviewNote = trim((string)($b['rejectionReason'] ?? $b['rejection_reason'] ?? $b['reviewNote'] ?? $b['review_note'] ?? $b['note'] ?? ''));
        $reviewNote = safeSubstr($reviewNote, 0, 2000);

        $upd = $pdo->prepare('UPDATE call_applications SET status = ?, decided_at = NOW() WHERE id = ?');
        $upd->execute([$rawStatus, $appId]);

        $sent = false;
        $emailAttempted = false;
        $emailSkippedReason = null;
        $syncedVolunteer = null;
        if ($rawStatus === 'accepted') {
            try {
                $syncedVolunteer = syncApprovedVolunteerApplication($pdo, $app);
            } catch (Throwable $e) {
                error_log('[GDG Lomé] Sync bénévole après approbation ' . $appId . ' : ' . $e->getMessage());
            }
            $emailAttempted = true;
            $tpl = is_array($b['templates'] ?? null) ? $b['templates'] : [];
            $subjectTpl = (string)($tpl['acceptedSubject'] ?? '[GDG Lomé] Votre candidature est approuvée !');
            $bodyTpl = (string)($tpl['acceptedBody'] ?? "Bonjour {{full_name}},

Félicitations ! Votre candidature ({{call_title}}) a été approuvée par l'équipe GDG Lomé. Nous reviendrons très vite vers vous avec les prochaines étapes.");
            $vars = [
                '{{full_name}}' => (string)$app['full_name'],
                '{{call_title}}' => callApplicationTypeLabel((string)$app['call_type']),
            ];
            try {
                $sent = sendNotificationEmail((string)$app['email'], strtr($subjectTpl, $vars), strtr($bodyTpl, $vars), null, [
                    'title' => 'Candidature approuvée',
                    'badge' => 'GDG Lomé · ' . callApplicationTypeLabel((string)$app['call_type']),
                    'badgeColor' => '#34A853',
                    'ctaLabel' => 'Découvrir GDG Lomé',
                    'ctaUrl' => publicSiteBaseUrl(),
                    'ctaColor' => '#34A853',
                ]);
            } catch (Throwable $e) {
                error_log('[GDG Lomé] Échec e-mail candidature acceptée ' . $appId . ' : ' . $e->getMessage());
                $sent = false;
            }
        } elseif ($rawStatus === 'rejected') {
            if ($previousStatus === 'rejected') {
                // Déjà refusée : ne jamais renvoyer l'e-mail de refus en double.
                $emailSkippedReason = 'already_rejected';
            } else {
                // E-mail de remerciement / refus chaleureux, adapté au type d'appel.
                $emailAttempted = true;
                $sent = sendCallApplicationRejectionEmail($app, $reviewNote);
            }
        }

        if ($emailAttempted) {
            try {
                $pdo->prepare(
                    'INSERT INTO automation_logs (rule_id, event_slug, recipient, channel, status, payload_summary, sent_at)
                     VALUES (0, ?, ?, ?, ?, ?, NOW())'
                )->execute([
                    (string)$app['call_type'],
                    (string)$app['email'],
                    'email',
                    $sent ? 'sent' : 'failed',
                    safeSubstr(($rawStatus === 'rejected' ? 'Email refus candidature' : 'Candidature accepted') . " ({$app['call_type']}) : {$app['full_name']}", 0, 240),
                ]);
            } catch (Throwable $e) {
                // non-blocking
            }
        }
        jsonSuccess([
            'id' => $appId,
            'status' => $rawStatus,
            'previousStatus' => $previousStatus,
            'volunteer' => $syncedVolunteer,
            'email_sent' => (bool)$sent,
            'emailSent' => (bool)$sent,
            'emailSkipped' => $emailSkippedReason,
        ]);
    };

    if ($method === 'POST' && preg_match('#^/applications/([^/]+)/decision$#', $path, $m)) {
        requirePermission($pdo, 'manage_calls');
        $handleApplicationDecision($pdo, urldecode($m[1]), readJsonBody());
    }
    if ($method === 'PUT' && preg_match('#^/admin/applications/([^/]+)$#', $path, $m)) {
        requirePermission($pdo, 'manage_calls');
        $handleApplicationDecision($pdo, urldecode($m[1]), readJsonBody());
    }

    // 14. Newsletter native Hostinger (illimitée) + MailerLite v2 optionnel
    if ($method === 'POST' && $path === '/newsletter/subscribe') {
        $b = readJsonBody();
        $email = strtolower(trim((string)($b['email'] ?? '')));
        $name = trim((string)($b['name'] ?? ''));
        $source = trim((string)($b['source'] ?? 'website'));
        if (!in_array($source, ['website', 'csv', 'manual', 'registration'], true)) {
            $source = 'website';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Veuillez saisir une adresse email valide.', 422);
        }

        $check = $pdo->prepare('SELECT * FROM newsletter_subscribers WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        $existing = $check->fetch();

        if ($existing) {
            $isActive = !empty($existing['active']) && (($existing['status'] ?? 'active') !== 'unsubscribed');
            if ($isActive) {
                jsonSuccess([
                    'subscribed' => true,
                    'alreadySubscribed' => true,
                    'id' => $existing['id'],
                    'email' => $email,
                    'message' => 'Vous êtes déjà inscrit(e) à notre newsletter.',
                ]);
            }
            $token = trim((string)($existing['unsubscribe_token'] ?? ''));
            if ($token === '') {
                $token = bin2hex(random_bytes(24));
            }
            $newName = $name !== '' ? $name : (string)($existing['name'] ?? '');
            try {
                $upd = $pdo->prepare("UPDATE newsletter_subscribers SET active = 1, status = 'active', name = ?, unsubscribe_token = ?, subscribed_at = NOW() WHERE id = ?");
                $upd->execute([$newName, $token, $existing['id']]);
            } catch (Throwable $colErr) {
                $upd = $pdo->prepare('UPDATE newsletter_subscribers SET active = 1, name = ?, subscribed_at = NOW() WHERE id = ?');
                $upd->execute([$newName, $existing['id']]);
            }
            $subId = (string)$existing['id'];
        } else {
            $subId = 'sub-' . bin2hex(random_bytes(5));
            $token = bin2hex(random_bytes(24));
            try {
                $ins = $pdo->prepare("INSERT INTO newsletter_subscribers (id, email, name, source, active, status, unsubscribe_token) VALUES (?,?,?,?,1,'active',?)");
                $ins->execute([$subId, $email, $name, $source, $token]);
            } catch (Throwable $colErr) {
                $ins = $pdo->prepare('INSERT INTO newsletter_subscribers (id, email, name, source, active) VALUES (?,?,?,?,1)');
                $ins->execute([$subId, $email, $name, $source]);
            }
        }

        // Synchro MailerLite optionnelle (non bloquante)
        $mailerliteSynced = false;
        if (mailerliteConfigured()) {
            try {
                $ml = mailerliteUpsertSubscriber($email, $name);
                $mailerliteSynced = !empty($ml['ok']);
            } catch (Throwable $e) {
                $mailerliteSynced = false;
            }
        }

        // Email de bienvenue natif Hostinger avec lien de désinscription
        $welcomeEmailSent = sendNewsletterWelcomeEmail($email, $name, $token, $pdo);

        jsonSuccess([
            'subscribed' => true,
            'alreadySubscribed' => false,
            'id' => $subId,
            'email' => $email,
            'mailerliteSynced' => $mailerliteSynced,
            'welcomeEmailSent' => $welcomeEmailSent,
            'message' => 'Merci ! Vous êtes inscrit(e) à la newsletter GDG Lomé.',
        ], 201);
    }

    if ($method === 'GET' && $path === '/newsletter/unsubscribe') {
        $token = trim((string)($_GET['token'] ?? ''));
        $found = false;
        $unsubEmail = '';
        if ($token !== '' && preg_match('/^[a-f0-9]{16,128}$/i', $token)) {
            try {
                $stmt = $pdo->prepare('SELECT id, email FROM newsletter_subscribers WHERE unsubscribe_token = ? LIMIT 1');
                $stmt->execute([$token]);
                $row = $stmt->fetch();
                if ($row) {
                    $found = true;
                    $unsubEmail = (string)$row['email'];
                    try {
                        $pdo->prepare("UPDATE newsletter_subscribers SET active = 0, status = 'unsubscribed' WHERE id = ?")->execute([$row['id']]);
                    } catch (Throwable $colErr) {
                        $pdo->prepare('UPDATE newsletter_subscribers SET active = 0 WHERE id = ?')->execute([$row['id']]);
                    }
                }
            } catch (Throwable $e) {
                $found = false;
            }
        }

        $siteUrl = htmlspecialchars(publicSiteBaseUrl(), ENT_QUOTES, 'UTF-8');
        $safeEmail = htmlspecialchars($unsubEmail, ENT_QUOTES, 'UTF-8');
        $title = $found ? 'Désinscription confirmée' : 'Lien de désinscription invalide';
        $msg = $found
            ? "L'adresse <strong>{$safeEmail}</strong> a bien été retirée de la newsletter GDG Lomé. Vous ne recevrez plus nos emails d'actualités."
            : "Ce lien de désinscription est invalide ou a déjà expiré.";

        http_response_code($found ? 200 : 404);
        header('Content-Type: text/html; charset=UTF-8');
        echo "<!doctype html><html lang='fr'><head><meta charset='UTF-8' /><meta name='viewport' content='width=device-width,initial-scale=1.0' />"
            . "<title>{$title} · GDG Lomé</title></head>"
            . "<body style='margin:0;padding:40px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#111827;'>"
            . "<div style='max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;'>"
            . "<div style='display:flex;height:4px;'><div style='flex:1;background:#4285F4;'></div><div style='flex:1;background:#EA4335;'></div><div style='flex:1;background:#F9AB00;'></div><div style='flex:1;background:#34A853;'></div></div>"
            . "<div style='padding:28px 24px;'>"
            . "<p style='margin:0 0 8px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#4285F4;'>GDG Lomé · Newsletter</p>"
            . "<h1 style='margin:0 0 12px 0;font-size:20px;font-weight:800;color:#111827;'>{$title}</h1>"
            . "<p style='margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#4B5563;'>{$msg}</p>"
            . "<a href='{$siteUrl}' style='display:inline-block;background:#4285F4;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:10px 18px;border-radius:10px;'>Retourner sur le site GDG Lomé</a>"
            . "</div></div></body></html>";
        exit;
    }

    if ($method === 'GET' && $path === '/admin/newsletter/subscribers') {
        requireAdminUser($pdo);
        $rows = $pdo->query('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC')->fetchAll();
        $mapped = array_map(static function (array $r): array {
            $active = !empty($r['active']) && (($r['status'] ?? 'active') !== 'unsubscribed');
            return [
                'id' => (string)$r['id'],
                'email' => (string)$r['email'],
                'name' => (string)($r['name'] ?? ''),
                'source' => (string)($r['source'] ?? 'website'),
                'active' => $active,
                'status' => $active ? 'active' : 'unsubscribed',
                'subscribedAt' => substr((string)($r['subscribed_at'] ?? ''), 0, 10),
                'subscribed_at' => (string)($r['subscribed_at'] ?? ''),
            ];
        }, $rows);
        jsonSuccess($mapped);
    }

    if ($method === 'POST' && $path === '/admin/newsletter/subscribers/import') {
        requirePermission($pdo, 'manage_newsletter');
        $b = readJsonBody();
        $list = is_array($b['subscribers'] ?? null) ? $b['subscribers'] : [];
        $added = 0;
        foreach ($list as $item) {
            $email = strtolower(trim((string)($item['email'] ?? '')));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) continue;
            $name = trim((string)($item['name'] ?? ''));
            $token = bin2hex(random_bytes(24));
            try {
                $stmt = $pdo->prepare("INSERT IGNORE INTO newsletter_subscribers (id, email, name, source, active, status, unsubscribe_token) VALUES (?,?,?,?,1,'active',?)");
                $stmt->execute(['sub-' . bin2hex(random_bytes(4)), $email, $name, 'csv', $token]);
            } catch (Throwable $colErr) {
                $stmt = $pdo->prepare('INSERT IGNORE INTO newsletter_subscribers (id, email, name, source) VALUES (?,?,?,?)');
                $stmt->execute(['sub-' . bin2hex(random_bytes(4)), $email, $name, 'csv']);
            }
            if ($stmt->rowCount() > 0) $added++;
            if (mailerliteConfigured()) {
                try {
                    mailerliteUpsertSubscriber($email, $name);
                } catch (Throwable $e) {
                    // non-blocking
                }
            }
        }
        jsonSuccess(['imported' => $added, 'mailerlite_synced' => mailerliteConfigured()]);
    }

    if ($method === 'DELETE' && preg_match('#^/admin/newsletter/subscribers/([^/]+)$#', $path, $m)) {
        requirePermission($pdo, 'manage_newsletter');
        requirePermission($pdo, 'can_delete');
        $stmt = $pdo->prepare('DELETE FROM newsletter_subscribers WHERE id = ?');
        $stmt->execute([$m[1]]);
        jsonSuccess(['deleted' => true]);
    }

    if ($method === 'GET' && $path === '/admin/newsletter/broadcasts') {
        requireAdminUser($pdo);
        $rows = $pdo->query('SELECT * FROM newsletter_broadcasts ORDER BY sent_at DESC')->fetchAll();
        $mapped = array_map(static function (array $r): array {
            return [
                'id' => (string)$r['id'],
                'subject' => (string)$r['subject'],
                'body' => (string)$r['body'],
                'posterUrl' => $r['poster_url'] ?: null,
                'recipientCount' => (int)($r['recipient_count'] ?? 0),
                'via' => (string)($r['via'] ?? 'native'),
                'mailerliteCampaignId' => $r['mailerlite_campaign_id'] ?: null,
                'sentAt' => substr((string)($r['sent_at'] ?? ''), 0, 16),
            ];
        }, $rows);
        jsonSuccess($mapped);
    }

    // Envoi de test ciblé : uniquement les adresses fournies, jamais newsletter_subscribers, jamais l'historique.
    $handleNewsletterTestSend = static function (array $b): void {
        $subject = trim((string)($b['subject'] ?? ''));
        $body = trim((string)($b['message'] ?? $b['body'] ?? ''));
        $posterUrl = trim((string)($b['posterUrl'] ?? $b['poster_url'] ?? ''));
        if ($subject === '' || $body === '') {
            jsonError('Objet et message requis.', 422);
        }
        $raw = $b['testEmails'] ?? $b['test_emails'] ?? [];
        if (is_string($raw)) {
            $raw = preg_split('/[\s,;]+/', $raw) ?: [];
        }
        if (!is_array($raw)) {
            $raw = [];
        }
        $recipients = [];
        $seen = [];
        $invalid = [];
        foreach ($raw as $item) {
            if (!is_string($item) && !is_numeric($item)) continue;
            $email = strtolower(trim((string)$item));
            if ($email === '') continue;
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $invalid[] = (string)$item;
                continue;
            }
            if (isset($seen[$email])) continue;
            $seen[$email] = true;
            $recipients[] = $email;
        }
        if ($invalid !== []) {
            jsonError('Adresse(s) de test invalide(s) : ' . implode(', ', array_slice($invalid, 0, 5)), 400);
        }
        if (count($recipients) < 1) {
            jsonError('Indiquez au moins une adresse email de test valide.', 400);
        }
        if (count($recipients) > 5) {
            jsonError('Maximum 5 adresses de test par envoi.', 400);
        }
        $testSubject = preg_match('/^\[TEST\]/i', $subject) ? $subject : '[TEST] ' . $subject;

        $transport = 'native_mail';
        if (trim(envVal('MAIL_CAPTURE_FILE', '')) !== '') {
            $transport = 'capture';
        } elseif (smtpConfigured()) {
            $transport = 'smtp';
        }

        $sent = 0;
        $failed = 0;
        $results = [];
        foreach ($recipients as $email) {
            $ok = sendNotificationEmail($email, $testSubject, $body, $posterUrl !== '' ? $posterUrl : null, [
                'title' => $subject,
                'badge' => 'Test · Newsletter GDG Lomé',
                'badgeColor' => '#4285F4',
                'ctaLabel' => 'Visiter GDG Lomé',
                'ctaUrl' => publicSiteBaseUrl(),
                'ctaColor' => '#4285F4',
            ]);
            if ($ok) {
                $sent++;
            } else {
                $failed++;
            }
            $results[] = ['email' => $email, 'sent' => (bool)$ok];
        }
        jsonSuccess([
            'test' => true,
            'subject' => $testSubject,
            'sent' => $sent,
            'failed' => $failed,
            'recipients' => $recipients,
            'results' => $results,
            'transport' => $transport,
            'subscribersContacted' => 0,
            'recordedInHistory' => false,
        ]);
    };

    if ($method === 'POST' && $path === '/admin/newsletter/test') {
        requirePermission($pdo, 'manage_newsletter');
        $handleNewsletterTestSend(readJsonBody());
    }

    if ($method === 'POST' && $path === '/admin/newsletter/broadcast') {
        requirePermission($pdo, 'manage_newsletter');
        $b = readJsonBody();
        if (array_key_exists('testEmails', $b) || array_key_exists('test_emails', $b)) {
            // Sécurité : dès que des adresses de test sont fournies, aucun abonné n'est contacté et rien n'est historisé.
            $handleNewsletterTestSend($b);
        }
        $subject = trim((string)($b['subject'] ?? ''));
        $body = trim((string)($b['body'] ?? ''));
        $posterUrl = trim((string)($b['posterUrl'] ?? $b['poster_url'] ?? ''));
        $syncMailerLite = array_key_exists('syncMailerLite', $b) ? (bool)$b['syncMailerLite'] : true;
        if ($subject === '' || $body === '') {
            jsonError('Objet et message requis.', 422);
        }

        $subs = $pdo->query('SELECT * FROM newsletter_subscribers WHERE active = 1')->fetchAll();
        $sentCount = 0;
        $failedCount = 0;
        foreach ($subs as $sub) {
            $email = trim((string)($sub['email'] ?? ''));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) continue;
            $token = ensureSubscriberUnsubscribeToken($pdo, $sub);
            $ok = sendNotificationEmail($email, $subject, $body, $posterUrl !== '' ? $posterUrl : null, [
                'title' => $subject,
                'badge' => 'Newsletter GDG Lomé',
                'badgeColor' => '#4285F4',
                'ctaLabel' => 'Visiter GDG Lomé',
                'ctaUrl' => publicSiteBaseUrl(),
                'ctaColor' => '#4285F4',
                'unsubscribeUrl' => buildUnsubscribeUrl($token),
            ]);
            if ($ok) {
                $sentCount++;
            } else {
                $failedCount++;
            }
        }

        $via = 'native';
        $campaignId = null;
        $mailerliteSynced = false;
        if ($syncMailerLite && mailerliteConfigured()) {
            try {
                $ml = mailerliteCreateAndScheduleCampaign($subject, $body, $posterUrl ?: null);
                if (!empty($ml['ok'])) {
                    $via = 'native+mailerlite';
                    $campaignId = (string)($ml['campaign_id'] ?? '');
                    $mailerliteSynced = true;
                }
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        $id = 'bc-' . bin2hex(random_bytes(4));
        $count = count($subs);
        $stmt = $pdo->prepare('INSERT INTO newsletter_broadcasts (id, subject, body, poster_url, recipient_count, via, mailerlite_campaign_id) VALUES (?,?,?,?,?,?,?)');
        $stmt->execute([$id, $subject, $body, $posterUrl ?: null, $count, $via, $campaignId]);
        jsonSuccess([
            'id' => $id,
            'via' => $via,
            'recipients' => $count,
            'sent' => $sentCount,
            'failed' => $failedCount,
            'mailerlite_synced' => $mailerliteSynced,
            'campaign_id' => $campaignId,
        ], 201);
    }


    // 15. Sponsors, Partenaires & Médias (globaux et par événement)
    if ($method === 'GET' && $path === '/sponsors') {
        $rows = $pdo->query('SELECT id, name, logo_url, website_url, tier, event_ids_json, is_global, active, display_order FROM sponsors ORDER BY display_order ASC, name ASC')->fetchAll();
        $eventFilter = trim((string)($_GET['event_id'] ?? ''));
        $items = [];
        foreach ($rows as $r) {
            $eventIds = [];
            if (!empty($r['event_ids_json'])) {
                $decoded = json_decode((string)$r['event_ids_json'], true);
                if (is_array($decoded)) {
                    $eventIds = array_values(array_map('strval', $decoded));
                }
            }
            if ($eventFilter !== '' && !in_array($eventFilter, $eventIds, true)) {
                continue;
            }
            $items[] = [
                'id' => (string)$r['id'],
                'name' => (string)$r['name'],
                'logoUrl' => (string)$r['logo_url'],
                'websiteUrl' => $r['website_url'] ? (string)$r['website_url'] : null,
                'tier' => (string)$r['tier'],
                'eventIds' => $eventIds,
                'isGlobal' => (bool)$r['is_global'],
                'active' => (bool)$r['active'],
                'displayOrder' => (int)$r['display_order'],
            ];
        }
        jsonSuccess($items);
    }
    if ($method === 'POST' && ($path === '/sponsors' || $path === '/admin/sponsors')) {
        requirePermission($pdo, 'manage_sponsors');
        $b = readJsonBody();
        $name = trim((string)($b['name'] ?? ''));
        if ($name === '') {
            jsonError('Le nom du sponsor est requis.', 422);
        }
        $id = trim((string)($b['id'] ?? ('sp-' . bin2hex(random_bytes(4)))));
        $logoUrl = trim((string)($b['logoUrl'] ?? $b['logo_url'] ?? ''));
        $websiteUrl = trim((string)($b['websiteUrl'] ?? $b['website_url'] ?? ''));
        $tier = trim((string)($b['tier'] ?? 'Partenaire Communautaire'));
        $eventIdsRaw = $b['eventIds'] ?? $b['event_ids'] ?? [];
        $eventIds = is_array($eventIdsRaw) ? array_values(array_map('strval', $eventIdsRaw)) : [];
        $isGlobal = array_key_exists('isGlobal', $b) ? (!empty($b['isGlobal']) ? 1 : 0) : (!empty($b['is_global']) ? 1 : 0);
        $active = array_key_exists('active', $b) ? (!empty($b['active']) ? 1 : 0) : 1;
        $displayOrder = max(1, (int)($b['displayOrder'] ?? $b['display_order'] ?? 10));

        $stmt = $pdo->prepare('REPLACE INTO sponsors (id, name, logo_url, website_url, tier, event_ids_json, is_global, active, display_order) VALUES (?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            $id,
            $name,
            $logoUrl,
            $websiteUrl !== '' ? $websiteUrl : null,
            $tier,
            json_encode($eventIds, JSON_UNESCAPED_UNICODE),
            $isGlobal,
            $active,
            $displayOrder,
        ]);
        jsonSuccess(['id' => $id], 201);
    }
    if ($method === 'PUT' && (preg_match('#^/sponsors/([^/]+)$#', $path, $m) || preg_match('#^/admin/sponsors/([^/]+)$#', $path, $m))) {
        requirePermission($pdo, 'manage_sponsors');
        $id = $m[1];
        $b = readJsonBody();
        $name = trim((string)($b['name'] ?? ''));
        if ($name === '') {
            jsonError('Le nom du sponsor est requis.', 422);
        }
        $logoUrl = trim((string)($b['logoUrl'] ?? $b['logo_url'] ?? ''));
        $websiteUrl = trim((string)($b['websiteUrl'] ?? $b['website_url'] ?? ''));
        $tier = trim((string)($b['tier'] ?? 'Partenaire Communautaire'));
        $eventIdsRaw = $b['eventIds'] ?? $b['event_ids'] ?? [];
        $eventIds = is_array($eventIdsRaw) ? array_values(array_map('strval', $eventIdsRaw)) : [];
        $isGlobal = array_key_exists('isGlobal', $b) ? (!empty($b['isGlobal']) ? 1 : 0) : (!empty($b['is_global']) ? 1 : 0);
        $active = array_key_exists('active', $b) ? (!empty($b['active']) ? 1 : 0) : 1;
        $displayOrder = max(1, (int)($b['displayOrder'] ?? $b['display_order'] ?? 10));

        $stmt = $pdo->prepare('REPLACE INTO sponsors (id, name, logo_url, website_url, tier, event_ids_json, is_global, active, display_order) VALUES (?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            $id,
            $name,
            $logoUrl,
            $websiteUrl !== '' ? $websiteUrl : null,
            $tier,
            json_encode($eventIds, JSON_UNESCAPED_UNICODE),
            $isGlobal,
            $active,
            $displayOrder,
        ]);
        jsonSuccess(['id' => $id, 'updated' => true]);
    }
    if ($method === 'DELETE' && (preg_match('#^/sponsors/([^/]+)$#', $path, $m) || preg_match('#^/admin/sponsors/([^/]+)$#', $path, $m))) {
        requirePermission($pdo, 'manage_sponsors');
        requirePermission($pdo, 'can_delete');
        $stmt = $pdo->prepare('DELETE FROM sponsors WHERE id = ?');
        $stmt->execute([$m[1]]);
        jsonSuccess(['deleted' => true]);
    }

    // 16. Galerie Photos (gérée depuis l'admin, affichée sur /galerie)
    if ($path === '/gallery' || $path === '/admin/gallery' || preg_match('#^/(?:admin/)?gallery/([^/]+)$#', $path)) {
        ensureGalleryTable($pdo);
        if (($path === '/gallery' || $path === '/admin/gallery')) {
            if ($method === 'GET') {
                $rows = $pdo->query('SELECT id, src, caption, description, edition, sort_order, media_type, video_url, video_provider FROM gallery_photos ORDER BY sort_order ASC, id ASC')->fetchAll();
                jsonSuccess(array_map(static function (array $r): array {
                    $mediaType = (($r['media_type'] ?? 'photo') === 'video') ? 'video' : 'photo';
                    $videoUrl = (string)($r['video_url'] ?? '');
                    $videoProvider = (string)($r['video_provider'] ?? '');
                    $thumb = (string)($r['src'] ?? '');
                    if ($mediaType === 'video' && $videoUrl !== '') {
                        $meta = detectVideoMeta($videoUrl);
                        if ($videoProvider === '') $videoProvider = $meta['provider'];
                        if ($thumb === '' && $meta['thumb'] !== '') $thumb = $meta['thumb'];
                    }
                    return [
                        'id' => (string)$r['id'],
                        'src' => $thumb,
                        'caption' => (string)$r['caption'],
                        'description' => (string)($r['description'] ?? ''),
                        'edition' => (string)$r['edition'],
                        'sortOrder' => (int)$r['sort_order'],
                        'mediaType' => $mediaType,
                        'videoUrl' => $videoUrl !== '' ? $videoUrl : null,
                        'videoProvider' => $videoProvider !== '' ? $videoProvider : null,
                    ];
                }, $rows));
            }
            if ($method === 'POST') {
                requirePermission($pdo, 'manage_gallery');
                $b = readJsonBody();
                $mediaType = (strtolower(trim((string)($b['mediaType'] ?? $b['media_type'] ?? 'photo'))) === 'video') ? 'video' : 'photo';
                $src = trim((string)($b['src'] ?? ''));
                $caption = trim((string)($b['caption'] ?? $b['title'] ?? ''));
                $description = trim((string)($b['description'] ?? ''));
                $videoUrl = trim((string)($b['videoUrl'] ?? $b['video_url'] ?? ''));
                $videoProvider = trim((string)($b['videoProvider'] ?? $b['video_provider'] ?? ''));
                if ($mediaType === 'video') {
                    if ($caption === '' || $videoUrl === '') {
                        jsonError('Titre et lien vidéo requis.', 422);
                    }
                    if (!preg_match('#^https?://#i', $videoUrl)) {
                        jsonError('Lien vidéo invalide (doit commencer par http:// ou https://).', 422);
                    }
                    $meta = detectVideoMeta($videoUrl);
                    if ($videoProvider === '') $videoProvider = $meta['provider'];
                    if ($src === '' && $meta['thumb'] !== '') $src = $meta['thumb'];
                } else {
                    if ($src === '' || $caption === '') {
                        jsonError('Image et légende requises.', 422);
                    }
                    $videoUrl = '';
                    $videoProvider = '';
                }
                $edition = trim((string)($b['edition'] ?? '')) ?: 'DevFest 2026';
                $minOrder = (int)$pdo->query('SELECT COALESCE(MIN(sort_order), 0) FROM gallery_photos')->fetchColumn();
                $stmt = $pdo->prepare('INSERT INTO gallery_photos (src, caption, description, edition, media_type, video_url, video_provider, sort_order) VALUES (?,?,?,?,?,?,?,?)');
                $stmt->execute([
                    $src,
                    $caption,
                    $description !== '' ? $description : null,
                    $edition,
                    $mediaType,
                    $videoUrl !== '' ? $videoUrl : null,
                    $videoProvider !== '' ? $videoProvider : null,
                    $minOrder - 1,
                ]);
                jsonSuccess([
                    'id' => (string)$pdo->lastInsertId(),
                    'src' => $src,
                    'caption' => $caption,
                    'description' => $description,
                    'edition' => $edition,
                    'mediaType' => $mediaType,
                    'videoUrl' => $videoUrl !== '' ? $videoUrl : null,
                    'videoProvider' => $videoProvider !== '' ? $videoProvider : null,
                ], 201);
            }
        }
        if (preg_match('#^/(?:admin/)?gallery/([^/]+)$#', $path, $gm)) {
            $gid = (int)urldecode($gm[1]);
            if ($method === 'PUT') {
                requirePermission($pdo, 'manage_gallery');
                $b = readJsonBody();
                $videoUrl = isset($b['videoUrl']) || isset($b['video_url']) ? trim((string)($b['videoUrl'] ?? $b['video_url'])) : null;
                $videoProvider = isset($b['videoProvider']) || isset($b['video_provider']) ? trim((string)($b['videoProvider'] ?? $b['video_provider'])) : null;
                $srcUpd = isset($b['src']) ? trim((string)$b['src']) : null;
                if ($videoUrl !== null && $videoUrl !== '') {
                    $meta = detectVideoMeta($videoUrl);
                    if (!$videoProvider) $videoProvider = $meta['provider'];
                    if ($srcUpd === '' && $meta['thumb'] !== '') $srcUpd = $meta['thumb'];
                }
                $stmt = $pdo->prepare('UPDATE gallery_photos SET src = COALESCE(?, src), caption = COALESCE(?, caption), description = COALESCE(?, description), edition = COALESCE(?, edition), media_type = COALESCE(?, media_type), video_url = COALESCE(?, video_url), video_provider = COALESCE(?, video_provider) WHERE id = ?');
                $stmt->execute([
                    $srcUpd,
                    isset($b['caption']) ? trim((string)$b['caption']) : null,
                    isset($b['description']) ? trim((string)$b['description']) : null,
                    isset($b['edition']) ? trim((string)$b['edition']) : null,
                    isset($b['mediaType']) ? ((string)$b['mediaType'] === 'video' ? 'video' : 'photo') : null,
                    $videoUrl,
                    $videoProvider,
                    $gid,
                ]);
                jsonSuccess(['updated' => true]);
            }
            if ($method === 'DELETE') {
                requirePermission($pdo, 'manage_gallery');
                requirePermission($pdo, 'can_delete');
                $stmt = $pdo->prepare('DELETE FROM gallery_photos WHERE id = ?');
                $stmt->execute([$gid]);
                jsonSuccess(['deleted' => true]);
            }
        }
    }

    // 17. Objets perdus & trouvés (public + déclaration + modération admin + sélecteur destinataires)
    $ensureLostFoundTable = static function (PDO $pdo): void {
        static $checked = false;
        if ($checked) return;
        $checked = true;
        try {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS lost_found_items (
                  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                  type ENUM('lost', 'found') NOT NULL DEFAULT 'lost',
                  event_slug VARCHAR(120) DEFAULT NULL,
                  event_title VARCHAR(255) NOT NULL,
                  person_name VARCHAR(180) DEFAULT NULL,
                  item_title VARCHAR(255) NOT NULL,
                  description TEXT DEFAULT NULL,
                  location_hint VARCHAR(255) DEFAULT NULL,
                  images_json LONGTEXT DEFAULT NULL,
                  status ENUM('open', 'resolved') NOT NULL DEFAULT 'open',
                  moderation_status ENUM('pending', 'published', 'rejected') NOT NULL DEFAULT 'published',
                  source ENUM('admin', 'public') NOT NULL DEFAULT 'admin',
                  reporter_name VARCHAR(180) DEFAULT NULL,
                  reporter_email VARCHAR(190) DEFAULT NULL,
                  reporter_phone VARCHAR(60) DEFAULT NULL,
                  rejection_reason TEXT DEFAULT NULL,
                  reviewed_at DATETIME DEFAULT NULL,
                  reviewed_by INT UNSIGNED DEFAULT NULL,
                  contact_note VARCHAR(255) DEFAULT NULL,
                  notified_count INT UNSIGNED NOT NULL DEFAULT 0,
                  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                  INDEX idx_lf_status (status),
                  INDEX idx_lf_moderation (moderation_status),
                  INDEX idx_lf_type (type),
                  INDEX idx_lf_event (event_slug)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            ");
        } catch (Throwable $e) {
            // Table may already exist; column migration below handles existing schemas
        }

        try {
            $cols = [];
            foreach ($pdo->query("SHOW COLUMNS FROM lost_found_items")->fetchAll() as $c) {
                $cols[strtolower((string)($c['Field'] ?? ''))] = true;
            }
            $migrations = [
                'moderation_status' => "ALTER TABLE lost_found_items ADD COLUMN moderation_status ENUM('pending', 'published', 'rejected') NOT NULL DEFAULT 'published' AFTER status",
                'source' => "ALTER TABLE lost_found_items ADD COLUMN source ENUM('admin', 'public') NOT NULL DEFAULT 'admin' AFTER moderation_status",
                'reporter_name' => "ALTER TABLE lost_found_items ADD COLUMN reporter_name VARCHAR(180) DEFAULT NULL AFTER source",
                'reporter_email' => "ALTER TABLE lost_found_items ADD COLUMN reporter_email VARCHAR(190) DEFAULT NULL AFTER reporter_name",
                'reporter_phone' => "ALTER TABLE lost_found_items ADD COLUMN reporter_phone VARCHAR(60) DEFAULT NULL AFTER reporter_email",
                'rejection_reason' => "ALTER TABLE lost_found_items ADD COLUMN rejection_reason TEXT DEFAULT NULL AFTER reporter_phone",
                'reviewed_at' => "ALTER TABLE lost_found_items ADD COLUMN reviewed_at DATETIME DEFAULT NULL AFTER rejection_reason",
                'reviewed_by' => "ALTER TABLE lost_found_items ADD COLUMN reviewed_by INT UNSIGNED DEFAULT NULL AFTER reviewed_at",
                'returned_announced_at' => "ALTER TABLE lost_found_items ADD COLUMN returned_announced_at DATETIME DEFAULT NULL",
                'returned_announced_count' => "ALTER TABLE lost_found_items ADD COLUMN returned_announced_count INT UNSIGNED NOT NULL DEFAULT 0",
                'returned_at' => "ALTER TABLE lost_found_items ADD COLUMN returned_at DATETIME DEFAULT NULL",
            ];
            foreach ($migrations as $col => $sql) {
                if (!isset($cols[$col])) {
                    try {
                        $pdo->exec($sql);
                    } catch (Throwable $e) {
                        // ignore concurrent alter
                    }
                }
            }
        } catch (Throwable $e) {
            // non-blocking
        }
    };

    $sanitizeLostFoundImages = static function ($rawImages, int $maxCount = 8): array {
        $images = [];
        if (!is_array($rawImages)) {
            return $images;
        }
        foreach ($rawImages as $img) {
            $s = trim((string)$img);
            if ($s === '') continue;
            if (
                preg_match('#^https?://#i', $s) ||
                str_starts_with($s, '/uploads/') ||
                str_starts_with($s, '/')
            ) {
                $images[] = $s;
                if (count($images) >= $maxCount) break;
            }
        }
        return $images;
    };

    // Signature permettant à l'admin (et au serveur du site public) de lire les photos
    // d'un objet restitué, alors qu'elles sont bloquées pour le public.
    $lostFoundMediaSecret = static function (): string {
        $s = (string)envVal('JWT_SECRET', '');
        if ($s === '') $s = (string)envVal('CRON_KEY', '');
        return $s !== '' ? $s : 'gdg-lome-lost-found-media';
    };
    $lostFoundUploadName = static function (string $url): string {
        $path = (string)(parse_url(trim($url), PHP_URL_PATH) ?? '');
        if (!preg_match('#/uploads/([^/]+)$#', $path, $mm)) return '';
        return (string)$mm[1];
    };
    $lostFoundMediaSignature = static function (string $file) use ($lostFoundMediaSecret): string {
        return substr(hash_hmac('sha256', 'lost-found-media:' . $file, $lostFoundMediaSecret()), 0, 40);
    };
    $lostFoundReturnedFilesCache = null;
    $lostFoundReturnedFiles = static function (PDO $pdo) use (&$lostFoundReturnedFilesCache, $ensureLostFoundTable, $lostFoundUploadName): array {
        if ($lostFoundReturnedFilesCache !== null) return $lostFoundReturnedFilesCache;
        $ensureLostFoundTable($pdo);
        $files = [];
        $openFiles = [];
        try {
            foreach ($pdo->query("SELECT status, images_json FROM lost_found_items WHERE images_json IS NOT NULL")->fetchAll() as $r) {
                $decoded = json_decode((string)$r['images_json'], true);
                if (!is_array($decoded)) continue;
                foreach ($decoded as $u) {
                    $n = $lostFoundUploadName((string)$u);
                    if ($n === '') continue;
                    if (((string)$r['status']) === 'resolved') $files[$n] = true; else $openFiles[$n] = true;
                }
            }
        } catch (Throwable $e) {
            // non-blocking
        }
        // Un fichier aussi utilisé par une fiche encore en recherche reste visible.
        foreach ($openFiles as $n => $_) unset($files[$n]);
        $lostFoundReturnedFilesCache = $files;
        return $files;
    };

    // Photos : fichiers du dossier uploads servis via PHP pour pouvoir bloquer ceux des objets restitués.
    if (($method === 'GET' || $method === 'HEAD') && preg_match('#^/uploads/([^/]+)$#', $path, $m)) {
        $file = rawurldecode((string)$m[1]);
        $dir = __DIR__ . '/' . trim(envVal('UPLOAD_DIR', 'uploads'), '/');
        $full = $dir . '/' . $file;
        if ($file === '' || $file[0] === '.' || !is_file($full) || preg_match('/\.(php\d?|phtml|phar|pl|py|sh|cgi|htaccess)$/i', $file)) {
            http_response_code(404);
            exit;
        }
        $returned = $lostFoundReturnedFiles($pdo);
        if (isset($returned[$file])) {
            $sig = isset($_GET['sig']) ? (string)$_GET['sig'] : '';
            if ($sig === '' || !hash_equals($lostFoundMediaSignature($file), $sig)) {
                http_response_code(404);
                header('Cache-Control: no-store');
                header('X-Robots-Tag: noindex, nofollow');
                exit;
            }
        }
        $mime = 'application/octet-stream';
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        $map = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif', 'pdf' => 'application/pdf', 'svg' => 'image/svg+xml'];
        if (isset($map[$ext])) $mime = $map[$ext];
        header('Content-Type: ' . $mime);
        header('Content-Length: ' . (string)filesize($full));
        header('X-Content-Type-Options: nosniff');
        header(isset($returned[$file]) ? 'Cache-Control: private, no-store' : 'Cache-Control: public, max-age=86400');
        if ($method === 'GET') readfile($full);
        exit;
    }

    // Aperçu flouté public de la photo principale d'un objet restitué (généré par GD si disponible,
    // sinon image neutre). La photo d'origine n'est jamais renvoyée.
    if ($method === 'GET' && preg_match('#^/lost-found/(\d+)/preview$#', $path, $m)) {
        $ensureLostFoundTable($pdo);
        $stmt = $pdo->prepare("SELECT * FROM lost_found_items WHERE id = ? AND status = 'resolved' AND moderation_status = 'published' LIMIT 1");
        $stmt->execute([(int)$m[1]]);
        $row = $stmt->fetch();
        if (!$row) {
            http_response_code(404);
            exit;
        }
        header('Content-Type: image/jpeg');
        header('Cache-Control: public, max-age=300');
        header('X-Robots-Tag: noindex, nofollow');
        $imgs = json_decode((string)($row['images_json'] ?? ''), true);
        $name = (is_array($imgs) && !empty($imgs)) ? $lostFoundUploadName((string)$imgs[0]) : '';
        $dir = __DIR__ . '/' . trim(envVal('UPLOAD_DIR', 'uploads'), '/');
        $done = false;
        if ($name !== '' && is_file($dir . '/' . $name) && function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
            $src = @imagecreatefromstring((string)file_get_contents($dir . '/' . $name));
            if ($src !== false) {
                $w = imagesx($src); $h = imagesy($src);
                // recadrage centré 4:3 puis pixelisation très forte + lissages successifs
                $tw = 640; $th = 480;
                $ratio = $tw / $th;
                if ($w / $h > $ratio) { $cw = (int)($h * $ratio); $ch = $h; } else { $cw = $w; $ch = (int)($w / $ratio); }
                $cx = (int)(($w - $cw) / 2); $cy = (int)(($h - $ch) / 2);
                $small = imagecreatetruecolor(12, 9);
                imagecopyresampled($small, $src, 0, 0, $cx, $cy, 12, 9, $cw, $ch);
                $mid = imagecreatetruecolor(96, 72);
                imagecopyresampled($mid, $small, 0, 0, 0, 0, 96, 72, 12, 9);
                $out = imagecreatetruecolor($tw, $th);
                imagecopyresampled($out, $mid, 0, 0, 0, 0, $tw, $th, 96, 72);
                for ($i = 0; $i < 12; $i++) imagefilter($out, IMG_FILTER_GAUSSIAN_BLUR);
                imagejpeg($out, null, 70);
                $done = true;
            }
        }
        if (!$done) {
            // Image neutre 1x1 grise (agrandie par le navigateur)
            echo base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=');
        }
        exit;
    }

    $formatLostFoundPublicRow = static function (array $row) use ($lostFoundUploadName, $lostFoundMediaSignature): array {
        $imgs = [];
        if (!empty($row['images_json'])) {
            $decoded = json_decode((string)$row['images_json'], true);
            if (is_array($decoded)) {
                foreach ($decoded as $u) {
                    $s = trim((string)$u);
                    if ($s !== '') $imgs[] = $s;
                }
            }
        }
        $isReturned = ((string)($row['status'] ?? 'open')) === 'resolved';
        if ($isReturned) {
            // Objet restitué : le public ne reçoit ni photo d'origine, ni description,
            // ni note de contact, ni nom. Seul un aperçu flouté est proposé.
            $imgs = !empty($imgs) ? ['/lost-found/' . (int)$row['id'] . '/preview'] : [];
        }
        $returnedAt = isset($row['returned_at']) && $row['returned_at'] !== null ? (string)$row['returned_at'] : null;
        return [
            'id' => (int)$row['id'],
            'type' => ((string)($row['type'] ?? 'lost')) === 'found' ? 'found' : 'lost',
            'eventSlug' => $row['event_slug'] !== null ? (string)$row['event_slug'] : null,
            'eventTitle' => (string)($row['event_title'] ?? ''),
            'personName' => $isReturned ? null : ($row['person_name'] !== null ? (string)$row['person_name'] : null),
            'itemTitle' => (string)($row['item_title'] ?? ''),
            'description' => $isReturned ? null : ($row['description'] !== null ? (string)$row['description'] : null),
            'locationHint' => $row['location_hint'] !== null ? (string)$row['location_hint'] : null,
            'images' => $imgs,
            'status' => $isReturned ? 'resolved' : 'open',
            'contactNote' => $isReturned ? null : ($row['contact_note'] !== null ? (string)$row['contact_note'] : null),
            'notifiedCount' => (int)($row['notified_count'] ?? 0),
            'createdAt' => (string)($row['created_at'] ?? ''),
            'updatedAt' => (string)($row['updated_at'] ?? ''),
            'returnedAt' => $returnedAt,
        ];
    };

    $formatLostFoundAdminRow = static function (array $row) use ($formatLostFoundPublicRow): array {
        $base = $formatLostFoundPublicRow($row);
        $mod = (string)($row['moderation_status'] ?? 'published');
        if (!in_array($mod, ['pending', 'published', 'rejected'], true)) {
            $mod = 'published';
        }
        $src = ((string)($row['source'] ?? 'admin')) === 'public' ? 'public' : 'admin';
        $adminImages = $base['images'];
        if (((string)($row['status'] ?? 'open')) === 'resolved') {
            // Photos d'un objet restitué : lien signé, lisible uniquement depuis l'admin.
            $rawImgs = [];
            $decoded = json_decode((string)($row['images_json'] ?? ''), true);
            if (is_array($decoded)) {
                foreach ($decoded as $u) { $u = trim((string)$u); if ($u !== '') $rawImgs[] = $u; }
            }
            $adminImages = array_map(static function (string $u) use ($lostFoundUploadName, $lostFoundMediaSignature): string {
                $n = $lostFoundUploadName($u);
                if ($n === '') return $u;
                return $u . (str_contains($u, '?') ? '&' : '?') . 'sig=' . $lostFoundMediaSignature($n);
            }, $rawImgs);
        }
        $merged = array_merge($base, [
            'moderationStatus' => $mod,
            'source' => $src,
            'reporterName' => isset($row['reporter_name']) && $row['reporter_name'] !== null ? (string)$row['reporter_name'] : null,
            'reporterEmail' => isset($row['reporter_email']) && $row['reporter_email'] !== null ? (string)$row['reporter_email'] : null,
            'reporterPhone' => isset($row['reporter_phone']) && $row['reporter_phone'] !== null ? (string)$row['reporter_phone'] : null,
            'rejectionReason' => isset($row['rejection_reason']) && $row['rejection_reason'] !== null ? (string)$row['rejection_reason'] : null,
            'reviewedAt' => isset($row['reviewed_at']) && $row['reviewed_at'] !== null ? (string)$row['reviewed_at'] : null,
            'reviewedBy' => isset($row['reviewed_by']) && $row['reviewed_by'] !== null ? (int)$row['reviewed_by'] : null,
            'returnedAnnouncedAt' => isset($row['returned_announced_at']) && $row['returned_announced_at'] !== null ? (string)$row['returned_announced_at'] : null,
            'returnedAnnouncedCount' => isset($row['returned_announced_count']) ? (int)$row['returned_announced_count'] : 0,
            'returnedAt' => isset($row['returned_at']) && $row['returned_at'] !== null ? (string)$row['returned_at'] : null,
        ]);
        $merged['images'] = $adminImages;
        return $merged;
    };

    $extractRecipientEmails = static function (array $b): ?array {
        if (!array_key_exists('recipientEmails', $b) && !array_key_exists('recipient_emails', $b)) {
            return null;
        }
        $raw = $b['recipientEmails'] ?? $b['recipient_emails'] ?? [];
        if (!is_array($raw)) {
            return [];
        }
        $seen = [];
        $out = [];
        foreach ($raw as $entry) {
            $em = strtolower(trim((string)$entry));
            if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL) && !isset($seen[$em])) {
                $seen[$em] = true;
                $out[] = $em;
            }
        }
        return $out;
    };

    // Public: liste des objets publiés uniquement (aucune donnée privée exposée)
    if ($method === 'GET' && $path === '/lost-found') {
        $ensureLostFoundTable($pdo);
        $stmt = $pdo->query("SELECT * FROM lost_found_items WHERE moderation_status = 'published' ORDER BY (status = 'open') DESC, created_at DESC, id DESC");
        $rows = array_map($formatLostFoundPublicRow, $stmt->fetchAll());
        jsonSuccess($rows);
    }

    // Public: upload photo pour déclaration objet perdu/trouvé (rate-limité, JPG/PNG/WebP, 5 Mo max)
    if ($method === 'POST' && $path === '/lost-found/upload') {
        checkRateLimit($pdo, 'public_lf_upload', 15, 900);
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            jsonError("Fichier manquant ou erreur lors de l'envoi.", 400);
        }
        $file = $_FILES['file'];
        if ($file['size'] > 5 * 1024 * 1024) {
            jsonError('Taille maximale dépassée (5 Mo par photo).', 413);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = (string)$finfo->file($file['tmp_name']);
        $allowedMimes = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        if (!isset($allowedMimes[$mime])) {
            jsonError('Format non autorisé (JPG, PNG ou WebP uniquement).', 415);
        }
        $ext = $allowedMimes[$mime];
        $dir = __DIR__ . '/' . trim(envVal('UPLOAD_DIR', 'uploads'), '/');
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $filename = 'lf-' . bin2hex(random_bytes(8)) . '.' . $ext;
        $target = $dir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            jsonError('Impossible de sauvegarder le fichier.', 500);
        }
        $publicBase = rtrim(envVal('PUBLIC_UPLOAD_URL', '/uploads'), '/');
        jsonSuccess(['url' => $publicBase . '/' . $filename], 201);
    }

    // Public: soumettre une déclaration d'objet perdu ou retrouvé (mise en attente + alerte admins)
    if ($method === 'POST' && $path === '/lost-found') {
        checkRateLimit($pdo, 'public_lost_found', 10, 900);
        $ensureLostFoundTable($pdo);
        $b = readJsonBody();

        $type = strtolower(trim((string)($b['type'] ?? 'lost'))) === 'found' ? 'found' : 'lost';
        $eventSlug = trim((string)($b['eventSlug'] ?? $b['event_slug'] ?? ''));
        $eventTitle = trim((string)($b['eventTitle'] ?? $b['event_title'] ?? ''));
        $itemTitle = trim((string)($b['itemTitle'] ?? $b['item_title'] ?? ''));
        $description = trim((string)($b['description'] ?? ''));
        $locationHint = trim((string)($b['locationHint'] ?? $b['location_hint'] ?? ''));
        $reporterName = trim((string)($b['reporterName'] ?? $b['reporter_name'] ?? $b['personName'] ?? ''));
        $reporterEmail = strtolower(trim((string)($b['reporterEmail'] ?? $b['reporter_email'] ?? '')));
        $reporterPhone = trim((string)($b['reporterPhone'] ?? $b['reporter_phone'] ?? ''));

        if ($eventTitle === '' || $itemTitle === '') {
            jsonError("Le nom de l'événement et le nom de l'objet sont requis.", 422);
        }
        if ($reporterName === '') {
            jsonError('Votre nom complet est requis.', 422);
        }
        if ($reporterEmail === '' || !filter_var($reporterEmail, FILTER_VALIDATE_EMAIL)) {
            jsonError('Une adresse e-mail valide est requise pour vous notifier.', 422);
        }

        $images = $sanitizeLostFoundImages($b['images'] ?? [], 3);

        $stmt = $pdo->prepare(
            "INSERT INTO lost_found_items
             (type, event_slug, event_title, person_name, item_title, description, location_hint, images_json, status, moderation_status, source, reporter_name, reporter_email, reporter_phone)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', 'pending', 'public', ?, ?, ?)"
        );
        $stmt->execute([
            $type,
            $eventSlug !== '' ? safeSubstr($eventSlug, 0, 120) : null,
            safeSubstr($eventTitle, 0, 255),
            safeSubstr($reporterName, 0, 180),
            safeSubstr($itemTitle, 0, 255),
            $description !== '' ? safeSubstr($description, 0, 3000) : null,
            $locationHint !== '' ? safeSubstr($locationHint, 0, 255) : null,
            json_encode($images, JSON_UNESCAPED_UNICODE),
            safeSubstr($reporterName, 0, 180),
            safeSubstr($reporterEmail, 0, 190),
            $reporterPhone !== '' ? safeSubstr($reporterPhone, 0, 60) : null,
        ]);
        $newId = (int)$pdo->lastInsertId();

        $fetch = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $fetch->execute([$newId]);
        $createdRow = $fetch->fetch();
        $adminNotify = ['total' => 0, 'sent' => 0, 'failed' => 0];
        if ($createdRow) {
            $adminNotify = sendLostFoundAdminNotificationEmail($pdo, $formatLostFoundAdminRow($createdRow));
        }

        jsonSuccess([
            'id' => $newId,
            'moderationStatus' => 'pending',
            'adminNotified' => $adminNotify['sent'],
            'message' => "Votre déclaration a bien été enregistrée. Elle est en cours de vérification par l'équipe GDG Lomé et vous recevrez un e-mail dès sa validation ou en cas de refus.",
        ], 201);
    }

    // Admin: liste complète des destinataires e-mail dédupliqués sur toute la base de données
    if ($method === 'GET' && $path === '/admin/lost-found/recipients') {
        requirePermission($pdo, 'manage_events');

        $sourceLabels = [
            'newsletter' => 'Abonnés newsletter',
            'event_registrations' => 'Inscrits aux événements',
            'volunteers' => 'Bénévoles',
            'call_applications' => 'Candidatures appels',
            'goodies_orders' => 'Commandes goodies',
            'inquiries' => 'Messages & contacts',
            'admins' => 'Équipe admin',
        ];
        $sourceCounts = array_fill_keys(array_keys($sourceLabels), 0);
        $byEmail = []; // email => ['email' => string, 'name' => string, 'sources' => array<string, true>]

        $addRecipient = static function (string $email, string $name, string $source) use (&$byEmail, &$sourceCounts): void {
            $em = strtolower(trim($email));
            if ($em === '' || !filter_var($em, FILTER_VALIDATE_EMAIL)) {
                return;
            }
            $cleanName = trim($name);
            if (!isset($byEmail[$em])) {
                $byEmail[$em] = [
                    'email' => $em,
                    'name' => $cleanName,
                    'sources' => [$source => true],
                ];
                $sourceCounts[$source] = ($sourceCounts[$source] ?? 0) + 1;
            } else {
                if ($byEmail[$em]['name'] === '' && $cleanName !== '') {
                    $byEmail[$em]['name'] = $cleanName;
                }
                if (!isset($byEmail[$em]['sources'][$source])) {
                    $byEmail[$em]['sources'][$source] = true;
                    $sourceCounts[$source] = ($sourceCounts[$source] ?? 0) + 1;
                }
            }
        };

        $getTableColumns = static function (PDO $pdo, string $table): array {
            $cols = [];
            try {
                foreach ($pdo->query("SHOW COLUMNS FROM {$table}")->fetchAll() as $c) {
                    $cols[strtolower((string)($c['Field'] ?? ''))] = true;
                }
            } catch (Throwable $e) {
                // table does not exist or inaccessible
            }
            return $cols;
        };

        $queries = [
            ['table' => 'newsletter_subscribers', 'source' => 'newsletter', 'emailCol' => 'email', 'nameCol' => 'name', 'where' => 'active = 1'],
            ['table' => 'event_registrations', 'source' => 'event_registrations', 'emailCol' => 'email', 'nameCol' => 'full_name', 'where' => '1=1'],
            ['table' => 'volunteers', 'source' => 'volunteers', 'emailCol' => 'email', 'nameCol' => 'name', 'where' => '1=1'],
            ['table' => 'call_applications', 'source' => 'call_applications', 'emailCol' => 'email', 'nameCol' => 'full_name', 'where' => '1=1'],
            ['table' => 'goodies_orders', 'source' => 'goodies_orders', 'emailCol' => 'customer_email', 'nameCol' => 'customer_name', 'where' => '1=1'],
            ['table' => 'inquiries', 'source' => 'inquiries', 'emailCol' => 'email', 'nameCol' => 'name', 'where' => '1=1'],
            ['table' => 'admins', 'source' => 'admins', 'emailCol' => 'email', 'nameCol' => 'name', 'where' => 'active = 1'],
        ];

        foreach ($queries as $q) {
            $cols = $getTableColumns($pdo, $q['table']);
            if (empty($cols)) {
                continue;
            }
            if (!isset($cols[$q['emailCol']])) {
                continue;
            }
            $selectName = isset($cols[$q['nameCol']]) ? $q['nameCol'] : "''";
            $where = $q['where'];
            if ($where === 'active = 1' && !isset($cols['active'])) {
                $where = '1=1';
            }
            try {
                $sql = "SELECT {$q['emailCol']} AS em, {$selectName} AS nm FROM {$q['table']} WHERE {$where}";
                foreach ($pdo->query($sql)->fetchAll() as $r) {
                    $addRecipient((string)($r['em'] ?? ''), (string)($r['nm'] ?? ''), $q['source']);
                }
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        $recipients = [];
        foreach ($byEmail as $entry) {
            $recipients[] = [
                'email' => $entry['email'],
                'name' => $entry['name'],
                'sources' => array_keys($entry['sources']),
            ];
        }
        usort($recipients, static fn(array $a, array $b): int => strcmp($a['email'], $b['email']));

        jsonSuccess([
            'recipients' => $recipients,
            'sourceCounts' => $sourceCounts,
            'sourceLabels' => $sourceLabels,
            'totalUnique' => count($recipients),
        ]);
    }

    // Admin : aperçu de l'annonce de restitution (nombre de destinataires, déjà annoncée ou non). N'envoie rien.
    if ($method === 'GET' && preg_match('#^/admin/lost-found/(\d+)/announce-returned$#', $path, $m)) {
        requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];
        $stmt = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Fiche objet introuvable.', 404);
        }
        $item = $formatLostFoundAdminRow($row);
        $preview = buildLostFoundReturnedAnnouncement($item);
        jsonSuccess([
            'item' => $item,
            'recipientCount' => count(collectLostFoundReturnedAnnouncementRecipients($pdo)),
            'announcedAt' => $item['returnedAnnouncedAt'],
            'announcedCount' => $item['returnedAnnouncedCount'],
            'subject' => $preview['subject'],
        ]);
    }

    // Admin : annoncer à toute la communauté qu'un objet restitué a été rendu à son propriétaire.
    // Idempotent : une restitution déjà annoncée n'est jamais renvoyée (409).
    if ($method === 'POST' && preg_match('#^/admin/lost-found/(\d+)/announce-returned$#', $path, $m)) {
        $admin = requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];
        $stmt = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Fiche objet introuvable.', 404);
        }
        if (((string)($row['status'] ?? 'open')) !== 'resolved') {
            jsonError("Marquez d'abord cet objet comme restitué avant d'annoncer la restitution.", 422);
        }
        if ((string)($row['moderation_status'] ?? 'published') !== 'published') {
            jsonError("Cette fiche n'est pas publiée.", 422);
        }
        if (!empty($row['returned_announced_at'])) {
            jsonError('La restitution de cet objet a déjà été annoncée le ' . (string)$row['returned_announced_at'] . '.', 409);
        }

        // Verrou anti double-envoi simultané (verrou consultatif MySQL, libéré en fin de requête).
        $lockName = 'lf_announce_' . $id;
        $gotLock = true;
        try {
            $lk = $pdo->prepare('SELECT GET_LOCK(?, 0)');
            $lk->execute([$lockName]);
            $gotLock = (int)$lk->fetchColumn() === 1;
        } catch (Throwable $e) {
            $gotLock = true;
        }
        if (!$gotLock) {
            jsonError("L'annonce de cette restitution est déjà en cours d'envoi.", 409);
        }

        $item = $formatLostFoundAdminRow($row);
        $result = sendLostFoundReturnedAnnouncement($pdo, $item);

        if ($result['total'] > 0 && $result['sent'] === 0 && (int)($result['alreadySent'] ?? 0) === 0) {
            // Aucun e-mail parti : l'admin peut réessayer.
            jsonError("L'annonce n'a pas pu être envoyée (échec de l'envoi des e-mails). Réessayez plus tard.", 502);
        }

        $remaining = (int)($result['remaining'] ?? $result['failed']);
        $totalSent = (int)$result['sent'] + (int)($result['alreadySent'] ?? 0);
        if ($remaining === 0) {
            // Tout le monde a reçu l'annonce : on marque la restitution comme annoncée.
            $pdo->prepare('UPDATE lost_found_items SET returned_announced_at = NOW(), returned_announced_count = ? WHERE id = ?')->execute([$totalSent, $id]);
        } else {
            // Envoi partiel : on garde la possibilité de relancer ; les personnes déjà servies
            // sont journalisées et ne recevront pas l'e-mail une seconde fois.
            $pdo->prepare('UPDATE lost_found_items SET returned_announced_count = ? WHERE id = ?')->execute([$totalSent, $id]);
        }
        $stmt->execute([$id]);
        $fresh = $formatLostFoundAdminRow($stmt->fetch());

        auditLog($pdo, $admin, 'notify', 'lost_found', "Annonce de restitution de « {$item['itemTitle']} » envoyée à {$result['sent']} personne(s)" . ($remaining > 0 ? " ({$remaining} échec(s), relance possible)" : ''), [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$id,
            'metadata' => ['sent' => $result['sent'], 'failed' => $result['failed'], 'total' => $result['total']],
        ]);

        try {
            $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([$lockName]);
        } catch (Throwable $e) {
            // non-blocking
        }

        jsonSuccess([
            'item' => $fresh,
            'announced' => $remaining === 0,
            'complete' => $remaining === 0,
            'sent' => $result['sent'],
            'failed' => $result['failed'],
            'remaining' => $remaining,
            'totalSent' => $totalSent,
            'total' => $result['total'],
        ]);
    }

    // Admin: liste complète (en attente en premier, avec coordonnées privées)
    if ($method === 'GET' && $path === '/admin/lost-found') {
        requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $stmt = $pdo->query("SELECT * FROM lost_found_items ORDER BY FIELD(moderation_status, 'pending', 'published', 'rejected'), (status = 'open') DESC, created_at DESC, id DESC");
        $rows = array_map($formatLostFoundAdminRow, $stmt->fetchAll());
        jsonSuccess($rows);
    }

    // Admin: créer & publier directement une fiche objet
    if ($method === 'POST' && $path === '/admin/lost-found') {
        $admin = requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $b = readJsonBody();
        $type = strtolower(trim((string)($b['type'] ?? 'lost'))) === 'found' ? 'found' : 'lost';
        $eventSlug = trim((string)($b['eventSlug'] ?? $b['event_slug'] ?? ''));
        $eventTitle = trim((string)($b['eventTitle'] ?? $b['event_title'] ?? ''));
        $personName = trim((string)($b['personName'] ?? $b['person_name'] ?? ''));
        $itemTitle = trim((string)($b['itemTitle'] ?? $b['item_title'] ?? ''));
        $description = trim((string)($b['description'] ?? ''));
        $locationHint = trim((string)($b['locationHint'] ?? $b['location_hint'] ?? ''));
        $contactNote = trim((string)($b['contactNote'] ?? $b['contact_note'] ?? ''));
        $status = strtolower(trim((string)($b['status'] ?? 'open'))) === 'resolved' ? 'resolved' : 'open';
        $notifySubscribers = array_key_exists('notifySubscribers', $b) ? (bool)$b['notifySubscribers'] : true;
        $recipientEmails = $extractRecipientEmails($b);

        if ($eventTitle === '' || $itemTitle === '') {
            jsonError("Le nom de l'événement et le nom de l'objet sont requis.", 422);
        }

        $images = $sanitizeLostFoundImages($b['images'] ?? [], 8);

        $stmt = $pdo->prepare(
            "INSERT INTO lost_found_items
             (type, event_slug, event_title, person_name, item_title, description, location_hint, images_json, status, moderation_status, source, reviewed_at, reviewed_by, contact_note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 'admin', NOW(), ?, ?)"
        );
        $stmt->execute([
            $type,
            $eventSlug !== '' ? $eventSlug : null,
            $eventTitle,
            $personName !== '' ? $personName : null,
            $itemTitle,
            $description !== '' ? $description : null,
            $locationHint !== '' ? $locationHint : null,
            json_encode($images, JSON_UNESCAPED_UNICODE),
            $status,
            isset($admin['id']) ? (int)$admin['id'] : null,
            $contactNote !== '' ? $contactNote : null,
        ]);
        $newId = (int)$pdo->lastInsertId();

        $fetch = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $fetch->execute([$newId]);
        $item = $formatLostFoundAdminRow($fetch->fetch());

        $notifyResult = ['total' => 0, 'sent' => 0, 'failed' => 0];
        if ($recipientEmails !== null) {
            if (!empty($recipientEmails)) {
                $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, $recipientEmails);
            }
        } elseif ($notifySubscribers) {
            $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, null);
        }

        if ($notifyResult['sent'] > 0) {
            $fetch->execute([$newId]);
            $refreshed = $fetch->fetch();
            if ($refreshed) {
                $item = $formatLostFoundAdminRow($refreshed);
            }
        }

        auditLog($pdo, $admin, 'create', 'lost_found', "Publication directe de la fiche objet « {$itemTitle} » ({$eventTitle})", [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$newId,
            'metadata' => ['type' => $type, 'notified_sent' => $notifyResult['sent'], 'notified_total' => $notifyResult['total']],
        ]);

        jsonSuccess(['item' => $item, 'notify' => $notifyResult], 201);
    }

    // Admin: valider & publier une déclaration en attente (notifie le déclarant + destinataires choisis)
    if ($method === 'POST' && preg_match('#^/admin/lost-found/(\d+)/publish$#', $path, $m)) {
        $admin = requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];

        $existingStmt = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $existingStmt->execute([$id]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            jsonError('Fiche objet introuvable.', 404);
        }

        $b = readJsonBody();
        $type = array_key_exists('type', $b)
            ? (strtolower(trim((string)$b['type'])) === 'found' ? 'found' : 'lost')
            : (string)$existing['type'];
        $eventSlug = array_key_exists('eventSlug', $b) || array_key_exists('event_slug', $b)
            ? trim((string)($b['eventSlug'] ?? $b['event_slug'] ?? ''))
            : (string)($existing['event_slug'] ?? '');
        $eventTitle = array_key_exists('eventTitle', $b) || array_key_exists('event_title', $b)
            ? trim((string)($b['eventTitle'] ?? $b['event_title'] ?? ''))
            : (string)$existing['event_title'];
        $personName = array_key_exists('personName', $b) || array_key_exists('person_name', $b)
            ? trim((string)($b['personName'] ?? $b['person_name'] ?? ''))
            : (string)($existing['person_name'] ?? '');
        $itemTitle = array_key_exists('itemTitle', $b) || array_key_exists('item_title', $b)
            ? trim((string)($b['itemTitle'] ?? $b['item_title'] ?? ''))
            : (string)$existing['item_title'];
        $description = array_key_exists('description', $b)
            ? trim((string)($b['description'] ?? ''))
            : (string)($existing['description'] ?? '');
        $locationHint = array_key_exists('locationHint', $b) || array_key_exists('location_hint', $b)
            ? trim((string)($b['locationHint'] ?? $b['location_hint'] ?? ''))
            : (string)($existing['location_hint'] ?? '');
        $contactNote = array_key_exists('contactNote', $b) || array_key_exists('contact_note', $b)
            ? trim((string)($b['contactNote'] ?? $b['contact_note'] ?? ''))
            : (string)($existing['contact_note'] ?? '');

        if ($eventTitle === '' || $itemTitle === '') {
            jsonError("Le nom de l'événement et le nom de l'objet sont requis.", 422);
        }

        $imagesJson = array_key_exists('images', $b) && is_array($b['images'])
            ? json_encode($sanitizeLostFoundImages($b['images'], 8), JSON_UNESCAPED_UNICODE)
            : $existing['images_json'];

        $upd = $pdo->prepare(
            "UPDATE lost_found_items
             SET type = ?, event_slug = ?, event_title = ?, person_name = ?, item_title = ?, description = ?, location_hint = ?, images_json = ?, contact_note = ?,
                 moderation_status = 'published', rejection_reason = NULL, reviewed_at = NOW(), reviewed_by = ?
             WHERE id = ?"
        );
        $upd->execute([
            $type,
            $eventSlug !== '' ? $eventSlug : null,
            $eventTitle,
            $personName !== '' ? $personName : null,
            $itemTitle,
            $description !== '' ? $description : null,
            $locationHint !== '' ? $locationHint : null,
            $imagesJson,
            $contactNote !== '' ? $contactNote : null,
            isset($admin['id']) ? (int)$admin['id'] : null,
            $id,
        ]);

        $existingStmt->execute([$id]);
        $item = $formatLostFoundAdminRow($existingStmt->fetch());

        // Notifier le déclarant que sa fiche est validée et publiée
        $reporterNotified = sendLostFoundReporterValidatedEmail($pdo, $item);

        // Notifier les destinataires sélectionnés (ou newsletter si boolean legacy)
        $recipientEmails = $extractRecipientEmails($b);
        $notifySubscribers = array_key_exists('notifySubscribers', $b) ? (bool)$b['notifySubscribers'] : false;
        $notifyResult = ['total' => 0, 'sent' => 0, 'failed' => 0];
        if ($recipientEmails !== null) {
            if (!empty($recipientEmails)) {
                $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, $recipientEmails);
            }
        } elseif ($notifySubscribers) {
            $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, null);
        }

        if ($notifyResult['sent'] > 0) {
            $existingStmt->execute([$id]);
            $refreshed = $existingStmt->fetch();
            if ($refreshed) {
                $item = $formatLostFoundAdminRow($refreshed);
            }
        }

        auditLog($pdo, $admin, 'publish', 'lost_found', "Validation et publication de la fiche objet « {$itemTitle} »", [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$id,
            'metadata' => [
                'reporter_notified' => $reporterNotified,
                'notified_sent' => $notifyResult['sent'],
                'notified_total' => $notifyResult['total'],
            ],
        ]);

        jsonSuccess([
            'item' => $item,
            'reporterNotified' => $reporterNotified,
            'notify' => $notifyResult,
        ]);
    }

    // Admin: refuser une déclaration avec motif obligatoire (notifie le déclarant)
    if ($method === 'POST' && preg_match('#^/admin/lost-found/(\d+)/reject$#', $path, $m)) {
        $admin = requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];

        $existingStmt = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $existingStmt->execute([$id]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            jsonError('Fiche objet introuvable.', 404);
        }

        $b = readJsonBody();
        $reason = trim((string)($b['rejectionReason'] ?? $b['rejection_reason'] ?? $b['reason'] ?? ''));
        if ($reason === '') {
            jsonError('Un motif de refus est obligatoire pour informer le déclarant.', 422);
        }

        $upd = $pdo->prepare(
            "UPDATE lost_found_items
             SET moderation_status = 'rejected', rejection_reason = ?, reviewed_at = NOW(), reviewed_by = ?
             WHERE id = ?"
        );
        $upd->execute([
            safeSubstr($reason, 0, 2000),
            isset($admin['id']) ? (int)$admin['id'] : null,
            $id,
        ]);

        $existingStmt->execute([$id]);
        $item = $formatLostFoundAdminRow($existingStmt->fetch());

        $reporterNotified = sendLostFoundReporterRejectedEmail($pdo, $item, $reason);

        auditLog($pdo, $admin, 'decision', 'lost_found', "Refus de la déclaration objet « {$item['itemTitle']} »", [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$id,
            'metadata' => [
                'decision' => 'rejected',
                'rejection_reason' => safeSubstr($reason, 0, 300),
                'reporter_notified' => $reporterNotified,
            ],
        ]);

        jsonSuccess([
            'item' => $item,
            'reporterNotified' => $reporterNotified,
        ]);
    }

    // Admin: modifier une fiche objet
    if ($method === 'PUT' && preg_match('#^/admin/lost-found/(\d+)$#', $path, $m)) {
        $admin = requirePermission($pdo, 'manage_events');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];
        $existingStmt = $pdo->prepare('SELECT * FROM lost_found_items WHERE id = ? LIMIT 1');
        $existingStmt->execute([$id]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            jsonError('Fiche objet introuvable.', 404);
        }

        $b = readJsonBody();
        $type = array_key_exists('type', $b)
            ? (strtolower(trim((string)$b['type'])) === 'found' ? 'found' : 'lost')
            : (string)$existing['type'];
        $eventSlug = array_key_exists('eventSlug', $b) || array_key_exists('event_slug', $b)
            ? trim((string)($b['eventSlug'] ?? $b['event_slug'] ?? ''))
            : (string)($existing['event_slug'] ?? '');
        $eventTitle = array_key_exists('eventTitle', $b) || array_key_exists('event_title', $b)
            ? trim((string)($b['eventTitle'] ?? $b['event_title'] ?? ''))
            : (string)$existing['event_title'];
        $personName = array_key_exists('personName', $b) || array_key_exists('person_name', $b)
            ? trim((string)($b['personName'] ?? $b['person_name'] ?? ''))
            : (string)($existing['person_name'] ?? '');
        $itemTitle = array_key_exists('itemTitle', $b) || array_key_exists('item_title', $b)
            ? trim((string)($b['itemTitle'] ?? $b['item_title'] ?? ''))
            : (string)$existing['item_title'];
        $description = array_key_exists('description', $b)
            ? trim((string)($b['description'] ?? ''))
            : (string)($existing['description'] ?? '');
        $locationHint = array_key_exists('locationHint', $b) || array_key_exists('location_hint', $b)
            ? trim((string)($b['locationHint'] ?? $b['location_hint'] ?? ''))
            : (string)($existing['location_hint'] ?? '');
        $contactNote = array_key_exists('contactNote', $b) || array_key_exists('contact_note', $b)
            ? trim((string)($b['contactNote'] ?? $b['contact_note'] ?? ''))
            : (string)($existing['contact_note'] ?? '');
        $status = array_key_exists('status', $b)
            ? (strtolower(trim((string)$b['status'])) === 'resolved' ? 'resolved' : 'open')
            : (string)$existing['status'];
        $notifySubscribers = !empty($b['notifySubscribers']);
        $recipientEmails = $extractRecipientEmails($b);

        if ($eventTitle === '' || $itemTitle === '') {
            jsonError("Le nom de l'événement et le nom de l'objet sont requis.", 422);
        }

        if (array_key_exists('images', $b) && is_array($b['images'])) {
            $imagesJson = json_encode($sanitizeLostFoundImages($b['images'], 8), JSON_UNESCAPED_UNICODE);
        } else {
            $imagesJson = $existing['images_json'];
        }

        $upd = $pdo->prepare(
            "UPDATE lost_found_items
             SET type = ?, event_slug = ?, event_title = ?, person_name = ?, item_title = ?, description = ?, location_hint = ?, images_json = ?, status = ?, contact_note = ?,
                 returned_at = CASE WHEN ? = 'resolved' THEN COALESCE(returned_at, NOW()) ELSE NULL END
             WHERE id = ?"
        );
        $upd->execute([
            $type,
            $eventSlug !== '' ? $eventSlug : null,
            $eventTitle,
            $personName !== '' ? $personName : null,
            $itemTitle,
            $description !== '' ? $description : null,
            $locationHint !== '' ? $locationHint : null,
            $imagesJson,
            $status,
            $contactNote !== '' ? $contactNote : null,
            $status,
            $id,
        ]);

        $existingStmt->execute([$id]);
        $item = $formatLostFoundAdminRow($existingStmt->fetch());

        $notifyResult = null;
        if ($recipientEmails !== null && !empty($recipientEmails)) {
            $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, $recipientEmails);
        } elseif ($recipientEmails === null && $notifySubscribers) {
            $notifyResult = sendLostFoundAlertToSubscribers($pdo, $item, null);
        }
        if ($notifyResult !== null && $notifyResult['sent'] > 0) {
            $existingStmt->execute([$id]);
            $refreshed = $existingStmt->fetch();
            if ($refreshed) {
                $item = $formatLostFoundAdminRow($refreshed);
            }
        }

        auditLog($pdo, $admin, 'update', 'lost_found', "Modification de la fiche objet « {$itemTitle} »", [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$id,
            'metadata' => ['status' => $status],
        ]);

        jsonSuccess(['item' => $item, 'updated' => true, 'notify' => $notifyResult]);
    }

    if ($method === 'DELETE' && preg_match('#^/admin/lost-found/(\d+)$#', $path, $m)) {
        $admin = requirePermission($pdo, 'manage_events');
        requirePermission($pdo, 'can_delete');
        $ensureLostFoundTable($pdo);
        $id = (int)$m[1];
        $stmt = $pdo->prepare('DELETE FROM lost_found_items WHERE id = ?');
        $stmt->execute([$id]);
        auditLog($pdo, $admin, 'delete', 'lost_found', "Suppression de la fiche objet #{$id}", [
            'resource_type' => 'lost_found_item',
            'resource_id' => (string)$id,
        ]);
        jsonSuccess(['deleted' => true]);
    }


    // 19. Codes promo Boutique Goodies (limite d'utilisations & date d'expiration)
    $ensurePromoCodesTable = static function (PDO $pdo): void {
        static $ready = false;
        if ($ready) {
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS promo_codes (
                id VARCHAR(64) PRIMARY KEY,
                code VARCHAR(64) NOT NULL UNIQUE,
                description VARCHAR(255) NULL,
                discount_type ENUM('percent', 'fixed') NOT NULL DEFAULT 'percent',
                discount_value INT NOT NULL,
                max_uses INT NULL,
                used_count INT NOT NULL DEFAULT 0,
                expires_at DATETIME NULL,
                active TINYINT(1) NOT NULL DEFAULT 1,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_promo_code_active (active, expires_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
        $ready = true;
    };

    $normalizePromoCode = static function (string $raw): string {
        return strtoupper(trim($raw));
    };

    $parsePromoExpiresAt = static function ($raw) {
        if ($raw === null) {
            return null;
        }
        $s = trim((string)$raw);
        if ($s === '') {
            return null;
        }
        try {
            $dt = new DateTimeImmutable($s);
            return $dt->format('Y-m-d H:i:s');
        } catch (Throwable $e) {
            return false;
        }
    };

    $formatPromoCodeRow = static function (array $r): array {
        $active = !empty($r['active']);
        $maxUses = $r['max_uses'] !== null ? (int)$r['max_uses'] : null;
        $usedCount = (int)($r['used_count'] ?? 0);
        $remainingUses = $maxUses !== null ? max(0, $maxUses - $usedCount) : null;
        $expiresAt = !empty($r['expires_at']) ? (string)$r['expires_at'] : null;
        $isExpired = $expiresAt !== null && strtotime($expiresAt) < time();
        $isExhausted = $maxUses !== null && $usedCount >= $maxUses;

        if (!$active) {
            $status = 'inactive';
        } elseif ($isExpired) {
            $status = 'expired';
        } elseif ($isExhausted) {
            $status = 'exhausted';
        } else {
            $status = 'active';
        }

        return [
            'id' => (string)$r['id'],
            'code' => (string)$r['code'],
            'description' => $r['description'] !== null ? (string)$r['description'] : '',
            'discountType' => (string)$r['discount_type'],
            'discountValue' => (int)$r['discount_value'],
            'maxUses' => $maxUses,
            'usedCount' => $usedCount,
            'remainingUses' => $remainingUses,
            'expiresAt' => $expiresAt,
            'active' => $active,
            'status' => $status,
            'createdAt' => (string)($r['created_at'] ?? ''),
            'updatedAt' => (string)($r['updated_at'] ?? ''),
        ];
    };

    $evaluatePromoRow = static function (?array $row, int $subtotalFcfa): array {
        if (!$row) {
            return ['ok' => false, 'status' => 404, 'error' => 'Code promo introuvable.'];
        }
        if (empty($row['active'])) {
            return ['ok' => false, 'status' => 422, 'error' => 'Ce code promo est désactivé.'];
        }
        $expiresAt = !empty($row['expires_at']) ? (string)$row['expires_at'] : null;
        if ($expiresAt !== null && strtotime($expiresAt) < time()) {
            return ['ok' => false, 'status' => 422, 'error' => 'Ce code promo a expiré.'];
        }
        $maxUses = $row['max_uses'] !== null ? (int)$row['max_uses'] : null;
        $usedCount = (int)($row['used_count'] ?? 0);
        if ($maxUses !== null && $usedCount >= $maxUses) {
            return ['ok' => false, 'status' => 422, 'error' => "Ce code promo a atteint sa limite d'utilisations."];
        }

        $subtotal = max(0, $subtotalFcfa);
        $discountType = (string)$row['discount_type'];
        $discountValue = (int)$row['discount_value'];
        $discountFcfa = $discountType === 'percent'
            ? (int)round($subtotal * $discountValue / 100)
            : min($subtotal, $discountValue);
        $finalFcfa = max(0, $subtotal - $discountFcfa);
        $remainingUses = $maxUses !== null ? max(0, $maxUses - $usedCount) : null;

        return [
            'ok' => true,
            'data' => [
                'valid' => true,
                'id' => (string)$row['id'],
                'code' => (string)$row['code'],
                'description' => $row['description'] !== null ? (string)$row['description'] : '',
                'discountType' => $discountType,
                'discountValue' => $discountValue,
                'discountFcfa' => $discountFcfa,
                'finalFcfa' => $finalFcfa,
                'maxUses' => $maxUses,
                'usedCount' => $usedCount,
                'remainingUses' => $remainingUses,
                'expiresAt' => $expiresAt,
            ],
        ];
    };

    if ($path === '/admin/promo-codes') {
        if ($method === 'GET') {
            requirePermission($pdo, 'manage_goodies');
            $ensurePromoCodesTable($pdo);
            $rows = $pdo->query('SELECT * FROM promo_codes ORDER BY created_at DESC')->fetchAll();
            jsonSuccess(array_map($formatPromoCodeRow, $rows));
        }

        if ($method === 'POST') {
            requirePermission($pdo, 'manage_goodies');
            $ensurePromoCodesTable($pdo);
            $b = readJsonBody();

            $code = $normalizePromoCode((string)($b['code'] ?? ''));
            if ($code === '' || !preg_match('/^[A-Z0-9][A-Z0-9_-]{1,62}$/', $code)) {
                jsonError('Le code promo doit contenir entre 2 et 63 caractères (lettres, chiffres, - ou _).', 422);
            }

            $discountType = strtolower(trim((string)($b['discountType'] ?? $b['discount_type'] ?? 'percent')));
            if (!in_array($discountType, ['percent', 'fixed'], true)) {
                jsonError("Type de réduction invalide ('percent' ou 'fixed').", 422);
            }

            $discountValue = (int)($b['discountValue'] ?? $b['discount_value'] ?? 0);
            if ($discountValue <= 0) {
                jsonError('La valeur de réduction doit être supérieure à 0.', 422);
            }
            if ($discountType === 'percent' && $discountValue > 100) {
                jsonError('Une réduction en pourcentage doit être comprise entre 1 et 100.', 422);
            }

            $rawMaxUses = $b['maxUses'] ?? ($b['max_uses'] ?? null);
            $maxUses = null;
            if ($rawMaxUses !== null && $rawMaxUses !== '') {
                $maxUses = (int)$rawMaxUses;
                if ($maxUses < 1) {
                    jsonError("La limite d'utilisations doit être au moins égale à 1 (ou vide pour illimité).", 422);
                }
            }

            $rawExpires = $b['expiresAt'] ?? ($b['expires_at'] ?? null);
            $expiresAt = $parsePromoExpiresAt($rawExpires);
            if ($expiresAt === false) {
                jsonError("Date d'expiration invalide.", 422);
            }

            $description = trim((string)($b['description'] ?? ''));
            $active = array_key_exists('active', $b) ? (!empty($b['active']) ? 1 : 0) : 1;

            $dup = $pdo->prepare('SELECT id FROM promo_codes WHERE code = ? LIMIT 1');
            $dup->execute([$code]);
            if ($dup->fetch()) {
                jsonError('Ce code promo existe déjà.', 422);
            }

            $id = 'prm-' . bin2hex(random_bytes(4));
            $stmt = $pdo->prepare(
                'INSERT INTO promo_codes (id, code, description, discount_type, discount_value, max_uses, used_count, expires_at, active)
                 VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)'
            );
            $stmt->execute([
                $id,
                $code,
                $description !== '' ? $description : null,
                $discountType,
                $discountValue,
                $maxUses,
                $expiresAt,
                $active,
            ]);

            $get = $pdo->prepare('SELECT * FROM promo_codes WHERE id = ?');
            $get->execute([$id]);
            jsonSuccess($formatPromoCodeRow($get->fetch()), 201);
        }
    }

    if (preg_match('#^/admin/promo-codes/([^/]+)$#', $path, $m)) {
        $id = urldecode($m[1]);

        if ($method === 'PUT') {
            requirePermission($pdo, 'manage_goodies');
            $ensurePromoCodesTable($pdo);

            $existingStmt = $pdo->prepare('SELECT * FROM promo_codes WHERE id = ?');
            $existingStmt->execute([$id]);
            $existing = $existingStmt->fetch();
            if (!$existing) {
                jsonError('Code promo introuvable.', 404);
            }

            $b = readJsonBody();

            $code = array_key_exists('code', $b)
                ? $normalizePromoCode((string)$b['code'])
                : (string)$existing['code'];
            if ($code === '' || !preg_match('/^[A-Z0-9][A-Z0-9_-]{1,62}$/', $code)) {
                jsonError('Le code promo doit contenir entre 2 et 63 caractères (lettres, chiffres, - ou _).', 422);
            }
            if ($code !== (string)$existing['code']) {
                $dup = $pdo->prepare('SELECT id FROM promo_codes WHERE code = ? AND id <> ? LIMIT 1');
                $dup->execute([$code, $id]);
                if ($dup->fetch()) {
                    jsonError('Ce code promo existe déjà.', 422);
                }
            }

            $discountType = array_key_exists('discountType', $b) || array_key_exists('discount_type', $b)
                ? strtolower(trim((string)($b['discountType'] ?? $b['discount_type'] ?? '')))
                : (string)$existing['discount_type'];
            if (!in_array($discountType, ['percent', 'fixed'], true)) {
                jsonError("Type de réduction invalide ('percent' ou 'fixed').", 422);
            }

            $discountValue = array_key_exists('discountValue', $b) || array_key_exists('discount_value', $b)
                ? (int)($b['discountValue'] ?? $b['discount_value'] ?? 0)
                : (int)$existing['discount_value'];
            if ($discountValue <= 0) {
                jsonError('La valeur de réduction doit être supérieure à 0.', 422);
            }
            if ($discountType === 'percent' && $discountValue > 100) {
                jsonError('Une réduction en pourcentage doit être comprise entre 1 et 100.', 422);
            }

            if (array_key_exists('maxUses', $b) || array_key_exists('max_uses', $b)) {
                $rawMaxUses = $b['maxUses'] ?? ($b['max_uses'] ?? null);
                if ($rawMaxUses === null || $rawMaxUses === '') {
                    $maxUses = null;
                } else {
                    $maxUses = (int)$rawMaxUses;
                    if ($maxUses < 1) {
                        jsonError("La limite d'utilisations doit être au moins égale à 1 (ou vide pour illimité).", 422);
                    }
                }
            } else {
                $maxUses = $existing['max_uses'] !== null ? (int)$existing['max_uses'] : null;
            }

            if (array_key_exists('expiresAt', $b) || array_key_exists('expires_at', $b)) {
                $rawExpires = $b['expiresAt'] ?? ($b['expires_at'] ?? null);
                $expiresAt = $parsePromoExpiresAt($rawExpires);
                if ($expiresAt === false) {
                    jsonError("Date d'expiration invalide.", 422);
                }
            } else {
                $expiresAt = $existing['expires_at'] !== null ? (string)$existing['expires_at'] : null;
            }

            $description = array_key_exists('description', $b)
                ? trim((string)($b['description'] ?? ''))
                : (string)($existing['description'] ?? '');

            $active = array_key_exists('active', $b)
                ? (!empty($b['active']) ? 1 : 0)
                : (int)$existing['active'];

            $usedCount = array_key_exists('usedCount', $b) || array_key_exists('used_count', $b)
                ? max(0, (int)($b['usedCount'] ?? $b['used_count'] ?? 0))
                : (int)$existing['used_count'];

            $upd = $pdo->prepare(
                'UPDATE promo_codes
                 SET code = ?, description = ?, discount_type = ?, discount_value = ?, max_uses = ?, used_count = ?, expires_at = ?, active = ?
                 WHERE id = ?'
            );
            $upd->execute([
                $code,
                $description !== '' ? $description : null,
                $discountType,
                $discountValue,
                $maxUses,
                $usedCount,
                $expiresAt,
                $active,
                $id,
            ]);

            $existingStmt->execute([$id]);
            jsonSuccess($formatPromoCodeRow($existingStmt->fetch()));
        }

        if ($method === 'DELETE') {
            requirePermission($pdo, 'manage_goodies');
            requirePermission($pdo, 'can_delete');
            $ensurePromoCodesTable($pdo);
            $stmt = $pdo->prepare('DELETE FROM promo_codes WHERE id = ?');
            $stmt->execute([$id]);
            jsonSuccess(['deleted' => true]);
        }
    }

    if ($method === 'POST' && $path === '/promo-codes/validate') {
        $ensurePromoCodesTable($pdo);
        $b = readJsonBody();
        $code = $normalizePromoCode((string)($b['code'] ?? ''));
        if ($code === '') {
            jsonError('Veuillez saisir un code promo.', 422);
        }
        $subtotalFcfa = max(0, (int)round((float)($b['subtotalFcfa'] ?? $b['subtotal_fcfa'] ?? 0)));

        $stmt = $pdo->prepare('SELECT * FROM promo_codes WHERE code = ? LIMIT 1');
        $stmt->execute([$code]);
        $row = $stmt->fetch() ?: null;

        $eval = $evaluatePromoRow($row, $subtotalFcfa);
        if (!$eval['ok']) {
            jsonError($eval['error'], $eval['status']);
        }
        jsonSuccess($eval['data']);
    }

    if ($method === 'POST' && $path === '/promo-codes/redeem') {
        $ensurePromoCodesTable($pdo);
        $b = readJsonBody();
        $code = $normalizePromoCode((string)($b['code'] ?? ''));
        if ($code === '') {
            jsonError('Veuillez saisir un code promo.', 422);
        }
        $subtotalFcfa = max(0, (int)round((float)($b['subtotalFcfa'] ?? $b['subtotal_fcfa'] ?? 0)));
        $nowSql = date('Y-m-d H:i:s');

        $upd = $pdo->prepare(
            'UPDATE promo_codes
             SET used_count = used_count + 1
             WHERE code = ?
               AND active = 1
               AND (max_uses IS NULL OR used_count < max_uses)
               AND (expires_at IS NULL OR expires_at >= ?)'
        );
        $upd->execute([$code, $nowSql]);

        $stmt = $pdo->prepare('SELECT * FROM promo_codes WHERE code = ? LIMIT 1');
        $stmt->execute([$code]);
        $row = $stmt->fetch() ?: null;

        if ($upd->rowCount() === 0) {
            $eval = $evaluatePromoRow($row, $subtotalFcfa);
            if (!$eval['ok']) {
                jsonError($eval['error'], $eval['status']);
            }
            jsonError("Ce code promo n'est plus utilisable.", 422);
        }

        // Row was atomically incremented; compute discount using updated row
        $subtotal = max(0, $subtotalFcfa);
        $discountType = (string)$row['discount_type'];
        $discountValue = (int)$row['discount_value'];
        $discountFcfa = $discountType === 'percent'
            ? (int)round($subtotal * $discountValue / 100)
            : min($subtotal, $discountValue);
        $finalFcfa = max(0, $subtotal - $discountFcfa);
        $maxUses = $row['max_uses'] !== null ? (int)$row['max_uses'] : null;
        $usedCount = (int)$row['used_count'];
        $remainingUses = $maxUses !== null ? max(0, $maxUses - $usedCount) : null;

        jsonSuccess([
            'valid' => true,
            'redeemed' => true,
            'id' => (string)$row['id'],
            'code' => (string)$row['code'],
            'description' => $row['description'] !== null ? (string)$row['description'] : '',
            'discountType' => $discountType,
            'discountValue' => $discountValue,
            'discountFcfa' => $discountFcfa,
            'finalFcfa' => $finalFcfa,
            'maxUses' => $maxUses,
            'usedCount' => $usedCount,
            'remainingUses' => $remainingUses,
            'expiresAt' => !empty($row['expires_at']) ? (string)$row['expires_at'] : null,
        ]);
    }

    // =========================================================================
    // GOODIES ORDERS (Commandes, Chiffre d'affaires & Reçus PDF)
    // =========================================================================
    $ensureGoodiesOrdersTable = static function (PDO $pdo): void {
        static $ready = false;
        if ($ready) {
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS goodies_orders (
                id VARCHAR(64) PRIMARY KEY,
                order_number VARCHAR(32) NOT NULL UNIQUE,
                customer_name VARCHAR(160) NOT NULL,
                customer_email VARCHAR(190) NOT NULL,
                customer_phone VARCHAR(60) NOT NULL,
                customer_note TEXT NULL,
                items_json LONGTEXT NOT NULL,
                subtotal_fcfa INT NOT NULL DEFAULT 0,
                promo_code VARCHAR(64) NULL,
                discount_fcfa INT NOT NULL DEFAULT 0,
                total_fcfa INT NOT NULL DEFAULT 0,
                payment_status ENUM('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
                paid_at DATETIME NULL,
                delivery_status ENUM('pending','delivered') NOT NULL DEFAULT 'pending',
                delivered_at DATETIME NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_orders_payment (payment_status, created_at),
                INDEX idx_orders_delivery (delivery_status, created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
        $ready = true;
    };

    $requireOrdersAdmin = static function (PDO $pdo): array {
        $u = requireAdminUser($pdo);
        $role = (string)($u['role'] ?? 'editor');
        $perms = is_array($u['permissions'] ?? null) ? $u['permissions'] : [];
        if ($role !== 'super_admin' && empty($perms['manage_goodies']) && empty($perms['manage_events'])) {
            jsonError('Accès refusé pour la gestion des commandes.', 403);
        }
        return $u;
    };

    $formatOrderRow = static function (array $r): array {
        $decodedItems = json_decode((string)($r['items_json'] ?? '[]'), true);
        return [
            'id' => (string)$r['id'],
            'orderNumber' => (string)$r['order_number'],
            'customerName' => (string)$r['customer_name'],
            'customerEmail' => (string)$r['customer_email'],
            'customerPhone' => (string)$r['customer_phone'],
            'customerNote' => $r['customer_note'] !== null ? (string)$r['customer_note'] : null,
            'items' => is_array($decodedItems) ? $decodedItems : [],
            'subtotalFcfa' => (int)($r['subtotal_fcfa'] ?? 0),
            'promoCode' => $r['promo_code'] !== null && $r['promo_code'] !== '' ? (string)$r['promo_code'] : null,
            'discountFcfa' => (int)($r['discount_fcfa'] ?? 0),
            'totalFcfa' => (int)($r['total_fcfa'] ?? 0),
            'paymentStatus' => (string)($r['payment_status'] ?? 'pending'),
            'paidAt' => !empty($r['paid_at']) ? (string)$r['paid_at'] : null,
            'deliveryStatus' => (string)($r['delivery_status'] ?? 'pending'),
            'deliveredAt' => !empty($r['delivered_at']) ? (string)$r['delivered_at'] : null,
            'createdAt' => (string)($r['created_at'] ?? ''),
            'updatedAt' => !empty($r['updated_at']) ? (string)$r['updated_at'] : null,
        ];
    };

    $computeOrdersStats = static function (array $orders): array {
        $paidCount = 0;
        $pendingPaymentCount = 0;
        $deliveredCount = 0;
        $pendingDeliveryCount = 0;
        $revenuePaidFcfa = 0;
        $revenuePendingFcfa = 0;
        $totalDiscountFcfa = 0;
        $revenueGrossPaidFcfa = 0;

        foreach ($orders as $o) {
            $pStatus = (string)($o['paymentStatus'] ?? 'pending');
            $dStatus = (string)($o['deliveryStatus'] ?? 'pending');
            $total = (int)($o['totalFcfa'] ?? 0);
            $subtotal = (int)($o['subtotalFcfa'] ?? 0);
            $discount = (int)($o['discountFcfa'] ?? 0);

            if ($pStatus === 'paid') {
                $paidCount++;
                $revenuePaidFcfa += $total;
                $revenueGrossPaidFcfa += $subtotal;
            } elseif ($pStatus === 'pending') {
                $pendingPaymentCount++;
                $revenuePendingFcfa += $total;
            }
            if ($pStatus !== 'cancelled') {
                $totalDiscountFcfa += $discount;
                if ($dStatus === 'delivered') {
                    $deliveredCount++;
                } else {
                    $pendingDeliveryCount++;
                }
            }
        }

        return [
            'totalOrders' => count($orders),
            'paidCount' => $paidCount,
            'pendingPaymentCount' => $pendingPaymentCount,
            'deliveredCount' => $deliveredCount,
            'pendingDeliveryCount' => $pendingDeliveryCount,
            'revenuePaidFcfa' => $revenuePaidFcfa,
            'revenuePendingFcfa' => $revenuePendingFcfa,
            'totalDiscountFcfa' => $totalDiscountFcfa,
            'revenueGrossPaidFcfa' => $revenueGrossPaidFcfa,
        ];
    };

    // POST /orders (PUBLIC)
    if ($method === 'POST' && $path === '/orders') {
        $ensureGoodiesOrdersTable($pdo);
        if (!boutiqueEnabledFromDb($pdo)) {
            jsonError('La boutique est temporairement fermée.', 403);
        }
        $b = readJsonBody();

        $customerName = trim((string)($b['customerName'] ?? $b['customer_name'] ?? ''));
        $customerEmail = trim((string)($b['customerEmail'] ?? $b['customer_email'] ?? ''));
        $customerPhone = trim((string)($b['customerPhone'] ?? $b['customer_phone'] ?? ''));
        $customerNote = trim((string)($b['customerNote'] ?? $b['customer_note'] ?? ''));
        $rawItems = $b['items'] ?? null;

        if ($customerName === '' || safeStrlen($customerName) < 2) {
            jsonError('Veuillez renseigner votre nom complet.', 422);
        }
        if (!filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
            jsonError('Veuillez renseigner une adresse email valide pour recevoir votre reçu PDF.', 422);
        }
        if ($customerPhone === '' || safeStrlen($customerPhone) < 6) {
            jsonError('Veuillez renseigner un numéro de téléphone / WhatsApp valide.', 422);
        }
        if (!is_array($rawItems) || empty($rawItems)) {
            jsonError('Votre commande doit contenir au moins un article.', 422);
        }

        // Load DB goodies for authoritative pricing when available
        $dbGoodiesById = [];
        try {
            foreach ($pdo->query('SELECT id, name, price, price_label, promo_price_label, on_promo FROM goodies')->fetchAll() as $gr) {
                $dbGoodiesById[(string)$gr['id']] = $gr;
            }
        } catch (Throwable $e) {
            // fallback to client-supplied positive price
        }

        $parseFcfaLabel = static function (?string $label): int {
            if ($label === null) return 0;
            $digits = preg_replace('/[^\d]/', '', $label);
            return $digits !== '' ? (int)$digits : 0;
        };

        $normalizedItems = [];
        $subtotalFcfa = 0;
        foreach ($rawItems as $it) {
            if (!is_array($it)) continue;
            $gid = trim((string)($it['goodieId'] ?? $it['goodie_id'] ?? $it['id'] ?? ''));
            $qty = max(1, min(99, (int)($it['qty'] ?? $it['quantity'] ?? 1)));
            $variant = trim((string)($it['variant'] ?? $it['size'] ?? ''));
            $name = trim((string)($it['name'] ?? ''));
            $unitPrice = max(0, (int)round((float)($it['unitPriceFcfa'] ?? $it['unit_price_fcfa'] ?? $it['price'] ?? 0)));

            if ($gid !== '' && isset($dbGoodiesById[$gid])) {
                $gr = $dbGoodiesById[$gid];
                if ($name === '') {
                    $name = (string)$gr['name'];
                }
                $dbPrice = 0;
                if (!empty($gr['on_promo']) && !empty($gr['promo_price_label'])) {
                    $dbPrice = $parseFcfaLabel((string)$gr['promo_price_label']);
                }
                if ($dbPrice <= 0 && !empty($gr['price'])) {
                    $dbPrice = (int)$gr['price'];
                }
                if ($dbPrice <= 0 && !empty($gr['price_label'])) {
                    $dbPrice = $parseFcfaLabel((string)$gr['price_label']);
                }
                if ($dbPrice > 0) {
                    $unitPrice = $dbPrice;
                }
            }

            if ($name === '' || $unitPrice <= 0) {
                jsonError('Article invalide ou prix manquant dans la commande.', 422);
            }

            $lineTotal = $unitPrice * $qty;
            $subtotalFcfa += $lineTotal;
            $normalizedItems[] = [
                'goodieId' => $gid !== '' ? $gid : null,
                'name' => $name,
                'variant' => $variant !== '' ? $variant : 'Standard',
                'qty' => $qty,
                'unitPriceFcfa' => $unitPrice,
                'lineTotalFcfa' => $lineTotal,
            ];
        }

        if (empty($normalizedItems) || $subtotalFcfa <= 0) {
            jsonError('Montant de commande invalide.', 422);
        }

        // Optional promo code validation & atomic redemption
        $rawPromo = $normalizePromoCode((string)($b['promoCode'] ?? $b['promo_code'] ?? ''));
        $appliedPromoCode = null;
        $discountFcfa = 0;
        if ($rawPromo !== '') {
            $ensurePromoCodesTable($pdo);
            $nowSql = date('Y-m-d H:i:s');
            $updPromo = $pdo->prepare(
                'UPDATE promo_codes
                 SET used_count = used_count + 1
                 WHERE code = ?
                   AND active = 1
                   AND (max_uses IS NULL OR used_count < max_uses)
                   AND (expires_at IS NULL OR expires_at >= ?)'
            );
            $updPromo->execute([$rawPromo, $nowSql]);

            $promoStmt = $pdo->prepare('SELECT * FROM promo_codes WHERE code = ? LIMIT 1');
            $promoStmt->execute([$rawPromo]);
            $promoRow = $promoStmt->fetch() ?: null;

            if ($updPromo->rowCount() === 0) {
                $eval = $evaluatePromoRow($promoRow, $subtotalFcfa);
                jsonError($eval['ok'] ? "Ce code promo n'est plus utilisable." : $eval['error'], $eval['ok'] ? 422 : $eval['status']);
            }

            $discountType = (string)$promoRow['discount_type'];
            $discountValue = (int)$promoRow['discount_value'];
            $discountFcfa = $discountType === 'percent'
                ? (int)round($subtotalFcfa * $discountValue / 100)
                : min($subtotalFcfa, $discountValue);
            $appliedPromoCode = (string)$promoRow['code'];
        }

        $totalFcfa = max(0, $subtotalFcfa - $discountFcfa);
        $orderId = 'ord-' . bin2hex(random_bytes(8));
        $orderNumber = 'GDG-2027-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 4));

        // Ensure uniqueness on order_number
        $chkNum = $pdo->prepare('SELECT id FROM goodies_orders WHERE order_number = ? LIMIT 1');
        $chkNum->execute([$orderNumber]);
        if ($chkNum->fetch()) {
            $orderNumber = 'GDG-2027-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        }

        $ins = $pdo->prepare(
            'INSERT INTO goodies_orders
                (id, order_number, customer_name, customer_email, customer_phone, customer_note, items_json, subtotal_fcfa, promo_code, discount_fcfa, total_fcfa, payment_status, delivery_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([
            $orderId,
            $orderNumber,
            $customerName,
            $customerEmail,
            $customerPhone,
            $customerNote !== '' ? $customerNote : null,
            json_encode($normalizedItems, JSON_UNESCAPED_UNICODE),
            $subtotalFcfa,
            $appliedPromoCode,
            $discountFcfa,
            $totalFcfa,
            'pending',
            'pending',
        ]);

        $getStmt = $pdo->prepare('SELECT * FROM goodies_orders WHERE id = ? LIMIT 1');
        $getStmt->execute([$orderId]);
        $order = $formatOrderRow($getStmt->fetch());

        $emailSent = false;
        try {
            $emailSent = sendGoodieOrderEmail($pdo, $order, 'order_reserved');
        } catch (Throwable $e) {
            error_log('[gdg-lome-orders] échec envoi reçu réservation : ' . $e->getMessage());
        }

        jsonSuccess([
            'order' => $order,
            'emailSent' => $emailSent,
        ], 201);
    }

    // GET /admin/orders (RBAC)
    if ($method === 'GET' && $path === '/admin/orders') {
        $requireOrdersAdmin($pdo);
        $ensureGoodiesOrdersTable($pdo);
        $rows = $pdo->query('SELECT * FROM goodies_orders ORDER BY created_at DESC')->fetchAll();
        $orders = array_map($formatOrderRow, $rows);
        jsonSuccess([
            'orders' => $orders,
            'stats' => $computeOrdersStats($orders),
        ]);
    }

    // GET /admin/orders/:id/receipt.pdf (RBAC)
    if ($method === 'GET' && preg_match('#^/admin/orders/([^/]+)/receipt\.pdf$#', $path, $m)) {
        $requireOrdersAdmin($pdo);
        $ensureGoodiesOrdersTable($pdo);
        require_once __DIR__ . '/lib/pdf_receipt.php';
        $stmt = $pdo->prepare('SELECT * FROM goodies_orders WHERE id = ? OR order_number = ? LIMIT 1');
        $stmt->execute([$m[1], $m[1]]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Commande introuvable.', 404);
        }
        $order = $formatOrderRow($row);
        $pdfBytes = generateOrderReceiptPdf($order);
        $safeFilename = 'recu-' . preg_replace('/[^A-Za-z0-9_-]/', '', $order['orderNumber']) . '.pdf';
        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="' . $safeFilename . '"');
        header('Content-Length: ' . strlen($pdfBytes));
        header('Cache-Control: no-store');
        echo $pdfBytes;
        exit;
    }

    // PUT / DELETE /admin/orders/:id (RBAC)
    if (preg_match('#^/admin/orders/([^/]+)$#', $path, $m)) {
        $orderId = $m[1];
        $requireOrdersAdmin($pdo);
        $ensureGoodiesOrdersTable($pdo);

        if ($method === 'PUT') {
            $stmt = $pdo->prepare('SELECT * FROM goodies_orders WHERE id = ? LIMIT 1');
            $stmt->execute([$orderId]);
            $existing = $stmt->fetch();
            if (!$existing) {
                jsonError('Commande introuvable.', 404);
            }

            $b = readJsonBody();
            $oldPay = (string)$existing['payment_status'];
            $oldDel = (string)$existing['delivery_status'];

            $newPay = isset($b['paymentStatus']) ? strtolower(trim((string)$b['paymentStatus'])) : $oldPay;
            if (!in_array($newPay, ['pending', 'paid', 'cancelled'], true)) {
                jsonError('Statut de paiement invalide.', 422);
            }

            $newDel = isset($b['deliveryStatus']) ? strtolower(trim((string)$b['deliveryStatus'])) : $oldDel;
            if (!in_array($newDel, ['pending', 'delivered'], true)) {
                jsonError('Statut de livraison invalide.', 422);
            }

            $newNote = array_key_exists('customerNote', $b)
                ? (trim((string)($b['customerNote'] ?? '')) !== '' ? trim((string)$b['customerNote']) : null)
                : $existing['customer_note'];

            $transitionedToPaid = ($oldPay !== 'paid' && $newPay === 'paid');
            $transitionedToDelivered = ($oldDel !== 'delivered' && $newDel === 'delivered');

            $paidAt = $existing['paid_at'];
            if ($transitionedToPaid) {
                $paidAt = date('Y-m-d H:i:s');
            } elseif ($newPay !== 'paid') {
                $paidAt = null;
            }

            $deliveredAt = $existing['delivered_at'];
            if ($transitionedToDelivered) {
                $deliveredAt = date('Y-m-d H:i:s');
            } elseif ($newDel !== 'delivered') {
                $deliveredAt = null;
            }

            $upd = $pdo->prepare(
                'UPDATE goodies_orders
                 SET payment_status = ?, paid_at = ?, delivery_status = ?, delivered_at = ?, customer_note = ?
                 WHERE id = ?'
            );
            $upd->execute([$newPay, $paidAt, $newDel, $deliveredAt, $newNote, $orderId]);

            $getStmt = $pdo->prepare('SELECT * FROM goodies_orders WHERE id = ? LIMIT 1');
            $getStmt->execute([$orderId]);
            $updatedOrder = $formatOrderRow($getStmt->fetch());

            $paymentEmailSent = false;
            $deliveryEmailSent = false;

            if ($transitionedToPaid) {
                try {
                    $paymentEmailSent = sendGoodieOrderEmail($pdo, $updatedOrder, 'order_paid');
                } catch (Throwable $e) {
                    error_log('[gdg-lome-orders] échec envoi reçu paiement : ' . $e->getMessage());
                }
            }
            if ($transitionedToDelivered) {
                try {
                    $deliveryEmailSent = sendGoodieOrderEmail($pdo, $updatedOrder, 'order_delivered');
                } catch (Throwable $e) {
                    error_log('[gdg-lome-orders] échec envoi reçu livraison : ' . $e->getMessage());
                }
            }

            jsonSuccess([
                'order' => $updatedOrder,
                'paymentEmailSent' => $paymentEmailSent,
                'deliveryEmailSent' => $deliveryEmailSent,
            ]);
        }

        if ($method === 'DELETE') {
            $del = $pdo->prepare('DELETE FROM goodies_orders WHERE id = ?');
            $del->execute([$orderId]);
            if ($del->rowCount() === 0) {
                jsonError('Commande introuvable.', 404);
            }
            jsonSuccess(['deleted' => true]);
        }
    }

    // =========================================================================
    // INTÉGRATION xAI GROK (Chatbot public + Optimisation emails + Résumé CA)
    // =========================================================================

    if ($path === '/ai/chat' && $method === 'POST') {
        checkRateLimit($pdo, 'ai_chat', 20, 300);
        recordAttempt($pdo, 'ai_chat');

        $body = readJsonBody();
        $message = trim((string)($body['message'] ?? ''));
        if ($message === '') {
            jsonError('Veuillez saisir une question.', 422);
        }
        if (function_exists('mb_strlen') ? mb_strlen($message, 'UTF-8') > 1000 : strlen($message) > 1000) {
            jsonError('Votre message est trop long (1000 caractères maximum).', 422);
        }

        $cfg = xaiLoadConfig($pdo);

        // 1. Couche FAQ locale instantanée AVANT tout appel API xAI (0 token consommé)
        $faqReply = xaiMatchLocalFaq($pdo, $message);
        if ($faqReply !== null) {
            jsonSuccess([
                'reply' => (string)xaiStripSensitiveFields($faqReply),
                'model' => 'faq-local',
                'mode' => 'faq',
            ]);
        }

        // 2. Si chatbot désactivé ou clé absente, fallback local assaini
        if (!$cfg['enabled'] || !$cfg['chatbotEnabled'] || !$cfg['hasApiKey']) {
            jsonSuccess([
                'reply' => (string)xaiStripSensitiveFields(xaiBuildFallbackReply($pdo, $message)),
                'model' => 'fallback-local',
                'mode' => 'fallback',
            ]);
        }

        // 3. Appel xAI Grok avec prompt système strict + whitelist de fonctions lecture seule (0 SQL direct)
        $rawHistory = is_array($body['history'] ?? null) ? $body['history'] : [];
        $result = xaiPublicChatWithTools($pdo, $message, $rawHistory, $cfg);
        jsonSuccess($result);
    }

    if ($path === '/admin/ai/settings' && $method === 'GET') {
        requireAdminUser($pdo);
        $cfg = xaiLoadConfig($pdo);
        jsonSuccess(xaiPublicSettingsView($cfg));
    }

    if ($path === '/admin/ai/settings' && $method === 'PUT') {
        $admin = requireAdminUser($pdo);
        $role = normalizeAdminRole((string)($admin['role'] ?? 'viewer'));
        $perms = is_array($admin['permissions'] ?? null) ? $admin['permissions'] : [];
        if ($role !== 'super_admin' && empty($perms['manage_settings']) && empty($perms['manage_automations'])) {
            jsonError('Permission insuffisante pour modifier la configuration IA.', 403);
        }
        $body = readJsonBody();
        $saved = xaiSaveConfig($pdo, $body);
        jsonSuccess(xaiPublicSettingsView($saved));
    }

    if ($path === '/admin/ai/test' && $method === 'POST') {
        requireAdminUser($pdo);
        $body = readJsonBody();
        $cfg = xaiLoadConfig($pdo);

        $testKey = trim((string)($body['apiKey'] ?? ''));
        if ($testKey === '') {
            $testKey = (string)$cfg['effectiveApiKey'];
        }
        $testModel = trim((string)($body['model'] ?? ''));
        if ($testModel === '') {
            $testModel = (string)$cfg['model'];
        }

        if ($testKey === '') {
            jsonError('Aucune clé API xAI renseignée. Collez votre clé API xAI puis réessayez.', 400);
        }

        $res = xaiChatCompletion(
            [
                ['role' => 'system', 'content' => 'Réponds en une seule phrase courte en français pour confirmer que la connexion xAI Grok pour GDG Lomé fonctionne.'],
                ['role' => 'user', 'content' => 'Test de connexion GDG Lomé.'],
            ],
            [
                'apiKey' => $testKey,
                'model' => $testModel,
                'timeout' => 20,
                'temperature' => 0.2,
                'max_tokens' => 80,
            ]
        );

        if (!$res['ok']) {
            jsonSuccess([
                'ok' => false,
                'model' => $res['model'],
                'reply' => '',
                'latencyMs' => $res['latencyMs'],
                'error' => $res['error'] ?? 'Échec du test de connexion xAI.',
            ]);
        }

        jsonSuccess([
            'ok' => true,
            'model' => $res['model'],
            'reply' => $res['content'],
            'latencyMs' => $res['latencyMs'],
        ]);
    }

    if ($path === '/admin/ai/optimize-email' && $method === 'POST') {
        requireAdminUser($pdo);
        $body = readJsonBody();
        $subject = trim((string)($body['subject'] ?? ''));
        $emailBody = trim((string)($body['body'] ?? ''));
        $ctaLabel = trim((string)($body['ctaLabel'] ?? ''));
        $tone = trim((string)($body['tone'] ?? 'variante'));
        $ruleTitle = trim((string)($body['ruleTitle'] ?? 'Automatisation GDG Lomé'));

        if ($subject === '' && $emailBody === '') {
            jsonError('Objet ou corps du message requis pour l\'optimisation.', 422);
        }

        $result = xaiOptimizeEmail($pdo, $subject, $emailBody, $ctaLabel, $tone, $ruleTitle);
        jsonSuccess($result);
    }

    if ($path === '/admin/ai/regenerate-all-emails' && $method === 'POST') {
        $admin = requireAdminUser($pdo);
        $role = normalizeAdminRole((string)($admin['role'] ?? 'viewer'));
        $perms = is_array($admin['permissions'] ?? null) ? $admin['permissions'] : [];
        if ($role !== 'super_admin' && empty($perms['manage_settings']) && empty($perms['manage_automations'])) {
            jsonError('Permission insuffisante pour régénérer les automatisations.', 403);
        }
        $body = readJsonBody();
        $tone = trim((string)($body['tone'] ?? 'variante'));
        $result = xaiRegenerateAllAutomations($pdo, $tone);
        jsonSuccess($result);
    }

    if ($path === '/admin/ai/summarize-orders' && $method === 'POST') {
        requireAdminUser($pdo);
        $result = xaiSummarizeOrders($pdo);
        jsonSuccess($result);
    }


    // Éditions GDG Lomé / DevFest : cycle de vie complet
    $editionMatch = [];
    $adminEditionMatch = [];
    $isEditionPublic = $path === '/editions' || $path === '/editions/current' || (bool)preg_match('#^/editions/([^/]+)$#', $path, $editionMatch);
    $isEditionAdmin = $path === '/admin/editions' || (bool)preg_match('#^/admin/editions/(\d+)(?:/(publish|archive))?$#', $path, $adminEditionMatch);
    if ($isEditionPublic || $isEditionAdmin) {
        reconcileEditionLifecycle($pdo);

        if ($method === 'GET' && $path === '/editions') {
            $rows = $pdo->query("SELECT * FROM editions WHERE status <> 'draft' ORDER BY year DESC")->fetchAll();
            $list = array_map('mapEditionRow', $rows);
            jsonSuccess([
                'editions' => $list,
                'currentEdition' => editionPickCurrent($list),
                'latestEdition' => $list[0] ?? null,
                'archivedEditions' => array_values(array_filter($list, fn($e) => $e['status'] === 'archived')),
            ]);
        }

        if ($method === 'GET' && $path === '/editions/current') {
            $rows = $pdo->query("SELECT * FROM editions WHERE status IN ('upcoming','active') ORDER BY year DESC")->fetchAll();
            jsonSuccess(editionPickCurrent(array_map('mapEditionRow', $rows)));
        }

        if ($method === 'GET' && isset($editionMatch[1]) && $path !== '/editions/current' && !str_starts_with($path, '/admin/')) {
            $key = rawurldecode((string)$editionMatch[1]);
            if (ctype_digit($key)) {
                $stmt = $pdo->prepare("SELECT * FROM editions WHERE status <> 'draft' AND year = ? LIMIT 1");
                $stmt->execute([(int)$key]);
            } else {
                $stmt = $pdo->prepare("SELECT * FROM editions WHERE status <> 'draft' AND slug = ? LIMIT 1");
                $stmt->execute([$key]);
            }
            $row = $stmt->fetch();
            if (!$row) jsonError('Édition introuvable.', 404);
            jsonSuccess(mapEditionRow($row));
        }

        if ($path === '/admin/editions' && $method === 'GET') {
            requireEditionsAdmin($pdo);
            $rows = $pdo->query('SELECT * FROM editions ORDER BY year DESC')->fetchAll();
            jsonSuccess(array_map('mapEditionRow', $rows));
        }

        if ($path === '/admin/editions' && $method === 'POST') {
            requireEditionsAdmin($pdo);
            $b = readJsonBody();
            if (!isset($b['year']) || (int)$b['year'] === 0) {
                $max = (int)$pdo->query('SELECT COALESCE(MAX(year), 0) FROM editions')->fetchColumn();
                $b['year'] = max($max + 1, (int)date('Y'));
            }
            if (!isset($b['status'])) $b['status'] = 'draft';
            $data = editionApplyBody($pdo, $b, null);
            $cols = array_keys($data);
            $stmt = $pdo->prepare('INSERT INTO editions (' . implode(',', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')');
            $stmt->execute(array_values($data));
            reconcileEditionLifecycle($pdo);
            $newEditionId = (int)$pdo->lastInsertId();
            if ($newEditionId <= 0) {
                $q = $pdo->prepare('SELECT id FROM editions WHERE year = ? LIMIT 1');
                $q->execute([(int)$data['year']]);
                $newEditionId = (int)$q->fetchColumn();
            }
            jsonSuccess(mapEditionRow(editionLoadById($pdo, $newEditionId)), 201);
        }

        if (isset($adminEditionMatch[1]) && str_starts_with($path, '/admin/editions/')) {
            $editionId = (int)$adminEditionMatch[1];
            $action = $adminEditionMatch[2] ?? '';

            if ($method === 'DELETE') {
                requireEditionsAdmin($pdo);
                $row = editionLoadById($pdo, $editionId);
                if ((string)$row['status'] === 'archived') {
                    jsonError('Une archive est permanente et ne peut pas être supprimée.', 403);
                }
                jsonError('La suppression des éditions est désactivée : archivez plutôt l\'édition.', 405);
            }

            if ($method === 'GET' && $action === '') {
                requireEditionsAdmin($pdo);
                jsonSuccess(mapEditionRow(editionLoadById($pdo, $editionId)));
            }

            if (($method === 'PUT' || $method === 'PATCH') && $action === '') {
                requireEditionsAdmin($pdo);
                $existing = editionLoadById($pdo, $editionId);
                $b = readJsonBody();
                $data = editionApplyBody($pdo, $b, $existing);
                $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($data)));
                $stmt = $pdo->prepare("UPDATE editions SET $sets WHERE id = ?");
                $stmt->execute([...array_values($data), $editionId]);
                reconcileEditionLifecycle($pdo);
                jsonSuccess(mapEditionRow(editionLoadById($pdo, $editionId)));
            }

            if ($method === 'POST' && $action === 'publish') {
                requireEditionsAdmin($pdo);
                $row = editionLoadById($pdo, $editionId);
                $now = time();
                $start = $row['start_date'] ? strtotime((string)$row['start_date']) : null;
                $end = $row['end_date'] ? strtotime((string)$row['end_date']) : null;
                if ($end !== null && $end < $now) {
                    $next = 'archived';
                } elseif ($start !== null && $start <= $now && ($end === null || $end >= $now)) {
                    $next = 'active';
                } else {
                    $next = 'upcoming';
                }
                $pdo->prepare('UPDATE editions SET status = ? WHERE id = ?')->execute([$next, $editionId]);
                reconcileEditionLifecycle($pdo);
                jsonSuccess(mapEditionRow(editionLoadById($pdo, $editionId)));
            }

            if ($method === 'POST' && $action === 'archive') {
                requireEditionsAdmin($pdo);
                editionLoadById($pdo, $editionId);
                $pdo->prepare("UPDATE editions SET status = 'archived' WHERE id = ?")->execute([$editionId]);
                jsonSuccess(mapEditionRow(editionLoadById($pdo, $editionId)));
            }
        }

        jsonError('Méthode non autorisée.', 405);
    }

    // 20. Statistiques de fréquentation du site public (suivi anonyme + synthèse admin)
    if ($path === '/analytics/track' || $path === '/analytics/summary') {
        ensurePageViewsTable($pdo);

        if ($method === 'POST' && $path === '/analytics/track') {
            $b = readJsonBody();
            $ua = trim((string)(is_string($b['userAgent'] ?? null) ? $b['userAgent'] : ($_SERVER['HTTP_USER_AGENT'] ?? '')));
            // Le navigateur du visiteur est transmis dans le corps par le site public ;
            // l'en-tête HTTP de la requête peut être celui du serveur relais.
            $headerUa = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
            if (analyticsIsBot($ua) || ($headerUa !== '' && analyticsIsBot($headerUa) && !is_string($b['userAgent'] ?? null))) {
                analyticsReply(['ok' => true, 'ignored' => true]);
            }
            $viewPath = analyticsSanitizePath($b['path'] ?? '/');
            // Les pages de l'administration ne font pas partie de l'audience publique.
            if (str_starts_with($viewPath, '/api/')) {
                analyticsReply(['ok' => true, 'ignored' => true]);
            }
            $stmt = $pdo->prepare('INSERT INTO page_views (visitor_hash, path, country, region, city, device_type, referrer_host) VALUES (?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                analyticsVisitorHash(analyticsClientIp(), $ua),
                $viewPath,
                analyticsSanitizeCountry($b['country'] ?? null),
                analyticsSanitizePlace($b['region'] ?? null),
                analyticsSanitizePlace($b['city'] ?? null),
                analyticsDeviceType($ua),
                analyticsReferrerHost($b['referrer'] ?? null),
            ]);
            analyticsReply(['ok' => true]);
        }

        if ($method === 'GET' && $path === '/analytics/summary') {
            requireAdminUser($pdo);

            $daysRaw = strtolower(trim((string)($_GET['days'] ?? '30')));
            if ($daysRaw === 'all' || $daysRaw === '0') {
                $days = 0;
            } elseif (in_array($daysRaw, ['7', '30', '90'], true)) {
                $days = (int)$daysRaw;
            } else {
                $days = 30;
            }

            $today = (string)$pdo->query('SELECT CURDATE()')->fetchColumn();
            $where = '';
            $params = [];
            if ($days > 0) {
                $where = ' WHERE created_at >= ?';
                $params = [date('Y-m-d 00:00:00', strtotime($today . ' -' . ($days - 1) . ' days'))];
            }

            $q = static function (PDO $pdo, string $sql, array $params): array {
                $st = $pdo->prepare($sql);
                $st->execute($params);
                return $st->fetchAll();
            };

            $tot = $q($pdo, 'SELECT COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors, COUNT(DISTINCT country) AS countries, SUM(device_type = \'mobile\') AS mobile FROM page_views' . $where, $params)[0] ?? [];
            $pageViews = (int)($tot['views'] ?? 0);
            $todayRow = $q($pdo, 'SELECT COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views WHERE created_at >= ?', [$today . ' 00:00:00'])[0] ?? [];

            $dailyRows = $q($pdo, 'SELECT DATE(created_at) AS d, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views' . $where . ' GROUP BY DATE(created_at) ORDER BY d ASC', $params);
            $byDay = [];
            foreach ($dailyRows as $r) {
                $byDay[(string)$r['d']] = ['views' => (int)$r['views'], 'uniqueVisitors' => (int)$r['visitors']];
            }
            $daily = [];
            if ($days > 0) {
                for ($i = $days - 1; $i >= 0; $i--) {
                    $d = date('Y-m-d', strtotime($today . ' -' . $i . ' days'));
                    $daily[] = ['date' => $d, 'views' => $byDay[$d]['views'] ?? 0, 'uniqueVisitors' => $byDay[$d]['uniqueVisitors'] ?? 0];
                }
            } elseif ($dailyRows) {
                $start = (string)$dailyRows[0]['d'];
                $dayTs = strtotime($start);
                $end = strtotime($today);
                $guard = 0;
                while ($dayTs <= $end && $guard < 4000) {
                    $d = date('Y-m-d', $dayTs);
                    $daily[] = ['date' => $d, 'views' => $byDay[$d]['views'] ?? 0, 'uniqueVisitors' => $byDay[$d]['uniqueVisitors'] ?? 0];
                    $dayTs = strtotime('+1 day', $dayTs);
                    $guard++;
                }
            }

            $countries = array_map(static fn($r) => [
                'country' => (string)$r['country'],
                'views' => (int)$r['views'],
                'uniqueVisitors' => (int)$r['visitors'],
            ], $q($pdo, 'SELECT country, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views' . ($where === '' ? ' WHERE' : $where . ' AND') . ' country IS NOT NULL GROUP BY country ORDER BY views DESC, visitors DESC, country ASC LIMIT 25', $params));

            $regions = array_map(static fn($r) => [
                'country' => $r['country'] !== null ? (string)$r['country'] : null,
                'region' => (string)$r['region'],
                'views' => (int)$r['views'],
                'uniqueVisitors' => (int)$r['visitors'],
            ], $q($pdo, 'SELECT country, region, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views' . ($where === '' ? ' WHERE' : $where . ' AND') . ' region IS NOT NULL GROUP BY country, region ORDER BY views DESC, visitors DESC, region ASC LIMIT 25', $params));

            $cities = array_map(static fn($r) => [
                'country' => $r['country'] !== null ? (string)$r['country'] : null,
                'region' => $r['region'] !== null ? (string)$r['region'] : null,
                'city' => (string)$r['city'],
                'views' => (int)$r['views'],
                'uniqueVisitors' => (int)$r['visitors'],
            ], $q($pdo, 'SELECT country, region, city, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views' . ($where === '' ? ' WHERE' : $where . ' AND') . ' city IS NOT NULL GROUP BY country, region, city ORDER BY views DESC, visitors DESC, city ASC LIMIT 25', $params));

            $topPages = array_map(static fn($r) => [
                'path' => (string)$r['path'],
                'views' => (int)$r['views'],
                'uniqueVisitors' => (int)$r['visitors'],
            ], $q($pdo, 'SELECT path, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors FROM page_views' . $where . ' GROUP BY path ORDER BY views DESC, visitors DESC, path ASC LIMIT 20', $params));

            $deviceRows = $q($pdo, 'SELECT device_type, COUNT(*) AS views FROM page_views' . $where . ' GROUP BY device_type', $params);
            $deviceCounts = ['desktop' => 0, 'mobile' => 0, 'tablet' => 0];
            foreach ($deviceRows as $r) {
                $k = (string)$r['device_type'];
                if (!isset($deviceCounts[$k])) $k = 'desktop';
                $deviceCounts[$k] += (int)$r['views'];
            }
            $devices = [];
            foreach ($deviceCounts as $k => $v) {
                $devices[] = ['device' => $k, 'views' => $v, 'sharePct' => analyticsPct($v, $pageViews)];
            }

            $referrers = array_map(static fn($r) => [
                'source' => (string)$r['source'],
                'views' => (int)$r['views'],
            ], $q($pdo, "SELECT COALESCE(referrer_host, 'Direct') AS source, COUNT(*) AS views FROM page_views" . $where . ' GROUP BY source ORDER BY views DESC, source ASC LIMIT 15', $params));

            jsonSuccess([
                'rangeDays' => $days,
                'totals' => [
                    'pageViews' => $pageViews,
                    'uniqueVisitors' => (int)($tot['visitors'] ?? 0),
                    'countriesCount' => (int)($tot['countries'] ?? 0),
                    'mobileSharePct' => analyticsPct((int)($tot['mobile'] ?? 0), $pageViews),
                    'todayViews' => (int)($todayRow['views'] ?? 0),
                    'todayVisitors' => (int)($todayRow['visitors'] ?? 0),
                ],
                'daily' => $daily,
                'countries' => $countries,
                'regions' => $regions,
                'cities' => $cities,
                'topPages' => $topPages,
                'devices' => $devices,
                'referrers' => $referrers,
            ]);
        }

        jsonError('Méthode non autorisée.', 405);
    }


    // =========================================================================
    // ATTESTATIONS PDF DYNAMIQUES (PARTICIPANTS & BÉNÉVOLES + VÉRIFICATION)
    // =========================================================================
    if (preg_match('#^/certificates/verify/([A-Za-z0-9_-]+)/pdf$#', $path, $m)) {
        if ($method !== 'GET') {
            jsonError('Méthode non autorisée.', 405);
        }
        ensureCertificatesReady($pdo);
        $code = strtoupper(trim($m[1]));
        $stmt = $pdo->prepare(
            'SELECT c.*, e.title AS event_title, e.slug AS event_slug, e.event_date, e.end_date, e.venue
             FROM certificate_deliveries c
             LEFT JOIN events e ON e.id = c.event_id
             WHERE c.verification_code = ? LIMIT 1'
        );
        $stmt->execute([$code]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Attestation introuvable ou code invalide.', 404);
        }
        $verifyUrl = apiPublicBaseUrl() . '/certificates/verify/' . rawurlencode($code);
        $pdfBytes = generateGdgCertificatePdf([
            'type' => (string)($row['recipient_type'] ?? 'volunteer'),
            'recipientName' => (string)$row['recipient_name'],
            'roleLabel' => (string)($row['role_label'] ?? ''),
            'eventTitle' => (string)($row['event_title'] ?? 'Événement GDG Lomé'),
            'eventDate' => (string)($row['event_date'] ?? ''),
            'eventEndDate' => (string)($row['end_date'] ?? ''),
            'eventVenue' => (string)($row['venue'] ?? 'Lomé, Togo'),
            'verificationCode' => $code,
            'verifyUrl' => $verifyUrl,
            'issuedAt' => (string)($row['sent_at'] ?? $row['created_at'] ?? date('Y-m-d')),
        ]);
        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="attestation-gdg-lome-' . preg_replace('/[^A-Za-z0-9_-]/', '', $code) . '.pdf"');
        header('Content-Length: ' . strlen($pdfBytes));
        header('Cache-Control: public, max-age=3600');
        echo $pdfBytes;
        exit;
    }

    if (preg_match('#^/certificates/verify/([A-Za-z0-9_-]+)$#', $path, $m)) {
        if ($method !== 'GET') {
            jsonError('Méthode non autorisée.', 405);
        }
        ensureCertificatesReady($pdo);
        $code = strtoupper(trim($m[1]));
        $stmt = $pdo->prepare(
            'SELECT c.*, e.title AS event_title, e.slug AS event_slug, e.event_date, e.end_date, e.venue
             FROM certificate_deliveries c
             LEFT JOIN events e ON e.id = c.event_id
             WHERE c.verification_code = ? LIMIT 1'
        );
        $stmt->execute([$code]);
        $row = $stmt->fetch();
        if (!$row) {
            http_response_code(404);
            echo json_encode([
                'ok' => false,
                'valid' => false,
                'error' => 'Attestation introuvable ou code invalide.',
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
        jsonSuccess([
            'valid' => true,
            'verificationCode' => (string)$row['verification_code'],
            'recipientName' => (string)$row['recipient_name'],
            'recipientType' => (string)$row['recipient_type'],
            'roleLabel' => (string)($row['role_label'] ?? ''),
            'eventId' => (string)$row['event_id'],
            'eventTitle' => (string)($row['event_title'] ?? 'Événement GDG Lomé'),
            'eventDate' => (string)($row['event_date'] ?? ''),
            'eventEndDate' => (string)($row['end_date'] ?? ''),
            'eventVenue' => (string)($row['venue'] ?? 'Lomé, Togo'),
            'issuedAt' => $row['sent_at'] ?? $row['created_at'],
            'triggerMode' => (string)($row['trigger_mode'] ?? 'manual'),
        ]);
    }

    if ($path === '/certificates/preview') {
        if ($method !== 'GET') {
            jsonError('Méthode non autorisée.', 405);
        }
        // Auth Bearer OU ?token= pour téléchargement/aperçu direct depuis l'admin
        $hdrToken = getBearerToken();
        if ($hdrToken !== null) {
            requireAuth($pdo);
        } else {
            $qToken = trim((string)($_GET['token'] ?? ''));
            if ($qToken === '' || verifyJwt($qToken) === null) {
                jsonError('Authentification admin requise.', 401);
            }
        }
        ensureCertificatesReady($pdo);

        $type = (($_GET['type'] ?? 'participant') === 'volunteer') ? 'volunteer' : 'participant';
        $eventId = trim((string)($_GET['eventId'] ?? ''));
        $event = null;
        if ($eventId !== '') {
            $evStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
            $evStmt->execute([$eventId, $eventId]);
            $event = $evStmt->fetch() ?: null;
        }
        if (!$event) {
            $event = $pdo->query('SELECT * FROM events ORDER BY event_date DESC LIMIT 1')->fetch() ?: [
                'id' => 'evt-preview',
                'slug' => 'devfest-lome-2026',
                'title' => 'DevFest Lomé 2026',
                'event_date' => '2026-11-14',
                'end_date' => '2026-11-15',
                'venue' => 'Hôtel Sarakawa, Lomé',
            ];
        }

        $recipientName = trim((string)($_GET['recipientName'] ?? ''));
        $roleLabel = trim((string)($_GET['role'] ?? ''));
        $recipientId = trim((string)($_GET['recipientId'] ?? ''));
        $verificationCode = trim((string)($_GET['code'] ?? ''));

        if ($recipientId !== '' && $recipientName === '') {
            $pool = $type === 'volunteer'
                ? certListEligibleVolunteers($pdo, $event)
                : certListEligibleParticipants($pdo, $event);
            foreach ($pool as $p) {
                if ((string)$p['recipientId'] === $recipientId || strtolower((string)$p['email']) === strtolower($recipientId)) {
                    $recipientName = (string)$p['fullName'];
                    if ($roleLabel === '') {
                        $roleLabel = (string)($p['roleLabel'] ?? '');
                    }
                    if ($verificationCode === '' && !empty($p['verificationCode'])) {
                        $verificationCode = (string)$p['verificationCode'];
                    }
                    break;
                }
            }
        }

        if ($recipientName === '') {
            $recipientName = $type === 'volunteer' ? 'Koffi Mensah' : 'Afiwa Mireille Lawson';
        }
        if ($type === 'volunteer' && $roleLabel === '') {
            $roleLabel = 'Accueil & Check-in · Pôle Logistique';
        }
        if ($verificationCode === '') {
            $verificationCode = certGenerateVerificationCode((string)($event['event_date'] ?? ''));
        }

        if ($type === 'participant' && !certEventParticipationEnabled($pdo, $event)) {
            jsonError(CERT_PARTICIPATION_DISABLED_MESSAGE, 400);
        }

        $sponsors = certFetchEventSponsors($pdo, $event);
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = (string)($_SERVER['HTTP_HOST'] ?? 'api.gdglome.org');
        $verifyUrl = $scheme . '://' . $host . '/certificates/verify/' . rawurlencode($verificationCode);

        $pdfBytes = generateGdgCertificatePdf([
            'type' => $type,
            'recipientName' => $recipientName,
            'roleLabel' => $type === 'volunteer' ? $roleLabel : '',
            'eventTitle' => (string)($event['title'] ?? 'DevFest Lomé'),
            'eventDate' => (string)($event['event_date'] ?? ''),
            'eventEndDate' => (string)($event['end_date'] ?? ''),
            'eventVenue' => (string)($event['venue'] ?? 'Lomé, Togo'),
            'verificationCode' => $verificationCode,
            'verifyUrl' => $verifyUrl,
            'sponsors' => $sponsors,
        ]);

        $slug = certSlugify((string)($event['slug'] ?? 'gdg-lome') . '-' . $recipientName);
        $disposition = !empty($_GET['download']) ? 'attachment' : 'inline';
        header('Content-Type: application/pdf');
        header('Content-Disposition: ' . $disposition . '; filename="Attestation-GDG-Lome-' . $slug . '.pdf"');
        header('Content-Length: ' . strlen($pdfBytes));
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo $pdfBytes;
        exit;
    }

    if ($path === '/admin/certificates/status') {
        if ($method !== 'GET') {
            jsonError('Méthode non autorisée.', 405);
        }
        requireAuth($pdo);
        ensureCertificatesReady($pdo);

        $events = $pdo->query(
            'SELECT * FROM events ORDER BY event_date DESC'
        )->fetchAll();

        $eventId = trim((string)($_GET['eventId'] ?? ''));
        $selected = null;
        if ($eventId !== '') {
            foreach ($events as $ev) {
                if ((string)$ev['id'] === $eventId || (string)$ev['slug'] === $eventId) {
                    $selected = $ev;
                    break;
                }
            }
        }
        if (!$selected && !empty($events)) {
            $selected = $events[0];
        }

        $participants = $selected ? certListEligibleParticipants($pdo, $selected) : [];
        $volunteers = $selected ? certListEligibleVolunteers($pdo, $selected) : [];
        $sponsors = $selected ? certFetchEventSponsors($pdo, $selected) : [];

        jsonSuccess([
            'autoCertificatesJ3' => isAutoCertificatesJ3Enabled($pdo),
            'event' => $selected ? [
                'id' => (string)$selected['id'],
                'slug' => (string)$selected['slug'],
                'title' => (string)$selected['title'],
                'eventDate' => (string)$selected['event_date'],
                'endDate' => $selected['end_date'] ? (string)$selected['end_date'] : null,
                'venue' => (string)$selected['venue'],
                'status' => (string)$selected['status'],
                'certificatesEnabled' => certEventParticipationEnabled($pdo, $selected),
            ] : null,
            'events' => array_map(static fn($ev) => [
                'id' => (string)$ev['id'],
                'slug' => (string)$ev['slug'],
                'title' => (string)$ev['title'],
                'eventDate' => (string)$ev['event_date'],
                'endDate' => $ev['end_date'] ? (string)$ev['end_date'] : null,
                'venue' => (string)$ev['venue'],
                'status' => (string)$ev['status'],
                'certificatesEnabled' => certEventParticipationEnabled($pdo, $ev),
            ], $events),
            'sponsorsCount' => count($sponsors),
            'sponsors' => $sponsors,
            'participants' => $participants,
            'volunteers' => $volunteers,
        ]);
    }

    if ($path === '/admin/certificates/settings') {
        if ($method !== 'PATCH' && $method !== 'PUT' && $method !== 'POST') {
            jsonError('Méthode non autorisée.', 405);
        }
        $u = requireAuth($pdo);
        if ($u['role'] !== 'super_admin' && empty($u['permissions']['manage_events']) && empty($u['permissions']['manage_volunteers']) && empty($u['permissions']['manage_automations'])) {
            jsonError('Permission insuffisante.', 403);
        }
        ensureCertificatesReady($pdo);
        $b = readJsonBody();
        $enabled = !empty($b['autoCertificatesJ3']) ? 1 : 0;
        $pdo->exec('INSERT IGNORE INTO site_settings (id) VALUES (1)');
        $stmt = $pdo->prepare('UPDATE site_settings SET auto_certificates_j3 = ? WHERE id = 1');
        $stmt->execute([$enabled]);
        auditLog($pdo, $u, 'certificates.settings.update', 'site_settings', '1', ['autoCertificatesJ3' => (bool)$enabled]);
        jsonSuccess(['autoCertificatesJ3' => (bool)$enabled]);
    }

    if ($path === '/admin/certificates/send') {
        if ($method !== 'POST') {
            jsonError('Méthode non autorisée.', 405);
        }
        $u = requireAuth($pdo);
        if ($u['role'] !== 'super_admin' && empty($u['permissions']['manage_events']) && empty($u['permissions']['manage_volunteers'])) {
            jsonError('Permission insuffisante pour envoyer les attestations.', 403);
        }
        ensureCertificatesReady($pdo);
        $b = readJsonBody();
        $eventId = trim((string)($b['eventId'] ?? ''));
        $type = (($b['type'] ?? 'participant') === 'volunteer') ? 'volunteer' : 'participant';
        $recipientIds = is_array($b['recipientIds'] ?? null) ? $b['recipientIds'] : [];
        $recipientEmails = is_array($b['recipientEmails'] ?? null) ? $b['recipientEmails'] : [];
        $force = !empty($b['force']);

        if ($eventId === '') {
            jsonError('eventId est requis.', 400);
        }
        $evStmt = $pdo->prepare('SELECT * FROM events WHERE id = ? OR slug = ? LIMIT 1');
        $evStmt->execute([$eventId, $eventId]);
        $event = $evStmt->fetch();
        if (!$event) {
            jsonError('Événement introuvable.', 404);
        }

        if ($type === 'participant' && !certEventParticipationEnabled($pdo, $event)) {
            jsonError(CERT_PARTICIPATION_DISABLED_MESSAGE, 400);
        }

        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = (string)($_SERVER['HTTP_HOST'] ?? 'api.gdglome.org');
        $baseUrl = $scheme . '://' . $host;

        $summary = certSendCertificatesForEvent(
            $pdo,
            $event,
            $type,
            $recipientIds,
            $recipientEmails,
            $force,
            'manual',
            $baseUrl
        );

        auditLog($pdo, $u, 'certificates.send', 'events', (string)$event['id'], [
            'type' => $type,
            'sent' => $summary['sent'],
            'skipped' => $summary['skipped'],
            'failed' => $summary['failed'],
        ]);

        jsonSuccess($summary);
    }

    // Emails post-événement en 3 temps (J+0, J+1, J+2) & suivi du feedback
    if (handlePostEventEmailRoutes($pdo, $method, $path)) {
        exit;
    }

    jsonError('Endpoint introuvable.', 404);
} catch (Throwable $e) {
    error_log('[gdg-lome-api] ' . $e->getMessage());
    jsonError('Erreur interne du serveur.', 500);
}
