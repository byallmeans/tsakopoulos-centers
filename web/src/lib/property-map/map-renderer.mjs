import { drawStorefront } from './building-style.mjs';
import { renderSchematicMap } from './schematic-renderer.mjs';
import { renderMarkers } from './map-markers.mjs';
import { escapeHtml } from './site-data.mjs';

/** Pure SVG renderer. All property geometry is supplied by validated site data. */
export function renderMap(map, width, { namespace = 'site' } = {}) {
  if (!Number.isFinite(width) || width < 40) throw new RangeError('Map width must be at least 40px');
  if(map.kind==='schematic') return renderSchematicMap(map,width);
  const small = width < 520;
  const { originX, originY, xScale, yScale, heightScale } = map.projection;
  const project = (x, y, z = 0) => {
    const u = originY - y, v = x - originX;
    return [xScale * u - xScale * v, yScale * u + yScale * v - heightScale * z];
  };
  const bounds = map.site.map(([x, y]) => project(x, y));
  if (!small) for (const label of map.labels) bounds.push(project(...label.position));
  for (const shop of map.shops) for (const point of shop.footprint) {
    bounds.push(project(...point), project(...point, shop.height));
  }
  const minX = Math.min(...bounds.map(p => p[0])), maxX = Math.max(...bounds.map(p => p[0]));
  const minY = Math.min(...bounds.map(p => p[1])), maxY = Math.max(...bounds.map(p => p[1]));
  const padding = 6, scale = (width - padding * 2) / (maxX - minX);
  const height = (maxY - minY) * scale + padding * 2;
  const position = (x, y, z = 0) => {
    const p = project(x, y, z);
    return [padding + (p[0] - minX) * scale, padding + (p[1] - minY) * scale];
  };
  const points = polygon => polygon.map(p => position(...p).map(v => v.toFixed(2)).join(',')).join(' ');
  const id = suffix => `${namespace}-${suffix}`;
  let svg = '';
  const polygon = (shape, fill, extra = '') => { svg += `<polygon points="${points(shape)}" fill="${fill}" ${extra}/>`; };
  const line = (shape, stroke, strokeWidth, extra = '') => { svg += `<polyline points="${points(shape)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" ${extra}/>`; };
  const cutouts = shapes => shapes.map(shape => `<polygon points="${points(shape)}" fill="black"/>`).join('');
  const mask = (name, shapes) => `<mask id="${id(name)}" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="white"/>${cutouts(shapes)}</mask>`;
  svg += `<defs>${mask('ground-cutout', map.groundCutouts)}</defs><g mask="url(#${id('ground-cutout')})">`;
  polygon(map.site, 'var(--gh-ground)');
  const origin = position(0, 0), axisX = position(1, 0), axisY = position(0, 1);
  const matrix = [axisX[0]-origin[0], axisX[1]-origin[1], axisY[0]-origin[0], axisY[1]-origin[1], ...origin];
  svg += `<defs><clipPath id="${id('source-site')}"><polygon points="${points(map.site)}"/></clipPath>${mask('source-ground', [...map.shops.map(s => s.footprint), ...map.artworkCutouts])}</defs>`;
  svg += `<g clip-path="url(#${id('source-site')})" mask="url(#${id('source-ground')})"><image href="${escapeHtml(map.groundImage)}" width="${map.groundImageSize[0]}" height="${map.groundImageSize[1]}" transform="matrix(${matrix.join(' ')})" preserveAspectRatio="none"/></g></g>`;

  const depth = shop => shop.footprint.reduce((sum, [x,y]) => sum+xScale*(originY-y)+xScale*(x-originX), 0)/shop.footprint.length;
  for (const shop of [...map.shops].sort((a,b) => depth(a)-depth(b))) {
    const shape = shop.footprint, z = shop.height;
    svg += `<g data-shop="${shop.id}" class="shop-building">`;
    for (let j=0; j<shape.length; j++) {
      const override = shop.wallOverrides[j];
      if (override?.hidden) continue;
      const a = shape[j], b = override?.end ?? shape[(j+1)%shape.length];
      if (b[0]>a[0] || b[1]>a[1]) polygon([[...a,0],[...b,0],[...b,z],[...a,z]], b[1]>a[1]?'var(--gh-wall-light)':'var(--gh-wall)');
    }
    polygon(shape.map(p => [...p,z]), 'var(--gh-roof)', `data-roof="${shop.id}" stroke="var(--gh-edge)" stroke-width=".65" stroke-linejoin="round"`);
    drawStorefront(shop,polygon,line);
    svg += '</g>';
  }
  if (!small) for (const label of map.labels) {
    const q=position(...label.position);
    svg += `<text x="${q[0]}" y="${q[1]}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${label.size}" fill="var(--gh-mark)" letter-spacing="${label.letterSpacing}" transform="rotate(${label.angle} ${q[0]} ${q[1]})">${escapeHtml(label.text)}</text>`;
  }
  const numbered=renderMarkers(map.shops,width,height,shop=>{
    const center=shop.footprint.reduce((sum,p)=>[sum[0]+p[0],sum[1]+p[1]],[0,0]).map(v=>v/shop.footprint.length);
    return position(...center,shop.height);
  });
  return {svg:svg+numbered.svg,width,height,markers:numbered.markers};
}
