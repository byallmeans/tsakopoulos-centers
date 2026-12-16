# Tsakopoulos shopping center sites

Websites for Greenhaven Plaza, Carmichael Village and Sunrise & Cirby.

- **WordPress is the editor only.** One Multisite network gives each center its own dashboard and content. Nobody visits it except editors.
- **Each center's public site is static HTML** built by Astro from WordPress content and hosted on Cloudflare.
- **Publishing in WordPress rebuilds the live sites** in about two to three minutes.

```
wordpress/
  plugins/centers-content/   content types, editing fields, site API, build trigger, lockdown
  themes/centers-headless/   sends visitors to the login screen; simplified dashboard
  seed/                      sample content and local network setup
  multisite/                 local WordPress Multisite configuration
web/                         Astro front end, shared by every center
  sites/<center>/           center-specific colors, public URL and assets
  src/pages/                 Home, Directory, category pages, tenant pages, Visit/About/Leasing
.github/workflows/deploy.yml build and deploy on push, publish, or pull request (preview)
```

## Run it locally

Needs Node 22+. WordPress needs Docker Desktop (for `wp-env`).

**Front end only, with sample data** (no WordPress needed):

```sh
cd web
npm install
npm run dev            # http://localhost:4321
```

**With a local WordPress:**

```sh
npm install            # in the repo root
npm run wp:start       # http://localhost:8890/greenhaven/wp-admin  (admin / password)
cd web
cp .env.example .env   # set WP_URL=http://localhost:8890/greenhaven
npm run dev
```

The local network also creates dashboards at `/carmichael/wp-admin/` and `/sunrise-cirby/wp-admin/`. Each newly created subsite receives its own starter content; starting WordPress again does not overwrite edits. Carmichael and Sunrise Cirby Plaza include details from the supplied leasing brochures; tenant lists and leasing information should be confirmed before launch. `npm run wp:stop` stops the network. Local WordPress edits do not publish live sites; restart the Astro dev server to refresh its cached content.

The network's required main site is an administrative hub and is hidden from the center switcher. Network administrators can still access it through Network Admin.

## Working with another developer

- Share this repository. Code moves through git; content lives in WordPress.
- Point `WP_URL` in `web/.env` at the appropriate center's WordPress subsite to work against its content, or leave it empty to use `wordpress/seed`.
- Never push a local database over the hosted one once real tenant details are in it.
- Secrets (WordPress passwords, GitHub and Cloudflare tokens) go in a password manager, never in git.
- `main` is protected: changes go through a pull request, and the `build (greenhaven)` check must pass before merging. Only `main` deploys.
- Day to day:
  ```sh
  git switch main && git pull
  git switch -c my-change
  # edit, then
  git commit -am "Describe the change"
  git push -u origin my-change
  gh pr create --fill
  ```
- Every push and pull request runs the build, so a red check means the site doesn't build.
- Before pushing, run `npm run build` in `web/`. It's the same command the workflow runs.
- Install packages with `npm install <name>` inside `web/` and commit the updated `package-lock.json` with it. The workflow uses `npm ci`, which fails if the lockfile and `package.json` disagree.
- Use the Node version in `.nvmrc` (`nvm use`). The workflow reads the same file.
- Pull requests from branches in this repo also upload a Cloudflare preview version; its link is in the workflow's Preview step.

## Content model

| Type | What it holds |
| --- | --- |
| Center | Name, H1 headline, short description, address, neighborhood, hours, leasing link, public site URL, hero video |
| Tenant | Center, category, directory number, map shape ID, suite, phone, website, logo, weekly hours, "where to find it", schema.org type, photo (featured image), description |
| Center page | Visit, About, Leasing and any other page, with SEO title and description |
| Category | Dining, Grocery & Essentials, Health & Personal Care, Services, Shops |

Hours are entered as `09:00-20:00` or `closed`. Each WordPress subsite owns its tenants and pages. Existing imported page slugs such as `greenhaven-visit` still become `/visit/`; new pages can use `visit` directly. A tenant at two centers is entered separately in each dashboard.

The build reads everything in one request: `GET /wp-json/centers/v1/site/{center}`.

