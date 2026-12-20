-- Schéma MySQL / MariaDB — API GDG Lomé & DevFest (Hostinger)
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(140) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ip_address VARCHAR(64) NOT NULL,
  bucket VARCHAR(64) NOT NULL,
  attempted_at DATETIME NOT NULL,
  INDEX idx_ip_bucket_time (ip_address, bucket, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_settings (
  id TINYINT PRIMARY KEY DEFAULT 1,
  registration_url VARCHAR(500) NOT NULL DEFAULT 'https://gdg.community.dev/gdg-lome/',
  registration_label VARCHAR(120) NOT NULL DEFAULT 'S''inscrire maintenant',
  registration_active TINYINT(1) NOT NULL DEFAULT 1,
  registration_closed_label VARCHAR(120) NOT NULL DEFAULT 'Inscriptions bientôt ouvertes',
  volunteer_roles_json JSON NULL,
  volunteer_cellules_json JSON NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS events (
  id VARCHAR(80) PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  subtitle VARCHAR(260) NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'Meetup',
  event_date DATE NOT NULL,
  end_date DATE NULL,
  start_time VARCHAR(10) NOT NULL DEFAULT '09:00',
  end_time VARCHAR(10) NOT NULL DEFAULT '16:00',
  venue VARCHAR(220) NOT NULL,
  address VARCHAR(240) NULL,
  format VARCHAR(60) NOT NULL DEFAULT 'Présentiel',
  description TEXT NOT NULL,
  themes_json JSON NULL,
  capacity INT NULL,
  registered INT DEFAULT 0,
  image VARCHAR(500) NOT NULL DEFAULT '',
  featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('upcoming', 'past') NOT NULL DEFAULT 'upcoming',
  registration_url VARCHAR(500) NULL,
  registration_label VARCHAR(120) NULL,
  registration_active TINYINT(1) NOT NULL DEFAULT 1,
  whatsapp_message TEXT NULL,
  price_label VARCHAR(140) NULL,
  program_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_event_date (event_date),
  INDEX idx_event_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS archive_editions (
  year INT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  theme VARCHAR(260) NOT NULL,
  dates VARCHAR(120) NOT NULL,
  venues_json JSON NULL,
  summary TEXT NOT NULL,
  attendees VARCHAR(40) NOT NULL DEFAULT '500+',
  sessions_count INT NOT NULL DEFAULT 0,
  speakers_count INT NOT NULL DEFAULT 0,
  cover_image VARCHAR(500) NOT NULL DEFAULT '',
  highlights_json JSON NULL,
  days_json JSON NULL,
  speakers_json JSON NULL,
  gallery_json JSON NULL,
  sponsors_json JSON NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goodies (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'Textile',
  description TEXT NOT NULL,
  price INT NULL,
  price_label VARCHAR(80) NOT NULL,
  promo_price_fcfa INT NULL,
  promo_price_label VARCHAR(80) NULL,
  on_promo TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('Disponible', 'Précommande', 'Épuisé') NOT NULL DEFAULT 'Disponible',
  sizes_json JSON NULL,
  image VARCHAR(500) NOT NULL DEFAULT '',
  edition VARCHAR(80) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS volunteers (
  id VARCHAR(80) PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(200) NOT NULL,
  badge VARCHAR(60) NOT NULL DEFAULT 'Bénévole',
  is_example TINYINT(1) NOT NULL DEFAULT 0,
  photo VARCHAR(500) NOT NULL DEFAULT '',
  cellule VARCHAR(80) NOT NULL DEFAULT 'Organisation',
  roles_json JSON NULL,
  cellules_json JSON NULL,
  editions_json JSON NULL,
  bio TEXT NOT NULL,
  contribution TEXT NOT NULL,
  missions_json JSON NULL,
  socials_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('inscription', 'sponsor', 'partenaire', 'benevole', 'goodie') NOT NULL,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(60) NULL,
  organization VARCHAR(180) NULL,
  event_slug VARCHAR(160) NULL,
  message TEXT NULL,
  status ENUM('new', 'contacted', 'confirmed', 'archived') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_inquiry_type_status (type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS automation_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  trigger_type ENUM('new_registration', 'new_sponsor', 'new_partner', 'new_volunteer', 'event_j_minus') NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  days_before INT NULL,
  channel ENUM('email', 'webhook', 'whatsapp_link') NOT NULL DEFAULT 'email',
  target VARCHAR(320) NOT NULL,
  template_subject VARCHAR(220) NOT NULL,
  template_body TEXT NOT NULL,
  poster_url VARCHAR(500) NULL,
  require_poster TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS automation_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  rule_id INT NOT NULL,
  event_slug VARCHAR(160) NULL,
  recipient VARCHAR(320) NOT NULL,
  channel VARCHAR(40) NOT NULL,
  status ENUM('sent', 'failed', 'skipped_no_poster') NOT NULL DEFAULT 'sent',
  payload_summary VARCHAR(255) NULL,
  sent_at DATETIME NOT NULL,
  INDEX idx_rule_event (rule_id, event_slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Photos de la Galerie communautaire (gérées depuis l'admin)
CREATE TABLE IF NOT EXISTS gallery_photos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  src VARCHAR(500) NOT NULL,
  caption VARCHAR(255) NOT NULL,
  edition VARCHAR(80) NOT NULL DEFAULT 'DevFest 2026',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Migration douce pour les bases déjà créées (compatible MySQL & MariaDB).
SET @sql = (SELECT IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'volunteers' AND COLUMN_NAME = 'roles_json'),
  'SELECT 1',
  'ALTER TABLE volunteers ADD COLUMN roles_json JSON NULL'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'volunteers' AND COLUMN_NAME = 'cellules_json'),
  'SELECT 1',
  'ALTER TABLE volunteers ADD COLUMN cellules_json JSON NULL'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_settings' AND COLUMN_NAME = 'volunteer_roles_json'),
  'SELECT 1',
  'ALTER TABLE site_settings ADD COLUMN volunteer_roles_json JSON NULL'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_settings' AND COLUMN_NAME = 'volunteer_cellules_json'),
  'SELECT 1',
  'ALTER TABLE site_settings ADD COLUMN volunteer_cellules_json JSON NULL'
));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
