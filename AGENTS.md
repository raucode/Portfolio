# Portfolio deployment destination

The live site runs on Raúl's VPS, **rauserver** (it moved off `main-server`).

- Work in this checkout. Serve only the compiled `dist/`.
- SSH alias: `rauserver` on the work PC, `rau-server` on the home PC (same host).
- Destination: `/srv/rauserver/apps/portfolio/despliegue`; server map in `/srv/rauserver/MAPA.md`.
- Docker Compose project: `raul-portfolio`; service: `web`; origin `http://127.0.0.1:8102` (server-local only).
- Public: `https://www.raulabz.online`, via the host Nginx site `/etc/nginx/sites-available/portfolio-publico`.
- Follow `deployment/README.md` for backup, deployment, checks and rollback.
- Preserve ES/EN/PT, the three featured projects and expanded catalog, and the React resume route.
- Do not claim `www.raulabz.online` works until it is verified over HTTPS.
