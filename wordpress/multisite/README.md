# Local WordPress Multisite

From the repository root, run `npm run wp:start`. The network runs on `http://localhost:8890`, with local login `admin` / `password`. Greenhaven uses the main dashboard at `/wp-admin/`; Carmichael and Sunrise & Cirby use `/carmichael/wp-admin/` and `/sunrise-cirby/wp-admin/`. Greenhaven sample content is loaded only when the main site is first initialized; existing content is never reseeded at startup. The other dashboards start without center content. Stop the network with `npm run wp:stop`.

To connect the front-end development server, set `WP_URL=http://localhost:8890` in `web/.env`, then run `npm run dev` from `web`. The development server caches content; restart it after a WordPress change. Local Multisite saves do not trigger live-site builds.

See the root README for the hosted network and deployment configuration.
