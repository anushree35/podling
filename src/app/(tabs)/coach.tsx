import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Bar, Button, Card, Chip, H1, H2, Icon, Kicker, Muted, Ring, SectionHeader, TabScroll } from '@/components/ui';
import { isoDay, PHASE_COPY } from '@/lib/cycle';
import { useStore } from '@/lib/store';
import { C, F, PHASE_COLOR, R } from '@/lib/theme';
import type { MealLog, PlanMeal } from '@/lib/types';

const FACES = ['😫', '😕', '🙂', '😊', '🤩'];
const SYMPTOMS = ['Cramps', 'Bloating', 'Fatigue', 'Pelvic pain', 'Headache', 'Low mood', 'Insomnia', 'Cravings'];

export default function Coach() {
  const s = useStore();
  const { me, phase, cycleDayNum, plan, energy, todayTotals, meals, grocery } = s;
  const todayEnergy = energy?.day === isoDay() ? energy : null;
  const [busy, setBusy] = useState(false);
  const [withGroceries, setWithGroceries] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MealLog | null>(null);
  const copy = PHASE_COPY[phase];
  const proteinGoal = me.daily_protein_g;
  const kcalGoal = me.daily_kcal ?? 2000;

  const build = async () => {
    setBusy(true);
    try {
      await s.makePlan(withGroceries);
    } catch (e) {
      Alert.alert('Coach is busy', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <TabScroll>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Kicker color={C.berryDeep}>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</Kicker>
          <H1>Coach</H1>
        </View>
        <View style={{ height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: PHASE_COLOR[phase], flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 13 }}>🌙</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.plum }}>{cycleDayNum ? `Day ${cycleDayNum} · ${copy.label}` : copy.label}</Text>
        </View>
      </View>

      {/* Energy check-in */}
      <Card style={{ gap: 12 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>How’s your energy today?</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {FACES.map((f, i) => {
            const on = todayEnergy?.value === i + 1;
            return (
              <Pressable
                key={f}
                accessibilityRole="button"
                accessibilityLabel={`Energy ${i + 1} of 5`}
                accessibilityState={{ selected: on }}
                onPress={() => s.setEnergy(i + 1, todayEnergy?.symptoms ?? [], !!todayEnergy?.flare)}
                style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.blush : C.surface2, borderWidth: on ? 2 : 0, borderColor: C.berry }}>
                <Text style={{ fontSize: 26 }}>{f}</Text>
              </Pressable>
            );
          })}
        </View>
        {todayEnergy ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SYMPTOMS.map((sym) => {
                const on = todayEnergy.symptoms.includes(sym);
                return <Chip key={sym} label={sym} on={on} onPress={() => s.setEnergy(todayEnergy.value, on ? todayEnergy.symptoms.filter((x) => x !== sym) : [...todayEnergy.symptoms, sym], todayEnergy.flare)} />;
              })}
            </View>
            {me.conditions.includes('pcos') || me.conditions.includes('endometriosis') || todayEnergy.value <= 2 ? (
              <Pressable onPress={() => s.setEnergy(todayEnergy.value, todayEnergy.symptoms, !todayEnergy.flare)} accessibilityRole="switch" accessibilityState={{ checked: todayEnergy.flare }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: R.md, backgroundColor: todayEnergy.flare ? C.sky : C.surface2 }}>
                <Text style={{ fontSize: 18 }}>🛡️</Text>
                <Text style={{ flex: 1, fontFamily: F.semibold, fontSize: 14, color: C.ink }}>I’m having a flare-up today</Text>
                <Icon name={todayEnergy.flare ? 'check-circle' : 'circle'} color={todayEnergy.flare ? C.berry : C.faint} />
              </Pressable>
            ) : null}
          </>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Button label={plan ? 'Rebuild today’s plan' : 'Build today’s plan'} icon="zap" loading={busy} style={{ flex: 1 }} onPress={build} />
          <Pressable onPress={() => setWithGroceries((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: withGroceries }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={withGroceries ? 'check-square' : 'square'} size={18} color={withGroceries ? C.berry : C.muted} />
            <Muted>+ groceries</Muted>
          </Pressable>
        </View>
      </Card>

      {/* Phase tip */}
      <Card tone={PHASE_COLOR[phase]} style={{ gap: 4 }}>
        <Kicker color={C.plum}>{copy.label} phase</Kicker>
        <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.plum }}>{copy.workout}</Text>
        <Muted style={{ color: C.inkSoft }}>{copy.food}</Muted>
        {!me.tracks_cycle ? (
          <Pressable onPress={() => router.push('/onboarding?step=cycle')}>
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.berryDeep, marginTop: 4 }}>Turn on cycle-aware plans →</Text>
          </Pressable>
        ) : null}
      </Card>

      {plan ? (
        <>
          {plan.note ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.berry, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 16 }}>💗</Text>
              </View>
              <View style={{ flex: 1, padding: 12, borderRadius: R.md, borderTopLeftRadius: 4, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }}>
                <Text style={{ fontFamily: F.medium, fontSize: 15, lineHeight: 21, color: C.ink }}>{plan.note}</Text>
              </View>
            </View>
          ) : null}

          {/* Workout */}
          <SectionHeader title={plan.workout.rest_day ? 'Recovery day' : 'Today’s workout'} />
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.display, fontSize: 20, color: C.ink }}>{plan.workout.title}</Text>
                <Muted>
                  {plan.workout.focus} · {plan.workout.minutes} min · {'●'.repeat(plan.workout.intensity)}
                  {'○'.repeat(5 - plan.workout.intensity)}
                </Muted>
              </View>
              <Text style={{ fontSize: 30 }}>{plan.workout.rest_day ? '🧘‍♀️' : '🏋️‍♀️'}</Text>
            </View>
            <Muted style={{ color: C.inkSoft }}>{plan.workout.why}</Muted>
            {plan.workout.blocks.map((b, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                <Text style={{ width: 20, fontFamily: F.bold, color: C.berry }}>{i + 1}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.ink }}>{b.name}</Text>
                  <Muted>
                    {[b.sets ? `${b.sets} set${b.sets === 1 ? '' : 's'}` : null, b.reps, b.rest_s ? `rest ${b.rest_s}s` : null].filter(Boolean).join(' · ')}
                  </Muted>
                  {b.swap ? <Muted style={{ color: C.lilacDeep }}>Low-energy swap: {b.swap}</Muted> : null}
                </View>
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {plan.workout.rest_day && !s.shieldedToday ? <Button label="Shield today" icon="shield" variant="soft" small style={{ flex: 1 }} onPress={() => router.push('/shield')} /> : null}
              <Button label="Vlog it" icon="video" variant="dark" small style={{ flex: 1 }} onPress={() => router.push('/record?kind=workout')} />
            </View>
          </Card>
        </>
      ) : null}

      {/* Macros */}
      <SectionHeader title="Today’s fuel" action="Add by hand" onAction={() => setAdding(true)} />
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Ring value={todayTotals.protein_g / proteinGoal} size={92} stroke={10} color={C.berry}>
            <Text style={{ fontFamily: F.display, fontSize: 22, color: C.ink }}>{Math.round(todayTotals.protein_g)}</Text>
            <Muted style={{ fontSize: 11 }}>/ {proteinGoal} g</Muted>
          </Ring>
          <View style={{ flex: 1, gap: 10 }}>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.semibold, color: C.ink }}>Protein</Text>
                <Muted>{Math.max(0, Math.round(proteinGoal - todayTotals.protein_g))} g to go</Muted>
              </View>
              <Bar value={todayTotals.protein_g / proteinGoal} />
            </View>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.semibold, color: C.ink }}>Calories</Text>
                <Muted>
                  {todayTotals.kcal} / {kcalGoal}
                </Muted>
              </View>
              <Bar value={todayTotals.kcal / kcalGoal} color={C.butterDeep} />
            </View>
          </View>
        </View>
        {meals.length ? (
          meals.map((m) => (
            <Pressable key={m.id} onPress={() => setEditing(m)} accessibilityRole="button" accessibilityHint="Edit the numbers" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 18 }}>{m.source === 'ai' ? '🎥' : '✍️'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: 15, color: C.ink }}>
                  {m.title}
                </Text>
                <Muted>
                  {m.meal} · {m.kcal} kcal · {Math.round(m.protein_g)} g protein{m.anti_inflammatory ? ` · ${'🌿'.repeat(Math.max(1, m.anti_inflammatory - 2))}` : ''}
                </Muted>
              </View>
              <Icon name="edit-2" size={15} color={C.faint} />
            </Pressable>
          ))
        ) : (
          <Muted>Record a meal vlog and the AI fills this in. Tap any meal to fix the numbers.</Muted>
        )}
      </Card>

      {/* Recipes */}
      {plan?.meals.length ? (
        <>
          <SectionHeader title="Anti-inflammatory menu" />
          {plan.meals.map((m, i) => (
            <RecipeCard key={i} meal={m} />
          ))}
        </>
      ) : null}

      {/* Groceries */}
      <SectionHeader title="Grocery list" action="Open" onAction={() => router.push('/grocery')} />
      <Card style={{ gap: 2 }}>
        {grocery.items.length ? (
          grocery.items.slice(0, 5).map((it) => (
            <Pressable key={it.id} onPress={() => s.toggleGrocery(it.id)} accessibilityRole="checkbox" accessibilityState={{ checked: it.checked }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
              <Icon name={it.checked ? 'check-circle' : 'circle'} color={it.checked ? C.sageDeep : C.faint} />
              <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 15, color: it.checked ? C.muted : C.ink, textDecorationLine: it.checked ? 'line-through' : 'none' }}>
                {it.name}
                {it.qty ? <Text style={{ color: C.muted }}> · {it.qty}</Text> : null}
              </Text>
              {it.why ? (
                <Muted numberOfLines={1} style={{ maxWidth: 130, fontSize: 12 }}>
                  {it.why}
                </Muted>
              ) : null}
            </Pressable>
          ))
        ) : (
          <Muted>Build a plan with “+ groceries”, or clone a Leader’s cart from the Arena.</Muted>
        )}
        {grocery.items.length > 5 ? <Muted style={{ paddingTop: 6 }}>+{grocery.items.length - 5} more</Muted> : null}
      </Card>

      <Muted style={{ textAlign: 'center', fontSize: 12 }}>Podling’s coach is not medical advice. For severe pain, very heavy bleeding or new symptoms, talk to a clinician.</Muted>

      <MealSheet
        visible={adding || !!editing}
        meal={editing}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
      />
    </TabScroll>
  );
}

