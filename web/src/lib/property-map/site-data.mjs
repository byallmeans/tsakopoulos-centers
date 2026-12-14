import { validateSchematicMap } from './schematic-data.mjs';

/** Shared validation and directory ordering for the builder and browser. */
export function directoryShops(shops) {
  return shops.filter(shop => shop.listed).sort((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id)
  );
}

export function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function validateSite(site) {
  const require = (condition, message) => { if (!condition) throw new Error(`Invalid site data: ${message}`); };
  const point = value => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
  const polygon = value => Array.isArray(value) && value.length >= 3 && value.every(point) && Math.abs(value.reduce((area, p, i) => { const q = value[(i + 1) % value.length]; return area + p[0] * q[1] - q[0] * p[1]; }, 0)) > 0;
  const localAsset = value => typeof value === 'string' && /^assets\/[a-z0-9-]+\.(png|jpg|webp)$/.test(value);
  require(site && typeof site === 'object', 'expected an object');
  require(typeof site.id === 'string' && /^[a-z][a-z0-9-]*$/.test(site.id), 'id must be a safe unique identifier');
  require(typeof site.name === 'string' && site.name.trim(), 'name is required');
  if(['map-only','directory'].includes(site.presentation)) {
    require(site.map?.kind==='schematic','unsupported map-only profile');
    validateSchematicMap(site.map);
    if(site.connectedPlan){
      require(Array.isArray(site.connectedPlan.assets)&&site.connectedPlan.assets.every(localAsset),'invalid connected plan assets');
      require(Array.isArray(site.connectedPlan.additions),'missing connected plan additions');
      const ids=new Set(site.map.shops.map(s=>s.id));
      for(const shop of site.connectedPlan.additions){
        require(typeof shop.id==='string'&&/^[a-z0-9-]+$/.test(shop.id)&&!ids.has(shop.id),'duplicate or invalid connected shop');ids.add(shop.id);
        require(typeof shop.name==='string'&&shop.name.trim()&&typeof shop.listed==='boolean'&&polygon(shop.footprint)&&shop.approximate===true,'invalid approximate shop');
      }
    }
    return site;
  }
  require(site.presentation===undefined&&site.map?.kind===undefined,'unsupported presentation');
  for (const field of ['heroLines', 'address']) require(Array.isArray(site[field]) && site[field].length && site[field].every(v => typeof v === 'string' && v.trim()), `${field} must contain text`);
  for (const value of [site.directionsUrl, site.photoCredit?.url]) {
    let url; try { url = new URL(value); } catch { require(false, 'invalid external URL'); }
    require(url.protocol === 'https:', 'external links must use HTTPS');
  }
  require(typeof site.photoCredit?.label === 'string', 'photo credit is required');
  require(localAsset(site.heroImage) && localAsset(site.map?.groundImage), 'invalid asset path');
  const map = site.map;
  require(polygon(map.site), 'site boundary must be a polygon');
  require(Array.isArray(map.groundImageSize) && map.groundImageSize.length === 2 && map.groundImageSize.every(n => Number.isFinite(n) && n > 0), 'invalid artwork size');
  require(map.projection && ['originX', 'originY', 'xScale', 'yScale', 'heightScale'].every(k => Number.isFinite(map.projection[k])), 'invalid projection');
  require(['xScale', 'yScale', 'heightScale'].every(k => map.projection[k] > 0), 'projection scales must be positive');
  for (const key of ['groundCutouts', 'artworkCutouts']) require(Array.isArray(map[key]) && map[key].every(polygon), `invalid ${key}`);
  require(Array.isArray(map.labels) && map.labels.every(l => typeof l.text === 'string' && point(l.position) && Number.isFinite(l.angle) && Number.isFinite(l.size) && l.size > 0 && Number.isFinite(l.letterSpacing)), 'invalid street labels');
  require(Array.isArray(map.shops) && map.shops.length > 0, 'shops are required');
  const ids = new Set();
  for (const shop of map.shops) {
    require(typeof shop.id === 'string' && /^[a-z0-9-]+$/.test(shop.id) && !ids.has(shop.id), 'shop IDs must be unique stable strings');
    ids.add(shop.id);
    require(typeof shop.name === 'string' && shop.name.trim(), `missing shop name: ${shop.id}`);
    require(typeof shop.listed === 'boolean', `missing listed flag: ${shop.id}`);
    require(polygon(shop.footprint), `invalid footprint: ${shop.id}`);
    require(Number.isFinite(shop.height) && shop.height > 0, `invalid height: ${shop.id}`);
    require(Array.isArray(shop.storefront) && shop.storefront.length === 2 && shop.storefront.every(point) && Math.hypot(shop.storefront[1][0]-shop.storefront[0][0], shop.storefront[1][1]-shop.storefront[0][1]) > 0, `invalid storefront: ${shop.id}`);
    require(shop.wallOverrides && typeof shop.wallOverrides === 'object', `missing wall configuration: ${shop.id}`);
    for (const [edge, override] of Object.entries(shop.wallOverrides)) {
      require(/^\d+$/.test(edge) && Number(edge) < shop.footprint.length, `unknown wall: ${shop.id}/${edge}`);
      require(override && (override.hidden === true || point(override.end)), `invalid wall override: ${shop.id}/${edge}`);
    }
  }
  require(map.shops.some(s => s.listed), 'at least one listed shop is required');
  return site;
}
