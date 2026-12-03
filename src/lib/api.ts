// Talking to Supabase. Every function here assumes a signed-in session; the store only calls
// them when one exists, and otherwise runs on demo data.

import * as FileSystem from 'expo-file-system/legacy';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { Platform } from 'react-native';

import { supabase, VLOG_BUCKET } from './supabase';
import type { Baby, CoachPlan, GroceryList, LeaderRow, MealLog, Member, Pod, PodRow, Profile, ShieldReason, Vlog, VlogKind, WorkoutLog } from './types';

function db() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

const COLORS = ['#E8467C', '#7A5CD6', '#3F8F64', '#F5B83D', '#C42E62', '#2F80C2'];
export const colorFor = (id: string) => COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];

/** Maps a Postgres/PostgREST error to a sentence a person can act on. */
export function friendly(e: unknown): string {
  const err = e as { message?: string; code?: string };
  if (err?.code === 'P0001' || err?.code === 'P0002') return err.message ?? 'That didn’t work.';
  if (err?.code === '23505') return 'That already exists.';
  if (err?.message?.includes('Network')) return 'No connection. Try again in a moment.';
  return err?.message ?? 'Something went wrong.';
}

// ── Profile ─────────────────────────────────────────────────
export async function loadProfile(uid: string): Promise<Profile> {
  const { data, error } = await db().from('profiles').select('*').eq('id', uid).single();
  if (error) throw error;
  const { data: period } = await db().from('cycle_periods').select('started_on').order('started_on', { ascending: false }).limit(1).maybeSingle();
  return { ...data, avatar_color: colorFor(uid), last_period_start: period?.started_on ?? undefined } as Profile;
}

export async function saveProfile(patch: Partial<Profile>) {
  const { avatar_color: _c, id: _i, is_leader: _l, division: _d, last_period_start, ...cols } = patch;
  const { data: u } = await db().auth.getUser();
  if (!u.user) return;
  if (Object.keys(cols).length) {
    const { error } = await db().from('profiles').update(cols).eq('id', u.user.id);
    if (error) throw error;
  }
  if (last_period_start) await db().from('cycle_periods').upsert({ user_id: u.user.id, started_on: last_period_start }, { onConflict: 'user_id,started_on' });
}

// ── Pod & baby ──────────────────────────────────────────────
export async function loadPod(uid: string): Promise<{ pod: Pod; baby: Baby; members: Member[] } | null> {
  const { data: mem } = await db().from('pod_members').select('pod_id, pods!inner(id, name, emoji, invite_code, arena_opt_in, state, kind)').eq('user_id', uid).eq('pods.kind', 'pod').limit(1).maybeSingle();
  if (!mem) return null;
  const pod = (mem as unknown as { pods: Pod }).pods;
  const [{ data: b }, { data: outfits }, { data: progress }, { data: today }] = await Promise.all([
    db().from('babies').select('*').eq('pod_id', pod.id).single(),
    db().from('pod_outfits').select('outfit_id').eq('pod_id', pod.id),
    db().from('pod_week_progress').select('*').eq('pod_id', pod.id),
    db().from('vlogs').select('user_id').eq('pod_id', pod.id).gte('recorded_at', startOfToday()),
  ]);
  const checked = new Set((today ?? []).map((v) => v.user_id));
  return {
    pod,
    baby: { ...(b as Baby), unlocked: (outfits ?? []).map((o) => o.outfit_id) },
    members: (progress ?? []).map((p) => ({
      user_id: p.user_id,
      display_name: p.user_id === uid ? 'You' : p.display_name,
      color: colorFor(p.user_id),
      workouts: p.workouts,
      workout_goal: p.workout_goal,
      protein_days: p.protein_days,
      nutrition_goal: p.nutrition_goal,
      shields: p.shields,
      checked_in_today: checked.has(p.user_id),
    })),
  };
}

export async function createPod(name: string, emoji: string, babyName: string) {
  const { data, error } = await db().rpc('create_pod', { p_name: name, p_emoji: emoji, p_baby_name: babyName });
  if (error) throw error;
  return data as string;
}
export async function joinPod(code: string) {
  const { data, error } = await db().rpc('join_pod', { p_code: code });
  if (error) throw error;
  return data as string;
}
export async function dressBaby(podId: string, slot: string, outfit: string | null) {
  const { error } = await db().rpc('dress_baby', { p_pod: podId, p_slot: slot, p_outfit: outfit });
  if (error) throw error;
}

