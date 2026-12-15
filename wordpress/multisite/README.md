# Local WordPress Multisite

From the repository root, run `npm run wp:start`. The network runs on `http://localhost:8890`, with local login `admin` / `password`. Dashboards are at `/greenhaven/wp-admin/`, `/carmichael/wp-admin/`, and `/sunrise-cirby/wp-admin/`. Each new subsite receives its starter content; existing content is never reseeded at startup. Carmichael and Sunrise Cirby Plaza start with content from the supplied leasing brochures that should be confirmed before launch. Stop the network with `npm run wp:stop`.

To connect the front-end development server, set `WP_URL=http://localhost:8890/greenhaven` in `web/.env`, then run `npm run dev` from `web`. The development server caches content; restart it after a WordPress change. Local Multisite saves do not trigger live-site builds.

See the root README for the hosted network and deployment configuration.
