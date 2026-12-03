import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import type React from 'react';

import * as api from './api';
import { useAuth } from './auth';
import { feed, OUTFITS, pointsForMeal, pointsForWorkout, podProgress } from './baby';
import { cycleDay, isoDay, phaseFor, weekStart } from './cycle';
import * as demo from './demo';
import { backendEnabled } from './supabase';
import type { Baby, CoachPlan, GroceryList, LeaderRow, MealLog, Member, Outfit, Phase, Pod, PodRow, Profile, Shield, ShieldReason, Slot, Vlog, VlogKind, WorkoutLog } from './types';
import { syncWidget } from './widget';

type Energy = { day: string; value: number; symptoms: string[]; flare: boolean };

type State = {
  me: Profile;
  pod: Pod | null;
  baby: Baby;
  members: Member[];
  podVlogs: Vlog[];
  meals: MealLog[];
  workouts: WorkoutLog[];
  shields: Shield[];
  energy: Energy | null;
  plan: CoachPlan | null;
  grocery: GroceryList;
  arenaFeed: Vlog[];
  following: string[];
  squads: string[];
  clonedSplits: string[];
  checkinDays: string[];   // days with a vlog or shield, for the daily streak
};

export type Celebration = { kind: 'unlock'; outfit: Outfit } | { kind: 'level'; level: number } | null;

type Store = State & {
  live: boolean;
  loading: boolean;
  phase: Phase;
  cycleDayNum: number | null;
  streakDays: number;
  progress: number;
  celebration: Celebration;
  clearCelebration: () => void;
  todayTotals: { kcal: number; protein_g: number };
  shieldedToday: boolean;
  shieldsLeft: number;
  postVlog: (v: { kind: VlogKind; uri: string; duration_s: number; caption?: string; visibility: 'pod' | 'arena'; minutes?: number }) => Promise<{ id: string; tip?: string; error?: string; summary?: string }>;
  editMeal: (id: string, patch: { kcal?: number; protein_g?: number; title?: string }) => Promise<void>;
  addManualMeal: (m: { title: string; kcal: number; protein_g: number; meal: MealLog['meal'] }) => Promise<void>;
  useShield: (reason: ShieldReason) => Promise<void>;
  setEnergy: (value: number, symptoms: string[], flare: boolean) => void;
  makePlan: (withGroceries: boolean) => Promise<void>;
  toggleGrocery: (id: string) => void;
  addGrocery: (name: string) => Promise<void>;
  dress: (slot: Slot, outfit: string | null) => Promise<void>;
  updateMe: (patch: Partial<Profile>) => Promise<void>;
  createPod: (name: string, emoji: string, babyName: string) => Promise<void>;
  joinPod: (code: string) => Promise<void>;
  launchToArena: (vlogId: string) => Promise<void>;
  cheer: (vlogId: string) => void;
  follow: (leaderId: string) => void;
  joinSquad: (squadId: string) => Promise<void>;
  cloneCart: (leaderId: string, listId: string) => Promise<void>;
  cloneSplit: (splitId: string) => Promise<void>;
  loadBoard: (state: string, division: string) => Promise<{ people: LeaderRow[]; pods: PodRow[] }>;
  refresh: () => Promise<void>;
};

const KEY = 'podling:v1';
const initial = (): State => ({
  me: demo.DEMO_ME,
  pod: demo.DEMO_POD,
  baby: demo.DEMO_BABY,
  members: demo.DEMO_MEMBERS,
  podVlogs: demo.DEMO_VLOGS,
  meals: [],
  workouts: [],
  shields: [],
  energy: null,
  plan: null,
  grocery: demo.DEMO_GROCERY,
  arenaFeed: demo.ARENA_FEED,
  following: [],
  squads: [],
  clonedSplits: [],
  checkinDays: [isoDay(new Date(Date.now() - 86_400_000)), isoDay(new Date(Date.now() - 2 * 86_400_000))],
});

const g = globalThis as { __podStoreCtx?: React.Context<Store | null> };
const Ctx = (g.__podStoreCtx ??= createContext<Store | null>(null));

