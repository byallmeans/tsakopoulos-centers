import test from 'node:test';
import assert from 'node:assert/strict';
import { groupHours, formatRange, formatHoursSummary, openingHoursSpec } from '../src/lib/hours.ts';
import { mapAssignments } from '../src/lib/property-map/assignments.ts';
import { greenhavenMapId } from '../src/lib/property-map/greenhaven.ts';
import { readFileSync } from 'node:fs';
import { renderMap } from '../src/lib/property-map/map-renderer.mjs';

test('blank days remain unknown while explicit closed days stay closed', () => {
  const hours = { mon: '09:00-17:00', tue: 'closed' };
  const groups = groupHours(hours);
  assert.deepEqual(groups.map(({ days, value }) => [days, value]), [
    ['Monday', '09:00-17:00'], ['Tuesday', 'closed'], ['Wednesday – Sunday', 'unknown'],
  ]);
  assert.equal(formatRange('unknown'), 'Hours unavailable');
  assert.equal(formatRange('closed'), 'Closed');
  assert.equal(formatHoursSummary(groups[0]), 'Open monday · 9am – 5pm');
  assert.equal(formatHoursSummary(groups[1]), 'Closed tuesday');
  assert.equal(formatHoursSummary(groups[2]), 'Wednesday – Sunday: hours unavailable');
  assert.deepEqual(openingHoursSpec(hours).map(({ dayOfWeek }) => dayOfWeek), [['Monday']]);
});

test('clearing a location does not restore the legacy default', () => {
  assert.equal(greenhavenMapId({ slug: 'ace-hardware', mapId: '__none__' }), undefined);
  assert.equal(greenhavenMapId({ slug: 'ace-hardware', mapId: null }), '0');
});

test('conflicting map locations never link to either tenant', () => {
  const tenants = [
    { slug: 'ace-hardware', name: 'Ace Hardware', mapId: null },
    { slug: 'taco-bell', name: 'Taco Bell', mapId: '0' },
    { slug: 'walgreens', name: 'Walgreens', mapId: null },
    { slug: 'other', name: 'Other', mapId: 'missing' },
  ];
  const { byShape, unavailable } = mapAssignments(tenants, ['0', '8', '16']);
  assert.equal(byShape.has('0'), false);
  assert.equal(byShape.get('16').slug, 'walgreens');
  assert.deepEqual([...unavailable].sort(), ['ace-hardware', 'other', 'taco-bell']);
});

test('map markers stay anchored and scale with the map', () => {
  const map = JSON.parse(readFileSync(new URL('../sites/greenhaven/map.json', import.meta.url))).map;
  const small = renderMap(map, 720).markers;
  const large = renderMap(map, 1000).markers;
  assert.equal(small.length, large.length);
  const padding = map.layout.padding;
  for (let i = 0; i < small.length; i++) {
    assert.equal(small[i].id, large[i].id);
    for (const axis of ['x', 'y']) {
      assert.ok(Math.abs((small[i][axis] - padding) / (720 - 2 * padding) - (large[i][axis] - padding) / (1000 - 2 * padding)) < 1e-9);
    }
    assert.ok(Math.abs(small[i].radius / (720 - 2 * padding) - large[i].radius / (1000 - 2 * padding)) < 1e-9);
  }
});
