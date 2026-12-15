import { openingHoursSpec } from './hours';
import { cityLine, fallbackDescription, stripHtml, streetLine, type Site, type Tenant } from './site';

/** Absolute URL on the public site. */
export const abs = (site: URL | string, p: string) => new URL(p, site).toString();

const centerId = (base: URL) => abs(base, '/#center');

function postalAddress(site: Site, t?: Tenant) {
  const a = site.center.address;
  return {
    '@type': 'PostalAddress',
    streetAddress: streetLine(site, t) || undefined,
    addressLocality: a.city ?? undefined,
    addressRegion: a.region ?? undefined,
    postalCode: a.postal ?? undefined,
    addressCountry: 'US',
  };
}

export function centerSchema(site: Site, base: URL) {
  const c = site.center;
  return [
    {
      '@type': 'ShoppingCenter',
      '@id': centerId(base),
      name: c.name,
      description: c.intro ?? undefined,
      url: abs(base, '/'),
      telephone: c.phone ?? undefined,
      address: postalAddress(site),
      geo: c.geo ? { '@type': 'GeoCoordinates', latitude: c.geo.lat, longitude: c.geo.lng } : undefined,
      openingHoursSpecification: openingHoursSpec(c.hours),
      containsPlace: site.tenants.map((t) => ({ '@id': abs(base, `${t.path}#business`) })),
    },
    {
      '@type': 'WebSite',
      '@id': abs(base, '/#website'),
      url: abs(base, '/'),
      name: c.name,
      about: { '@id': centerId(base) },
    },
  ];
}

export function tenantSchema(site: Site, base: URL, t: Tenant) {
  return {
    '@type': t.schemaType || 'Store',
    '@id': abs(base, `${t.path}#business`),
    name: t.name,
    url: abs(base, t.path),
    sameAs: t.website ?? undefined,
    description: t.description ? stripHtml(t.description) : fallbackDescription(site, t),
    telephone: t.phone ?? undefined,
    image: t.photo ? abs(base, t.photo.url) : undefined,
    logo: t.logoUrl ?? undefined,
    address: postalAddress(site, t),
    openingHoursSpecification: openingHoursSpec(t.hours),
    containedInPlace: { '@id': centerId(base) },
  };
}

export function breadcrumbs(base: URL, items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: abs(base, item.path),
    })),
  };
}

export function itemList(base: URL, tenants: Tenant[]) {
  return {
    '@type': 'ItemList',
    itemListElement: tenants.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: abs(base, t.path),
      name: t.name,
    })),
  };
}

/** Wraps nodes in one @graph and drops undefined values. */
export function graph(...nodes: unknown[]) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.flat() }).replace(/</g, '\\u003c');
}

export { cityLine };
