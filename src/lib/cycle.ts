import type { Phase } from './types';

// Mirrors supabase/functions/_shared/cycle.ts.

export function cycleDay(lastStart: string | undefined, today = new Date(), cycleLength = 28): number | null {
  if (!lastStart) return null;
  const [y, m, d] = lastStart.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.floor((now - start) / 86_400_000);
  if (days < 0) return null;
  return (days % cycleLength) + 1;
}

export function phaseFor(day: number | null, cycleLength = 28, periodLength = 5): Phase {
  if (!day) return 'unknown';
  const ovulation = Math.max(periodLength + 2, cycleLength - 14);
  if (day <= periodLength) return 'menstrual';
  if (day < ovulation - 1) return 'follicular';
  if (day <= ovulation + 1) return 'ovulatory';
  return 'luteal';
}

export const PHASE_COPY: Record<Phase, { label: string; workout: string; food: string }> = {
  menstrual: { label: 'Menstrual', workout: 'Gentle movement, walks, stretching. Rest counts.', food: 'Iron + warmth: lentils, greens, ginger.' },
  follicular: { label: 'Follicular', workout: 'Energy is rising: a good time to push strength.', food: 'Fresh, light, lots of fiber.' },
  ovulatory: { label: 'Ovulatory', workout: 'Peak power: try a PR or a harder class.', food: 'Protein + antioxidants: berries, fish.' },
  luteal: { label: 'Luteal', workout: 'Steady and moderate. Lower the intensity late in the phase.', food: 'Complex carbs + magnesium: oats, dark chocolate.' },
  unknown: { label: 'Not tracking', workout: 'Listen to your energy today.', food: 'Protein and plants at every meal.' },
};

export function isoDay(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Monday of this week, as YYYY-MM-DD. */
export function weekStart(d = new Date()): string {
  const m = new Date(d);
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDay(m);
}
