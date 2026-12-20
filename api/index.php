<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/lib/response.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/ratelimit.php';
require_once __DIR__ . '/lib/notifier.php';
require_once __DIR__ . '/cron/run_reminders.php';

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

    // 2. Auth
    if ($method === 'POST' && $path === '/auth/login') {
        checkRateLimit($pdo, 'admin_login', 5, 900); // max 5 attempts per 15 min
        $body = readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            recordAttempt($pdo, 'admin_login');
            jsonError('Email et mot de passe requis.', 400);
        }

        // Check admins table first, then fallback to .env admin credentials
        $stmt = $pdo->prepare('SELECT id, email, password_hash, full_name, role FROM admins WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $admin = $stmt->fetch();

        $valid = false;
        $userData = null;

        if ($admin && password_verify($password, (string)$admin['password_hash'])) {
            $valid = true;
            $userData = [
                'sub' => (string)$admin['id'],
                'email' => (string)$admin['email'],
                'name' => (string)$admin['full_name'],
                'role' => (string)$admin['role'],
            ];
        } else {
            $envEmail = strtolower(envVal('ADMIN_EMAIL'));
            $envHash = envVal('ADMIN_PASSWORD_HASH');
            if ($envEmail !== '' && $envHash !== '' && hash_equals($envEmail, $email) && password_verify($password, $envHash)) {
                $valid = true;
                $userData = [
                    'sub' => 'env-admin',
                    'email' => $envEmail,
                    'name' => 'Admin GDG Lomé',
                    'role' => 'admin',
                ];
            }
        }

        if (!$valid || $userData === null) {
            recordAttempt($pdo, 'admin_login');
            jsonError('Identifiants invalides.', 401);
        }

        clearAttempts($pdo, 'admin_login');
        $token = issueJwt($userData);
        jsonSuccess(['token' => $token, 'user' => $userData]);
    }

    if ($method === 'GET' && $path === '/auth/me') {
        $claims = requireAdmin();
        jsonSuccess(['user' => $claims]);
    }

    // 3. Site Settings (Global Registration CTA toggle + URL + Label)
    if ($path === '/settings') {
        if ($method === 'GET') {
            $row = $pdo->query('SELECT * FROM site_settings WHERE id = 1')->fetch();
            if (!$row) {
                jsonSuccess([
                    'registrationUrl' => 'https://gdg.community.dev/gdg-lome/',
                    'registrationLabel' => "S'inscrire maintenant",
                    'registrationActive' => true,
                    'registrationClosedLabel' => 'Inscriptions bientôt ouvertes',
                ]);
            }
            jsonSuccess([
                'registrationUrl' => $row['registration_url'],
                'registrationLabel' => $row['registration_label'],
                'registrationActive' => (bool)$row['registration_active'],
                'registrationClosedLabel' => $row['registration_closed_label'],
            ]);
        }
        if ($method === 'PUT') {
            requireAdmin();
            $b = readJsonBody();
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
            jsonSuccess(['updated' => true]);
        }
    }

    // 4. Events CRUD
    if ($path === '/events') {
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
            $sql = 'SELECT * FROM events' . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY event_date ASC';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $rows = array_map('mapEventRow', $stmt->fetchAll());
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requireAdmin();
            $b = readJsonBody();
            $id = trim((string)($b['id'] ?? ('evt-' . bin2hex(random_bytes(5)))));
            $slug = trim((string)($b['slug'] ?? strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string)($b['title'] ?? $id)))));
            $stmt = $pdo->prepare(
                'INSERT INTO events (id, slug, title, subtitle, category, event_date, end_date, start_time, end_time, venue, address, format, description, themes_json, capacity, registered, image, featured, status, registration_url, registration_label, registration_active, whatsapp_message, price_label, program_json)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $id, $slug, (string)($b['title'] ?? ''), $b['subtitle'] ?? null,
                (string)($b['category'] ?? 'Meetup'), (string)($b['date'] ?? date('Y-m-d')), $b['endDate'] ?? null,
                (string)($b['startTime'] ?? '09:00'), (string)($b['endTime'] ?? '16:00'),
                (string)($b['venue'] ?? 'Lomé, Togo'), $b['address'] ?? null,
                (string)($b['format'] ?? 'Présentiel'), (string)($b['description'] ?? ''),
                json_encode($b['themes'] ?? []), $b['capacity'] ?? null, (int)($b['registered'] ?? 0),
                (string)($b['image'] ?? '/images/gallery/devfest-2026-01.webp'),
                !empty($b['featured']) ? 1 : 0, (string)($b['status'] ?? 'upcoming'),
                $b['registrationUrl'] ?? null, $b['registrationLabel'] ?? null,
                isset($b['registrationActive']) ? ($b['registrationActive'] ? 1 : 0) : 1,
                $b['whatsappMessage'] ?? null, $b['priceLabel'] ?? null,
                json_encode($b['program'] ?? []),
            ]);
            jsonSuccess(['id' => $id, 'slug' => $slug], 201);
        }
    }

    if (preg_match('#^/events/([^/]+)$#', $path, $m)) {
        $key = urldecode($m[1]);
        if ($method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM events WHERE slug = ? OR id = ? LIMIT 1');
            $stmt->execute([$key, $key]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Événement introuvable.', 404);
            jsonSuccess(mapEventRow($row));
        }
        if ($method === 'PUT') {
            requireAdmin();
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'UPDATE events SET title=?, subtitle=?, category=?, event_date=?, start_time=?, end_time=?, venue=?, format=?, description=?, themes_json=?, image=?, featured=?, status=?, registration_url=?, registration_label=?, registration_active=?, price_label=? WHERE id=? OR slug=?'
            );
            $stmt->execute([
                (string)($b['title'] ?? ''), $b['subtitle'] ?? null, (string)($b['category'] ?? 'Meetup'),
                (string)($b['date'] ?? date('Y-m-d')), (string)($b['startTime'] ?? '09:00'), (string)($b['endTime'] ?? '16:00'),
                (string)($b['venue'] ?? ''), (string)($b['format'] ?? 'Présentiel'), (string)($b['description'] ?? ''),
                json_encode($b['themes'] ?? []), (string)($b['image'] ?? ''),
                !empty($b['featured']) ? 1 : 0, (string)($b['status'] ?? 'upcoming'),
                $b['registrationUrl'] ?? null, $b['registrationLabel'] ?? null,
                isset($b['registrationActive']) ? ($b['registrationActive'] ? 1 : 0) : 1,
                $b['priceLabel'] ?? null, $key, $key,
            ]);
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            requireAdmin();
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
            requireAdmin();
            $b = readJsonBody();
            $id = trim((string)($b['id'] ?? ('gd-' . bin2hex(random_bytes(4)))));
            $stmt = $pdo->prepare(
                'INSERT INTO goodies (id, name, category, description, price, price_label, status, sizes_json, image, edition)
                 VALUES (?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $id, (string)($b['name'] ?? ''), (string)($b['category'] ?? 'Textile'),
                (string)($b['description'] ?? ''), $b['price'] ?? null,
                (string)($b['priceLabel'] ?? 'Sur demande'), (string)($b['status'] ?? 'Disponible'),
                json_encode($b['sizes'] ?? []), (string)($b['image'] ?? ''), $b['edition'] ?? null,
            ]);
            jsonSuccess(['id' => $id], 201);
        }
    }

    if (preg_match('#^/goodies/([^/]+)$#', $path, $m)) {
        $id = urldecode($m[1]);
        if ($method === 'PUT') {
            requireAdmin();
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'UPDATE goodies SET name=?, category=?, description=?, price=?, price_label=?, status=?, sizes_json=?, image=?, edition=? WHERE id=?'
            );
            $stmt->execute([
                (string)($b['name'] ?? ''), (string)($b['category'] ?? 'Textile'),
                (string)($b['description'] ?? ''), $b['price'] ?? null,
                (string)($b['priceLabel'] ?? ''), (string)($b['status'] ?? 'Disponible'),
                json_encode($b['sizes'] ?? []), (string)($b['image'] ?? ''), $b['edition'] ?? null, $id,
            ]);
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            requireAdmin();
            $stmt = $pdo->prepare('DELETE FROM goodies WHERE id = ?');
            $stmt->execute([$id]);
            jsonSuccess(['deleted' => true]);
        }
    }

    // 6. Volunteers CRUD
    if ($path === '/volunteers') {
        if ($method === 'GET') {
            $rows = array_map('mapVolunteerRow', $pdo->query('SELECT * FROM volunteers ORDER BY is_example ASC, name ASC')->fetchAll());
            if (!empty($_GET['cellule'])) {
                $cel = (string)$_GET['cellule'];
                $rows = array_values(array_filter($rows, fn($v) => $v['cellule'] === $cel));
            }
            if (!empty($_GET['edition'])) {
                $ed = (string)$_GET['edition'];
                $rows = array_values(array_filter($rows, fn($v) => in_array($ed, $v['editions'], true)));
            }
            jsonSuccess($rows);
        }
        if ($method === 'POST') {
            requireAdmin();
            $b = readJsonBody();
            $id = trim((string)($b['id'] ?? ('vol-' . bin2hex(random_bytes(4)))));
            $slug = trim((string)($b['slug'] ?? strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string)($b['name'] ?? $id)))));
            $stmt = $pdo->prepare(
                'INSERT INTO volunteers (id, slug, name, role, badge, is_example, photo, cellule, editions_json, bio, contribution, missions_json, socials_json)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $id, $slug, (string)($b['name'] ?? ''), (string)($b['role'] ?? ''),
                (string)($b['badge'] ?? 'Bénévole'), !empty($b['isExample']) ? 1 : 0,
                (string)($b['photo'] ?? ''), (string)($b['cellule'] ?? 'Organisation'),
                json_encode($b['editions'] ?? []), (string)($b['bio'] ?? ''),
                (string)($b['contribution'] ?? ''), json_encode($b['missions'] ?? []),
                json_encode($b['socials'] ?? new stdClass()),
            ]);
            jsonSuccess(['id' => $id, 'slug' => $slug], 201);
        }
    }

    if (preg_match('#^/volunteers/([^/]+)$#', $path, $m)) {
        $key = urldecode($m[1]);
        if ($method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM volunteers WHERE slug = ? OR id = ? LIMIT 1');
            $stmt->execute([$key, $key]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Bénévole introuvable.', 404);
            jsonSuccess(mapVolunteerRow($row));
        }
        if ($method === 'PUT') {
            requireAdmin();
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'UPDATE volunteers SET name=?, role=?, badge=?, photo=?, cellule=?, editions_json=?, bio=?, contribution=?, missions_json=?, socials_json=? WHERE id=? OR slug=?'
            );
            $stmt->execute([
                (string)($b['name'] ?? ''), (string)($b['role'] ?? ''), (string)($b['badge'] ?? 'Bénévole'),
                (string)($b['photo'] ?? ''), (string)($b['cellule'] ?? 'Organisation'),
                json_encode($b['editions'] ?? []), (string)($b['bio'] ?? ''),
                (string)($b['contribution'] ?? ''), json_encode($b['missions'] ?? []),
                json_encode($b['socials'] ?? new stdClass()), $key, $key,
            ]);
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            requireAdmin();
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
            requireAdmin();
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
            requireAdmin();
            $rows = $pdo->query('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 200')->fetchAll();
            jsonSuccess($rows);
        }
    }

    // 9. Automations & Alerts CRUD + Logs + Manual Reminder Trigger
    if ($path === '/automations') {
        requireAdmin();
        if ($method === 'GET') {
            jsonSuccess($pdo->query('SELECT * FROM automation_rules ORDER BY id ASC')->fetchAll());
        }
        if ($method === 'POST') {
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'INSERT INTO automation_rules (name, trigger_type, enabled, days_before, channel, target, template_subject, template_body)
                 VALUES (?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                (string)($b['name'] ?? 'Nouvelle règle'),
                (string)($b['trigger_type'] ?? 'event_j_minus'),
                !empty($b['enabled']) ? 1 : 0,
                isset($b['days_before']) && $b['days_before'] !== '' ? (int)$b['days_before'] : null,
                (string)($b['channel'] ?? 'email'),
                (string)($b['target'] ?? 'info@gdglome.org'),
                (string)($b['template_subject'] ?? ''),
                (string)($b['template_body'] ?? ''),
            ]);
            jsonSuccess(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }

    if (preg_match('#^/automations/(\d+)$#', $path, $m)) {
        requireAdmin();
        $ruleId = (int)$m[1];
        if ($method === 'PUT') {
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'UPDATE automation_rules SET name=?, enabled=?, days_before=?, channel=?, target=?, template_subject=?, template_body=? WHERE id=?'
            );
            $stmt->execute([
                (string)($b['name'] ?? ''),
                !empty($b['enabled']) ? 1 : 0,
                isset($b['days_before']) && $b['days_before'] !== '' ? (int)$b['days_before'] : null,
                (string)($b['channel'] ?? 'email'),
                (string)($b['target'] ?? ''),
                (string)($b['template_subject'] ?? ''),
                (string)($b['template_body'] ?? ''),
                $ruleId,
            ]);
            jsonSuccess(['updated' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = $pdo->prepare('DELETE FROM automation_rules WHERE id = ?');
            $stmt->execute([$ruleId]);
            jsonSuccess(['deleted' => true]);
        }
    }

    if ($method === 'GET' && $path === '/automations/logs') {
        requireAdmin();
        $rows = $pdo->query('SELECT * FROM automation_logs ORDER BY sent_at DESC LIMIT 100')->fetchAll();
        jsonSuccess($rows);
    }

    if ($method === 'POST' && $path === '/automations/run-reminders') {
        $cronKey = envVal('CRON_KEY');
        $provided = (string)($_GET['cron_key'] ?? '');
        if ($provided !== '' && $cronKey !== '' && hash_equals($cronKey, $provided)) {
            jsonSuccess(['fired' => runEventReminders($pdo)]);
        }
        requireAdmin();
        jsonSuccess(['fired' => runEventReminders($pdo)]);
    }

    // 10. Authenticated Secure Image Upload
    if ($method === 'POST' && $path === '/upload') {
        requireAdmin();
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
        $filename = date('YmdHis') . '-' . bin2hex(random_bytes(8)) . '.' . $ext;
        $dest = $dir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            jsonError('Impossible de sauvegarder le fichier.', 500);
        }
        $baseUrl = rtrim(envVal('BASE_URL', ''), '/');
        $publicUrl = ($baseUrl ? $baseUrl : '') . '/' . trim(envVal('UPLOAD_DIR', 'uploads'), '/') . '/' . $filename;
        jsonSuccess(['url' => $publicUrl, 'filename' => $filename], 201);
    }

    jsonError('Endpoint introuvable.', 404);
} catch (Throwable $e) {
    error_log('GDG API Error: ' . $e->getMessage());
    jsonError('Erreur interne du serveur.', 500);
}

