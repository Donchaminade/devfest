<?php
declare(strict_types=1);

/**
 * Tableau d'impact public GDG Lomé (page /impact) : chiffres clés par année / édition
 * (membres, événements, participants, speakers, bénévoles), éditables depuis la console d'administration.
 * Table impact_metrics créée par migration douce idempotente ; valeurs par défaut insérées
 * uniquement si la table est vide (les lignes existantes ou modifiées ne sont jamais écrasées).
 */

function ensureImpactSchema(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $existedBefore = impactTableExists($pdo);
    try {
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS impact_metrics (
                id INT AUTO_INCREMENT PRIMARY KEY,
                year INT NOT NULL,
                label VARCHAR(120) NOT NULL DEFAULT '',
                members_count INT UNSIGNED NOT NULL DEFAULT 0,
                events_count INT UNSIGNED NOT NULL DEFAULT 0,
                attendees_count INT UNSIGNED NOT NULL DEFAULT 0,
                speakers_count INT UNSIGNED NOT NULL DEFAULT 0,
                volunteers_count INT UNSIGNED NOT NULL DEFAULT 0,
                highlight VARCHAR(255) NULL,
                is_published TINYINT(1) NOT NULL DEFAULT 1,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY uq_impact_metrics_year (year)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
    } catch (Throwable $e) {
        // Table deja presente ou creation restreinte par l hebergeur.
        return;
    }
    // Valeurs par défaut uniquement à la création initiale de la table : si un administrateur supprime
    // ensuite toutes les éditions, elles ne sont pas recréées.
    if ($existedBefore === false) {
        seedImpactDefaultsIfEmpty($pdo);
    }
}

/** true si la table existe, false sinon, null si impossible à déterminer (on ne réinsère alors rien). */
function impactTableExists(PDO $pdo): ?bool {
    try {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?');
        $stmt->execute(['impact_metrics']);
        return (int)$stmt->fetchColumn() > 0;
    } catch (Throwable $e) {
        return null;
    }
}

/**
 * Éditions GDG Lomé par défaut (valeurs indicatives, librement modifiables depuis l'admin).
 * [année, libellé, membres, événements, participants, speakers, bénévoles, temps fort]
 */
function impactDefaultRows(): array {
    return [
        [2022, 'Saison 2022', 1100, 9, 850, 16, 22, 'Retour des rencontres mensuelles en présentiel et des Study Jams Android.'],
        [2023, 'DevFest Lomé 2023', 1500, 12, 1200, 21, 30, 'DevFest Lomé 2023 : 400+ participants sur une journée de conférences et d\'ateliers.'],
        [2024, 'Saison 2024', 1900, 15, 1700, 26, 36, 'Lancement des sessions Build with AI et des ateliers pratiques Gemini.'],
        [2025, 'Saison 2025', 2200, 18, 2300, 32, 42, 'Programme Women Techmakers renforcé et partenariats avec les universités de Lomé.'],
        [2026, 'Saison 2026', 2500, 21, 2900, 38, 50, 'DevFest Lomé 2026 et sessions I/O Extended réunissant la communauté tech togolaise.'],
    ];
}

function seedImpactDefaultsIfEmpty(PDO $pdo): void {
    try {
        if ((int)$pdo->query('SELECT COUNT(*) FROM impact_metrics')->fetchColumn() > 0) return;
        $stmt = $pdo->prepare(
            'INSERT IGNORE INTO impact_metrics (year, label, members_count, events_count, attendees_count, speakers_count, volunteers_count, highlight, is_published)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
        );
        foreach (impactDefaultRows() as $row) {
            $stmt->execute($row);
        }
    } catch (Throwable $e) {
        // Insertion restreinte : le tableau reste vide, l'admin peut ajouter les éditions.
    }
}

function impactCut(string $value, int $max): string {
    $value = trim($value);
    if (function_exists('mb_substr')) return mb_substr($value, 0, $max, 'UTF-8');
    return substr($value, 0, $max);
}

function impactRow(array $r): array {
    return [
        'id' => (int)$r['id'],
        'year' => (int)$r['year'],
        'label' => (string)$r['label'],
        'membersCount' => (int)$r['members_count'],
        'eventsCount' => (int)$r['events_count'],
        'attendeesCount' => (int)$r['attendees_count'],
        'speakersCount' => (int)$r['speakers_count'],
        'volunteersCount' => (int)$r['volunteers_count'],
        'highlight' => $r['highlight'] !== null ? (string)$r['highlight'] : '',
        'isPublished' => (bool)(int)$r['is_published'],
        'updatedAt' => (string)($r['updated_at'] ?? ''),
    ];
}

function impactList(PDO $pdo, bool $publishedOnly): array {
    ensureImpactSchema($pdo);
    $sql = 'SELECT * FROM impact_metrics' . ($publishedOnly ? ' WHERE is_published = 1' : '') . ' ORDER BY year ASC, id ASC';
    return array_map('impactRow', $pdo->query($sql)->fetchAll());
}

function impactGrowthPct(int $current, int $previous): ?float {
    if ($previous <= 0) return null;
    return round((($current - $previous) / $previous) * 100, 1);
}

/**
 * Totaux et évolutions calculés sur les éditions publiées (triées par année croissante).
 * - Membres : taille de la communauté lors de la dernière édition publiée.
 * - Événements, participants, speakers, bénévoles : cumul sur toutes les éditions publiées.
 * - Évolutions : dernière édition publiée par rapport à la précédente.
 */
function impactSummary(array $editions): array {
    $n = count($editions);
    $totals = ['events' => 0, 'attendees' => 0, 'speakers' => 0, 'volunteers' => 0];
    foreach ($editions as $e) {
        $totals['events'] += (int)$e['eventsCount'];
        $totals['attendees'] += (int)$e['attendeesCount'];
        $totals['speakers'] += (int)$e['speakersCount'];
        $totals['volunteers'] += (int)$e['volunteersCount'];
    }
    $latest = $n > 0 ? $editions[$n - 1] : null;
    $previous = $n > 1 ? $editions[$n - 2] : null;
    $growth = function (string $key) use ($latest, $previous): ?float {
        if (!$latest || !$previous) return null;
        return impactGrowthPct((int)$latest[$key], (int)$previous[$key]);
    };
    return [
        'editionsCount' => $n,
        'firstYear' => $n > 0 ? (int)$editions[0]['year'] : null,
        'latestYear' => $latest ? (int)$latest['year'] : null,
        'previousYear' => $previous ? (int)$previous['year'] : null,
        'members' => $latest ? (int)$latest['membersCount'] : 0,
        'events' => $totals['events'],
        'attendees' => $totals['attendees'],
        'speakers' => $totals['speakers'],
        'volunteers' => $totals['volunteers'],
        'attendeesGrowthPct' => $growth('attendeesCount'),
        'eventsGrowthPct' => $growth('eventsCount'),
        'membersGrowthPct' => $growth('membersCount'),
        'speakersGrowthPct' => $growth('speakersCount'),
        'volunteersGrowthPct' => $growth('volunteersCount'),
    ];
}

/** Évolution d'une année sur l'autre, édition par édition (pour le détail public). */
function impactWithDeltas(array $editions): array {
    $out = [];
    $prev = null;
    foreach ($editions as $e) {
        $e['attendeesGrowthPct'] = $prev ? impactGrowthPct((int)$e['attendeesCount'], (int)$prev['attendeesCount']) : null;
        $e['eventsGrowthPct'] = $prev ? impactGrowthPct((int)$e['eventsCount'], (int)$prev['eventsCount']) : null;
        $e['membersGrowthPct'] = $prev ? impactGrowthPct((int)$e['membersCount'], (int)$prev['membersCount']) : null;
        $out[] = $e;
        $prev = $e;
    }
    return $out;
}

function impactPublicPayload(PDO $pdo): array {
    $editions = impactList($pdo, true);
    return [
        'editions' => impactWithDeltas($editions),
        'summary' => impactSummary($editions),
    ];
}

function impactAdminPayload(PDO $pdo): array {
    $all = impactList($pdo, false);
    $published = array_values(array_filter($all, fn($e) => $e['isPublished']));
    return [
        'editions' => $all,
        'summary' => impactSummary($published),
        'publishedCount' => count($published),
        'draftCount' => count($all) - count($published),
    ];
}

/**
 * Droit d'écriture : Admin Principal, « Gérer les paramètres », gestion des archives
 * ou des événements (permissions utilisées par la section Éditions de la console).
 */
function requireImpactEditor(PDO $pdo): array {
    $user = requireAdminUser($pdo);
    if ($user['role'] === 'super_admin') return $user;
    $perms = is_array($user['permissions'] ?? null) ? $user['permissions'] : [];
    foreach (['manage_settings', 'manage_archives', 'manage_events'] as $p) {
        if (!empty($perms[$p])) return $user;
    }
    jsonError('Accès refusé : permission « Gérer les paramètres » ou gestion des éditions requise.', 403);
}

function impactReadBool($value, bool $default): bool {
    if ($value === null) return $default;
    if (is_bool($value)) return $value;
    if (is_int($value) || is_float($value)) return (int)$value !== 0;
    $s = strtolower(trim((string)$value));
    if (in_array($s, ['1', 'true', 'yes', 'oui', 'on', 'published', 'publie', 'publié'], true)) return true;
    if (in_array($s, ['0', 'false', 'no', 'non', 'off', 'draft', 'brouillon', ''], true)) return false;
    return $default;
}

function impactReadCount(array $b, array $keys, ?int $default, string $label): ?int {
    foreach ($keys as $k) {
        if (!array_key_exists($k, $b)) continue;
        $v = $b[$k];
        if ($v === null || $v === '') return 0;
        if (is_bool($v) || is_array($v)) jsonError('Valeur invalide pour « ' . $label . ' ».', 422);
        $s = str_replace([' ', "\u{00A0}", "\u{202F}"], '', (string)$v);
        if (!preg_match('/^\d+$/', $s)) jsonError('« ' . $label . ' » doit être un nombre entier positif.', 422);
        $n = (int)$s;
        if ($n > 100000000) jsonError('« ' . $label . ' » est trop grand.', 422);
        return $n;
    }
    return $default;
}

function impactReadYear(array $b): ?int {
    if (!array_key_exists('year', $b) || $b['year'] === null || $b['year'] === '') return null;
    $s = trim((string)$b['year']);
    if (!preg_match('/^\d{4}$/', $s)) jsonError('Année invalide (format attendu : 2026).', 422);
    $y = (int)$s;
    if ($y < 2000 || $y > 2100) jsonError('Année invalide (entre 2000 et 2100).', 422);
    return $y;
}

/**
 * Normalise les champs d'une édition. $existing = ligne actuelle (mise à jour partielle) ou null (création).
 */
function impactNormalizeInput(array $b, ?array $existing): array {
    $year = impactReadYear($b);
    if ($year === null) {
        if ($existing === null) jsonError('L\'année de l\'édition est requise.', 422);
        $year = (int)$existing['year'];
    }
    $label = array_key_exists('label', $b)
        ? impactCut(strip_tags((string)($b['label'] ?? '')), 120)
        : (string)($existing['label'] ?? '');
    if ($label === '') $label = 'Saison ' . $year;
    $highlight = array_key_exists('highlight', $b)
        ? impactCut(strip_tags((string)($b['highlight'] ?? '')), 255)
        : (string)($existing['highlight'] ?? '');
    $publishedRaw = array_key_exists('isPublished', $b) ? $b['isPublished'] : ($b['is_published'] ?? null);
    $published = array_key_exists('isPublished', $b) || array_key_exists('is_published', $b)
        ? impactReadBool($publishedRaw, true)
        : ($existing !== null ? (bool)(int)$existing['is_published'] : true);
    return [
        'year' => $year,
        'label' => $label,
        'members_count' => impactReadCount($b, ['membersCount', 'members_count'], $existing !== null ? (int)$existing['members_count'] : 0, 'Membres'),
        'events_count' => impactReadCount($b, ['eventsCount', 'events_count'], $existing !== null ? (int)$existing['events_count'] : 0, 'Événements'),
        'attendees_count' => impactReadCount($b, ['attendeesCount', 'attendees_count'], $existing !== null ? (int)$existing['attendees_count'] : 0, 'Participants'),
        'speakers_count' => impactReadCount($b, ['speakersCount', 'speakers_count'], $existing !== null ? (int)$existing['speakers_count'] : 0, 'Speakers'),
        'volunteers_count' => impactReadCount($b, ['volunteersCount', 'volunteers_count'], $existing !== null ? (int)$existing['volunteers_count'] : 0, 'Bénévoles'),
        'highlight' => $highlight !== '' ? $highlight : null,
        'is_published' => $published ? 1 : 0,
    ];
}

function impactFindById(PDO $pdo, int $id): ?array {
    $stmt = $pdo->prepare('SELECT * FROM impact_metrics WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

function impactFindByYear(PDO $pdo, int $year): ?array {
    $stmt = $pdo->prepare('SELECT * FROM impact_metrics WHERE year = ?');
    $stmt->execute([$year]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

function impactWrite(PDO $pdo, int $id, array $v): void {
    $stmt = $pdo->prepare(
        'UPDATE impact_metrics SET year = ?, label = ?, members_count = ?, events_count = ?, attendees_count = ?, speakers_count = ?, volunteers_count = ?, highlight = ?, is_published = ? WHERE id = ?'
    );
    $stmt->execute([$v['year'], $v['label'], $v['members_count'], $v['events_count'], $v['attendees_count'], $v['speakers_count'], $v['volunteers_count'], $v['highlight'], $v['is_published'], $id]);
}

/** POST /admin/impact : crée une édition, ou met à jour celle de la même année (upsert). */
function impactUpsertEndpoint(PDO $pdo): never {
    $admin = requireImpactEditor($pdo);
    ensureImpactSchema($pdo);
    $b = readJsonBody();
    $year = impactReadYear($b);
    if ($year === null) jsonError('L\'année de l\'édition est requise.', 422);
    $existing = impactFindByYear($pdo, $year);
    $v = impactNormalizeInput($b, $existing);
    if ($existing !== null) {
        impactWrite($pdo, (int)$existing['id'], $v);
        $id = (int)$existing['id'];
        auditLog($pdo, $admin, 'update', 'impact', 'Impact communautaire ' . $year . ' mis à jour', ['resource_type' => 'impact_metrics', 'resource_id' => (string)$id]);
        jsonSuccess(['created' => false, 'edition' => impactRow(impactFindById($pdo, $id) ?? [])] + impactAdminPayload($pdo));
    }
    $stmt = $pdo->prepare(
        'INSERT INTO impact_metrics (year, label, members_count, events_count, attendees_count, speakers_count, volunteers_count, highlight, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$v['year'], $v['label'], $v['members_count'], $v['events_count'], $v['attendees_count'], $v['speakers_count'], $v['volunteers_count'], $v['highlight'], $v['is_published']]);
    $id = (int)$pdo->lastInsertId();
    auditLog($pdo, $admin, 'create', 'impact', 'Impact communautaire ' . $year . ' ajouté', ['resource_type' => 'impact_metrics', 'resource_id' => (string)$id]);
    jsonSuccess(['created' => true, 'edition' => impactRow(impactFindById($pdo, $id) ?? [])] + impactAdminPayload($pdo), 201);
}

/** PUT/PATCH /admin/impact/{id} : met à jour une édition (mise à jour partielle acceptée). */
function impactUpdateEndpoint(PDO $pdo, int $id): never {
    $admin = requireImpactEditor($pdo);
    ensureImpactSchema($pdo);
    $existing = impactFindById($pdo, $id);
    if ($existing === null) jsonError('Édition introuvable.', 404);
    $b = readJsonBody();
    $v = impactNormalizeInput($b, $existing);
    if ($v['year'] !== (int)$existing['year']) {
        $clash = impactFindByYear($pdo, $v['year']);
        if ($clash !== null && (int)$clash['id'] !== $id) {
            jsonError('Une édition ' . $v['year'] . ' existe déjà.', 409);
        }
    }
    impactWrite($pdo, $id, $v);
    auditLog($pdo, $admin, 'update', 'impact', 'Impact communautaire ' . $v['year'] . ' mis à jour', ['resource_type' => 'impact_metrics', 'resource_id' => (string)$id]);
    jsonSuccess(['edition' => impactRow(impactFindById($pdo, $id) ?? [])] + impactAdminPayload($pdo));
}

function impactDeleteEndpoint(PDO $pdo, int $id): never {
    $admin = requireImpactEditor($pdo);
    if ($admin['role'] !== 'super_admin' && empty($admin['permissions']['can_delete'])) {
        jsonError('Accès refusé : permission « Supprimer » requise pour supprimer une édition.', 403);
    }
    ensureImpactSchema($pdo);
    $existing = impactFindById($pdo, $id);
    if ($existing === null) jsonError('Édition introuvable.', 404);
    $pdo->prepare('DELETE FROM impact_metrics WHERE id = ?')->execute([$id]);
    auditLog($pdo, $admin, 'delete', 'impact', 'Impact communautaire ' . (int)$existing['year'] . ' supprimé', ['resource_type' => 'impact_metrics', 'resource_id' => (string)$id]);
    jsonSuccess(['deleted' => true, 'id' => $id] + impactAdminPayload($pdo));
}
