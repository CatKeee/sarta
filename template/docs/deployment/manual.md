# Manual deployment

Requires Node 24 or later and pnpm. The examples keep the code in `/srv/app` and the data in `/srv/app-data`.
<!-- #if postgres -->
PostgreSQL 16 or later is recommended. Create the database first and put its full address in `DATABASE_URL`.
<!-- #endif -->

## Build

```sh
sudo useradd --system --create-home app
sudo mkdir -p /srv/app /srv/app-data && sudo chown app:app /srv/app /srv/app-data
# Put the code in /srv/app as the app user, then:
cd /srv/app
cp .env.example .env && chmod 600 .env     # fill in APP_SECRET and the addresses
pnpm install --frozen-lockfile
set -a && . ./.env && set +a
pnpm build
```

<!-- #if web -->
`WEB_URL` is written into the website's pages, so `.env` must be loaded before building. Rebuild after changing it.
<!-- #endif -->
If the server is short on memory, build on a machine with the same system and architecture, then copy the whole directory over, including `node_modules`.

## Running with systemd

```sh
sudo cp deploy/systemd/*.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now app-api
<!-- #if web -->
sudo systemctl enable --now app-web
<!-- #endif -->
<!-- #if docs-site -->
sudo systemctl enable --now app-docs
<!-- #endif -->
journalctl -u app-api -n 50     # the first start prints the setup link
```

If Node isn't installed in a system path (with nvm, for example), replace `/usr/bin/env node` in the service files with the output of `which node`.

## Running with PM2

```sh
pm2 start deploy/pm2.config.cjs && pm2 save && pm2 startup
pm2 logs app-api
```

Data then goes to the project's `data/` directory by default; setting `DATA_DIR=/srv/app-data` in `.env` is recommended.

## Reverse proxy

**Caddy** handles certificates by itself. Replace the addresses in `deploy/caddy/Caddyfile` with your domains.

**nginx**:

```sh
sudo cp deploy/nginx/app-proxy.conf /etc/nginx/snippets/
sudo cp deploy/nginx/app.conf /etc/nginx/conf.d/     # change the domains and certificate paths
sudo nginx -t && sudo systemctl reload nginx
```

**Hosting panels** (such as BT Panel / aaPanel): create a site and certificate for each domain, paste the matching `location` blocks from `deploy/nginx/app.conf` into the site's configuration, and replace the `include` line with the contents of `app-proxy.conf`. Don't use the panel's own "reverse proxy" feature: it buffers by default, so AI replies only appear once they are complete.

The reverse proxy must forward `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`. Otherwise sign-in is treated as a cross-site request, and rate limits count everyone as one IP.

## Updating

```sh
git pull && pnpm install --frozen-lockfile
set -a && . ./.env && set +a
pnpm build
sudo systemctl restart app-api
<!-- #if web -->
sudo systemctl restart app-web
<!-- #endif -->
<!-- #if docs-site -->
sudo systemctl restart app-docs
<!-- #endif -->
```
