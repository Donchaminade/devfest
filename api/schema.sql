-- Schéma MySQL / MariaDB — API GDG Lomé & DevFest (Hostinger)
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  full_name VARCHAR(140) NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'organizer',
  permissions_json TEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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
  home_ctas_json JSON NULL,
  volunteer_roles_json JSON NULL,
  volunteer_cellules_json JSON NULL,
  whatsapp_community_url VARCHAR(500) NULL,
  sponsor_deck_url VARCHAR(500) NULL,
  sponsor_deck_enabled TINYINT(1) NOT NULL DEFAULT 1,
  sponsor_tiers_json JSON NULL,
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
  max_capacity INT NULL DEFAULT NULL,
  days_count TINYINT NOT NULL DEFAULT 1,
  certificates_enabled TINYINT(1) NOT NULL DEFAULT 1,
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
  is_core_team TINYINT(1) NOT NULL DEFAULT 0,
  is_example TINYINT(1) NOT NULL DEFAULT 0,
  photo VARCHAR(500) NOT NULL DEFAULT '',
  cellule VARCHAR(80) NOT NULL DEFAULT 'Organisation',
  roles_json JSON NULL,
  cellules_json JSON NULL,
  event_ids_json JSON NULL,
  editions_json JSON NULL,
  bio TEXT NOT NULL,
  contribution TEXT NOT NULL,
  missions_json JSON NULL,
  socials_json JSON NULL,
  linkedin_url VARCHAR(500) NULL,
  x_url VARCHAR(500) NULL,
  instagram_url VARCHAR(500) NULL,
  github_url VARCHAR(500) NULL,
  email VARCHAR(190) NULL,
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
  rule_key VARCHAR(64) NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  trigger_type VARCHAR(64) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'events',
  description VARCHAR(255) NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  days_before INT NULL,
  channel ENUM('email', 'webhook', 'whatsapp_link') NOT NULL DEFAULT 'email',
  target VARCHAR(320) NOT NULL,
  template_subject VARCHAR(220) NOT NULL,
  template_body TEXT NOT NULL,
  cta_label VARCHAR(120) NULL,
  cta_url VARCHAR(500) NULL,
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

-- Migration douce pour les bases deja creees.
-- ALTER TABLE volunteers ADD COLUMN roles_json JSON NULL;
-- ALTER TABLE volunteers ADD COLUMN cellules_json JSON NULL;
-- ALTER TABLE site_settings ADD COLUMN volunteer_roles_json JSON NULL;
-- ALTER TABLE site_settings ADD COLUMN volunteer_cellules_json JSON NULL;