// ── Vlogs ───────────────────────────────────────────────────
type VlogRow = { id: string; user_id: string; kind: VlogKind; video_path: string; thumb_path: string | null; duration_s: number; caption: string | null; visibility: 'pod' | 'arena'; ai_status: Vlog['ai_status']; ai_error: string | null; arena_points: number; cheers: number; recorded_at: string };

export async function loadVlogs(opts: { podId?: string; arena?: boolean; state?: string; limit?: number }): Promise<Vlog[]> {
  let q = db().from('vlogs').select('id, user_id, kind, video_path, thumb_path, duration_s, caption, visibility, ai_status, ai_error, arena_points, cheers, recorded_at').order('recorded_at', { ascending: false }).limit(opts.limit ?? 30);
  if (opts.podId) q = q.eq('pod_id', opts.podId);
  if (opts.arena) q = q.eq('visibility', 'arena').eq('ai_status', 'done');
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as VlogRow[];
  if (!rows.length) return [];
  const ids = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: people }, { data: urls }] = await Promise.all([
    db().from('public_profiles').select('id, display_name, state, is_leader').in('id', ids),
    db().storage.from(VLOG_BUCKET).createSignedUrls(rows.flatMap((r) => [r.video_path, r.thumb_path ?? r.video_path]), 3600),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const signed = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
  return rows
    .filter((r) => !opts.state || who.get(r.user_id)?.state === opts.state)
    .map((r) => ({
      id: r.id,
      user_id: r.user_id,
      author: who.get(r.user_id)?.display_name ?? 'Someone',
      author_color: colorFor(r.user_id),
      kind: r.kind,
      uri: signed.get(r.video_path) ?? undefined,
      thumb: r.thumb_path ? signed.get(r.thumb_path) ?? undefined : undefined,
      duration_s: Number(r.duration_s),
      caption: r.caption ?? undefined,
      visibility: r.visibility,
      ai_status: r.ai_status,
      ai_error: r.ai_error ?? undefined,
      points: r.arena_points,
      cheers: r.cheers,
      recorded_at: new Date(r.recorded_at).getTime(),
      state: who.get(r.user_id)?.state ?? undefined,
      is_leader: who.get(r.user_id)?.is_leader ?? false,
    }));
}

async function upload(path: string, uri: string, contentType: string) {
  // fetch(file://…) → Blob doesn't work for local files on native; send bytes instead.
  const body =
    Platform.OS === 'web'
      ? await (await fetch(uri)).blob()
      : Uint8Array.from(atob(await FileSystem.readAsStringAsync(uri, { encoding: 'base64' })), (c) => c.charCodeAt(0));
  const { error } = await db().storage.from(VLOG_BUCKET).upload(path, body, { contentType, upsert: true });
  if (error) throw error;
}

/** Three stills from the clip: what the AI looks at (it reads images, not video). */
async function frames(uri: string, durationS: number): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  const at = [0.15, 0.5, 0.85].map((f) => Math.round(f * durationS * 1000));
  return Promise.all(at.map(async (time) => (await VideoThumbnails.getThumbnailAsync(uri, { time, quality: 0.6 })).uri));
}

export type Analysis = { kind: 'meal'; log: MealLog; tip: string } | { kind: 'workout'; log: WorkoutLog; tip: string };

/** Upload a recorded clip + frames, create its row, and ask the AI to log it. */
export async function postVlog(input: { uid: string; podId?: string; kind: VlogKind; uri: string; duration_s: number; caption?: string; visibility: 'pod' | 'arena'; minutes?: number }): Promise<{ vlogId: string; analysis?: Analysis; error?: string }> {
  const id = cryptoId();
  const base = `${input.uid}/${id}`;
  const shots = await frames(input.uri, input.duration_s);
  await upload(`${base}.mp4`, input.uri, 'video/mp4');
  await Promise.all(shots.map((s, i) => upload(`${base}/f${i}.jpg`, s, 'image/jpeg')));
  const { error } = await db().from('vlogs').insert({
    id,
    user_id: input.uid,
    pod_id: input.podId ?? null,
    kind: input.kind,
    video_path: `${base}.mp4`,
    thumb_path: shots.length ? `${base}/f1.jpg` : null,
    duration_s: Math.round(input.duration_s * 100) / 100,
    caption: input.caption || null,
    visibility: input.visibility,
  });
  if (error) throw error;
  const { data, error: fnError } = await db().functions.invoke('analyze-vlog', { body: { vlog_id: id, minutes: input.minutes } });
  if (fnError) {
    const ctx = (fnError as { context?: Response }).context;
    const body = ctx ? await ctx.json().catch(() => null) : null;
    return { vlogId: id, error: body?.error ?? 'We couldn’t analyze this one. You can log it by hand.' };
  }
  const a = data as { kind: VlogKind; log: Record<string, unknown>; tip: string };
  return { vlogId: id, analysis: a.kind === 'meal' ? { kind: 'meal', tip: a.tip, log: toMeal(a.log) } : { kind: 'workout', tip: a.tip, log: toWorkout(a.log) } };
}

