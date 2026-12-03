import { Platform } from 'react-native';

import type { Baby } from './types';

/** Shared with the iOS Home Screen widget (targets/widget) through an App Group. */
export const APP_GROUP = 'group.app.podling';

type Storage = { set(key: string, value: string | number): void };
type StorageClass = { new (group: string): Storage; reloadWidget(name?: string): void };

let storage: Storage | null | undefined;
let Klass: StorageClass | null = null;

function get(): Storage | null {
  if (storage !== undefined) return storage;
  storage = null;
  if (Platform.OS !== 'ios') return null;
  try {
    // Only present in a development/production build, not in Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Klass = require('@bacons/apple-targets').ExtensionStorage as StorageClass;
    storage = new Klass(APP_GROUP);
  } catch {
    storage = null;
  }
  return storage;
}

/** Push the baby's latest state to the widget and ask iOS to redraw it. */
export function syncWidget(input: { baby: Baby; podName: string; progress: number; checkedInToday: boolean; streakDays: number }) {
  const s = get();
  if (!s || !Klass) return;
  try {
    s.set('baby', JSON.stringify({
      name: input.baby.name,
      level: input.baby.level,
      stage: input.baby.stage,
      mood: input.baby.mood,
      health: input.baby.health,
      xpPct: Math.round((input.baby.xp / (input.baby.level * 120)) * 100),
      head: input.baby.equipped.head ?? '',
      body: input.baby.equipped.body ?? '',
      held: input.baby.equipped.held ?? '',
      pod: input.podName,
      weekPct: Math.round(input.progress * 100),
      checkedIn: input.checkedInToday ? 1 : 0,
      streak: input.streakDays,
      updated: Date.now(),
    }));
    Klass.reloadWidget('PodlingWidget');
  } catch {
    // The widget is a nice-to-have; never let it break the app.
  }
}
