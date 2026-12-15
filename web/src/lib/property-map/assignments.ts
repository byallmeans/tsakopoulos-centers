import type { Tenant } from '../site';
import { greenhavenMapId } from './greenhaven.ts';

/** Match only unambiguous, existing spaces so a map never links to the wrong tenant. */
export function mapAssignments(tenants: Tenant[], shapeIds: string[]) {
  const shapes = new Set(shapeIds);
  const candidates = new Map<string, Tenant[]>();
  const unavailable = new Set<string>();
  for (const tenant of tenants) {
    const id = greenhavenMapId(tenant);
    if (id === undefined) continue;
    if (!shapes.has(id)) {
      unavailable.add(tenant.slug);
      continue;
    }
    const matches = candidates.get(id) ?? [];
    matches.push(tenant);
    candidates.set(id, matches);
  }
  const byShape = new Map<string, Tenant>();
  for (const [id, matches] of candidates) {
    if (matches.length === 1) byShape.set(id, matches[0]);
    else for (const tenant of matches) unavailable.add(tenant.slug);
  }
  return { byShape, unavailable };
}
