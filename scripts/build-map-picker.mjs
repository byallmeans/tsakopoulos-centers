import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { renderMap } from '../web/src/lib/property-map/map-renderer.mjs';

// Keep the WordPress picker in sync with the public Greenhaven plan.
const source = new URL('../web/sites/greenhaven/map.json', import.meta.url);
const output = new URL('../wordpress/plugins/centers-content/admin/', import.meta.url);
const { map } = JSON.parse(await readFile(source, 'utf8'));
const result = renderMap({ ...map, showMarkers: false }, 900);
const files = {
  'greenhaven-map.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${result.width} ${result.height}" role="group" aria-label="Greenhaven Plaza spaces">${result.svg}</svg>\n`,
  'greenhaven-spaces.json': `${JSON.stringify(map.shops.map(({ id, suite }) => ({ id, suite })), null, 2)}\n`,
};
for (const [name, contents] of Object.entries(files)) {
  const file = new URL(name, output);
  if (process.argv.includes('--check')) {
    if (await readFile(file, 'utf8') !== contents) throw new Error(`${name} is out of date; run node scripts/build-map-picker.mjs`);
  } else {
    await writeFile(file, contents);
    console.log(`Updated ${fileURLToPath(file)}`);
  }
}
