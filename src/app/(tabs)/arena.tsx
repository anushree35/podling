import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, Card, Chip, H1, H2, Icon, Kicker, Muted, Segmented, TabScroll } from '@/components/ui';
import { VlogCard } from '@/components/vlog-card';
import { STAGE_LABEL } from '@/lib/baby';
import { LEADERS } from '@/lib/demo';
import { DIVISIONS, stateName, US_STATES } from '@/lib/states';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { Division, LeaderRow, PodRow } from '@/lib/types';

type View_ = 'people' | 'pods' | 'inspo';

export default function Arena() {
  const s = useStore();
  const [view, setView] = useState<View_>('people');
  const [state, setState] = useState(s.me.state ?? 'CT');
  const [division, setDivision] = useState<Division>(s.me.division);
  const [board, setBoard] = useState<{ key: string; people: LeaderRow[]; pods: PodRow[] } | null>(null);
  const [picking, setPicking] = useState(false);
  const [onlyMyState, setOnlyMyState] = useState(false);
  const key = `${state}:${division}:${s.me.arena_opt_in}:${s.live}`;
  const { loadBoard } = s;

  useEffect(() => {
    let live = true;
    loadBoard(state, division).then((b) => live && setBoard({ key, ...b })).catch(() => live && setBoard({ key, people: [], pods: [] }));
    return () => {
      live = false;
    };
  }, [key, state, division, loadBoard]);

  const loading = board?.key !== key;
  const feed = onlyMyState ? s.arenaFeed.filter((v) => v.state === state) : s.arenaFeed;
  const leaders = Object.values(LEADERS);

  return (
    <TabScroll>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Kicker color={C.berryDeep}>This week</Kicker>
          <H1>Arena</H1>
        </View>
        <Pressable onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel={`State: ${stateName(state)}. Change`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }}>
          <Icon name="map-pin" size={14} color={C.berry} />
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{stateName(state)}</Text>
          <Icon name="chevron-down" size={14} color={C.muted} />
        </Pressable>
      </View>

      {!s.me.arena_opt_in ? (
        <Card tone={C.plum} style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, color: '#FFFFFF' }}>Ready to compete? 🏆</Text>
          <Muted style={{ color: 'rgba(255,255,255,0.78)' }}>
            The Arena is opt-in. Launch your vlogs to your state’s leaderboard. Only AI-verified check-ins score. Top 3 in a state and division for 4 weeks become verified Leaders.
          </Muted>
          <Button label="Join the Arena" icon="zap" onPress={() => router.push('/onboarding?step=arena')} />
        </Card>
      ) : null}

      <Segmented<View_>
        value={view}
        onChange={setView}
        options={[
          { value: 'people', label: 'People' },
          { value: 'pods', label: 'Pods' },
          { value: 'inspo', label: 'Inspo' },
        ]}
      />

      {view !== 'inspo' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {DIVISIONS.map((d) => (
            <Chip key={d.value} label={d.label} on={division === d.value} onPress={() => setDivision(d.value)} />
          ))}
        </ScrollView>
      ) : null}

      {view === 'people' ? (
        loading ? (
          <ActivityIndicator color={C.berry} style={{ marginTop: 24 }} />
        ) : board!.people.length ? (
          <>
            <Podium rows={board!.people.slice(0, 3)} />
            <Card style={{ paddingVertical: 6 }}>
              {board!.people.slice(3).map((r) => (
                <PersonRow key={r.user_id} r={r} />
              ))}
              {board!.people.length <= 3 ? <Muted style={{ paddingVertical: 10, textAlign: 'center' }}>That’s everyone so far this week.</Muted> : null}
            </Card>
            <Muted style={{ textAlign: 'center' }}>{DIVISIONS.find((d) => d.value === division)?.hint}. Points: workout 10 + 2 per 10 min, meal 5 (+3 with 25 g protein).</Muted>
          </>
        ) : (
          <Empty text={`No one in ${stateName(state)} · ${division} has launched a vlog this week. Be the first.`} />
        )
      ) : null}

      {view === 'pods' ? (
        loading ? (
          <ActivityIndicator color={C.berry} style={{ marginTop: 24 }} />
        ) : board!.pods.length ? (
          <Card style={{ paddingVertical: 6 }}>
            {board!.pods.map((p) => (
              <View key={p.pod_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                <Text style={{ width: 22, fontFamily: F.bold, fontSize: 15, color: p.rank <= 3 ? C.berry : C.muted, textAlign: 'center' }}>{p.rank}</Text>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.blush, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 20 }}>{p.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{p.name}</Text>
                  <Muted>
                    Baby Lv {p.level} {STAGE_LABEL[p.stage]} · {p.streak_weeks} wk streak
                  </Muted>
                </View>
                <Text style={{ fontFamily: F.display, fontSize: 18, color: C.ink }}>{p.points}</Text>
              </View>
            ))}
          </Card>
        ) : (
          <Empty text="No pods are competing here yet. Pod owners can opt their pod in from pod settings." />
        )
      ) : null}

      {view === 'inspo' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Everywhere" on={!onlyMyState} onPress={() => setOnlyMyState(false)} />
            <Chip label={stateName(state)} icon="map-pin" on={onlyMyState} onPress={() => setOnlyMyState(true)} />
          </ScrollView>

          <Kicker>Leaders to follow</Kicker>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 18 }} style={{ marginRight: -18 }}>
            {leaders.map((l) => (
              <Card key={l.user_id} onPress={() => router.push(`/leader/${l.user_id}`)} style={{ width: 150, alignItems: 'center', gap: 6, padding: 14 }}>
                <Avatar name={l.display_name} color={l.color} size={52} ring={C.butter} />
                <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>
                  {l.display_name} <Icon name="award" size={12} color={C.butterDeep} />
                </Text>
                <Muted numberOfLines={2} style={{ textAlign: 'center', fontSize: 12 }}>
                  {l.bio}
                </Muted>
                <Text style={{ fontFamily: F.bold, fontSize: 12, color: s.following.includes(l.user_id) ? C.sageDeep : C.berryDeep }}>{s.following.includes(l.user_id) ? 'Following ✓' : `${(l.followers / 1000).toFixed(1)}k followers`}</Text>
              </Card>
            ))}
          </ScrollView>

          <Kicker>Fresh from the Arena</Kicker>
          {feed.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
              {feed.map((v) => (
                <VlogCard key={v.id} vlog={v} width="48.5%" height={270} onCheer={() => s.cheer(v.id)} onAuthor={v.is_leader && LEADERS[v.user_id] ? () => router.push(`/leader/${v.user_id}`) : undefined} />
              ))}
            </View>
          ) : (
            <Empty text="Nothing here yet. Launch a vlog from Home to kick things off." />
          )}
        </>
      ) : null}

      <StatePicker visible={picking} value={state} onClose={() => setPicking(false)} onPick={(c) => (setState(c), setPicking(false))} />
    </TabScroll>
  );
}

