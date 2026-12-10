# Hosting on rauserver

- Host: Raúl's VPS. SSH alias `rauserver` on the work PC, `rau-server` on the home PC. The examples below use `rauserver`; swap the alias on the home PC.
- Application: `/srv/rauserver/apps/portfolio/despliegue` (`dist/`, `compose.yaml`, `deployment/nginx.conf`).
- Notes: `/srv/rauserver/apps/portfolio/README.md` records the deployed revision; `/srv/rauserver/MAPA.md` maps the server.
- Compose project: `raul-portfolio`; service: `web`.
- Server-local origin: `http://127.0.0.1:8102`. Public: `https://www.raulabz.online` through the host Nginx site `/etc/nginx/sites-available/portfolio-publico`.
- Health: `/healthz`; React resume: `/resume`.

Nginx serves the compiled React output only. The container mounts `dist/` and `nginx.conf` read-only and restarts with Docker. No application data or secrets are needed. React routes fall back to `index.html`; missing bundles and hidden files return 404.

The server's `compose.yaml` is adapted to that host and differs from the one in this repo: do not overwrite it. A normal release only replaces `dist/`.

## Build and release

Build using the repository's development instructions, then package `dist/`:

```sh
tar -czf portfolio-dist.tar.gz -C dist .
sha256sum portfolio-dist.tar.gz
```

Upload to a unique staging directory and verify the checksum there:

```sh
ssh rauserver 'mkdir -p /tmp/portfolio-release-<ts>'
scp portfolio-dist.tar.gz rauserver:/tmp/portfolio-release-<ts>/dist.tar.gz
ssh rauserver 'cd /tmp/portfolio-release-<ts> && echo "<sha256>  dist.tar.gz" | sha256sum -c -'
```

Back up the current deployment, then replace the **contents** of `dist/`. Keep the directory itself: the container bind-mounts it, so swapping or renaming the directory would leave Nginx serving the old one.

```sh
ssh rauserver '
  set -e
  ts=<ts>; stage=/tmp/portfolio-release-$ts
  mkdir -p /srv/rauserver/backups/portfolio
  tar -czf /srv/rauserver/backups/portfolio/$ts.tar.gz -C /srv/rauserver/apps/portfolio despliegue README.md
  mkdir -p $stage/new && tar -xzf $stage/dist.tar.gz -C $stage/new && chmod -R a+rX $stage/new
  rsync -a --delete $stage/new/ /srv/rauserver/apps/portfolio/despliegue/dist/
  rm -rf $stage
'
```

Update the revision line in `/srv/rauserver/apps/portfolio/README.md`. No restart is needed. Check:

```sh
ssh rauserver 'cd /srv/rauserver/apps/portfolio/despliegue && docker compose ps'
ssh rauserver 'curl -fsS http://127.0.0.1:8102/healthz'
```

Verify over HTTPS: `/`, `/resume`, the JavaScript/CSS bundles, images, `robots.txt` and `sitemap.xml`. Confirm `/.git/config` and missing assets return 404. Check the browser's three featured cards, "View more", ES/EN/PT and resume navigation.

## Rollback

Restore the latest archive from `/srv/rauserver/backups/portfolio/` over `/srv/rauserver/apps/portfolio` (it contains `despliegue/` and `README.md`), or rsync its `despliegue/dist/` back into the live `dist/`. Run `docker compose up -d --wait` in the deploy directory only if `compose.yaml` or `nginx.conf` changed. Do not remove shared Docker images or touch other apps on the host.