To update a home page card, open **Tenants → Categories** in the center's WordPress dashboard and edit the category. Its name is the card title; **Home page card image** lets you choose an image from the media library. Clearing the image restores the bundled default where one exists. Categories with no tenants do not appear on the home page.

## Interactive maps

`web/src/components/MapSlot.astro` is a placeholder on the Directory page and on each tenant page. Replace its markup with the map embed. On tenant pages it receives `tenant` (the tenant slug); the tenant's map shape ID is available as `t.mapId` in `src/pages/directory/[tenant].astro` if the map needs it.

## Deploying

1. **WordPress host:** choose a host that supports subdirectory Multisite. Create subsites at `/greenhaven/`, `/carmichael/` and `/sunrise-cirby/`, network-activate the plugin and enable and activate the theme for each. Set the `centers_center_slug` option on each subsite to its corresponding slug, create its Center entry with that slug, and set permalinks to "Post name". Then add in the network's `wp-config.php`:
   ```php
   define( 'CENTERS_GITHUB_REPO', 'owner/tsakopoulos-centers' );
   define( 'CENTERS_GITHUB_TOKEN', '…' ); // fine-grained token: this repo, Contents read & write
   ```
2. **GitHub repository secrets** (Settings → Secrets and variables → Actions):
   - `CLOUDFLARE_API_TOKEN`: set. Made from Cloudflare's "Edit Cloudflare Workers" template, no IP filter (GitHub's runners change IPs). Renew it before it expires.
   - `CLOUDFLARE_ACCOUNT_ID`: set.
   - `WP_URL`: not set yet. Add the Multisite network root (for example `https://cms.example.com`, without a center path) once WordPress is hosted. The workflow appends the center slug. Until then builds use `wordpress/seed`.
   Without the Cloudflare secrets the build still runs and the deploy is skipped with a notice.
3. **Cloudflare:** the account's workers.dev subdomain is `byallmeans`. Each center deploys as its own Worker:

   | Center | Worker | Preview address |
   | --- | --- | --- |
   | Greenhaven Plaza | `greenhaven-plaza` | https://greenhaven-plaza.byallmeans.workers.dev |

   To redeploy by hand: Actions → Build and deploy → Run workflow on `main`.
4. **Launch on the real domain:** add the domain to Cloudflare, uncomment `routes` in `web/sites/greenhaven/wrangler.jsonc`, and add `"workers_dev": false` there so the preview address stops serving a duplicate copy.

Editors also get an **Update live sites** button in the WordPress toolbar. If a build trigger fails, WordPress shows the reason at the top of the admin.

## Preparing Carmichael Village or Sunrise & Cirby

1. Replace the placeholder URL and colors in `web/sites/<slug>/site.config.mjs`, and add center-specific photos.
2. Complete its Center entry, tenants and starter pages in its WordPress subsite (or edit `wordpress/seed/<slug>.json` for front-end-only work). Existing local subsites can receive missing starter entries without overwriting edits: from `wordpress/multisite`, run `../../node_modules/.bin/wp-env run cli wp eval-file wp-content/centers-seed/seed.php <slug> missing-only --url=http://localhost:8890/<slug>`.
   The starter tenant lists and leasing contacts come from the provided brochures and need confirmation before launch; vacancy and hours are intentionally omitted.
3. When ready to deploy, add its Worker configuration, add `<slug>` to the `center` list in `.github/workflows/deploy.yml`, and add `build (<slug>)` to the required checks in the `main` ruleset (Settings → Rules → Rulesets).
4. Preview the sample pages locally with `WP_URL= CENTER=<slug> npm run dev` from `web/`.

## Placeholders to replace before launch

- Logo: `src/components/Logo.astro` draws a stand-in wordmark.
- Hero photos in `web/sites/greenhaven/assets/` are cropped from the mockups; add the drone footage URL to the center in WordPress.
- Tenant details other than Ace Hardware are names and categories only. Ace's hours and copy come from the mockup and need checking.
- Greenhaven featured tenant logos are included with the site. Set "Logo" in WordPress to replace an included logo; tenants without a logo show their name in the home page strip.
- The leasing broker link (set "Leasing link" on the center; until then Leasing goes to `/leasing/`).
- Center coordinates (latitude/longitude) for structured data.