const tap = (style: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(style).catch(() => {});
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const live = backendEnabled && !!session;
  const uid = session?.user.id;
  const [s, setS] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Celebration>(null);
  const stateRef = useRef(s);
  useEffect(() => {
    stateRef.current = s;
  }, [s]);

  const patch = useCallback((p: Partial<State> | ((st: State) => Partial<State>)) => setS((st) => ({ ...st, ...(typeof p === 'function' ? p(st) : p) })), []);

  // Demo mode keeps its state on the device.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setS((st) => ({ ...st, ...JSON.parse(raw) }));
      })
      .finally(() => setHydrated(true));
  }, []);
  useEffect(() => {
    if (hydrated && !live) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s, hydrated, live]);

  const refresh = useCallback(async () => {
    if (!live || !uid) return;
    try {
      const me = await api.loadProfile(uid);
      const [podData, today, plan, grocery, arenaFeed] = await Promise.all([
        api.loadPod(uid),
        api.loadToday(),
        api.loadPlan(isoDay()),
        api.loadGroceries(),
        api.loadVlogs({ arena: true, limit: 20 }),
      ]);
      const podVlogs = podData ? await api.loadVlogs({ podId: podData.pod.id }) : [];
      patch({
        me,
        pod: podData?.pod ?? null,
        baby: podData?.baby ?? { ...demo.DEMO_BABY, level: 1, xp: 0, stage: 'egg', unlocked: [], equipped: {}, streak_weeks: 0 },
        members: podData?.members ?? [],
        podVlogs,
        meals: today.meals,
        workouts: today.workouts,
        plan,
        grocery: grocery ?? { id: '', title: 'This week', items: [] },
        arenaFeed,
      });
    } catch (e) {
      console.warn('refresh failed', e);
    } finally {
      setSyncedFor(uid);
    }
  }, [live, uid, patch]);

  // Load from Supabase whenever a session appears (state is set in the async callback).
  useEffect(() => {
    if (!live) return;
    let on = true;
    Promise.resolve().then(() => {
      if (on) refresh();
    });
    return () => {
      on = false;
    };
  }, [live, refresh]);

  // Derived values
  const today = isoDay();
  const cday = s.me.tracks_cycle ? cycleDay(s.me.last_period_start, new Date(), s.me.cycle_length) : null;
  const phase = phaseFor(cday, s.me.cycle_length, s.me.period_length);
  const progress = podProgress(s.members);
  const shieldedToday = s.shields.some((x) => x.day === today);
  const thisWeek = weekStart();
  const shieldsLeft = Math.max(0, s.me.shields_per_week - s.shields.filter((x) => x.day >= thisWeek && x.reason !== 'flare' && x.reason !== 'period').length);
  const streakDays = useMemo(() => {
    const set = new Set(s.checkinDays);
    let n = 0;
    const d = new Date();
    if (!set.has(isoDay(d))) d.setDate(d.getDate() - 1); // today isn't over yet
    while (set.has(isoDay(d))) {
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }, [s.checkinDays]);
  const todayTotals = s.meals.reduce((t, m) => ({ kcal: t.kcal + m.kcal, protein_g: t.protein_g + m.protein_g }), { kcal: 0, protein_g: 0 });

  // Keep the Home Screen widget in step with the baby.
  useEffect(() => {
    if (!hydrated) return;
    syncWidget({ baby: s.baby, podName: s.pod?.name ?? 'No pod yet', progress, checkedInToday: s.checkinDays.includes(today), streakDays });
  }, [hydrated, s.baby, s.pod, progress, s.checkinDays, today, streakDays]);

  /** Local scoring (demo mode, and optimistic UI in live mode). */
  const award = useCallback(
    (pts: number, workout: boolean, mealProtein?: number) => {
      const before = stateRef.current.baby;
      const { baby, unlocked } = feed(before, pts, workout);
      patch((st) => {
        const proteinToday = st.meals.reduce((t, m) => t + m.protein_g, 0);
        return {
          baby,
          members: st.members.map((m) =>
            m.user_id === (live ? uid : 'me')
              ? {
                  ...m,
                  checked_in_today: true,
                  workouts: m.workouts + (workout ? 1 : 0),
                  protein_days: m.protein_days + (mealProtein !== undefined && proteinToday < st.me.daily_protein_g && proteinToday + mealProtein >= st.me.daily_protein_g ? 1 : 0),
                }
              : m,
          ),
          checkinDays: st.checkinDays.includes(today) ? st.checkinDays : [...st.checkinDays, today],
        };
      });
      if (unlocked.length) setCelebration({ kind: 'unlock', outfit: unlocked[unlocked.length - 1] });
      else if (baby.level > before.level) setCelebration({ kind: 'level', level: baby.level });
    },
    [patch, live, uid, today],
  );

  const value: Store = {
    ...s,
    live,
    loading: live && syncedFor !== uid,
    phase,
    cycleDayNum: cday,
    streakDays,
    progress,
    celebration,
    clearCelebration: () => setCelebration(null),
    todayTotals,
    shieldedToday,
    shieldsLeft,
    refresh,

    postVlog: async (v) => {
      const id = api.cryptoId();
      const me = stateRef.current.me;
      const pending: Vlog = { id, user_id: uid ?? 'me', author: 'You', author_color: me.avatar_color, kind: v.kind, uri: v.uri, duration_s: v.duration_s, caption: v.caption, visibility: v.visibility, ai_status: 'processing', points: 0, cheers: 0, recorded_at: Date.now(), state: me.state };
      patch((st) => ({ podVlogs: [pending, ...st.podVlogs] }));
      const settle = (p: Partial<Vlog>) => patch((st) => ({ podVlogs: st.podVlogs.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

      if (live && uid) {
        try {
          const r = await api.postVlog({ uid, podId: stateRef.current.pod?.id, ...v });
          settle({ id: r.vlogId });
          if (!r.analysis) {
            settle({ ai_status: 'failed', ai_error: r.error });
            return { id: r.vlogId, error: r.error };
          }
          const a = r.analysis;
          const summary = a.kind === 'meal' ? `${a.log.kcal} kcal · ${Math.round(a.log.protein_g)} g protein` : `${a.log.title} · ${a.log.minutes} min`;
          const pts = a.kind === 'meal' ? pointsForMeal(a.log.protein_g) : pointsForWorkout(a.log.minutes);
          patch((st) => ({
            podVlogs: st.podVlogs.map((x) => (x.id === r.vlogId ? { ...x, ai_status: 'done', summary, points: pts } : x)),
            ...(a.kind === 'meal' ? { meals: [...st.meals, a.log] } : { workouts: [...st.workouts, a.log] }),
          }));
          award(pts, a.kind === 'workout', a.kind === 'meal' ? a.log.protein_g : undefined);
          tap();
          return { id: r.vlogId, tip: a.tip, summary };
        } catch (e) {
          const msg = api.friendly(e);
          settle({ ai_status: 'failed', ai_error: msg });
          return { id, error: msg };
        }
      }

      // Demo: pretend the AI looked at it.
      await new Promise((r) => setTimeout(r, 1600));
      let summary: string;
      let tip: string;
      let pts: number;
      if (v.kind === 'meal') {
        const m = demo.DEMO_MEALS[Math.floor(Math.random() * demo.DEMO_MEALS.length)];
        const log: MealLog = { id: api.cryptoId(), vlog_id: id, eaten_at: Date.now(), meal: mealFor(new Date()), title: v.caption || m.title, kcal: m.kcal, protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g, fiber_g: m.fiber_g, anti_inflammatory: m.anti_inflammatory, source: 'ai' };
        patch((st) => ({ meals: [...st.meals, log] }));
        summary = `${m.kcal} kcal · ${m.protein_g} g protein`;
        tip = m.tip;
        pts = pointsForMeal(m.protein_g);
        award(pts, false, m.protein_g);
      } else {
        const w = demo.DEMO_WORKOUTS[Math.floor(Math.random() * demo.DEMO_WORKOUTS.length)];
        const minutes = v.minutes ?? 45;
        const log: WorkoutLog = { id: api.cryptoId(), vlog_id: id, done_at: Date.now(), title: v.caption || w.title, category: w.category, minutes, intensity: w.intensity, source: 'ai' };
        patch((st) => ({ workouts: [...st.workouts, log] }));
        summary = `${log.title} · ${minutes} min`;
        tip = w.tip;
        pts = pointsForWorkout(minutes);
        award(pts, true);
      }
      settle({ ai_status: 'done', summary, points: pts });
      if (v.visibility === 'arena') patch((st) => ({ arenaFeed: [{ ...pending, ai_status: 'done', summary, points: pts }, ...st.arenaFeed] }));
      tap();
      return { id, tip, summary };
    },

    editMeal: async (id, p) => {
      patch((st) => ({ meals: st.meals.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
      if (live) await api.updateMeal(id, p);
    },

    addManualMeal: async (m) => {
      const log: MealLog = live ? await api.addMeal({ ...m, source: 'manual' }) : { id: api.cryptoId(), eaten_at: Date.now(), source: 'manual', ...m };
      patch((st) => ({ meals: [...st.meals, log] }));
      award(pointsForMeal(m.protein_g), false, m.protein_g);
    },

    useShield: async (reason) => {
      if (stateRef.current.shields.some((x) => x.day === today)) return;
      const spends = reason !== 'flare' && reason !== 'period';
      if (spends && shieldsLeft <= 0) throw new Error('No shields left this week. Flare and period shields are always free.');
      if (live) await api.addShield(today, reason);
      patch((st) => ({
        shields: [...st.shields, { day: today, reason }],
        baby: { ...st.baby, mood: 'shielded' },
        members: st.members.map((m) => (m.user_id === (live ? uid : 'me') ? { ...m, shields: m.shields + 1, checked_in_today: true } : m)),
        checkinDays: st.checkinDays.includes(today) ? st.checkinDays : [...st.checkinDays, today],
      }));
      tap();
    },

    setEnergy: (value, symptoms, flare) => patch({ energy: { day: today, value, symptoms, flare } }),

    makePlan: async (withGroceries) => {
      const e = stateRef.current.energy?.day === today ? stateRef.current.energy : null;
      if (live) {
        const r = await api.makePlan({ energy: e?.value ?? 3, symptoms: e?.symptoms ?? [], flare: !!e?.flare, with_groceries: withGroceries });
        patch({ plan: r.plan });
        if (r.grocery_list_id) {
          const list = await api.loadGroceries();
          if (list) patch({ grocery: list });
        }
        return;
      }
      await new Promise((r) => setTimeout(r, 1200));
      patch({ plan: demo.demoPlan(phase, e?.value ?? 3, !!e?.flare) });
    },

    toggleGrocery: (id) => {
      const item = stateRef.current.grocery.items.find((i) => i.id === id);
      patch((st) => ({ grocery: { ...st.grocery, items: st.grocery.items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)) } }));
      if (live && item) api.toggleItem(id, !item.checked);
    },

    addGrocery: async (name) => {
      const list = stateRef.current.grocery;
      const item = live && list.id ? await api.addItem(list.id, name) : { id: api.cryptoId(), name, aisle: 'other', checked: false };
      patch((st) => ({ grocery: { ...st.grocery, items: [...st.grocery.items, item] } }));
    },

    dress: async (slot, outfit) => {
      if (live && stateRef.current.pod) await api.dressBaby(stateRef.current.pod.id, slot, outfit);
      patch((st) => {
        const equipped = { ...st.baby.equipped };
        if (outfit) equipped[slot] = outfit;
        else delete equipped[slot];
        return { baby: { ...st.baby, equipped } };
      });
    },

    updateMe: async (p) => {
      if (live) await api.saveProfile(p);
      patch((st) => ({ me: { ...st.me, ...p } }));
    },

    createPod: async (name, emoji, babyName) => {
      if (live) {
        await api.createPod(name, emoji, babyName);
        await refresh();
        return;
      }
      patch({
        pod: { id: api.cryptoId(), name, emoji, invite_code: Math.random().toString(36).slice(2, 8).toUpperCase(), arena_opt_in: false, state: stateRef.current.me.state },
        baby: { name: babyName || 'Bean', level: 1, xp: 0, strength: 10, health: 80, mood: 'happy', stage: 'egg', streak_weeks: 0, equipped: {}, unlocked: [] },
        members: [{ ...demo.DEMO_MEMBERS[0], workouts: 0, protein_days: 0, shields: 0 }],
        podVlogs: [],
      });
    },

    joinPod: async (code) => {
      if (live) {
        await api.joinPod(code);
        await refresh();
        return;
      }
      if (code.trim().toUpperCase() !== demo.DEMO_POD.invite_code) throw new Error(`No pod with that code. (Demo code: ${demo.DEMO_POD.invite_code})`);
      patch({ pod: demo.DEMO_POD, baby: demo.DEMO_BABY, members: demo.DEMO_MEMBERS, podVlogs: demo.DEMO_VLOGS });
    },

    launchToArena: async (vlogId) => {
      if (!stateRef.current.me.arena_opt_in) throw new Error('Turn on the Arena first.');
      if (live) await api.setVisibility(vlogId, 'arena');
      patch((st) => {
        const v = st.podVlogs.find((x) => x.id === vlogId);
        return {
          podVlogs: st.podVlogs.map((x) => (x.id === vlogId ? { ...x, visibility: 'arena' } : x)),
          arenaFeed: v && !st.arenaFeed.some((x) => x.id === vlogId) ? [{ ...v, visibility: 'arena', state: st.me.state }, ...st.arenaFeed] : st.arenaFeed,
        };
      });
      tap();
    },

    cheer: (vlogId) => {
      const flip = (list: Vlog[]) => list.map((v) => (v.id === vlogId ? { ...v, cheered: !v.cheered, cheers: v.cheers + (v.cheered ? -1 : 1) } : v));
      const was = [...stateRef.current.arenaFeed, ...stateRef.current.podVlogs].find((v) => v.id === vlogId)?.cheered;
      patch((st) => ({ arenaFeed: flip(st.arenaFeed), podVlogs: flip(st.podVlogs) }));
      if (live) api.cheer(vlogId, !was).catch(() => {});
    },

    follow: (leaderId) => {
      const on = !stateRef.current.following.includes(leaderId);
      patch((st) => ({ following: on ? [...st.following, leaderId] : st.following.filter((x) => x !== leaderId) }));
      if (live) api.follow(leaderId, on).catch(() => {});
    },

    joinSquad: async (squadId) => {
      if (live) await api.joinSquad(squadId);
      patch((st) => ({ squads: st.squads.includes(squadId) ? st.squads : [...st.squads, squadId] }));
      tap();
    },

    cloneCart: async (leaderId, listId) => {
      if (live) {
        await api.cloneCart(listId);
        const list = await api.loadGroceries();
        if (list) patch({ grocery: list });
      } else {
        const cart = demo.LEADERS[leaderId]?.cart;
        if (!cart) return;
        patch({ grocery: { id: api.cryptoId(), title: cart.title, cloned_from: cart.id, items: cart.items.map((i) => ({ ...i, id: api.cryptoId(), checked: false })) } });
      }
      tap();
    },

    cloneSplit: async (splitId) => {
      if (live) await api.cloneSplit(splitId);
      patch((st) => ({ clonedSplits: st.clonedSplits.includes(splitId) ? st.clonedSplits : [...st.clonedSplits, splitId] }));
      tap();
    },

    loadBoard: async (state, division) => {
      if (live) {
        const [people, pods] = await Promise.all([api.leaderboard(state, division), api.podLeaderboard(state)]);
        return { people, pods };
      }
      const people = (demo.LEADERBOARD[state] ?? demo.LEADERBOARD.CT).map((r) => ({ ...r, state, division: division as LeaderRow['division'] }));
      const me = stateRef.current.me;
      // In demo mode, show where you'd land once you opt in.
      const myPts = stateRef.current.podVlogs.filter((v) => v.user_id === 'me' && v.visibility === 'arena').reduce((t, v) => t + v.points, 0) + 96;
      const withMe = me.arena_opt_in && state === me.state
        ? [...people, { user_id: 'me', handle: me.handle, display_name: 'You', color: me.avatar_color, state, division: me.division, is_leader: false, points: myPts, vlogs: 7, rank: 0 }]
            .sort((a, b) => b.points - a.points)
            .map((r, i) => ({ ...r, rank: i + 1 }))
        : people;
      return { people: withMe, pods: demo.POD_BOARD.map((p) => ({ ...p, state })) };
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

export const outfitById = (id?: string) => OUTFITS.find((o) => o.id === id);

function mealFor(d: Date): MealLog['meal'] {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  return 'dinner';
}
