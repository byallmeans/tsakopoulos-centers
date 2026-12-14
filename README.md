# Tsakopoulos shopping center sites

Websites for Greenhaven Plaza, Carmichael Village and Sunrise & Cirby.

- **WordPress is the editor only.** One install holds all three centers. Nobody visits it except editors.
- **Each center's public site is static HTML** built by Astro from WordPress content and hosted on Cloudflare.
- **Publishing in WordPress rebuilds the live sites** in about two to three minutes.

```
wordpress/
  plugins/centers-content/   content types, editing fields, site API, build trigger, lockdown
  themes/centers-headless/   sends visitors to the login screen; simplified dashboard
  seed/                      sample content (greenhaven.json) and the script that loads it
web/                         Astro front end, shared by every center
  sites/greenhaven/          colors, public URL, hero photos, Cloudflare config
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
npm run wp:start       # http://localhost:8888/wp-admin  (admin / password), loads sample tenants
cd web
cp .env.example .env   # set WP_URL=http://localhost:8888
npm run dev
```

`npm run wp:seed` reloads the sample data. It updates existing posts by slug, so it's safe to run again.

## Working with another developer

- Share this repository. Code moves through git; content lives in WordPress.
- Point `WP_URL` in `web/.env` at the shared development WordPress to work against real content, or leave it empty to use `wordpress/seed`.
- Never push a local database over the hosted one once real tenant details are in it.
- Secrets (WordPress passwords, GitHub and Cloudflare tokens) go in a password manager, never in git.
- Pull requests get a Cloudflare preview link from the deploy workflow.

## Content model

| Type | What it holds |
| --- | --- |
| Center | Name, H1 headline, short description, address, neighborhood, hours, leasing link, public site URL, hero video |
| Tenant | Center, category, directory number, map shape ID, suite, phone, website, logo, weekly hours, "where to find it", schema.org type, photo (featured image), description |
| Center page | Visit, About, Leasing and any other page, with SEO title and description |
| Category | Dining, Grocery & Essentials, Health & Personal Care, Services, Shops |

Hours are entered as `09:00-20:00` or `closed`. Page slugs are stored as `{center}-{page}` (e.g. `greenhaven-visit`) so centers can share one install; the site still uses `/visit/`. A tenant at two centers can be saved as `taco-bell-carmichael` and still gets `/directory/taco-bell/`.

The build reads everything in one request: `GET /wp-json/centers/v1/site/{center}`.

## Interactive maps

`web/src/components/MapSlot.astro` is a placeholder on the Directory page and on each tenant page. Replace its markup with the map embed. On tenant pages it receives `tenant` (the tenant slug); the tenant's map shape ID is available as `t.mapId` in `src/pages/directory/[tenant].astro` if the map needs it.

## Deploying

1. **WordPress host** (Flywheel or Cloudways): upload the plugin and theme, activate both, set permalinks to "Post name", then add in `wp-config.php`:
   ```php
   define( 'CENTERS_GITHUB_REPO', 'owner/tsakopoulos-centers' );
   define( 'CENTERS_GITHUB_TOKEN', '…' ); // fine-grained token: this repo, Contents read & write
   ```
2. **GitHub repository secrets:** `WP_URL`, `CLOUDFLARE_API_TOKEN` (Workers edit), `CLOUDFLARE_ACCOUNT_ID`.
3. **Domain:** once it's on Cloudflare, uncomment `routes` in `web/sites/greenhaven/wrangler.jsonc`.

Editors also get an **Update live sites** button in the WordPress toolbar. If a build trigger fails, WordPress shows the reason at the top of the admin.

## Adding Carmichael Village or Sunrise & Cirby

1. Copy `web/sites/greenhaven` to `web/sites/<slug>` and change the colors, URL, Worker name and hero photos.
2. Add the center in WordPress (or a `wordpress/seed/<slug>.json` file).
3. Add `<slug>` to the `center` list in `.github/workflows/deploy.yml`.
4. Build locally with `CENTER=<slug> npm run dev`.

## Placeholders to replace before launch

- Logo: `src/components/Logo.astro` draws a stand-in wordmark.
- Hero photos in `web/sites/greenhaven/assets/` are cropped from the mockups; add the drone footage URL to the center in WordPress.
- Tenant details other than Ace Hardware are names and categories only. Ace's hours and copy come from the mockup and need checking.
- Tenant logos for the home page strip (set "Logo" on each featured tenant; names show until then).
- The leasing broker link (set "Leasing link" on the center; until then Leasing goes to `/leasing/`).
- Center coordinates (latitude/longitude) for structured data.