-- 11. Speakers liés aux événements de l'Agenda
CREATE TABLE IF NOT EXISTS event_speakers (
  id VARCHAR(80) PRIMARY KEY,
  event_id VARCHAR(80) NOT NULL,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(180) NOT NULL DEFAULT '',
  company VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(255) NOT NULL DEFAULT '',
  time_slot VARCHAR(80) NOT NULL DEFAULT '',
  bio TEXT NULL,
  photo VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_speaker_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Inscriptions internes par événement
CREATE TABLE IF NOT EXISTS event_registrations (
  id VARCHAR(80) PRIMARY KEY,
  event_id VARCHAR(80) NOT NULL,
  full_name VARCHAR(180) NOT NULL,
  email VARCHAR(220) NOT NULL,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  organization VARCHAR(180) NOT NULL DEFAULT '',
  notes TEXT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  decided_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reg_event (event_id),
  INDEX idx_reg_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Configuration des 5 Calls (Partenariat, Bénévoles, Speakers, Médias, Community Partners)
CREATE TABLE IF NOT EXISTS call_configs (
  type VARCHAR(40) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  starts_at VARCHAR(40) NOT NULL DEFAULT '',
  ends_at VARCHAR(40) NOT NULL DEFAULT '',
  closed_notice VARCHAR(255) NOT NULL DEFAULT '',
  accent_color VARCHAR(20) NOT NULL DEFAULT '#4285F4',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Candidatures aux Calls + statut Retenu / Recalé
CREATE TABLE IF NOT EXISTS call_applications (
  id VARCHAR(80) PRIMARY KEY,
  call_type VARCHAR(40) NOT NULL,
  full_name VARCHAR(180) NOT NULL,
  email VARCHAR(220) NOT NULL,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  organization VARCHAR(180) NOT NULL DEFAULT '',
  role_or_title VARCHAR(220) NOT NULL DEFAULT '',
  details TEXT NULL,
  links VARCHAR(500) NULL,
  linkedin_url VARCHAR(500) NULL,
  x_url VARCHAR(500) NULL,
  instagram_url VARCHAR(500) NULL,
  github_url VARCHAR(500) NULL,
  extra_json JSON NULL,
  status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
  decided_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_app_type_status (call_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Abonnés Newsletter (CSV + inscriptions)
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id VARCHAR(80) PRIMARY KEY,
  email VARCHAR(220) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL DEFAULT '',
  source VARCHAR(40) NOT NULL DEFAULT 'csv',
  active TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('active', 'unsubscribed') NOT NULL DEFAULT 'active',
  unsubscribe_token VARCHAR(64) NULL,
  subscribed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sub_unsub_token (unsubscribe_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Historique des diffusions Newsletter (MailerLite)
CREATE TABLE IF NOT EXISTS newsletter_broadcasts (
  id VARCHAR(80) PRIMARY KEY,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  poster_url VARCHAR(500) NULL,
  recipient_count INT NOT NULL DEFAULT 0,
  via VARCHAR(40) NOT NULL DEFAULT 'mailerlite',
  mailerlite_campaign_id VARCHAR(120) NULL,
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migrations douces optionnelles :
-- ALTER TABLE events ADD COLUMN registration_mode ENUM('external','internal') NOT NULL DEFAULT 'external';
-- ALTER TABLE volunteers ADD COLUMN event_ids_json JSON NULL;
-- ALTER TABLE site_settings ADD COLUMN whatsapp_community_url VARCHAR(500) NULL;

-- Dossier de sponsoring + grille des packs (page /partenariat)
-- ALTER TABLE site_settings ADD COLUMN sponsor_deck_url VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN sponsor_deck_enabled TINYINT(1) NOT NULL DEFAULT 1;
-- ALTER TABLE site_settings ADD COLUMN sponsor_tiers_json JSON NULL;

-- 16. Sponsors, Partenaires & Médias (globaux et par événement)
CREATE TABLE IF NOT EXISTS sponsors (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  logo_url VARCHAR(500) NOT NULL,
  website_url VARCHAR(500) NULL,
  tier VARCHAR(80) NOT NULL DEFAULT 'Partenaire Communautaire',
  event_ids_json JSON NULL,
  is_global TINYINT(1) NOT NULL DEFAULT 1,
  active TINYINT(1) NOT NULL DEFAULT 1,
  display_order INT NOT NULL DEFAULT 10,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_sponsors_active_order (active, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Objets perdus & trouvés lors des événements
-- Migration idempotente : Table Objets perdus & trouvés (GDG Lomé)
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Codes promo Boutique Goodies (limite d'utilisations + date de fin)
CREATE TABLE IF NOT EXISTS promo_codes (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goodies_orders (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  key_name VARCHAR(100) PRIMARY KEY,
  value_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Double authentification par OTP e-mail (créées automatiquement par l'API au premier accès).
CREATE TABLE IF NOT EXISTS admin_otp_codes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  purpose VARCHAR(32) NOT NULL,
  challenge_token_hash CHAR(64) NULL,
  code_hash CHAR(64) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(400) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_admin_purpose (admin_id, purpose),
  INDEX idx_otp_challenge (challenge_token_hash),
  INDEX idx_otp_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_trusted_devices (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  device_label VARCHAR(190) NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(400) NULL,
  expires_at DATETIME NOT NULL,
  last_used_at DATETIME NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_trusted_token (token_hash),
  INDEX idx_trusted_admin (admin_id),
  INDEX idx_trusted_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 22. Suivi des attestations PDF délivrées (Participants & Bénévoles, manuel + auto J+3)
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_waitlist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(80) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(60) NULL,
  notified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_event_waitlist_email (event_id, email),
  INDEX idx_waitlist_event_notified (event_id, notified_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_checkins (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. Emails post-événement en 3 temps (J+0 merci & feedback, J+1 relance non-répondants, J+2 dernier appel)
-- Configuration : scope_key = 'global' (défauts) ou l'id d'un événement (surcharge). waves_json = {"0":{enabled,subject,body,feedbackUrl,resourcesUrl,ctaLabel,resourcesLabel}, "1":{...}, "2":{...}}
CREATE TABLE IF NOT EXISTS post_event_email_settings (
  scope_key VARCHAR(80) NOT NULL PRIMARY KEY,
  event_id VARCHAR(80) NULL,
  enabled TINYINT(1) NULL,
  waves_json LONGTEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_post_event_settings_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Participants ayant répondu au feedback (clic sur le lien personnel, marquage admin ou import) : exclus des relances J+1 et J+2.
CREATE TABLE IF NOT EXISTS event_feedback_completions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(80) NOT NULL,
  registration_email VARCHAR(220) NOT NULL,
  registration_id VARCHAR(80) NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'link_click',
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_feedback_event_email (event_id, registration_email),
  INDEX idx_feedback_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Journal d'envoi dédupliqué : une vague au maximum par participant et par événement.
CREATE TABLE IF NOT EXISTS post_event_email_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(80) NOT NULL,
  registration_email VARCHAR(220) NOT NULL,
  wave_day TINYINT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  subject VARCHAR(255) NOT NULL DEFAULT '',
  trigger_mode VARCHAR(20) NOT NULL DEFAULT 'cron',
  sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_post_event_wave (event_id, registration_email, wave_day),
  INDEX idx_post_event_logs_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pages légales éditables (Mentions légales & Politique de confidentialité / RGPD) — migration douce idempotente dans lib/legal.php
-- ALTER TABLE site_settings ADD COLUMN legal_notice_title VARCHAR(200) NULL;
-- ALTER TABLE site_settings ADD COLUMN legal_notice_content MEDIUMTEXT NULL;
-- ALTER TABLE site_settings ADD COLUMN privacy_policy_title VARCHAR(200) NULL;
-- ALTER TABLE site_settings ADD COLUMN privacy_policy_content MEDIUMTEXT NULL;
-- ALTER TABLE site_settings ADD COLUMN legal_updated_at DATETIME NULL;

-- Mode maintenance activable depuis l'admin (page publique « On peaufine, reviens vite ») — migration douce idempotente dans lib/maintenance.php
-- ALTER TABLE site_settings ADD COLUMN maintenance_mode TINYINT(1) NOT NULL DEFAULT 0;
-- ALTER TABLE site_settings ADD COLUMN maintenance_title VARCHAR(200) DEFAULT NULL;
-- ALTER TABLE site_settings ADD COLUMN maintenance_message TEXT DEFAULT NULL;
-- ALTER TABLE site_settings ADD COLUMN maintenance_eta VARCHAR(120) DEFAULT NULL;

-- Page Contact : coordonnées & réseaux sociaux éditables depuis l'admin — migration douce idempotente dans lib/contact.php
-- ALTER TABLE site_settings ADD COLUMN contact_email VARCHAR(190) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_whatsapp VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_location VARCHAR(200) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_linkedin_url VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_x_url VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_instagram_url VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_gdg_community_url VARCHAR(500) NULL;
-- ALTER TABLE site_settings ADD COLUMN contact_github_url VARCHAR(500) NULL;

-- Messages envoyés depuis le formulaire public /contact — création idempotente dans lib/contact.php
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  subject VARCHAR(180) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status ENUM('new','read','replied','archived') NOT NULL DEFAULT 'new',
  ip_hash CHAR(64) NULL,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_contact_messages_status (status),
  INDEX idx_contact_messages_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tableau d'impact public GDG Lomé (page /impact) — création idempotente et valeurs par défaut dans lib/impact.php
-- (les valeurs par défaut ne sont insérées que si la table est vide : les éditions existantes ou modifiées ne sont jamais écrasées)
CREATE TABLE IF NOT EXISTS impact_metrics (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
