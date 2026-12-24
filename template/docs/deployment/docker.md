# Deploying with Docker

You need a server with Docker (including Compose). At least 4 GB of memory is recommended, because the images are built there. Point your domains at the server first.

```sh
cp .env.example .env
openssl rand -hex 32      # use this for APP_SECRET
```

Edit `.env`:

```ini
APP_SECRET=the value you just generated
ADMIN_URL=https://admin.example.com
<!-- #if web -->
WEB_URL=https://www.example.com
<!-- #endif -->
<!-- #if docs-site -->
DOCS_URL=https://docs.example.com
<!-- #endif -->
<!-- #if postgres -->
POSTGRES_PASSWORD=a long password of letters and digits only
<!-- #endif -->
```

```sh
docker compose up -d --build
docker compose logs api     # the first start prints the setup link
```

Open the link from the log and create the admin account. Caddy requests and renews certificates by itself, as long as ports 80 and 443 can be reached from the internet.

## Common situations

- **Servers in China**: uncomment the mirrors at the end of `.env` before building.
- **The server already runs nginx**: remove caddy from `compose.yaml`, give api
<!-- #if web -->
  and web
<!-- #endif -->
  a port that only listens locally (such as `127.0.0.1:3001:3001`), and see the nginx configuration in [Manual deployment](manual.md).
- **Another proxy or CDN handles HTTPS**: keep `https://` in `.env`, and change the matching variables of caddy in `compose.yaml` to `http://domain`.
<!-- #if web -->
- **After changing `WEB_URL`**, rebuild; it is written into the pages.
<!-- #endif -->
- **Update**: `git pull && docker compose up -d --build`.
- **Stop**: `docker compose down`. Adding `-v` deletes all data.
