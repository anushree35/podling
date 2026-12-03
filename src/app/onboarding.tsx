import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bar, Button, Chip, H1, Icon, IconButton, Kicker, Muted, Page } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isoDay } from '@/lib/cycle';
import { stateName, US_STATES } from '@/lib/states';
import { useStore } from '@/lib/store';
import { backendEnabled } from '@/lib/supabase';
import { C, F, R } from '@/lib/theme';
import type { Condition, Diet, Profile } from '@/lib/types';

const STEPS = ['goals', 'body', 'food', 'cycle', 'arena'] as const;
type Step = (typeof STEPS)[number];

const GOALS: [Profile['goal'], string][] = [['strength', '💪 Get stronger'], ['muscle', '🍑 Build muscle'], ['energy', '⚡ More energy'], ['endurance', '🏃‍♀️ Endurance'], ['fat_loss', '🌿 Lose fat, gently'], ['consistency', '📅 Just be consistent']];
const CONDITIONS: [Condition, string][] = [['pcos', 'PCOS'], ['endometriosis', 'Endometriosis'], ['hypothyroid', 'Hypothyroid'], ['pmdd', 'PMDD'], ['ibs', 'IBS'], ['diabetes', 'Diabetes'], ['pregnant', 'Pregnant'], ['postpartum', 'Postpartum']];
const DIETS: [Diet, string][] = [['omnivore', 'Everything'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['gluten_free', 'Gluten-free'], ['dairy_free', 'Dairy-free'], ['halal', 'Halal'], ['kosher', 'Kosher']];

/** Profile setup and settings, as short steps. Opens at ?step=arena etc. from elsewhere. */
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ step?: Step }>();
  const { me, updateMe, live } = useStore();
  const { session, signOut } = useAuth();
  const [i, setI] = useState(Math.max(0, STEPS.indexOf(params.step ?? 'goals')));
  const [draft, setDraft] = useState<Profile>(me);
  const [busy, setBusy] = useState(false);
  const [periodChoices] = useState(() => [0, 3, 7, 10, 14, 21, 28].map((ago) => ({ ago, day: isoDay(new Date(Date.now() - ago * 86_400_000)) })));
  const step = STEPS[i];
  const set = (p: Partial<Profile>) => setDraft((d) => ({ ...d, ...p }));
  const single = !!params.step; // opened for one setting: save and close

  const save = async (finish: boolean) => {
    setBusy(true);
    try {
      await updateMe({ ...draft, onboarded: draft.onboarded || finish });
      if (finish || single) goBack();
      else setI(i + 1);
    } catch (e) {
      Alert.alert('Couldn’t save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 10, paddingHorizontal: 20, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {i > 0 && !single ? <IconButton icon="chevron-left" label="Back" onPress={() => setI(i - 1)} /> : <View style={{ width: 40 }} />}
            <Kicker>{single ? 'Settings' : `Step ${i + 1} of ${STEPS.length}`}</Kicker>
            <IconButton icon="x" label="Close" onPress={() => goBack()} />
          </View>
          {!single ? <Bar value={(i + 1) / STEPS.length} /> : null}
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {step === 'goals' ? (
            <>
              <H1>What are you training for?</H1>
              <Wrap>
                {GOALS.map(([v, l]) => (
                  <Chip key={v} label={l} on={draft.goal === v} onPress={() => set({ goal: v })} />
                ))}
              </Wrap>
              <Kicker>Where do you work out?</Kicker>
              <Wrap>
                {([['gym', '🏋️ Gym'], ['home_dumbbells', '🏠 Home + dumbbells'], ['bodyweight', '🧘 Bodyweight']] as const).map(([v, l]) => (
                  <Chip key={v} label={l} on={draft.equipment === v} onPress={() => set({ equipment: v })} />
                ))}
              </Wrap>
              <Stepper label="Workouts a week" value={draft.weekly_workout_goal} min={1} max={7} onChange={(n) => set({ weekly_workout_goal: n })} />
              <Stepper label="Daily protein goal (g)" value={draft.daily_protein_g} min={40} max={250} step={10} onChange={(n) => set({ daily_protein_g: n })} />
              <Stepper label="Protein days a week" value={draft.weekly_nutrition_goal} min={1} max={7} onChange={(n) => set({ weekly_nutrition_goal: n })} />
            </>
          ) : null}

          {step === 'body' ? (
            <>
              <H1>Anything your coach should plan around?</H1>
              <Muted>Optional and private. Only you and the AI coach use this. Never your pod, never the Arena.</Muted>
              <Wrap>
                {CONDITIONS.map(([v, l]) => {
                  const on = draft.conditions.includes(v);
                  return <Chip key={v} label={l} on={on} onPress={() => set({ conditions: on ? draft.conditions.filter((c) => c !== v) : [...draft.conditions, v] })} />;
                })}
              </Wrap>
              <Stepper label="Planned-rest shields a week" value={draft.shields_per_week} min={0} max={4} onChange={(n) => set({ shields_per_week: n })} />
              <Muted>Flare and period shields are always free on top of these.</Muted>
            </>
          ) : null}

          {step === 'food' ? (
            <>
              <H1>How do you eat?</H1>
              <Wrap>
                {DIETS.map(([v, l]) => (
                  <Chip key={v} label={l} on={draft.diet === v} onPress={() => set({ diet: v })} />
                ))}
              </Wrap>
              <ListField label="Favorite foods" value={draft.favorite_foods} onChange={(v) => set({ favorite_foods: v })} placeholder="salmon, berries, sweet potato" />
              <ListField label="Allergies" value={draft.allergies} onChange={(v) => set({ allergies: v })} placeholder="peanuts, shellfish" />
              <ListField label="Won’t eat" value={draft.dislikes} onChange={(v) => set({ dislikes: v })} placeholder="mushrooms, olives" />
            </>
          ) : null}

          {step === 'cycle' ? (
            <>
              <H1>Cycle-aware plans</H1>
              <Muted>Your coach adjusts intensity and food to your phase. Stays on your device and in your private account.</Muted>
              <Toggle on={draft.tracks_cycle} label="Plan around my cycle" onPress={() => set({ tracks_cycle: !draft.tracks_cycle })} />
              {draft.tracks_cycle ? (
                <>
                  <Kicker>Last period started</Kicker>
                  <Wrap>
                    {periodChoices.map(({ ago, day }) => {
                      return <Chip key={ago} label={ago === 0 ? 'Today' : `${ago} days ago`} on={draft.last_period_start === day} onPress={() => set({ last_period_start: day })} />;
                    })}
                  </Wrap>
                  <Stepper label="Cycle length (days)" value={draft.cycle_length} min={18} max={60} onChange={(n) => set({ cycle_length: n })} />
                  <Stepper label="Period length (days)" value={draft.period_length} min={1} max={12} onChange={(n) => set({ period_length: n })} />
                </>
              ) : null}
            </>
          ) : null}

          {step === 'arena' ? (
            <>
              <H1>The Arena 🏆</H1>
              <Muted style={{ fontSize: 15 }}>
                Opt in to compete on your state’s leaderboard. You choose which vlogs to launch; everything else stays in your pod. Top 3 in your state and division for 4 weeks become verified Leaders that others can follow.
              </Muted>
              <Toggle on={draft.arena_opt_in} label="Compete in the Arena" onPress={() => set({ arena_opt_in: !draft.arena_opt_in })} />
              {draft.arena_opt_in ? (
                <>
                  <Kicker>Your state: {stateName(draft.state) || 'pick one'}</Kicker>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {US_STATES.map(([code, name]) => (
                      <Chip key={code} label={name} on={draft.state === code} onPress={() => set({ state: code })} />
                    ))}
                  </ScrollView>
                  <Muted>Public in the Arena: your display name, handle, state, launched vlogs and points. Never your health info.</Muted>
                </>
              ) : null}

              <View style={{ marginTop: 10, padding: 14, borderRadius: R.md, backgroundColor: C.surface2, gap: 8 }}>
                <Text style={{ fontFamily: F.bold, color: C.ink }}>{live ? `Synced as ${session?.user.email}` : 'Demo mode'}</Text>
                <Muted>{live ? 'Your pod, vlogs and plans sync across devices.' : backendEnabled ? 'Sign in to sync with your real pod.' : 'Add Supabase keys to .env.local to turn on accounts and sync (see README).'}</Muted>
                {live ? <Button label="Sign out" small variant="outline" onPress={() => signOut()} /> : backendEnabled ? <Button label="Sign in" small variant="soft" onPress={() => router.push('/sign-in')} /> : null}
              </View>
            </>
          ) : null}

          <Button
            label={single ? 'Save' : i === STEPS.length - 1 ? 'Finish' : 'Next'}
            loading={busy}
            disabled={step === 'arena' && draft.arena_opt_in && !draft.state}
            onPress={() => save(i === STEPS.length - 1)}
            style={{ marginTop: 8 }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

function Stepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ flex: 1, fontFamily: F.semibold, fontSize: 15, color: C.ink }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="minus" label={`Less ${label}`} size={36} onPress={() => onChange(Math.max(min, value - step))} />
        <Text style={{ minWidth: 34, textAlign: 'center', fontFamily: F.display, fontSize: 20, color: C.ink }}>{value}</Text>
        <IconButton icon="plus" label={`More ${label}`} size={36} onPress={() => onChange(Math.min(max, value + step))} />
      </View>
    </View>
  );
}

function Toggle({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: on ? C.blush : C.surface, borderWidth: 1, borderColor: on ? C.berry : C.line }}>
      <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{label}</Text>
      <Icon name={on ? 'toggle-right' : 'toggle-left'} size={28} color={on ? C.berry : C.faint} />
    </Pressable>
  );
}

function ListField({ label, value, onChange, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [text, setText] = useState(value.join(', '));
  return (
    <View style={{ gap: 6 }}>
      <Kicker>{label}</Kicker>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          onChange(t.split(',').map((x) => x.trim()).filter(Boolean));
        }}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        accessibilityLabel={label}
        style={{ minHeight: 50, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 15, color: C.ink }}
      />
    </View>
  );
}
