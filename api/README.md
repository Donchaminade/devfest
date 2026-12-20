# API PHP Pur · GDG Lomé & DevFest (Hostinger)

API REST sans framework (PHP 8.1+ & PDO MySQL/MariaDB), conçue pour un déploiement direct sur un sous-domaine Hostinger (ex. `https://api.gdglome.org`).

## Déploiement rapide sur Hostinger

1. **Créer le sous-domaine** dans hPanel → *Domaines* → *Sous-domaines* (ex. `api.gdglome.org`).
2. **Téléverser le contenu du dossier `api/`** à la racine du sous-domaine (`public_html/api/` ou racine dédiée).
3. **Créer la base de données MySQL** dans hPanel → *Bases de données*, puis importer dans phpMyAdmin :
   - `schema.sql`
   - `seed.sql`
4. **Configurer `.env`** : copier `.env.example` en `.env` et renseigner :
   - `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`
   - `JWT_SECRET` (64 caractères aléatoires)
   - `CRON_KEY` (clé secrète pour les rappels automatiques)
   - `ADMIN_EMAIL` et `ADMIN_PASSWORD_HASH` (généré avec `php -r "echo password_hash('VotreMotDePasse', PASSWORD_BCRYPT);"`)
   - `ALLOWED_ORIGINS` (URLs exactes du site public et de l'app admin Vercel)
5. **Configurer le Cron Job Hostinger** (hPanel → *Avancé* → *Tâches Cron*, une fois par jour à 08h00) :
   ```bash
   /usr/bin/php /home/VOTRE_USER/domains/api.gdglome.org/public_html/cron/run_reminders.php
   ```
6. **Connecter les 2 frontends Vercel** :
   - Ajouter `NEXT_PUBLIC_API_URL=https://api.gdglome.org` dans les variables d'environnement du projet public et du projet admin.

## Sécurité incluse
- CORS strict par liste blanche (`ALLOWED_ORIGINS`, jamais `*`)
- Anti brute-force sur `/auth/login` (max 5 essais / 15 min par IP)
- Requêtes 100% préparées PDO (protection SQL injection)
- JWT HMAC-SHA256 + `password_verify` (bcrypt/argon2id)
- Validation MIME réelle (`finfo`) + interdiction d'exécution PHP dans `uploads/.htaccess`
