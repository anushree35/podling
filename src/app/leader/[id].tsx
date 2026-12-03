import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';

import { Avatar, Button, Card, H1, H2, Icon, Kicker, Muted, Page, TopBar } from '@/components/ui';
import { VlogCard } from '@/components/vlog-card';
import { loadLeader } from '@/lib/api';
import { LEADERS } from '@/lib/demo';
import { stateName } from '@/lib/states';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { Leader } from '@/lib/types';

/** A verified Leader: follow, join their public squad, one-click clone their split or cart. */
export default function LeaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStore();
  const [fetched, setFetched] = useState<{ id: string; leader: Leader | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!s.live || !id) return;
    let on = true;
    loadLeader(id).then((leader) => on && setFetched({ id, leader })).catch(() => on && setFetched({ id, leader: null }));
    return () => {
      on = false;
    };
  }, [s.live, id]);

  const leader = s.live ? (fetched?.id === id ? fetched.leader : undefined) : LEADERS[id ?? ''] ?? null;
  const following = !!id && s.following.includes(id);
  const posts = s.arenaFeed.filter((v) => v.user_id === id);

  const run = async (key: string, fn: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await fn();
      Alert.alert('Done', done);
    } catch (e) {
      Alert.alert('That didn’t work', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (leader === undefined) {
    return (
      <Page>
        <TopBar onBack={() => goBack()} />
        <ActivityIndicator color={C.berry} style={{ marginTop: 40 }} />
      </Page>
    );
  }
  if (!leader) {
    return (
      <Page>
        <TopBar onBack={() => goBack()} />
        <Muted style={{ padding: 24, textAlign: 'center' }}>This profile isn’t public.</Muted>
      </Page>
    );
  }

  return (
    <Page>
      <TopBar title={`@${leader.handle}`} onBack={() => goBack()} />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 18, paddingBottom: 40 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={leader.display_name} color={leader.color} size={92} ring={C.butter} />
          <H1>{leader.display_name}</H1>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.butter }}>
            <Icon name="award" size={14} color={C.plum} />
            <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.plum }}>
              Verified Leader · #{leader.rank || '–'} {stateName(leader.state)}
            </Text>
          </View>
          <Muted style={{ textAlign: 'center', fontSize: 15, color: C.inkSoft }}>{leader.bio}</Muted>
          <View style={{ flexDirection: 'row', gap: 22, marginTop: 4 }}>
            <Num n={leader.followers + (following ? 1 : 0)} label="followers" />
            <Num n={leader.points} label="pts this week" />
            <Num n={leader.vlogs} label="vlogs" />
          </View>
          <Button label={following ? 'Following' : 'Follow'} icon={following ? 'check' : 'user-plus'} variant={following ? 'outline' : 'solid'} style={{ alignSelf: 'stretch', marginTop: 6 }} onPress={() => s.follow(leader.user_id)} />
        </View>

        {leader.squad ? (
          <Card tone={C.plum} style={{ gap: 10 }}>
            <Kicker color={C.butter}>Public squad</Kicker>
            <Text style={{ fontFamily: F.display, fontSize: 22, color: '#FFFFFF' }}>{leader.squad.name}</Text>
            <Muted style={{ color: 'rgba(255,255,255,0.75)' }}>{leader.squad.members + (s.squads.includes(leader.squad.id) ? 1 : 0)} members raising a squad baby together. Your private pod stays yours.</Muted>
            <Button
              label={s.squads.includes(leader.squad.id) ? 'In the squad ✓' : 'Join squad'}
              variant="soft"
              disabled={s.squads.includes(leader.squad.id)}
              loading={busy === 'squad'}
              onPress={() => run('squad', () => s.joinSquad(leader.squad!.id), `You joined ${leader.squad!.name}.`)}
            />
          </Card>
        ) : null}

        {leader.split ? (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Kicker>Workout split</Kicker>
                <H2>{leader.split.title}</H2>
              </View>
              <Muted>{leader.split.clone_count.toLocaleString()} clones</Muted>
            </View>
            <Muted style={{ color: C.inkSoft }}>{leader.split.description}</Muted>
            {leader.split.days.map((d) => (
              <View key={d.day} style={{ flexDirection: 'row', gap: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                <Text style={{ width: 36, fontFamily: F.bold, color: C.berry }}>{d.day}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.semibold, color: C.ink }}>{d.focus}</Text>
                  <Muted>{d.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`).join(' · ')}</Muted>
                </View>
              </View>
            ))}
            <Button
              label={s.clonedSplits.includes(leader.split.id) ? 'Cloned to your Coach ✓' : 'Clone this split'}
              icon="copy"
              disabled={s.clonedSplits.includes(leader.split.id)}
              loading={busy === 'split'}
              onPress={() => run('split', () => s.cloneSplit(leader.split!.id), 'Saved to your splits. Your coach will build around it.')}
            />
          </Card>
        ) : null}

        {leader.cart ? (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Kicker>Grocery cart</Kicker>
                <H2>{leader.cart.title}</H2>
              </View>
              <Muted>{leader.cart.clone_count.toLocaleString()} clones</Muted>
            </View>
            {leader.cart.items.map((i) => (
              <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <Text style={{ fontFamily: F.medium, color: C.ink }}>
                  {i.name} <Text style={{ color: C.muted }}>{i.qty}</Text>
                </Text>
                <Muted>{i.why}</Muted>
              </View>
            ))}
            <Button
              label="Clone cart to my list"
              icon="shopping-cart"
              variant="dark"
              loading={busy === 'cart'}
              onPress={() =>
                run(
                  'cart',
                  async () => {
                    await s.cloneCart(leader.user_id, leader.cart!.id);
                    router.push('/grocery');
                  },
                  'Your grocery list now has this cart.',
                )
              }
            />
          </Card>
        ) : null}

        {posts.length ? (
          <>
            <H2>Recent vlogs</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
              {posts.map((v) => (
                <VlogCard key={v.id} vlog={v} width="48.5%" onCheer={() => s.cheer(v.id)} />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Page>
  );
}

function Num({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontFamily: F.display, fontSize: 20, color: C.ink }}>{n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </View>
  );
}
