// Same logic as src/lib/cycle.ts in the app (Edge Functions can't import app code).

export type Phase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | 'unknown';

/** Day 1 = first day of the last period. */
export function cycleDay(lastStart: string | null | undefined, today: Date, cycleLength = 28): number | null {
  if (!lastStart) return null;
  const start = new Date(lastStart + 'T00:00:00Z');
  const days = Math.floor((Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - start.getTime()) / 86_400_000);
  if (days < 0) return null;
  return (days % cycleLength) + 1;
}

/** A rough phase guide (ovulation ~14 days before the next period). Cycles vary; this is a nudge, not a diagnosis. */
export function phaseFor(day: number | null, cycleLength = 28, periodLength = 5): Phase {
  if (!day) return 'unknown';
  const ovulation = Math.max(periodLength + 2, cycleLength - 14);
  if (day <= periodLength) return 'menstrual';
  if (day < ovulation - 1) return 'follicular';
  if (day <= ovulation + 1) return 'ovulatory';
  return 'luteal';
}
