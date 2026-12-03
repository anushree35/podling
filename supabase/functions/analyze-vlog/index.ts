// POST { vlog_id, minutes? } — reads the frames the app uploaded for a 5–8 s mini-vlog,
// asks Claude what's in it, and writes a meal_log or workout_log. The insert triggers
// feed the pod's Gym Baby and score the vlog for the Arena.
//
// Frames live at vlogs/{user_id}/{vlog_id}/f0.jpg … f2.jpg (Claude reads images, not video,
// so the app grabs three stills from the clip).

import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { admin, anthropic, caller, cors, Declined, json, MODEL, toBase64 } from '../_shared/clients.ts';

const Meal = z.object({
  is_food: z.boolean().describe('False if the frames do not actually show food or a drink being eaten'),
  reason: z.string().describe('One short sentence, shown to the user if is_food is false'),
  meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  title: z.string().describe('Short, friendly name, e.g. "Salmon rice bowl"'),
  items: z.array(z.object({ name: z.string(), portion: z.string(), kcal: z.number(), protein_g: z.number() })),
  kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
  fiber_g: z.number(),
  anti_inflammatory: z.number().int().describe('1 (very inflammatory) to 5 (very anti-inflammatory)'),
  confidence: z.number().describe('0 to 1: how sure you are of the portions'),
  tip: z.string().describe('One warm, specific suggestion, under 120 characters. No shaming.'),
});

const Workout = z.object({
  is_workout: z.boolean().describe('False if the frames do not show someone exercising or a gym/workout setting'),
  reason: z.string(),
  title: z.string().describe('e.g. "Hip thrusts & RDLs"'),
  category: z.enum(['strength', 'cardio', 'hiit', 'pilates', 'yoga', 'walk', 'sport', 'mobility', 'other']),
  exercises: z.array(z.object({ name: z.string(), sets: z.number().int().nullable(), reps: z.number().int().nullable(), weight_lb: z.number().nullable() })),
  intensity: z.number().int().describe('1 (gentle) to 5 (all-out)'),
  est_kcal: z.number().int().describe('Estimated calories for the whole session at the stated length'),
  confidence: z.number(),
  tip: z.string().describe('One form or progression cue, under 120 characters'),
});

const SYSTEM = `You log meals and workouts for Podling, a wellness app for women. You see 3 still frames from a 5–8 second phone video.
- Estimate portions from visual cues (plate size, hands, packaging). Prefer realistic middle estimates; never round down to flatter anyone.
- Write warmly and briefly. Never comment on the person's body, weight or appearance.
- If the frames don't show what the user says they show, mark it as not a match: Arena points depend on honest check-ins.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await caller(req);
  if (!user) return json({ error: 'Sign in first' }, 401);

  const { vlog_id, minutes } = (await req.json().catch(() => ({}))) as { vlog_id?: string; minutes?: number };
  if (!vlog_id) return json({ error: 'vlog_id is required' }, 400);

  const db = admin();
  const { data: vlog } = await db.from('vlogs').select('id, user_id, kind, caption, recorded_at, ai_status').eq('id', vlog_id).single();
  if (!vlog || vlog.user_id !== user.id) return json({ error: 'Vlog not found' }, 404);
  if (vlog.ai_status === 'done') return json({ error: 'Already analyzed' }, 409);
  await db.from('vlogs').update({ ai_status: 'processing', ai_error: null }).eq('id', vlog_id);

  try {
    const folder = `${user.id}/${vlog_id}`;
    const { data: files } = await db.storage.from('vlogs').list(folder);
    const frames = (files ?? []).filter((f) => f.name.endsWith('.jpg')).slice(0, 3);
    if (!frames.length) throw new Error('No frames were uploaded for this vlog');
    const images = await Promise.all(
      frames.map(async (f) => {
        const { data, error } = await db.storage.from('vlogs').download(`${folder}/${f.name}`);
        if (error || !data) throw new Error('Could not read a frame');
        return { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: toBase64(new Uint8Array(await data.arrayBuffer())) } };
      }),
    );

    const isMeal = vlog.kind === 'meal';
    const hour = new Date(vlog.recorded_at).getUTCHours();
    const ask = isMeal
      ? `This is a meal check-in${vlog.caption ? `. The user wrote: "${vlog.caption}"` : ''}. Recorded at ${hour}:00 UTC. Estimate its nutrition.`
      : `This is a workout check-in${vlog.caption ? `. The user wrote: "${vlog.caption}"` : ''}. The full session lasted about ${minutes ?? 45} minutes. Identify the exercises you can see.`;

    const res = await anthropic.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if a safety classifier declines, the API retries on a suitable model
      system: SYSTEM,
      output_config: { effort: 'low', format: betaZodOutputFormat(isMeal ? Meal : Workout) },
      messages: [{ role: 'user', content: [...images, { type: 'text', text: ask }] }],
    });
    if (res.stop_reason === 'refusal') throw new Declined('We couldn’t read this one. Try logging it by hand.');
    const out = res.parsed_output;
    if (!out) throw new Error('No result from the model');

    if (isMeal) {
      const m = out as z.infer<typeof Meal>;
      if (!m.is_food) return await reject(vlog_id, m.reason);
      const { data: log, error } = await db.from('meal_logs').insert({
        user_id: user.id, vlog_id, eaten_at: vlog.recorded_at, meal: m.meal, title: m.title.slice(0, 80), items: m.items,
        kcal: clamp(Math.round(m.kcal), 0, 4000), protein_g: clamp(round1(m.protein_g), 0, 300), carbs_g: round1(m.carbs_g),
        fat_g: round1(m.fat_g), fiber_g: round1(m.fiber_g), anti_inflammatory: clamp(m.anti_inflammatory, 1, 5),
        confidence: clamp(m.confidence, 0, 1), source: 'ai',
      }).select().single();
      if (error) throw error;
      return json({ kind: 'meal', log, tip: m.tip });
    }
    const w = out as z.infer<typeof Workout>;
    if (!w.is_workout) return await reject(vlog_id, w.reason);
    const { data: log, error } = await db.from('workout_logs').insert({
      user_id: user.id, vlog_id, done_at: vlog.recorded_at, title: w.title.slice(0, 80), category: w.category,
      minutes: clamp(Math.round(minutes ?? 45), 1, 300), intensity: clamp(w.intensity, 1, 5), exercises: w.exercises,
      est_kcal: w.est_kcal, confidence: clamp(w.confidence, 0, 1), source: 'ai',
    }).select().single();
    if (error) throw error;
    return json({ kind: 'workout', log, tip: w.tip });
  } catch (e) {
    const message = e instanceof Declined ? e.message : 'Analysis failed. You can log it by hand.';
    console.error(e);
    await db.from('vlogs').update({ ai_status: 'failed', ai_error: message }).eq('id', vlog_id);
    return json({ error: message }, 502);
  }

  async function reject(id: string, reason: string) {
    await admin().from('vlogs').update({ ai_status: 'failed', ai_error: reason.slice(0, 200) }).eq('id', id);
    return json({ error: reason, notAMatch: true }, 422);
  }
});

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round1 = (n: number) => Math.round(n * 10) / 10;
