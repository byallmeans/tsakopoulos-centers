import type { Hours } from './site';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const DAY_NAMES: Record<string, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};
const SCHEMA_DAYS: Record<string, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

/** "09:00" → "9:00 AM", or "9am" when compact. */
export function formatTime(t: string, compact = false): string {
  const [h, m] = t.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  const ampm = h < 12 || h === 24 ? 'AM' : 'PM';
  if (compact) return `${hour}${m ? `:${String(m).padStart(2, '0')}` : ''}${ampm.toLowerCase()}`;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function formatRange(value: string, compact = false): string {
  if (value === 'closed') return 'Closed';
  if (value === 'unknown') return 'Hours unavailable';
  const [open, close] = value.split('-');
  return `${formatTime(open, compact)} – ${formatTime(close, compact)}`;
}

/** Short description for the center's home page. */
export function formatHoursSummary(group: { days: string; value: string }): string {
  if (group.value === 'closed') return `Closed ${group.days.toLowerCase()}`;
  if (group.value === 'unknown') return `${group.days}: hours unavailable`;
  return `Open ${group.days.toLowerCase()} · ${formatRange(group.value, true)}`;
}

/** Groups consecutive days with the same hours: [{ days: 'Monday – Friday', value: '08:00-19:00' }]. */
export function groupHours(hours: Hours): { days: string; keys: string[]; value: string }[] {
  const groups: { keys: string[]; value: string }[] = [];
  for (const d of DAYS) {
    const value = hours[d] ?? 'unknown';
    const last = groups.at(-1);
    if (last && last.value === value) last.keys.push(d);
    else groups.push({ keys: [d], value });
  }
  return groups.map((g) => ({
    ...g,
    days:
      g.keys.length === 7
        ? 'Daily'
        : g.keys.length === 1
          ? DAY_NAMES[g.keys[0]]
          : `${DAY_NAMES[g.keys[0]]} – ${DAY_NAMES[g.keys.at(-1)!]}`,
  }));
}

/** schema.org OpeningHoursSpecification for open days. */
export function openingHoursSpec(hours: Hours | null) {
  if (!hours) return undefined;
  return groupHours(hours)
    .filter((g) => g.value !== 'closed' && g.value !== 'unknown')
    .map((g) => {
      const [opens, closes] = g.value.split('-');
      return {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: g.keys.map((k) => SCHEMA_DAYS[k]),
        opens,
        closes,
      };
    });
}