function RecipeCard({ meal }: { meal: PlanMeal }) {
  const [open, setOpen] = useState(false);
  const { addGrocery } = useStore();
  return (
    <Card onPress={() => setOpen((o) => !o)} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20 }}>{{ breakfast: '🥣', lunch: '🥗', dinner: '🍲', snack: '🍎' }[meal.meal]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Kicker>{meal.meal}</Kicker>
          <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{meal.title}</Text>
          <Muted>
            {meal.kcal} kcal · {meal.protein_g} g protein · {meal.minutes} min
          </Muted>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.muted} />
      </View>
      <Text style={{ fontFamily: F.medium, fontSize: 13, color: C.sageDeep }}>🌿 {meal.why}</Text>
      {open ? (
        <View style={{ gap: 8, paddingTop: 4 }}>
          <Text style={{ fontFamily: F.bold, color: C.ink }}>Ingredients</Text>
          {meal.ingredients.map((x) => (
            <Muted key={x} style={{ color: C.inkSoft }}>
              • {x}
            </Muted>
          ))}
          <Text style={{ fontFamily: F.bold, color: C.ink, marginTop: 4 }}>Steps</Text>
          {meal.steps.map((x, i) => (
            <Muted key={i} style={{ color: C.inkSoft }}>
              {i + 1}. {x}
            </Muted>
          ))}
          <Button
            label="Add ingredients to groceries"
            small
            variant="soft"
            icon="shopping-cart"
            onPress={async () => {
              for (const x of meal.ingredients) await addGrocery(x);
            }}
          />
        </View>
      ) : null}
    </Card>
  );
}

