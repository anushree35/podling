import type { Baby, Member, Outfit, Stage } from './types';

// Mirrors the scoring in 001_schema.sql (score_log, grow_baby, settle_week) so the app can
// show the result instantly; the database stays the source of truth.

export const OUTFITS: Outfit[] = [
  { id: 'sweatband', name: 'Pink sweatband', slot: 'head', unlock_level: 2, rarity: 'common' },
  { id: 'scrunchie', name: 'Silk scrunchie', slot: 'head', unlock_level: 3, rarity: 'common' },
  { id: 'sports-bra', name: 'Butter sports bra', slot: 'body', unlock_level: 4, rarity: 'common' },
  { id: 'mini-dumbbell', name: 'Tiny dumbbell', slot: 'held', unlock_level: 5, rarity: 'common' },
  { id: 'pilates-socks', name: 'Grip socks', slot: 'feet', unlock_level: 6, rarity: 'common' },
  { id: 'matcha', name: 'Matcha latte', slot: 'held', unlock_level: 8, rarity: 'rare' },
  { id: 'track-jacket', name: 'Retro track jacket', slot: 'body', unlock_level: 10, rarity: 'rare' },
  { id: 'crown', name: 'Gold crown', slot: 'head', unlock_level: 15, rarity: 'legendary' },
  { id: 'cape', name: 'Champion cape', slot: 'body', unlock_level: 20, rarity: 'legendary' },
];

export const xpToNext = (level: number) => level * 120;

export function stageFor(level: number): Stage {
  if (level >= 20) return 'legend';
  if (level >= 12) return 'athlete';
  if (level >= 6) return 'kiddo';
  if (level >= 2) return 'sprout';
  return 'egg';
}

export const STAGE_LABEL: Record<Stage, string> = { egg: 'Egg', sprout: 'Sprout', kiddo: 'Kiddo', athlete: 'Athlete', legend: 'Legend' };

export function pointsForWorkout(minutes: number) {
  return 10 + Math.min(20, Math.floor(minutes / 10) * 2);
}
export function pointsForMeal(protein_g: number) {
  return 5 + (protein_g >= 25 ? 3 : 0);
}

/** Add xp; returns the new baby and any outfits that just unlocked. */
export function feed(baby: Baby, pts: number, workout: boolean): { baby: Baby; unlocked: Outfit[] } {
  let { level, xp } = baby;
  xp += pts;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  const unlocked = OUTFITS.filter((o) => o.unlock_level <= level && !baby.unlocked.includes(o.id));
  return {
    baby: {
      ...baby,
      level,
      xp,
      stage: stageFor(level),
      strength: Math.min(100, baby.strength + (workout ? 2 : 0)),
      health: Math.min(100, baby.health + 1),
      mood: baby.mood === 'sad' || baby.mood === 'sleepy' ? 'happy' : baby.mood,
      unlocked: [...baby.unlocked, ...unlocked.map((o) => o.id)],
    },
    unlocked,
  };
}

/** Is each member on pace this week? Shields fill gaps so flare-ups never count against anyone. */
export function memberDone(m: Member) {
  return m.workouts + m.shields >= m.workout_goal && m.protein_days + m.shields >= m.nutrition_goal;
}

/** 0–1: how much of this week's pod goal is met. */
export function podProgress(members: Member[]) {
  if (!members.length) return 0;
  const need = members.reduce((s, m) => s + m.workout_goal + m.nutrition_goal, 0);
  const have = members.reduce((s, m) => s + Math.min(m.workout_goal, m.workouts + m.shields) + Math.min(m.nutrition_goal, m.protein_days + m.shields), 0);
  return need ? have / need : 0;
}

export function moodLine(baby: Baby, progress: number): string {
  if (baby.mood === 'shielded') return `${baby.name} is resting under a Recovery Shield. Streak safe.`;
  if (progress >= 1) return `${baby.name} is thriving! Weekly goal met.`;
  if (progress >= 0.6) return `${baby.name} is pumped. Almost there this week.`;
  if (progress >= 0.3) return `${baby.name} is warming up. Keep the check-ins coming.`;
  return `${baby.name} is hungry for check-ins.`;
}