function mapEventRow(array $r): array {
    return [
        'id' => $r['id'],
        'slug' => $r['slug'],
        'title' => $r['title'],
        'subtitle' => $r['subtitle'],
        'category' => $r['category'],
        'date' => $r['event_date'],
        'endDate' => $r['end_date'],
        'startTime' => $r['start_time'],
        'endTime' => $r['end_time'],
        'venue' => $r['venue'],
        'address' => $r['address'],
        'format' => $r['format'],
        'description' => $r['description'],
        'themes' => json_decode((string)($r['themes_json'] ?? '[]'), true) ?: [],
        'capacity' => $r['capacity'] !== null ? (int)$r['capacity'] : null,
        'registered' => (int)$r['registered'],
        'image' => $r['image'],
        'featured' => (bool)$r['featured'],
        'status' => $r['status'],
        'registrationUrl' => $r['registration_url'],
        'registrationLabel' => $r['registration_label'],
        'registrationActive' => (bool)$r['registration_active'],
        'whatsappMessage' => $r['whatsapp_message'],
        'priceLabel' => $r['price_label'],
        'program' => json_decode((string)($r['program_json'] ?? '[]'), true) ?: [],
    ];
}

function mapGoodieRow(array $r): array {
    return [
        'id' => $r['id'],
        'name' => $r['name'],
        'category' => $r['category'],
        'description' => $r['description'],
        'price' => $r['price'] !== null ? (int)$r['price'] : null,
        'priceLabel' => $r['price_label'],
        'status' => $r['status'],
        'sizes' => json_decode((string)($r['sizes_json'] ?? '[]'), true) ?: [],
        'image' => $r['image'],
        'edition' => $r['edition'],
    ];
}

