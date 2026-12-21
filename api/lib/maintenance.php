<?php
declare(strict_types=1);

/**
 * Mode maintenance GDG Lomé : le site public affiche la page « On peaufine, reviens vite »
 * pendant que la console d'administration et l'API restent pleinement utilisables.
 * Réglages stockés dans site_settings (colonnes ajoutées par migration douce idempotente).
 */

function ensureMaintenanceColumns(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $alters = [
        ['site_settings', 'maintenance_mode', 'TINYINT(1) NOT NULL DEFAULT 0'],
        ['site_settings', 'maintenance_title', 'VARCHAR(200) DEFAULT NULL'],
        ['site_settings', 'maintenance_message', 'TEXT DEFAULT NULL'],
        ['site_settings', 'maintenance_eta', 'VARCHAR(120) DEFAULT NULL'],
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

function defaultMaintenanceTitle(): string {
    return 'On peaufine, reviens vite';
}

function defaultMaintenanceMessage(): string {
    return 'Nous préparons des améliorations sur la plateforme GDG Lomé. Tout revient très bientôt — merci pour ta patience !';
}

/** Réglages du mode maintenance (valeurs par défaut si vide ou si la migration n'a pas pu s'appliquer). */
function maintenanceFromDb(PDO $pdo): array {
    $defaults = [
        'maintenanceMode' => false,
        'maintenanceTitle' => defaultMaintenanceTitle(),
        'maintenanceMessage' => defaultMaintenanceMessage(),
        'maintenanceEta' => '',
    ];
    try {
        ensureMaintenanceColumns($pdo);
        $row = $pdo->query('SELECT maintenance_mode, maintenance_title, maintenance_message, maintenance_eta FROM site_settings WHERE id = 1')->fetch();
    } catch (Throwable $e) {
        return $defaults;
    }
    if (!is_array($row)) return $defaults;
    $title = trim((string)($row['maintenance_title'] ?? ''));
    $message = trim((string)($row['maintenance_message'] ?? ''));
    return [
        'maintenanceMode' => (bool)(int)($row['maintenance_mode'] ?? 0),
        'maintenanceTitle' => $title !== '' ? $title : defaultMaintenanceTitle(),
        'maintenanceMessage' => $message !== '' ? $message : defaultMaintenanceMessage(),
        'maintenanceEta' => trim((string)($row['maintenance_eta'] ?? '')),
    ];
}

function maintenanceHasAnyKey(array $b): bool {
    foreach (['maintenanceMode', 'maintenanceTitle', 'maintenanceMessage', 'maintenanceEta'] as $k) {
        if (array_key_exists($k, $b)) return true;
    }
    return false;
}

function maintenanceCut(string $value, int $max): string {
    $value = trim($value);
    if (function_exists('mb_substr')) return mb_substr($value, 0, $max, 'UTF-8');
    return substr($value, 0, $max);
}

/**
 * Met à jour uniquement les champs de maintenance fournis (mise à jour partielle),
 * sans toucher aux réglages d'inscription, de boutique, de sponsoring ou aux pages légales.
 * Un titre ou un message vide rétablit le texte GDG Lomé par défaut.
 */
function saveMaintenanceSettings(PDO $pdo, array $b): void {
    ensureMaintenanceColumns($pdo);
    $pdo->exec('INSERT IGNORE INTO site_settings (id) VALUES (1)');
    $sets = [];
    $params = [];
    if (array_key_exists('maintenanceMode', $b)) {
        $v = $b['maintenanceMode'];
        $on = $v === true || $v === 1 || $v === '1' || $v === 'true' || $v === 'on';
        $sets[] = 'maintenance_mode = ?';
        $params[] = $on ? 1 : 0;
    }
    if (array_key_exists('maintenanceTitle', $b)) {
        $t = maintenanceCut((string)($b['maintenanceTitle'] ?? ''), 200);
        $sets[] = 'maintenance_title = ?';
        $params[] = $t !== '' ? $t : null;
    }
    if (array_key_exists('maintenanceMessage', $b)) {
        $m = maintenanceCut((string)($b['maintenanceMessage'] ?? ''), 2000);
        $sets[] = 'maintenance_message = ?';
        $params[] = $m !== '' ? $m : null;
    }
    if (array_key_exists('maintenanceEta', $b)) {
        $e = maintenanceCut((string)($b['maintenanceEta'] ?? ''), 120);
        $sets[] = 'maintenance_eta = ?';
        $params[] = $e !== '' ? $e : null;
    }
    if (!$sets) return;
    $stmt = $pdo->prepare('UPDATE site_settings SET ' . implode(', ', $sets) . ' WHERE id = 1');
    $stmt->execute($params);
}
