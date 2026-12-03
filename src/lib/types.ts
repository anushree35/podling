// App-side shapes. They mirror supabase/migrations/001_schema.sql (snake_case kept where rows pass through).

export type Condition = 'pcos' | 'endometriosis' | 'hypothyroid' | 'pmdd' | 'ibs' | 'diabetes' | 'pregnant' | 'postpartum';
export type Diet = 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan' | 'gluten_free' | 'dairy_free' | 'halal' | 'kosher';
export type Division = 'starter' | 'strong' | 'elite';
export type Phase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | 'unknown';
export type ShieldReason = 'flare' | 'period' | 'sick' | 'rest' | 'injury';
export type Stage = 'egg' | 'sprout' | 'kiddo' | 'athlete' | 'legend';
export type Slot = 'head' | 'body' | 'feet' | 'held';

export type Profile = {
  id: string;
  handle: string;
  display_name: string;
  avatar_color: string;
  state?: string;
  division: Division;
  arena_opt_in: boolean;
  is_leader: boolean;
  conditions: Condition[];
  diet: Diet;
  allergies: string[];
  dislikes: string[];
  favorite_foods: string[];
  equipment: 'gym' | 'home_dumbbells' | 'bodyweight';
  goal: 'strength' | 'endurance' | 'fat_loss' | 'muscle' | 'energy' | 'consistency';
  weekly_workout_goal: number;
  weekly_nutrition_goal: number;
  daily_protein_g: number;
  daily_kcal?: number;
  tracks_cycle: boolean;
  cycle_length: number;
  period_length: number;
  last_period_start?: string; // YYYY-MM-DD
  shields_per_week: number;
  onboarded: boolean;
};

export type Outfit = { id: string; name: string; slot: Slot; unlock_level: number; rarity: 'common' | 'rare' | 'legendary' };

export type Baby = {
  name: string;
  level: number;
  xp: number;
  strength: number;
  health: number;
  mood: 'ecstatic' | 'happy' | 'okay' | 'sleepy' | 'sad' | 'shielded';
  stage: Stage;
  streak_weeks: number;
  equipped: Partial<Record<Slot, string>>;
  unlocked: string[];
};

export type Member = {
  user_id: string;
  display_name: string;
  color: string;
  workouts: number;
  workout_goal: number;
  protein_days: number;
  nutrition_goal: number;
  shields: number;
  checked_in_today: boolean;
};

export type Pod = { id: string; name: string; emoji: string; invite_code: string; arena_opt_in: boolean; state?: string };

export type VlogKind = 'meal' | 'workout';
export type Vlog = {
  id: string;
  user_id: string;
  author: string;
  author_color: string;
  kind: VlogKind;
  uri?: string;          // local file or signed URL
  thumb?: string;        // image (also used for demo vlogs)
  duration_s: number;
  caption?: string;
  visibility: 'pod' | 'arena';
  ai_status: 'pending' | 'processing' | 'done' | 'failed';
  ai_error?: string;
  points: number;
  cheers: number;
  cheered?: boolean;
  recorded_at: number;
  state?: string;
  is_leader?: boolean;
  summary?: string;      // "540 kcal · 38 g protein" or "Legs · 45 min"
};

export type MealLog = {
  id: string;
  vlog_id?: string;
  eaten_at: number;
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  kcal: number;
  protein_g: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
  anti_inflammatory?: number;
  source: 'ai' | 'manual' | 'recipe';
};

export type WorkoutLog = {
  id: string;
  vlog_id?: string;
  done_at: number;
  title: string;
  category: string;
  minutes: number;
  intensity: number;
  source: 'ai' | 'manual' | 'plan';
};

export type Shield = { day: string; reason: ShieldReason };

export type PlanBlock = { name: string; sets: number | null; reps: string | null; rest_s: number | null; swap: string | null };
export type PlanMeal = { meal: MealLog['meal']; title: string; kcal: number; protein_g: number; minutes: number; ingredients: string[]; steps: string[]; why: string };
export type CoachPlan = {
  day: string;
  cycle_phase: Phase;
  energy?: number;
  workout: { title: string; focus: string; minutes: number; intensity: number; rest_day: boolean; blocks: PlanBlock[]; why: string };
  meals: PlanMeal[];
  note: string;
};

export type GroceryItem = { id: string; name: string; qty?: string; aisle: string; why?: string; checked: boolean };
export type GroceryList = { id: string; title: string; items: GroceryItem[]; cloned_from?: string };

export type Split = { id: string; title: string; description: string; days: { day: string; focus: string; exercises: { name: string; sets: number; reps: string }[] }[]; clone_count: number };

export type LeaderRow = {
  user_id: string;
  handle: string;
  display_name: string;
  color: string;
  state: string;
  division: Division;
  is_leader: boolean;
  points: number;
  vlogs: number;
  rank: number;
};

export type PodRow = { pod_id: string; name: string; emoji: string; state: string; level: number; stage: Stage; streak_weeks: number; points: number; rank: number };

export type Leader = LeaderRow & {
  bio: string;
  followers: number;
  squad?: { id: string; name: string; members: number };
  split?: Split;
  cart?: GroceryList & { clone_count: number };
};
