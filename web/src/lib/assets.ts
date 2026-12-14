import type { ImageMetadata } from 'astro';
import { CENTER } from './site';

// Per-center images that ship with the code (hero photos). Files: sites/<center>/assets/<name>.jpg
const files = import.meta.glob<{ default: ImageMetadata }>('/sites/*/assets/*.{jpg,jpeg,png,webp}', { eager: true });

export function centerAsset(name: string): ImageMetadata | undefined {
  const match = Object.entries(files).find(([p]) => p.startsWith(`/sites/${CENTER}/assets/${name}.`));
  return match?.[1].default;
}
