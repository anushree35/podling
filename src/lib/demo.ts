// Sample data so the app is fully usable before Supabase is set up (and on web previews).

import { isoDay } from './cycle';
import type { Baby, CoachPlan, GroceryList, Leader, LeaderRow, Member, Phase, Pod, PodRow, Profile, Split, Vlog } from './types';

const now = Date.now();
const h = (n: number) => now - n * 3_600_000;

export const DEMO_ME: Profile = {
  id: 'me',
  handle: 'you',
  display_name: 'You',
  avatar_color: '#E8467C',
  state: 'CT',
  division: 'strong',
  arena_opt_in: false,
  is_leader: false,
  conditions: ['pcos'],
  diet: 'omnivore',
  allergies: [],
  dislikes: ['mushrooms'],
  favorite_foods: ['salmon', 'greek yogurt', 'sweet potato', 'berries'],
  equipment: 'gym',
  goal: 'strength',
  weekly_workout_goal: 4,
  weekly_nutrition_goal: 5,
  daily_protein_g: 100,
  tracks_cycle: true,
  cycle_length: 30,
  period_length: 5,
  last_period_start: isoDay(new Date(now - 9 * 86_400_000)),
  shields_per_week: 2,
  onboarded: false,
};

export const DEMO_POD: Pod = { id: 'pod-1', name: 'Hot Girl Lifters', emoji: '🌸', invite_code: 'BLOOM7', arena_opt_in: false, state: 'CT' };

export const DEMO_BABY: Baby = {
  name: 'Bean',
  level: 4,
  xp: 310,
  strength: 46,
  health: 82,
  mood: 'happy',
  stage: 'sprout',
  streak_weeks: 3,
  equipped: { head: 'sweatband' },
  unlocked: ['sweatband', 'scrunchie', 'sports-bra'],
};

export const DEMO_MEMBERS: Member[] = [
  { user_id: 'me', display_name: 'You', color: '#E8467C', workouts: 2, workout_goal: 4, protein_days: 2, nutrition_goal: 5, shields: 0, checked_in_today: false },
  { user_id: 'maya', display_name: 'Maya', color: '#7A5CD6', workouts: 3, workout_goal: 3, protein_days: 4, nutrition_goal: 5, shields: 0, checked_in_today: true },
  { user_id: 'priya', display_name: 'Priya', color: '#3F8F64', workouts: 1, workout_goal: 4, protein_days: 3, nutrition_goal: 5, shields: 1, checked_in_today: true },
  { user_id: 'jo', display_name: 'Jo', color: '#F5B83D', workouts: 2, workout_goal: 3, protein_days: 2, nutrition_goal: 4, shields: 0, checked_in_today: false },
];

export const DEMO_VLOGS: Vlog[] = [
  { id: 'v1', user_id: 'maya', author: 'Maya', author_color: '#7A5CD6', kind: 'workout', duration_s: 7, caption: 'hip thrust PR 🍑', visibility: 'pod', ai_status: 'done', points: 18, cheers: 3, recorded_at: h(2), summary: 'Glutes · 50 min' },
  { id: 'v2', user_id: 'priya', author: 'Priya', author_color: '#3F8F64', kind: 'meal', duration_s: 6, caption: 'cramps = salmon night', visibility: 'pod', ai_status: 'done', points: 8, cheers: 2, recorded_at: h(5), summary: '610 kcal · 42 g protein' },
  { id: 'v3', user_id: 'jo', author: 'Jo', author_color: '#F5B83D', kind: 'meal', duration_s: 5, caption: 'overnight oats', visibility: 'pod', ai_status: 'done', points: 8, cheers: 1, recorded_at: h(20), summary: '430 kcal · 28 g protein' },
];