/** Add a meal by hand, or fix what the AI estimated. */
function MealSheet({ visible, meal, onClose }: { visible: boolean; meal: MealLog | null; onClose: () => void }) {
  const { editMeal, addManualMeal } = useStore();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(42,26,46,0.4)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: Platform.OS === 'ios' ? 40 : 22, gap: 14 }}>
          {visible ? <MealForm key={meal?.id ?? 'new'} meal={meal} onDone={onClose} onSave={async (v) => (meal ? editMeal(meal.id, v) : addManualMeal({ ...v, meal: v.meal }))} /> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function MealForm({ meal, onSave, onDone }: { meal: MealLog | null; onSave: (v: { title: string; kcal: number; protein_g: number; meal: MealLog['meal'] }) => Promise<void>; onDone: () => void }) {
  const [title, setTitle] = useState(meal?.title ?? '');
  const [kcal, setKcal] = useState(meal ? String(meal.kcal) : '');
  const [protein, setProtein] = useState(meal ? String(Math.round(meal.protein_g)) : '');
  const [which, setWhich] = useState<MealLog['meal']>(meal?.meal ?? 'snack');
  const [busy, setBusy] = useState(false);
  const ok = title.trim() && Number(kcal) >= 0 && Number(protein) >= 0 && kcal !== '' && protein !== '';
  const field = { height: 50, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink } as const;
  return (
    <>
      <H2>{meal ? 'Fix the numbers' : 'Add a meal'}</H2>
      {meal?.source === 'ai' ? <Muted>The AI estimated these from your vlog. Your edits win.</Muted> : null}
      <TextInput value={title} onChangeText={setTitle} placeholder="What did you eat?" placeholderTextColor={C.faint} style={field} accessibilityLabel="Meal name" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput value={kcal} onChangeText={setKcal} placeholder="kcal" keyboardType="number-pad" placeholderTextColor={C.faint} style={[field, { flex: 1 }]} accessibilityLabel="Calories" />
        <TextInput value={protein} onChangeText={setProtein} placeholder="protein g" keyboardType="number-pad" placeholderTextColor={C.faint} style={[field, { flex: 1 }]} accessibilityLabel="Protein in grams" />
      </View>
      {!meal ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((m) => (
            <Chip key={m} label={m} on={which === m} onPress={() => setWhich(m)} />
          ))}
        </View>
      ) : null}
      <Button
        label="Save"
        disabled={!ok}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await onSave({ title: title.trim(), kcal: Math.round(Number(kcal)), protein_g: Number(protein), meal: which });
            onDone();
          } catch (e) {
            Alert.alert('Couldn’t save', (e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