function mapVolunteerRow(array $r): array {
    return [
        'id' => $r['id'],
        'slug' => $r['slug'],
        'name' => $r['name'],
        'role' => $r['role'],
        'badge' => $r['badge'],
        'isExample' => (bool)$r['is_example'],
        'photo' => $r['photo'],
        'cellule' => $r['cellule'],
        'editions' => json_decode((string)($r['editions_json'] ?? '[]'), true) ?: [],
        'bio' => $r['bio'],
        'contribution' => $r['contribution'],
        'missions' => json_decode((string)($r['missions_json'] ?? '[]'), true) ?: [],
        'socials' => json_decode((string)($r['socials_json'] ?? '{}'), true) ?: [],
    ];
}

function mapArchiveRow(array $r): array {
    return [
        'year' => (int)$r['year'],
        'title' => $r['title'],
        'theme' => $r['theme'],
        'dates' => $r['dates'],
        'venues' => json_decode((string)($r['venues_json'] ?? '[]'), true) ?: [],
        'summary' => $r['summary'],
        'attendees' => $r['attendees'],
        'sessionsCount' => (int)$r['sessions_count'],
        'speakersCount' => (int)$r['speakers_count'],
        'coverImage' => $r['cover_image'],
        'highlights' => json_decode((string)($r['highlights_json'] ?? '[]'), true) ?: [],
        'days' => json_decode((string)($r['days_json'] ?? '[]'), true) ?: [],
        'speakers' => json_decode((string)($r['speakers_json'] ?? '[]'), true) ?: [],
        'gallery' => json_decode((string)($r['gallery_json'] ?? '[]'), true) ?: [],
        'sponsors' => json_decode((string)($r['sponsors_json'] ?? '[]'), true) ?: [],
    ];
}