export const ARENA_FEED: Vlog[] = [
  { id: 'a1', user_id: 'l1', author: 'Kayla R.', author_color: '#C42E62', kind: 'workout', duration_s: 8, caption: 'PCOS-friendly lower body, no burpees', visibility: 'arena', ai_status: 'done', points: 22, cheers: 412, recorded_at: h(1), state: 'CT', is_leader: true, summary: 'Lower body · 55 min' },
  { id: 'a2', user_id: 'l2', author: 'Nia B.', author_color: '#3F8F64', kind: 'meal', duration_s: 6, caption: '40 g protein breakfast in 5 min', visibility: 'arena', ai_status: 'done', points: 8, cheers: 289, recorded_at: h(3), state: 'NY', is_leader: true, summary: '520 kcal · 41 g protein' },
  { id: 'a3', user_id: 'u9', author: 'Sam T.', author_color: '#7A5CD6', kind: 'workout', duration_s: 7, caption: 'flare day mobility, still showed up', visibility: 'arena', ai_status: 'done', points: 12, cheers: 133, recorded_at: h(4), state: 'CT', summary: 'Mobility · 20 min' },
  { id: 'a4', user_id: 'l3', author: 'Ari M.', author_color: '#F5B83D', kind: 'meal', duration_s: 8, caption: 'anti-inflammatory sheet pan 🫑', visibility: 'arena', ai_status: 'done', points: 8, cheers: 198, recorded_at: h(7), state: 'CA', is_leader: true, summary: '580 kcal · 36 g protein' },
  { id: 'a5', user_id: 'u12', author: 'Dee W.', author_color: '#E8467C', kind: 'workout', duration_s: 6, caption: 'first pull-up ever!!!', visibility: 'arena', ai_status: 'done', points: 16, cheers: 951, recorded_at: h(9), state: 'TX', summary: 'Back · 40 min' },
];

const LB = (rows: [string, string, string, string, number, number, boolean?][]): LeaderRow[] =>
  rows.map(([user_id, display_name, handle, color, points, vlogs, is_leader], i) => ({
    user_id, display_name, handle, color, points, vlogs, is_leader: !!is_leader, rank: i + 1, state: 'CT', division: 'strong',
  }));

export const LEADERBOARD: Record<string, LeaderRow[]> = {
  CT: LB([
    ['l1', 'Kayla R.', 'kaylalifts', '#C42E62', 214, 14, true],
    ['u9', 'Sam T.', 'samtries', '#7A5CD6', 188, 12],
    ['u3', 'Gabi L.', 'gabimoves', '#3F8F64', 176, 13],
    ['u4', 'Rosa P.', 'rosap', '#F5B83D', 151, 10],
    ['u5', 'Hana K.', 'hanak', '#E8467C', 133, 9],
    ['u6', 'Lex D.', 'lexd', '#7A5CD6', 121, 9],
  ]),
};

export const POD_BOARD: PodRow[] = [
  { pod_id: 'p9', name: 'Squat Squad', emoji: '🍑', state: 'CT', level: 11, stage: 'kiddo', streak_weeks: 9, points: 612, rank: 1 },
  { pod_id: 'p8', name: 'Huskies Who Lift', emoji: '🐾', state: 'CT', level: 8, stage: 'kiddo', streak_weeks: 6, points: 540, rank: 2 },
  { pod_id: 'p7', name: 'Matcha & Macros', emoji: '🍵', state: 'CT', level: 6, stage: 'kiddo', streak_weeks: 4, points: 455, rank: 3 },
  { pod_id: 'p6', name: 'Sunday Resetters', emoji: '🌿', state: 'CT', level: 5, stage: 'sprout', streak_weeks: 2, points: 301, rank: 4 },
];

const KAYLA_SPLIT: Split = {
  id: 's1',
  title: 'PCOS Strength 4-Day',
  description: 'Heavy-ish lifting, short walks, no long HIIT. Built for steady blood sugar.',
  clone_count: 1204,
  days: [
    { day: 'Mon', focus: 'Lower A', exercises: [{ name: 'Back squat', sets: 4, reps: '6–8' }, { name: 'RDL', sets: 3, reps: '8–10' }, { name: 'Walking lunge', sets: 3, reps: '12/leg' }] },
    { day: 'Tue', focus: 'Upper Push', exercises: [{ name: 'DB bench press', sets: 4, reps: '8' }, { name: 'Shoulder press', sets: 3, reps: '10' }, { name: 'Triceps dips', sets: 3, reps: '10' }] },
    { day: 'Thu', focus: 'Lower B', exercises: [{ name: 'Hip thrust', sets: 4, reps: '8–10' }, { name: 'Bulgarian split squat', sets: 3, reps: '10/leg' }, { name: 'Hamstring curl', sets: 3, reps: '12' }] },
    { day: 'Sat', focus: 'Upper Pull', exercises: [{ name: 'Lat pulldown', sets: 4, reps: '10' }, { name: 'Seated row', sets: 3, reps: '10' }, { name: 'Face pull', sets: 3, reps: '15' }] },
  ],
};

