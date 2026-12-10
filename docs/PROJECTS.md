# Portfolio catalog

Reviewed on 2026-10-10 against Second Brain, local source and running deployments.

Updated on 2026-12-10: three featured projects: **Sauron**, **Exocortex**, **Hackaton**. They show IT operations, a Rust workstation with a public demo and a deployed interactive product. Other projects appear behind “View more”. Only public repositories are linked as source code. Second Brain, Raupanel, the financial system and Minecraft Admin are out of service: they stay in the catalog with `"status": "inactive"`, which renders an INACTIVE badge, a dimmed preview and no live links, and places them at the end of "View more". Remove the field to make one active again.

| Project | Observed deployment | Portfolio treatment |
| --- | --- | --- |
| Sauron | Public sign-in at sauron.valedocerrado.com.br; business beta deployed | Featured; screenshot of the actual UI with demo tickets from the 2026-10-08 review |
| Exocortex | Public demo at exocortex.raulabz.online | Featured; crop of the desktop (Tasks + Memory panels) rendered from the local build with browser-only demo data |
| Second Brain | Inactive | Shown as inactive; also listed as past work "(inactive)" in the Experience section |
| Hackaton | Public site at hackaton.raulabz.online, HTTP 200 | Featured; new live screenshot; game in development |
| Infrastructure viewer | Public presentation at visor.valedocerrado.com.br, HTTP 200 | More; public landing screenshot; application access restricted |
| Gardenia Z | landing-gardenia-z.raulabz.online, HTTP 200 | More; live landing screenshot; game in development, beta testing |
| Raupanel | Inactive (depended on Second Brain) | Shown as inactive; sign-in screenshot kept, link removed |
| RDX Entertainment | rdxentertainment.raulabz.online, HTTP 200 | More; live public screenshot; independent studio founded by Raul |
| RauCompras | raupanel.raulabz.online/compras/, HTTP 200 | More; live sign-in screenshot; account required |
| Financial system | Inactive | Shown as inactive; no screenshot or link |
| Minecraft Admin | Inactive | Shown as inactive; no screenshot or link |
| Flappy Duck | flappy-duck-landing.vercel.app, HTTP 200 | More; retained screenshot and public source |
| Rust Auth System | Public raucode/rust-auth-system repository | More; reusable component, not presented as a deployed public product |
| Rust Subscription component | Public repository retained from original portfolio | More; reusable component, not presented as a deployed public product |

Raw browser evidence is kept outside the public source at `/home/rau/Documentos/Portfolio-2026-10-10/evidence/`. No credentials, private financial records, internal network addresses or production inventory are included in the public screenshots.

The infrastructure section is grounded in Second Brain's infrastructure project and observed running services: a server Raul configured, Linux, Proxmox, Docker, Nginx, Cloudflare, Zabbix and Grafana. It makes no uptime, customer-count or performance claims.
