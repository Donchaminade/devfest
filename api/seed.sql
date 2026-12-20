-- Données initiales GDG Lomé & DevFest
SET NAMES utf8mb4;

INSERT INTO site_settings (id, registration_url, registration_label, registration_active, registration_closed_label)
VALUES (1, 'https://gdg.community.dev/gdg-lome/', 'S''inscrire maintenant', 1, 'Inscriptions bientôt ouvertes')
ON DUPLICATE KEY UPDATE registration_url = VALUES(registration_url);

INSERT INTO events (id, slug, title, subtitle, category, event_date, start_time, end_time, venue, format, description, themes_json, capacity, registered, image, featured, status, registration_url, registration_label, registration_active, price_label)
VALUES
('evt-build-with-ai-2027', 'build-with-ai-lome-2027', 'Build with AI Lomé 2027', 'Ateliers pratiques Gemini, Gemma & agents IA en production', 'Build with AI', '2027-01-23', '09:00', '15:00', 'Institut Français du Togo, Lomé', 'Atelier pratique', 'Journée pratique Gemini, Gemma et Google AI Studio pour les développeurs togolais.', '["Gemini","IA Générative","Cloud"]', 150, 94, '/images/gallery/io-extended-2026-01.webp', 1, 'upcoming', 'https://gdg.community.dev/gdg-lome/', 'S''inscrire sur Bevy', 1, 'Entrée gratuite'),
('evt-flutter-firebase-feb-2027', 'meetup-flutter-firebase-fevrier-2027', 'Meetup Flutter & Firebase Offline-First', 'Concevoir des apps mobiles résilientes pour le terrain ouest-africain', 'Meetup', '2027-02-13', '14:30', '18:00', 'Blue Zone (ex-Canal Olympia Mide), Lomé', 'Présentiel', 'Architecture Flutter + Firebase en contexte de connectivité intermittente.', '["Flutter","Firebase","Android"]', 100, 61, '/images/gallery/devfest-2026-j2-01.webp', 1, 'upcoming', 'https://gdg.community.dev/gdg-lome/', 'Réserver ma place', 1, 'Entrée gratuite'),
('evt-cloud-study-jam-mar-2027', 'cloud-study-jam-lome-mars-2027', 'Google Cloud Study Jam · Architecture & Kubernetes', 'Parcours guidé vers les badges de compétences Google Cloud', 'Cloud Study Jam', '2027-03-20', '09:00', '14:00', 'UniPod, Université de Lomé', 'Workshop', 'Session collective sur Google Cloud Skills Boost : conteneurs, Cloud Run, IAM.', '["Google Cloud","DevOps","Kubernetes"]', 120, 48, '/images/gallery/devfest-2025-01.webp', 1, 'upcoming', 'https://gdg.community.dev/gdg-lome/', 'S''inscrire au Study Jam', 1, 'Entrée gratuite'),
('evt-devfest-2026-j1', 'devfest-lome-2026-jour-1', 'DevFest Lomé 2026 · Jour 1 (Blue Zone)', 'Bâtir l''avenir de l''Agritech grâce à la Tech', 'DevFest', '2026-12-12', '08:30', '16:30', 'Blue Zone (ex-Canal Olympia Mide), Lomé', 'Présentiel', 'Grande journée technique du DevFest Lomé 2026.', '["DevFest","IA","Cloud","Firebase"]', 500, 485, '/images/devfest-2026/devfest-2026-01.jpg', 0, 'past', NULL, NULL, 0, '100 F CFA'),
('evt-devfest-2026-j2', 'devfest-lome-2026-jour-2', 'DevFest Lomé 2026 · Jour 2 (Hôtel SARAKAWA)', 'Tech rurale, Agritech, panels d''experts & networking', 'DevFest', '2026-12-13', '15:00', '20:00', 'Hôtel SARAKAWA, Lomé', 'Présentiel', 'Deuxième journée du DevFest Lomé 2026. Entrée gratuite, tickets resto en vente sur place.', '["DevFest","Agritech","Networking"]', 350, 340, '/images/devfest-2026/devfest-2026-04.jpg', 0, 'past', NULL, NULL, 0, 'Entrée gratuite · Tickets resto sur place')
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO goodies (id, name, category, description, price, price_label, status, sizes_json, image, edition)
VALUES
('gd-tshirt-devfest', 'T-shirt Officiel DevFest Lomé', 'Textile', 'Coton premium 100% respirant, sérigraphie officielle GDG Lomé / DevFest.', 5000, '5 000 F CFA', 'Disponible', '["S","M","L","XL","XXL"]', '/images/goodies/tshirt.webp', 'Collection 2026'),
('gd-gourde-gdg', 'Gourde Isotherme GDG Lomé', 'Accessoire', 'Gourde en acier inoxydable double paroi (500 ml) gravée GDG Lomé.', 6500, '6 500 F CFA', 'Disponible', NULL, '/images/goodies/gourde.webp', 'Collection 2026'),
('gd-casquette-devfest', 'Casquette DevFest Lomé', 'Textile', 'Casquette structurée brodée aux couleurs de la communauté.', 4000, '4 000 F CFA', 'Précommande', '["Taille unique"]', '/images/goodies/casquette.webp', 'Collection 2026'),
('gd-tasse-gdg', 'Mug Céramique GDG Lomé', 'Accessoire', 'Mug en céramique blanche 330 ml aux couleurs GDG Lomé.', 3500, '3 500 F CFA', 'Disponible', NULL, '/images/goodies/tasse.webp', 'Classique'),
('gd-bloc-note', 'Carnet de notes DevFest', 'Papeterie', 'Carnet A5 couverture rigide, pages pointillées.', 2500, '2 500 F CFA', 'Précommande', NULL, '/images/goodies/bloc-note.webp', 'Classique'),
('gd-stickers-pack', 'Pack Stickers GDG Lomé & DevFest', 'Papeterie', 'Lot de 8 stickers vinyle résistants à l''eau.', 1000, '1 000 F CFA', 'Épuisé', NULL, '/images/goodies/stickers.webp', 'Édition limitée')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO volunteers (id, slug, name, role, badge, is_example, photo, cellule, editions_json, bio, contribution, missions_json, socials_json)
VALUES
('vol-seti-afanou', 'seti-afanou', 'Seti AFANOU', 'Organisateur Principal · GDG Lomé Lead', 'Responsable', 0, '/images/leads/seti-afanou.webp', 'Organisation', '["DevFest 2026","DevFest 2023","Build with AI"]', 'Consultant IA & Data, fondateur de Digital Inspiration, organisateur historique de GDG Lomé.', 'Pilotage stratégique, relations Google Developer Groups et validation du programme technique.', '["Direction éditoriale","Partenariats majeurs","Mentorat"]', '{"linkedin":"https://tg.linkedin.com/company/gdg-lome"}'),
('vol-chaminade-adjolou', 'dondah-chaminade-adjolou', 'Dondah Chaminade ADJOLOU', 'Co-Lead GDG Lomé · Ingénieur Logiciel', 'Co-Lead', 0, '/images/leads/chaminade-adjolou.webp', 'Technique & Web', '["DevFest 2026","Build with AI","Cloud Study Jam"]', 'Ingénieur Logiciel, Community Lead & Builder, Co-Lead GDG Lomé.', 'Conception et déploiement des plateformes numériques DevFest, billetterie et coordination technique.', '["Plateforme web DevFest","Billetterie & check-in","Ateliers Web & IA"]', '{"linkedin":"https://www.linkedin.com/in/chaminadeadjolou","github":"https://github.com/Donchaminade"}'),
('vol-bienvenu-agbavon', 'bienvenu-kokou-agbavon', 'Bienvenu Kokou AGBAVON', 'Co-Organizer · Senior Mobile Developer', 'Co-Lead', 0, '/images/leads/bienvenu-agbavon.webp', 'Organisation', '["DevFest 2026","DevFest 2023"]', 'Senior Mobile Developer spécialisé Android, Kotlin et Flutter.', 'Curation du track Mobile & Flutter et coordination opérationnelle des salles.', '["Sélection CFP Mobile","Préparation speakers","Supervision codelabs"]', '{"linkedin":"https://www.linkedin.com/in/bienvenu-agbavon"}'),
('vol-julien-kolou', 'julien-kolou', 'Julien KOLOU', 'Co-Organizer · Software Engineer & DevOps', 'Co-Lead', 0, '/images/leads/julien-kolou.webp', 'Communication & Design', '["DevFest 2026","DevFest 2023","Cloud Study Jam"]', 'Software Engineer, DevOps Consultant et Tech Content Creator.', 'Stratégie digitale, couverture live et sessions Cloud / DevOps.', '["Contenus réseaux sociaux","Couverture live","Sessions DevOps"]', '{"linkedin":"https://www.linkedin.com/in/julien-kolou-a81096224"}'),
('vol-irene-amedji', 'irene-amedji', 'Irène AMEDJI', 'Co-Organizer · IT Community & Project Manager', 'Co-Lead', 0, '/images/leads/irene-amedji.webp', 'Partenariats', '["DevFest 2026","DevFest 2023"]', 'Software Engineer, IT Community & Project Manager.', 'Gestion de projet transversale, coordination sponsors et suivi partenaires.', '["Rétroplanning","Conventions sponsors","Accueil VIP"]', '{"linkedin":"https://www.linkedin.com/in/ireneamedji"}')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO automation_rules (id, name, trigger_type, enabled, days_before, channel, target, template_subject, template_body, poster_url, require_poster)
VALUES
(1, 'Alerte nouvelle inscription', 'new_registration', 1, NULL, 'email', 'info@gdglome.org', '[GDG Lomé] Nouvelle inscription : {{name}}', 'Nouvelle inscription reçue de {{name}} ({{email}}) pour {{event_slug}}.', NULL, 0),
(2, 'Alerte nouveau sponsor', 'new_sponsor', 1, NULL, 'email', 'info@gdglome.org', '[GDG Lomé] Demande Sponsor : {{organization}}', '{{name}} ({{organization}} - {{email}} / {{phone}}) souhaite sponsoriser GDG Lomé. Message : {{message}}', NULL, 0),
(3, 'Alerte nouveau partenaire', 'new_partner', 1, NULL, 'email', 'info@gdglome.org', '[GDG Lomé] Demande Partenaire : {{organization}}', '{{name}} ({{organization}}) propose un partenariat. Message : {{message}}', NULL, 0),
(4, 'Rappel événement J-7', 'event_j_minus', 1, 7, 'email', 'info@gdglome.org', '[J-7] {{event_title}} approche !', 'L''événement {{event_title}} aura lieu dans 7 jours ({{event_date}} à {{venue}}). Vérifiez la checklist logistique & communication.', NULL, 1),
(5, 'Rappel événement J-3', 'event_j_minus', 1, 3, 'email', 'info@gdglome.org', '[J-3] Dernière ligne droite pour {{event_title}}', 'Plus que 3 jours avant {{event_title}} ({{event_date}} · {{venue}}). Relance participants recommandée.', NULL, 1),
(6, 'Rappel événement J-1', 'event_j_minus', 1, 1, 'email', 'info@gdglome.org', '[J-1] Demain : {{event_title}}', 'Rappel J-1 : {{event_title}} démarre demain à {{start_time}} ({{venue}}).', NULL, 1),
(7, 'Rappel Jour J', 'event_j_minus', 1, 0, 'email', 'info@gdglome.org', '[JOUR J] C''est aujourd''hui : {{event_title}}', 'Jour J ! {{event_title}} a lieu aujourd''hui à {{venue}} dès {{start_time}}.', NULL, 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

UPDATE site_settings SET
  volunteer_roles_json = '["Organisateur","Co-Organisateur","Lead Cellule","Bénévole","Speaker / Mentor","Média & Photo"]',
  volunteer_cellules_json = '["Organisation","Technique & Dev","Communication & Design","Logistique","Partenariats & Sponsors","Accueil & Check-in","Contenu & Speakers"]'
WHERE id = 1;

UPDATE volunteers SET roles_json = '["Organisateur","Speaker / Mentor"]', cellules_json = '["Organisation","Contenu & Speakers"]' WHERE id = 'vol-seti-afanou';
UPDATE volunteers SET roles_json = '["Co-Organisateur","Lead Cellule"]', cellules_json = '["Technique & Dev","Organisation"]' WHERE id = 'vol-chaminade-adjolou';
UPDATE volunteers SET roles_json = '["Co-Organisateur"]', cellules_json = '["Organisation"]' WHERE id = 'vol-bienvenu-agbavon';
UPDATE volunteers SET roles_json = '["Co-Organisateur","Média & Photo"]', cellules_json = '["Communication & Design"]' WHERE id = 'vol-julien-kolou';
UPDATE volunteers SET roles_json = '["Co-Organisateur"]', cellules_json = '["Partenariats & Sponsors"]' WHERE id = 'vol-irene-amedji';

-- Sponsors, Partenaires & Médias initiaux (logos officiels vérifiés)
INSERT INTO sponsors (id, name, logo_url, website_url, tier, event_ids_json, is_global, active, display_order) VALUES
  ('sp-ecobank', 'Ecobank', '/images/partners/ecobank.webp', 'https://ecobank.com', 'Platine', '["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2","evt-hackathon-agritech-2027"]', 1, 1, 1),
  ('sp-giz', 'GIZ Togo', '/images/partners/giz.webp', 'https://www.giz.de/en/worldwide/347.html', 'Platine', '["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2","evt-wtm-iwd-2027"]', 1, 1, 2),
  ('sp-agence-togo-digital', 'Agence Togo Digital', '/images/partners/agence-togo-digital.webp', 'https://numerique.gouv.tg', 'Soutien Institutionnel', '["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2","evt-cloud-study-jam-mar-2027"]', 1, 1, 3),
  ('sp-gozem', 'Gozem', '/images/partners/gozem.webp', 'https://gozem.co', 'Or', '["evt-build-with-ai-2027","evt-flutter-firebase-feb-2027","evt-devfest-2026-j1","evt-devfest-2026-j2"]', 1, 1, 4),
  ('sp-la-poste-togo', 'La Poste Togo', '/images/partners/la-poste-togo.webp', 'https://laposte.tg', 'Or', '["evt-devfest-2026-j1","evt-devfest-2026-j2","evt-cloud-study-jam-mar-2027"]', 1, 1, 5),
  ('sp-quebec', 'Gouvernement du Québec', '/images/partners/quebec.webp', 'https://www.quebec.ca', 'Soutien Institutionnel', '["evt-devfest-2026-j1","evt-wtm-iwd-2027"]', 1, 1, 6),
  ('sp-sika-digital', 'Sika Digital', '/images/partners/sika-digital.webp', 'https://sikadigital.tg', 'Argent', '["evt-build-with-ai-2027","evt-cloud-study-jam-mar-2027","evt-hackathon-agritech-2027"]', 1, 1, 7),
  ('sp-codoft', 'Codoft', '/images/partners/codoft.webp', 'https://codoft.com', 'Startup', '["evt-flutter-firebase-feb-2027","evt-firebase-avance-2026"]', 1, 1, 8),
  ('sp-nunyalab', 'NunyaLab', '/images/partners/nunyalab.webp', 'https://nunyalab.org', 'Partenaire Communautaire', '["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-hackathon-agritech-2027"]', 1, 1, 9),
  ('sp-wtm-lome', 'Women Techmakers Lomé', '/images/partners/wtm-lome.webp', 'https://developers.google.com/womentechmakers', 'Partenaire Communautaire', '["evt-wtm-iwd-2027","evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2"]', 1, 1, 10),
  ('sp-tcd', 'Togo Community Day', '/images/partners/tcd.webp', 'https://gdg.community.dev/gdg-lome/', 'Partenaire Communautaire', '["evt-devfest-2026-j2","evt-io-extended-2026"]', 1, 1, 11),
  ('sp-digital-inspiration', 'Digital Inspiration', '/images/partners/digital-inspiration.webp', 'https://gdg.community.dev/gdg-lome/', 'Partenaire Média', '["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2","evt-io-extended-2026"]', 1, 1, 12),
  ('sp-pandore', 'Pandore Media', '/images/partners/pandore.webp', 'https://gdg.community.dev/gdg-lome/', 'Partenaire Média', '["evt-devfest-2026-j1","evt-wtm-iwd-2027","evt-flutter-firebase-feb-2027"]', 1, 1, 13)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  logo_url = VALUES(logo_url),
  website_url = VALUES(website_url),
  tier = VALUES(tier),
  event_ids_json = VALUES(event_ids_json),
  is_global = VALUES(is_global),
  active = VALUES(active),
  display_order = VALUES(display_order);

-- Appels par defaut GDG Lome (partenariat, benevoles, speakers, medias, community-partners)
-- Idempotent : INSERT IGNORE n'ecrase jamais une configuration deja modifiee depuis l'Admin.
INSERT IGNORE INTO call_configs (type, title, subtitle, description, active, starts_at, ends_at, closed_notice, accent_color) VALUES
('partenariat', 'Devenir Partenaire / Sponsor', 'Associez votre marque à la plus grande communauté tech du Togo', 'Soutenez nos conférences, ateliers et hackathons 2027 : visibilité marque, stands dédiés, recrutement de talents et accès VIP.', 1, '2026-12-01T08:00', '2027-11-30T23:59', 'La campagne de sponsoring pour la saison en cours est clôturée.', '#4285F4'),
('benevoles', 'Call for Bénévoles', 'Rejoignez les cellules opérationnelles de GDG Lomé', 'Accueil, Logistique, Communication & Design, Technique & Web, Photo & Vidéo ou Partenariats : contribuez concrètement aux événements.', 1, '2026-12-01T08:00', '2027-10-31T23:59', 'Le recrutement des bénévoles pour cette session est actuellement fermé.', '#34A853'),
('speakers', 'Call for Speakers', 'Proposez un talk, un atelier pratique ou un retour d''expérience', 'IA & Gemini, Cloud, Android, Flutter, Web, Sécurité ou Produit : partagez votre expertise devant les développeurs de Lomé.', 1, '2026-12-01T08:00', '2027-09-30T23:59', 'L''appel à conférenciers est actuellement fermé. Revenez bientôt !', '#F9AB00'),
('medias', 'Call for Médias', 'Couvrez nos événements tech, podcasts, presse et réseaux sociaux', 'Accréditations presse, accès coulisses, interviews des speakers et kits médias officiels pour les créateurs et rédactions.', 1, '2026-12-01T08:00', '2027-11-15T23:59', 'Les accréditations médias ne sont pas ouvertes pour le moment.', '#EA4335'),
('community-partners', 'Call for Community Partners', 'Clubs tech, associations étudiantes et communautés partenaires', 'Co-organisons des sessions, relayons les opportunités et renforçons l''écosystème numérique togolais ensemble.', 1, '2026-12-01T08:00', '2027-11-15T23:59', 'Les demandes de partenariat communautaire sont temporairement fermées.', '#4285F4');

-- Admin Principal par defaut (le mot de passe .env se synchronise automatiquement au premier login)
INSERT INTO admins (name, full_name, email, password_hash, role, permissions_json, active)
VALUES (
  'Chaminade Adjolou',
  'Chaminade Adjolou',
  'chaminade.don.adjolou@gmail.com',
  '$2y$10$PlaceholderHashReplacedByEnvSyncOnFirstLogin000000000000',
  'super_admin',
  '{"manage_events":true,"manage_speakers":true,"manage_sponsors":true,"manage_gallery":true,"manage_volunteers":true,"manage_goodies":true,"manage_archives":true,"manage_calls":true,"manage_newsletter":true,"manage_settings":true,"manage_automations":true,"can_delete":true,"manage_admins":true}',
  1
)
ON DUPLICATE KEY UPDATE
  role = 'super_admin',
  permissions_json = VALUES(permissions_json),
  active = 1;