export async function setVisibility(vlogId: string, visibility: 'pod' | 'arena') {
  const { error } = await db().from('vlogs').update({ visibility }).eq('id', vlogId);
  if (error) throw error;
}
export async function cheer(vlogId: string, on: boolean) {
  const q = on ? db().from('vlog_cheers').insert({ vlog_id: vlogId }) : db().from('vlog_cheers').delete().eq('vlog_id', vlogId);
  const { error } = await q;
  if (error && error.code !== '23505') throw error;
}
export async function report(vlogId: string, reason: string) {
  await db().from('vlog_reports').insert({ vlog_id: vlogId, reason });
}

// ── Logs ────────────────────────────────────────────────────
const toMeal = (r: Record<string, unknown>): MealLog => ({ ...(r as unknown as MealLog), eaten_at: new Date(r.eaten_at as string).getTime(), protein_g: Number(r.protein_g) });
const toWorkout = (r: Record<string, unknown>): WorkoutLog => ({ ...(r as unknown as WorkoutLog), done_at: new Date(r.done_at as string).getTime() });

export async function loadToday(): Promise<{ meals: MealLog[]; workouts: WorkoutLog[] }> {
  const since = startOfToday();
  const [{ data: m }, { data: w }] = await Promise.all([
    db().from('meal_logs').select('*').gte('eaten_at', since).order('eaten_at'),
    db().from('workout_logs').select('*').gte('done_at', since).order('done_at'),
  ]);
  const { data: u } = await db().auth.getUser();
  const mine = <T extends { user_id?: string }>(rows: T[] | null) => (rows ?? []).filter((r) => r.user_id === u.user?.id);
  return { meals: mine(m).map(toMeal), workouts: mine(w).map(toWorkout) };
}

export async function updateMeal(id: string, patch: Partial<Pick<MealLog, 'kcal' | 'protein_g' | 'title'>>) {
  const { error } = await db().from('meal_logs').update({ ...patch, edited: true }).eq('id', id);
  if (error) throw error;
}
export async function addMeal(m: Omit<MealLog, 'id' | 'eaten_at'>) {
  const { data, error } = await db().from('meal_logs').insert({ meal: m.meal, title: m.title, kcal: m.kcal, protein_g: m.protein_g, source: m.source }).select().single();
  if (error) throw error;
  return toMeal(data);
}

export async function addShield(day: string, reason: ShieldReason) {
  const { error } = await db().from('recovery_shields').insert({ day, reason });
  if (error) throw error;
}

// ── Coach ───────────────────────────────────────────────────
export async function loadPlan(day: string): Promise<CoachPlan | null> {
  const { data } = await db().from('coach_plans').select('*').eq('day', day).maybeSingle();
  return (data as CoachPlan | null) ?? null;
}
export async function makePlan(input: { energy: number; symptoms: string[]; flare: boolean; with_groceries: boolean }) {
  const { data, error } = await db().functions.invoke('coach', { body: input });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const body = ctx ? await ctx.json().catch(() => null) : null;
    throw new Error(body?.error ?? 'The coach is busy. Try again in a minute.');
  }
  return data as { plan: CoachPlan; grocery_list_id: string | null };
}