function Podium({ rows }: { rows: LeaderRow[] }) {
  const order = [rows[1], rows[0], rows[2]].filter(Boolean);
  const height = (rank: number) => (rank === 1 ? 108 : rank === 2 ? 84 : 66);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingTop: 8 }}>
      {order.map((r) => (
        <Pressable key={r.user_id} disabled={!LEADERS[r.user_id]} onPress={() => router.push(`/leader/${r.user_id}`)} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          {r.rank === 1 ? <Text style={{ fontSize: 22 }}>👑</Text> : null}
          <Avatar name={r.display_name} color={r.color} size={r.rank === 1 ? 62 : 50} ring={r.user_id === 'me' ? C.berry : '#FFFFFF'} />
          <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 13, color: C.ink }}>
            {r.display_name}
            {r.is_leader ? ' ★' : ''}
          </Text>
          <View style={{ alignSelf: 'stretch', height: height(r.rank), borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: r.rank === 1 ? C.berry : r.rank === 2 ? C.lilac : C.butter, alignItems: 'center', paddingTop: 10 }}>
            <Text style={{ fontFamily: F.display, fontSize: 24, color: r.rank === 1 ? '#FFFFFF' : C.plum }}>{r.rank}</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 12, color: r.rank === 1 ? '#FFFFFF' : C.plum }}>{r.points} pts</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function PersonRow({ r }: { r: LeaderRow }) {
  const me = r.user_id === 'me';
  return (
    <Pressable disabled={!LEADERS[r.user_id]} onPress={() => router.push(`/leader/${r.user_id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: me ? 8 : 0, marginHorizontal: me ? -8 : 0, borderRadius: 14, backgroundColor: me ? C.blush : 'transparent' }}>
      <Text style={{ width: 22, fontFamily: F.bold, fontSize: 15, color: C.muted, textAlign: 'center' }}>{r.rank}</Text>
      <Avatar name={r.display_name} color={r.color} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
          {r.display_name} {r.is_leader ? <Icon name="award" size={13} color={C.butterDeep} /> : null}
        </Text>
        <Muted>
          @{r.handle} · {r.vlogs} vlogs
        </Muted>
      </View>
      <Text style={{ fontFamily: F.display, fontSize: 18, color: C.ink }}>{r.points}</Text>
    </Pressable>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Card tone={C.surface2} style={{ alignItems: 'center', gap: 6, paddingVertical: 26 }}>
      <Text style={{ fontSize: 30 }}>🏟️</Text>
      <Muted style={{ textAlign: 'center' }}>{text}</Muted>
    </Card>
  );
}

function StatePicker({ visible, value, onPick, onClose }: { visible: boolean; value: string; onPick: (c: string) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} transparent={false}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 20, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 }}>
          <H2>Pick a state</H2>
          <Button label="Done" small variant="soft" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {US_STATES.map(([code, name]) => (
            <Chip key={code} label={name} on={code === value} onPress={() => onPick(code)} />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}
