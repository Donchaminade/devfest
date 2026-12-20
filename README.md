# GDG Lomé · DevFest & Communauté

Plateforme officielle de **GDG Lomé (Google Developer Group Lomé, Togo)** organisée en **3 blocs indépendants** pour la sécurité et la maintenabilité :

1. **Site public (racine `/`)** — Next.js App Router, déployé sur Vercel (`devfest-beta.vercel.app`).
   - Accueil (Cap sur DevFest 2027, compte à rebours, retour DevFest 2026, prochains rendez-vous, galerie, partenaires Bevy).
   - Agenda annuel (`/agenda`, vues Liste par mois / Mois / Passés + flux iCal `/api/agenda.ics`).
   - Archives DevFest (`/archives/2026`, `/archives/2023`).
   - Galerie photos officielle (`/galerie`), Boutique Goodies (`/boutique`), Communauté & Bénévoles (`/benevoles`), À propos (`/a-propos`).
   - Aucune route `/admin` ni `/connexion` exposée sur le site public.
2. **Console d'administration séparée (`admin/`)** — Application Next.js autonome prévue pour son propre projet Vercel (`Root Directory: admin`).
   - Connexion sécurisée JWT, gestion du lien d'inscription (ON/OFF + URL + libellé), CRUD Événements / Bénévoles / Goodies / Archives, et pilotage des Automatisations & Rappels J-.
3. **API PHP pur + MySQL (`api/`)** — Prête pour un sous-domaine Hostinger (sans framework).
   - Voir `api/README.md` pour l'installation, l'import `schema.sql` + `seed.sql`, et la configuration du Cron Job Hostinger (`cron/run_reminders.php`).