export const LEADERS: Record<string, Leader> = {
  l1: {
    ...LEADERBOARD.CT[0],
    bio: 'PCOS, 3 years lifting. Strength first, no crash diets. 🌸',
    followers: 18_400,
    squad: { id: 'sq1', name: 'Kayla’s Strong Girls', members: 312 },
    split: KAYLA_SPLIT,
    cart: {
      id: 'g-l1',
      title: 'Blood-sugar-steady cart',
      clone_count: 860,
      items: [
        { id: 'k1', name: 'Wild salmon', qty: '1 lb', aisle: 'protein', why: 'Omega-3s', checked: false },
        { id: 'k2', name: 'Greek yogurt, plain', qty: '32 oz', aisle: 'dairy', why: '20 g protein a cup', checked: false },
        { id: 'k3', name: 'Lentils', qty: '1 bag', aisle: 'pantry', why: 'Fiber + iron', checked: false },
        { id: 'k4', name: 'Spinach', qty: '2 bags', aisle: 'produce', why: 'Magnesium', checked: false },
        { id: 'k5', name: 'Frozen berries', qty: '2 bags', aisle: 'frozen', why: 'Antioxidants', checked: false },
        { id: 'k6', name: 'Chia seeds', qty: '1 bag', aisle: 'pantry', why: 'Slows sugar spikes', checked: false },
      ],
    },
  },
  l2: { ...LEADERBOARD.CT[0], user_id: 'l2', display_name: 'Nia B.', handle: 'niaeats', color: '#3F8F64', state: 'NY', points: 240, bio: 'Dietitian-in-training. High protein, zero fuss.', followers: 9_100, squad: { id: 'sq2', name: 'Protein Club', members: 188 } },
  l3: { ...LEADERBOARD.CT[0], user_id: 'l3', display_name: 'Ari M.', handle: 'arimoves', color: '#F5B83D', state: 'CA', points: 205, bio: 'Endo warrior. Pilates + strength, flare days included.', followers: 12_700, squad: { id: 'sq3', name: 'Flare-Proof Fam', members: 240 } },
};

export const DEMO_GROCERY: GroceryList = {
  id: 'g-me',
  title: 'This week',
  items: [
    { id: 'i1', name: 'Salmon fillets', qty: '4', aisle: 'protein', why: 'Omega-3s for cramps', checked: false },
    { id: 'i2', name: 'Greek yogurt', qty: '32 oz', aisle: 'dairy', why: 'Easy protein', checked: true },
    { id: 'i3', name: 'Sweet potatoes', qty: '4', aisle: 'produce', why: 'Slow carbs, luteal phase', checked: false },
    { id: 'i4', name: 'Baby spinach', qty: '1 tub', aisle: 'produce', why: 'Iron + magnesium', checked: false },
    { id: 'i5', name: 'Blueberries', qty: '2 pints', aisle: 'produce', why: 'Antioxidants', checked: false },
    { id: 'i6', name: 'Quinoa', qty: '1 bag', aisle: 'grains', why: 'Protein + fiber', checked: false },
    { id: 'i7', name: 'Fresh ginger', qty: '1 knob', aisle: 'produce', why: 'Soothes inflammation', checked: false },
  ],
};

