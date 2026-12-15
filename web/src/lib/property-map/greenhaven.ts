import type { Tenant } from '../site';
import mapIds from '../../../../wordpress/plugins/centers-content/greenhaven-map-ids.json' with { type: 'json' };

// Stable shape IDs from the original Greenhaven plan. WordPress map IDs take precedence.
const existingSpaces: Record<string, string> = mapIds;
export function greenhavenMapId(tenant: Tenant): string | undefined {
  return tenant.mapId || existingSpaces[tenant.slug];
}