export async function loadGroceries(): Promise<GroceryList | null> {
  const { data: u } = await db().auth.getUser();
  const { data: list } = await db().from('grocery_lists').select('id, title, cloned_from').eq('owner_id', u.user?.id ?? '').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!list) return null;
  const { data: items } = await db().from('grocery_items').select('id, name, qty, aisle, why, checked').eq('list_id', list.id).order('position');
  return { id: list.id, title: list.title, cloned_from: list.cloned_from ?? undefined, items: (items ?? []).map((i) => ({ ...i, qty: i.qty ?? undefined, why: i.why ?? undefined })) };
}
export async function toggleItem(id: string, checked: boolean) {
  await db().from('grocery_items').update({ checked }).eq('id', id);
}
export async function addItem(listId: string, name: string) {
  const { data, error } = await db().from('grocery_items').insert({ list_id: listId, name, position: 999 }).select('id, name, qty, aisle, why, checked').single();
  if (error) throw error;
  return { ...data, qty: data.qty ?? undefined, why: data.why ?? undefined };
}

// ── Arena ───────────────────────────────────────────────────
export async function leaderboard(state: string, division: string): Promise<LeaderRow[]> {
  const { data, error } = await db().from('arena_leaderboard').select('*').eq('state', state).eq('division', division).order('state_rank').limit(50);
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, color: colorFor(r.user_id), rank: r.state_rank }));
}
export async function podLeaderboard(state: string): Promise<PodRow[]> {
  const { data } = await db().from('arena_pod_leaderboard').select('*').eq('state', state).order('state_rank').limit(30);
  return (data ?? []).map((r) => ({ ...r, rank: r.state_rank }));
}
export async function follow(leaderId: string, on: boolean) {
  const q = on ? db().from('follows').insert({ leader_id: leaderId }) : db().from('follows').delete().eq('leader_id', leaderId);
  const { error } = await q;
  if (error && error.code !== '23505') throw error;
}
export async function joinSquad(podId: string) {
  const { error } = await db().rpc('join_squad', { p_pod: podId });
  if (error) throw error;
}
export async function cloneCart(listId: string) {
  const { data, error } = await db().rpc('clone_grocery_list', { p_id: listId });
  if (error) throw error;
  return data as string;
}
export async function cloneSplit(splitId: string) {
  const { data, error } = await db().rpc('clone_split', { p_id: splitId });
  if (error) throw error;
  return data as string;
}

// ── utils ───────────────────────────────────────────────────
function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
export function cryptoId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** A Leader's public page: profile, squad, newest public split and grocery cart. */
export async function loadLeader(id: string): Promise<import('./types').Leader | null> {
  const [{ data: p }, { count }, { data: squad }, { data: split }, { data: cart }, { data: board }] = await Promise.all([
    db().from('public_profiles').select('*').eq('id', id).maybeSingle(),
    db().from('follows').select('*', { count: 'exact', head: true }).eq('leader_id', id),
    db().from('pods').select('id, name').eq('kind', 'squad').eq('leader_id', id).maybeSingle(),
    db().from('workout_splits').select('*').eq('owner_id', id).eq('is_public', true).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db().from('grocery_lists').select('id, title, clone_count').eq('owner_id', id).eq('is_public', true).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db().from('arena_leaderboard').select('points, vlogs, state_rank').eq('user_id', id).maybeSingle(),
  ]);
  if (!p) return null;
  let squadInfo: { id: string; name: string; members: number } | undefined;
  if (squad) {
    const { count: n } = await db().from('pod_members').select('*', { count: 'exact', head: true }).eq('pod_id', squad.id);
    squadInfo = { id: squad.id, name: squad.name, members: n ?? 0 };
  }
  let cartInfo: (import('./types').GroceryList & { clone_count: number }) | undefined;
  if (cart) {
    const { data: items } = await db().from('grocery_items').select('id, name, qty, aisle, why, checked').eq('list_id', cart.id).order('position');
    cartInfo = { id: cart.id, title: cart.title, clone_count: cart.clone_count, items: (items ?? []).map((i) => ({ ...i, qty: i.qty ?? undefined, why: i.why ?? undefined, checked: false })) };
  }
  return {
    user_id: p.id,
    handle: p.handle,
    display_name: p.display_name,
    color: colorFor(p.id),
    state: p.state ?? '',
    division: p.division,
    is_leader: p.is_leader,
    points: board?.points ?? 0,
    vlogs: board?.vlogs ?? 0,
    rank: board?.state_rank ?? 0,
    bio: p.bio ?? '',
    followers: count ?? 0,
    squad: squadInfo,
    split: split ? { id: split.id, title: split.title, description: split.description ?? '', days: split.days, clone_count: split.clone_count } : undefined,
    cart: cartInfo,
  };
}
