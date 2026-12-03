import { router } from 'expo-router';
import { Alert, Modal, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';

import { GymBaby } from '@/components/gym-baby';
import { Avatar, Bar, Button, Card, H1, H2, Icon, Kicker, Muted, Ring, SectionHeader, TabScroll } from '@/components/ui';
import { VlogCard } from '@/components/vlog-card';
import { memberDone, moodLine, STAGE_LABEL, xpToNext } from '@/lib/baby';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

export default function Home() {
  const s = useStore();
  const { me, pod, baby, members, podVlogs, progress, streakDays, shieldedToday } = s;
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const meRow = members.find((m) => m.user_id === 'me' || m.display_name === 'You');
  const checkedIn = !!meRow?.checked_in_today;

  const launch = async (id: string) => {
    if (!me.arena_opt_in) {
      const go = () => router.push('/onboarding?step=arena');
      if (Platform.OS === 'web') return go();
      return Alert.alert('Join the Arena?', 'Launching a vlog posts it to your state’s public leaderboard. Turn the Arena on first.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Turn it on', onPress: go },
      ]);
    }
    try {
      await s.launchToArena(id);
    } catch (e) {
      Alert.alert('Couldn’t launch it', (e as Error).message);
    }
  };

  return (
    <TabScroll>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Muted>{hello}</Muted>
          <H1 style={{ fontSize: 28 }}>
            {pod ? pod.name : 'Podling'} <Text style={{ fontFamily: F.displayItalic, color: C.berry }}>{pod?.emoji ?? '🥚'}</Text>
          </H1>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View accessibilityLabel={`${streakDays} day check-in streak`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.butter }}>
            <Text style={{ fontSize: 14 }}>{shieldedToday ? '🛡️' : '🔥'}</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.plum }}>{streakDays}</Text>
          </View>
          <Pressable onPress={() => router.push('/onboarding')} accessibilityRole="button" accessibilityLabel="Your profile and settings">
            <Avatar name={me.display_name} color={me.avatar_color} size={38} />
          </Pressable>
        </View>
      </View>

      {!me.onboarded ? (
        <Card tone={C.lilac} onPress={() => router.push('/onboarding')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: 26 }}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.plum }}>Set up your coach</Text>
            <Muted style={{ color: C.inkSoft }}>Goals, food, cycle and conditions. 2 minutes.</Muted>
          </View>
          <Icon name="chevron-right" color={C.plum} />
        </Card>
      ) : null}

      {pod ? (
        <>
          {/* The baby */}
          <Card tone={C.blush} style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ padding: 18, paddingBottom: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ gap: 4 }}>
                <Kicker color={C.berryDeep}>
                  Lv {baby.level} · {STAGE_LABEL[baby.stage]}
                </Kicker>
                <H2 style={{ fontSize: 26 }}>{baby.name}</H2>
              </View>
              <Ring value={progress} size={60} color={C.berry} track="rgba(255,255,255,0.7)">
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.plum }}>{Math.round(progress * 100)}%</Text>
              </Ring>
            </View>
            <Pressable onPress={() => router.push('/closet')} accessibilityRole="button" accessibilityLabel={`Dress ${baby.name}`} style={{ alignItems: 'center', marginTop: -6 }}>
              <GymBaby baby={baby} size={210} />
              <View style={{ position: 'absolute', right: 18, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)' }}>
                <Icon name="shopping-bag" size={13} color={C.plum} />
                <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.plum }}>Closet</Text>
              </View>
            </Pressable>
            <View style={{ padding: 18, paddingTop: 4, gap: 10, backgroundColor: 'rgba(255,255,255,0.55)' }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.plum }}>{moodLine(baby, progress)}</Text>
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Muted>To level {baby.level + 1}</Muted>
                  <Muted>
                    {baby.xp} / {xpToNext(baby.level)} xp
                  </Muted>
                </View>
                <Bar value={baby.xp / xpToNext(baby.level)} track="rgba(255,255,255,0.9)" />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Stat label="Strength" value={baby.strength} color={C.berry} />
                <Stat label="Health" value={baby.health} color={C.sageDeep} />
                <Stat label="Pod streak" value={`${baby.streak_weeks} wk`} color={C.lilacDeep} />
              </View>
            </View>
          </Card>

          {/* Today's check-in */}
          <Card tone={C.plum} style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ gap: 2, flex: 1 }}>
                <Kicker color={C.butter}>{checkedIn ? 'Checked in today ✓' : 'Today’s check-in'}</Kicker>
                <Text style={{ fontFamily: F.display, fontSize: 22, color: '#FFFFFF' }}>{checkedIn ? `Feed ${baby.name} again?` : `Feed ${baby.name} a vlog`}</Text>
              </View>
              <Text style={{ fontSize: 30 }}>🎥</Text>
            </View>
            <Muted style={{ color: 'rgba(255,255,255,0.75)' }}>Record 5–8 seconds of your meal or workout. The AI logs calories, protein and sets for you.</Muted>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Meal" icon="coffee" variant="soft" style={{ flex: 1 }} onPress={() => router.push('/record?kind=meal')} />
              <Button label="Workout" icon="activity" style={{ flex: 1 }} onPress={() => router.push('/record?kind=workout')} />
            </View>
            <Pressable onPress={() => router.push('/shield')} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2 }}>
              <Text style={{ fontSize: 16 }}>🛡️</Text>
              <Text style={{ flex: 1, fontFamily: F.semibold, fontSize: 14, color: '#FFFFFF' }}>
                {shieldedToday ? 'Recovery Shield is on today' : 'Flare-up or rest day? Use a Recovery Shield'}
              </Text>
              <Icon name="chevron-right" size={16} color="rgba(255,255,255,0.7)" />
            </Pressable>
          </Card>

          {/* Pod members */}
          <SectionHeader title="This week" action="Invite" onAction={() => Share.share({ message: `Join my Podling pod "${pod.name}" ${pod.emoji}. Code: ${pod.invite_code}` })} />
          <Card style={{ gap: 14 }}>
            {members.map((m) => {
              const done = memberDone(m);
              return (
                <View key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View>
                    <Avatar name={m.display_name} color={m.color} size={40} ring={m.checked_in_today ? C.sage : undefined} />
                    {m.shields > 0 ? <Text style={{ position: 'absolute', right: -4, bottom: -4, fontSize: 13 }}>🛡️</Text> : null}
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{m.display_name}</Text>
                      <Text style={{ fontFamily: F.semibold, fontSize: 13, color: done ? C.sageDeep : C.muted }}>{done ? 'Goal met ✓' : m.checked_in_today ? 'Checked in' : 'Not yet today'}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Text style={{ width: 16, fontSize: 12 }}>💪</Text>
                      <View style={{ flex: 1 }}>
                        <Bar value={(m.workouts + m.shields) / m.workout_goal} color={C.berry} />
                      </View>
                      <Muted style={{ width: 30, textAlign: 'right' }}>
                        {Math.min(m.workouts + m.shields, m.workout_goal)}/{m.workout_goal}
                      </Muted>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Text style={{ width: 16, fontSize: 12 }}>🥚</Text>
                      <View style={{ flex: 1 }}>
                        <Bar value={(m.protein_days + m.shields) / m.nutrition_goal} color={C.butterDeep} />
                      </View>
                      <Muted style={{ width: 30, textAlign: 'right' }}>
                        {Math.min(m.protein_days + m.shields, m.nutrition_goal)}/{m.nutrition_goal}
                      </Muted>
                    </View>
                  </View>
                </View>
              );
            })}
            {members.length < 5 ? (
              <Pressable onPress={() => Share.share({ message: `Join my Podling pod "${pod.name}". Code: ${pod.invite_code}` })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.faint, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="plus" size={18} color={C.muted} />
                </View>
                <Muted>
                  Invite a friend · code <Text style={{ fontFamily: F.bold, color: C.ink, letterSpacing: 1 }}>{pod.invite_code}</Text>
                </Muted>
              </Pressable>
            ) : null}
          </Card>

          {/* Pod feed */}
          <SectionHeader title="Pod vlogs" />
          {podVlogs.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 18 }} style={{ marginRight: -18 }}>
              {podVlogs.map((v) => (
                <VlogCard key={v.id} vlog={v} onCheer={() => s.cheer(v.id)} onLaunch={v.author === 'You' ? () => launch(v.id) : undefined} />
              ))}
            </ScrollView>
          ) : (
            <Muted>No vlogs yet this week. Be the first!</Muted>
          )}
        </>
      ) : (
        <NoPod />
      )}

      <Celebrate />
    </TabScroll>
  );
}

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.85)' }}>
      <Text style={{ fontFamily: F.display, fontSize: 18, color }}>{value}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </View>
  );
}

