import type { Tenant } from '../site';

// Stable shape IDs from the original Greenhaven plan. WordPress map IDs take precedence.
const existingSpaces: Record<string, string> = {
  'ace-hardware': '0', chiropractic: '1', 'jla-comics': '2',
  'through-the-looking-glass': '3', 'hair-and-nail': '4', 'greenhaven-bikes': '5',
  'manleys-donuts': '6', 'edokko-restaurant': '7', 'taco-bell': '8',
  'dollar-tree': '9', 'jaquelyns-hair': '10', 'incredible-pets': '13',
  'state-farm': '14', 'round-table-pizza': '15', walgreens: '16',
};
export function greenhavenMapId(tenant: Tenant): string | undefined {
  return tenant.mapId || existingSpaces[tenant.slug];
}