/** A plausible plan for the given phase and energy (the real one comes from the coach function). */
export function demoPlan(phase: Phase, energy: number, flare: boolean): CoachPlan {
  const rest = flare || energy <= 2 || phase === 'menstrual';
  return {
    day: isoDay(),
    cycle_phase: phase,
    energy,
    workout: rest
      ? {
          title: 'Restore & reset',
          focus: 'Gentle mobility',
          minutes: 20,
          intensity: 1,
          rest_day: true,
          why: flare ? 'Flare day: gentle movement eases pain, and a shield keeps Bean safe.' : 'Low energy today, so recovery is the workout.',
          blocks: [
            { name: 'Cat–cow', sets: 2, reps: '10', rest_s: 15, swap: null },
            { name: 'Supported child’s pose', sets: 1, reps: '90 s', rest_s: null, swap: null },
            { name: '90/90 hip switches', sets: 2, reps: '8/side', rest_s: 20, swap: 'Lying knee drops' },
            { name: 'Easy walk outside', sets: 1, reps: '10 min', rest_s: null, swap: 'Legs up the wall' },
          ],
        }
      : {
          title: phase === 'luteal' ? 'Steady lower body' : 'Glutes & strength',
          focus: phase === 'luteal' ? 'Moderate strength' : 'Lower body power',
          minutes: 45,
          intensity: phase === 'luteal' ? 3 : 4,
          rest_day: false,
          why: phase === 'luteal' ? 'Luteal phase: keep it moderate and add a longer warm-up.' : 'Energy is up this phase. Good day to push your hip thrust.',
          blocks: [
            { name: 'Hip thrust', sets: 4, reps: '8–10', rest_s: 90, swap: 'Glute bridge' },
            { name: 'Goblet squat', sets: 3, reps: '10', rest_s: 75, swap: 'Box squat' },
            { name: 'Single-leg RDL', sets: 3, reps: '8/leg', rest_s: 60, swap: 'Kickstand RDL' },
            { name: 'Cable kickback', sets: 3, reps: '12/leg', rest_s: 45, swap: 'Band kickback' },
            { name: 'Dead bug', sets: 3, reps: '10', rest_s: 30, swap: null },
          ],
        },
    meals: [
      { meal: 'breakfast', title: 'Berry chia yogurt bowl', kcal: 420, protein_g: 32, minutes: 5, ingredients: ['1 cup Greek yogurt', '½ cup berries', '1 tbsp chia', 'cinnamon'], steps: ['Stir chia into yogurt.', 'Top with berries and cinnamon.'], why: 'Protein + fiber keep blood sugar steady' },
      { meal: 'lunch', title: 'Salmon quinoa bowl', kcal: 610, protein_g: 40, minutes: 20, ingredients: ['5 oz salmon', '¾ cup quinoa', 'spinach', 'cucumber', 'lemon-tahini'], steps: ['Roast salmon 12 min at 425°F.', 'Build bowl over quinoa and greens.', 'Drizzle tahini.'], why: 'Omega-3s calm inflammation' },
      { meal: 'snack', title: 'Apple + almond butter', kcal: 210, protein_g: 5, minutes: 2, ingredients: ['1 apple', '1 tbsp almond butter'], steps: ['Slice and dip.'], why: 'Fiber + fat, no crash' },
      { meal: 'dinner', title: 'Ginger turkey sweet potato skillet', kcal: 560, protein_g: 38, minutes: 25, ingredients: ['6 oz ground turkey', '1 sweet potato', 'spinach', 'fresh ginger', 'garlic'], steps: ['Dice and brown sweet potato.', 'Add turkey, ginger, garlic.', 'Wilt in spinach.'], why: 'Ginger soothes; slow carbs for the luteal phase' },
    ],
    note: rest
      ? 'Rest is part of the plan. Tap the shield so Bean stays happy while you recover. 💗'
      : 'You’ve got this. Log your lift with a quick vlog so the pod can cheer.',
  };
}

/** Pretend AI results for demo vlogs. */
export const DEMO_MEALS = [
  { title: 'Chicken burrito bowl', kcal: 640, protein_g: 42, carbs_g: 68, fat_g: 20, fiber_g: 12, anti_inflammatory: 3, tip: 'Add extra greens for more fiber and color.' },
  { title: 'Greek yogurt parfait', kcal: 380, protein_g: 27, carbs_g: 44, fat_g: 9, fiber_g: 7, anti_inflammatory: 4, tip: 'Nice! Chia seeds would add omega-3s.' },
  { title: 'Avocado toast + eggs', kcal: 520, protein_g: 24, carbs_g: 38, fat_g: 30, fiber_g: 11, anti_inflammatory: 4, tip: 'Great fats. A side of fruit rounds it out.' },
];
export const DEMO_WORKOUTS = [
  { title: 'Glutes & hamstrings', category: 'strength', intensity: 4, tip: 'Pause one second at the top of each hip thrust.' },
  { title: 'Incline walk', category: 'cardio', intensity: 3, tip: 'Try 1% more incline next time.' },
  { title: 'Reformer pilates', category: 'pilates', intensity: 3, tip: 'Keep your ribs knitted down on the hundreds.' },
];