function NoPod() {
  return (
    <Card tone={C.blush} style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
      <GymBaby baby={{ stage: 'egg', mood: 'happy', equipped: {}, strength: 0 }} size={170} />
      <H2 style={{ textAlign: 'center' }}>Hatch a Gym Baby with your friends</H2>
      <Muted style={{ textAlign: 'center', color: C.inkSoft }}>Start a pod of 2–5. Every workout and meal vlog feeds your baby. Hit the weekly goal together and it levels up.</Muted>
      <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
        <Button label="Start a pod" icon="plus" style={{ flex: 1 }} onPress={() => router.push('/pod/new')} />
        <Button label="Join with code" variant="outline" style={{ flex: 1 }} onPress={() => router.push('/pod/join')} />
      </View>
    </Card>
  );
}

/** Level-ups and outfit unlocks get a moment. */
function Celebrate() {
  const { celebration, clearCelebration, baby } = useStore();
  if (!celebration) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={clearCelebration}>
      <Pressable onPress={clearCelebration} style={{ flex: 1, backgroundColor: 'rgba(42,26,46,0.55)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <View style={{ width: '100%', maxWidth: 360, borderRadius: 32, backgroundColor: C.bg, padding: 24, alignItems: 'center', gap: 8 }}>
          <Kicker color={C.berryDeep}>{celebration.kind === 'unlock' ? 'New outfit unlocked' : 'Level up!'}</Kicker>
          <GymBaby baby={celebration.kind === 'unlock' ? { ...baby, mood: 'ecstatic', equipped: { ...baby.equipped, [celebration.outfit.slot]: celebration.outfit.id } } : { ...baby, mood: 'ecstatic' }} size={190} />
          <H2 style={{ textAlign: 'center' }}>{celebration.kind === 'unlock' ? celebration.outfit.name : `${baby.name} hit level ${celebration.level}`}</H2>
          <Muted style={{ textAlign: 'center' }}>{celebration.kind === 'unlock' ? 'Your pod earned it together.' : 'Every check-in counts. Keep feeding the baby!'}</Muted>
          <Button
            label={celebration.kind === 'unlock' ? 'Dress up' : 'Yay!'}
            style={{ alignSelf: 'stretch', marginTop: 8 }}
            onPress={() => {
              clearCelebration();
              if (celebration.kind === 'unlock') router.push('/closet');
            }}
          />
        </View>
      </Pressable>
    </Modal>
  );
}
