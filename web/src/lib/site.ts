import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads one center's content at build time.
 * With WP_URL set, it reads the WordPress site API; without it, the sample data in wordpress/seed.
 */

export type Hours = Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', string>>;
export type Image = { url: string; width: number; height: number; alt?: string } | null;

export interface Center {
  slug: string;
  name: string;
  headline: string | null;
  intro: string | null;
  address: { street: string | null; city: string | null; region: string | null; postal: string | null };
  neighborhood: string | null;
  phone: string | null;
  geo: { lat: number; lng: number } | null;
  hours: Hours | null;
  hoursNote: string | null;
  leasingUrl: string | null;
  siteUrl: string | null;
  heroVideoUrl: string | null;
  heroImage: Image;
}

export interface Tenant {
  slug: string;
  name: string;
  number: number | null;
  mapId: string | null;
  category: string | null;
  suite: string | null;
  street: string | null;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  locationNote: string | null;
  schemaType: string | null;
  featured: boolean;
  description: string | null;
  hours: Hours | null;
  photo: Image;
  // Added here:
  path: string;
  categoryName: string | null;
}

export interface Category { slug: string; name: string; path: string; count: number; cardImageUrl: string | null }
export interface Page { slug: string; title: string; seoTitle: string | null; seoDescription: string | null; html: string; path: string }

export interface Site {
  center: Center;
  categories: Category[];
  tenants: Tenant[];
  pages: Page[];
}

export const CENTER: string = import.meta.env.CENTER ?? process.env.CENTER ?? 'greenhaven';

let cached: Promise<Site> | undefined;

export function getSite(): Promise<Site> {
  cached ??= load();
  return cached;
}

async function load(): Promise<Site> {
  const wp = process.env.WP_URL?.replace(/\/$/, '');
  let raw: any;
  if (wp) {
    const url = `${wp}/wp-json/centers/v1/site/${CENTER}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Couldn't load ${url}: HTTP ${res.status}`);
    raw = await res.json();
  } else {
    const file = path.resolve(process.cwd(), '..', 'wordpress', 'seed', `${CENTER}.json`);
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  return normalize(raw);
}

function normalize(raw: any): Site {
  const categoryNames = new Map<string, string>(raw.categories.map((c: any) => [c.slug, c.name]));
  const greenhavenLogos = new Set(['ace-hardware', 'dollar-tree', 'incredible-pets', 'round-table-pizza', 'taco-bell', 'walgreens']);
  const tenants: Tenant[] = raw.tenants
    .map((t: any) => ({
      slug: t.slug,
      name: t.name,
      number: t.number ?? null,
      mapId: t.mapId ?? null,
      category: t.category ?? null,
      suite: t.suite ?? null,
      street: t.street ?? null,
      phone: t.phone ?? null,
      website: t.website ?? null,
      logoUrl: t.logoUrl || (raw.center.slug === 'greenhaven' && greenhavenLogos.has(t.slug) ? `/images/greenhaven/tenants/${t.slug}.png` : null),
      locationNote: t.locationNote ?? null,
      schemaType: t.schemaType ?? null,
      featured: Boolean(t.featured),
      description: t.description ?? null,
      hours: t.hours && Object.keys(t.hours).length ? t.hours : null,
      photo: t.photo ?? null,
      path: `/directory/${t.slug}/`,
      categoryName: t.category ? categoryNames.get(t.category) ?? null : null,
    }))
    .sort((a: Tenant, b: Tenant) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name));

  const categories: Category[] = raw.categories
    .map((c: any) => ({
      slug: c.slug,
      name: c.name,
      path: `/directory/category/${c.slug}/`,
      count: tenants.filter((t) => t.category === c.slug).length,
      cardImageUrl: c.cardImageUrl || null,
    }))
    .filter((c: Category) => c.count > 0);

  const pages: Page[] = raw.pages.map((p: any) => ({ ...p, path: `/${p.slug}/` }));

  return { center: raw.center, categories, tenants, pages };
}

/* Helpers used across pages */

export function streetLine(site: Site, t?: Tenant): string {
  const street = t?.street ?? site.center.address.street ?? '';
  return t?.suite ? `${street}, Ste ${t.suite}` : street;
}

export function cityLine(site: Site): string {
  const a = site.center.address;
  return [a.city, [a.region, a.postal].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}

export function directionsUrl(site: Site, t?: Tenant): string {
  const dest = [t?.name ?? site.center.name, streetLine(site, t), cityLine(site)].join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export function leasingHref(site: Site): string {
  return site.center.leasingUrl ?? '/leasing/';
}

/** A short, specific description for tenants that don't have one yet. */
export function fallbackDescription(site: Site, t: Tenant): string {
  const where = t.suite ? `in Suite ${t.suite} at ${site.center.name}` : `at ${site.center.name}`;
  const kind = t.categoryName ? ` (${t.categoryName.toLowerCase()})` : '';
  return `${t.name}${kind} is ${where}, ${site.center.address.street} in ${site.center.address.city}.`;
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
