# Deployment

| Method | Good for |
|---|---|
| [Docker](docker.md) | Most cases, recommended |
| [Manual](manual.md) | No Docker, or an existing nginx or hosting panel |

## Services

| Service | Port | Notes |
|---|---|---|
| api | 3001 | API and admin console; also runs background jobs |
<!-- #if web -->
| web | 3000 | Website. The reverse proxy forwards the browser's `/api` requests to api |
<!-- #endif -->
<!-- #if docs-site -->
| docs | 3002 | Docs site |
<!-- #endif -->
<!-- #if postgres -->
| PostgreSQL | 5432 | Database |
<!-- #endif -->
<!-- #if redis -->
| Redis | 6379 | Shared cache and rate limits for several api replicas |
<!-- #endif -->

<!-- #if sqlite -->
With SQLite, run only **one** api process. The database and uploaded files are both in the data directory.
<!-- #endif -->
<!-- #if postgres -->
With PostgreSQL you can run several api replicas, but uploads must then go to S3, and Redis is needed to share rate-limit counters.
<!-- #endif -->

## Before going live

- [ ] `APP_SECRET` in `.env` is random and backed up **separately** from the database. Without it, secrets saved in the console can't be decrypted.
- [ ] Every address is `https://`.
- [ ] Only ports 80 and 443 are open; 3000–3002 and the database can't be reached from outside.
- [ ] Setup is finished and the super admin uses two-factor authentication.
- [ ] Email is configured in the console and a test email arrived.
<!-- #if users -->
- [ ] If addresses must be verified, `REQUIRE_EMAIL_VERIFICATION=true` is set.
<!-- #endif -->
- [ ] Backups run automatically and **have been restored once**.
- [ ] `/readyz` is monitored; 200 means the service and the database are both fine.

## Backup and restore

<!-- #if sqlite -->
Don't copy the SQLite file while it is in use. Take an online backup:

```sh
# Docker
docker compose exec api node -e "const{DatabaseSync,backup}=require('node:sqlite');backup(new DatabaseSync('/data/app.db'),'/data/backup.db')"
docker compose cp api:/data/backup.db "./backup-$(date +%F).db"
docker compose cp api:/data/files ./backup-files
# Manual deployment
sqlite3 /srv/app-data/app.db ".backup '/srv/backup/app-$(date +%F).db'"
```

To restore: stop api, replace `app.db` with the backup, **also delete** `app.db-wal` and `app.db-shm`, then start again.
<!-- #endif -->
<!-- #if postgres -->
```sh
docker compose exec -T postgres pg_dump -U app -Fc app > "backup-$(date +%F).dump"
# Restore into an empty database
docker compose exec -T postgres pg_restore -U app -d app --clean --if-exists < backup.dump
```
<!-- #endif -->

Uploaded files are in `files/` in the data directory; back them up too. With S3, that is up to the object storage.

## Upgrades and rollbacks

1. Back up the database.
2. Update the code and rebuild. Migrations run at startup; to run them yourself, set `AUTO_MIGRATE=false` and run `node src/cli.ts migrate`.
3. Check `/readyz` and signing in to the console.

Before rolling back code, check that the new migrations work with the old code. If they only added tables or nullable columns, rolling back the code is enough. If they dropped columns or changed data, restore the database as well; anything written after the backup is lost.

## Forgotten admin password

```sh
docker compose exec api node src/cli.ts reset-password admin@example.com --reset-2fa   # Docker
pnpm cli reset-password admin@example.com --reset-2fa                                  # manual deployment
```
