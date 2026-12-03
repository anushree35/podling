// POST { energy?, symptoms?, flare?, with_groceries? } — builds today's plan: a workout matched to
// cycle phase, energy and conditions, anti-inflammatory meals that respect food preferences,
// and (optionally) a week's grocery list. Saved to coach_plans; groceries to grocery_lists.

import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { admin, anthropic, caller, cors, Declined, json, MODEL } from '../_shared/clients.ts';
import { cycleDay, phaseFor } from '../_shared/cycle.ts';

const Plan = z.object({
  workout: z.object({
    title: z.string(),
    focus: z.string().describe('e.g. "Glutes & core" or "Gentle mobility"'),
    minutes: z.number().int(),
    intensity: z.number().int().describe('1–5'),
    rest_day: z.boolean().describe('True when today should be a Recovery Shield day'),
    blocks: z.array(z.object({
      name: z.string(),
      sets: z.number().int().nullable(),
      reps: z.string().nullable().describe('e.g. "10", "8–12", "45 s"'),
      rest_s: z.number().int().nullable(),
      swap: z.string().nullable().describe('An easier swap for low-energy or flare days'),
    })),
    why: z.string().describe('One sentence on why this fits today'),
  }),
  meals: z.array(z.object({
    meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
    title: z.string(),
    kcal: z.number().int(),
    protein_g: z.number().int(),
    minutes: z.number().int().describe('Prep + cook time'),
    ingredients: z.array(z.string()),
    steps: z.array(z.string()),
    why: z.string().describe('Short: e.g. "omega-3s calm cramps"'),
  })),
  groceries: z.array(z.object({
    name: z.string(),
    qty: z.string(),
    aisle: z.enum(['produce', 'protein', 'dairy', 'grains', 'pantry', 'frozen', 'snacks', 'drinks', 'other']),
    why: z.string().describe('Under 60 characters'),
  })).describe('A week of groceries for these meals and similar ones; empty if not requested'),
  note: z.string().describe('A warm 1–2 sentence message from the coach'),
});

const SYSTEM = `You are the coach in Podling, a fitness and nutrition app for women. You plan one day at a time.
Rules:
- You are not a doctor. Never diagnose, never promise to treat or cure PCOS, endometriosis or anything else, and never suggest changing medication.
  If symptoms sound severe (very heavy bleeding, fainting, pain that stops daily life), the note says to contact a clinician.
- Never plan below 1,400 kcal a day or a deficit over 500 kcal. No fasting, detoxes or "cleanses". Don't mention weight unless the user's goal is fat_loss, and even then focus on habits.
- Respect diet, allergies and dislikes absolutely. Lean on their favorite foods.
- Anti-inflammatory by default: whole foods, fiber, omega-3s, colorful plants, enough protein at every meal.
- PCOS: favor steady blood sugar (protein + fiber at each meal, fewer refined carbs) and strength training over long high-intensity cardio.
- Endometriosis: lower-impact options on painful days, core work that avoids heavy bracing during flares.
- Cycle phase (when known) shapes intensity: menstrual → gentle or rest; follicular/ovulatory → can push strength; luteal → moderate, more carbs from whole foods.
- Low energy (1–2) or a flare → make it a Recovery Shield day: rest_day true, a 10–20 minute restorative session, and say rest protects the pod's baby.
- Match their equipment. Keep steps short and practical.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await caller(req);
  if (!user) return json({ error: 'Sign in first' }, 401);
  const body = (await req.json().catch(() => ({}))) as { energy?: number; symptoms?: string[]; flare?: boolean; with_groceries?: boolean };

  const db = admin();
  const { data: p } = await db.from('profiles').select('*').eq('id', user.id).single();
  if (!p) return json({ error: 'Finish setting up your profile first' }, 400);

  const today = new Date();
  const dayISO = localDate(today, p.timezone);
  if (body.energy) {
    await db.from('energy_checkins').upsert({ user_id: user.id, day: dayISO, energy: body.energy, symptoms: body.symptoms ?? [], flare: !!body.flare });
  }
  const since = new Date(today.getTime() - 7 * 86_400_000).toISOString();
  const [{ data: period }, { data: energy }, { data: meals }, { data: workouts }, { data: shields }] = await Promise.all([
    db.from('cycle_periods').select('started_on').eq('user_id', user.id).order('started_on', { ascending: false }).limit(1).maybeSingle(),
    db.from('energy_checkins').select('energy, symptoms, flare').eq('user_id', user.id).eq('day', dayISO).maybeSingle(),
    db.from('meal_logs').select('title, kcal, protein_g, eaten_at').eq('user_id', user.id).gte('eaten_at', since).order('eaten_at', { ascending: false }).limit(20),
    db.from('workout_logs').select('title, category, minutes, intensity, done_at').eq('user_id', user.id).gte('done_at', since).order('done_at', { ascending: false }).limit(10),
    db.from('recovery_shields').select('day, reason').eq('user_id', user.id).gte('day', since.slice(0, 10)),
  ]);

  const cday = p.tracks_cycle ? cycleDay(period?.started_on, today, p.cycle_length) : null;
  const phase = phaseFor(cday, p.cycle_length, p.period_length);

  const context = {
    today: dayISO,
    goal: p.goal,
    equipment: p.equipment,
    conditions: p.conditions,
    diet: p.diet,
    allergies: p.allergies,
    dislikes: p.dislikes,
    favorite_foods: p.favorite_foods,
    daily_protein_g: p.daily_protein_g,
    daily_kcal: p.daily_kcal,
    weekly_workout_goal: p.weekly_workout_goal,
    cycle: cday ? { day: cday, phase, cycle_length: p.cycle_length } : 'not tracked',
    energy_today: energy ?? 'not reported',
    last_7_days: { workouts, meals, shields },
    want_groceries: !!body.with_groceries,
  };

  try {
    const res = await anthropic.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'medium', format: betaZodOutputFormat(Plan) },
      messages: [{ role: 'user', content: `Plan my day. Here's my context as JSON:\n${JSON.stringify(context)}` }],
    });
    if (res.stop_reason === 'refusal') throw new Declined('The coach couldn’t plan today. Try again with fewer details.');
    const plan = res.parsed_output;
    if (!plan) throw new Error('No plan returned');

    const { data: saved, error } = await db.from('coach_plans').upsert({
      user_id: user.id, day: dayISO, cycle_phase: phase, energy: energy?.energy ?? null,
      workout: plan.workout, meals: plan.meals, note: plan.note, model: res.model,
    }, { onConflict: 'user_id,day' }).select().single();
    if (error) throw error;

    let grocery_list_id: string | null = null;
    if (body.with_groceries && plan.groceries.length) {
      const { data: list } = await db.from('grocery_lists').insert({ owner_id: user.id, title: `Week of ${dayISO}`, week_of: dayISO }).select('id').single();
      if (list) {
        grocery_list_id = list.id;
        await db.from('grocery_items').insert(plan.groceries.map((g, i) => ({
          list_id: list.id, name: g.name.slice(0, 80), qty: g.qty.slice(0, 30), aisle: g.aisle, why: g.why.slice(0, 80), position: i,
        })));
      }
    }
    return json({ plan: saved, grocery_list_id });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Declined ? e.message : 'The coach is busy. Try again in a minute.' }, 502);
  }
});

function localDate(d: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
