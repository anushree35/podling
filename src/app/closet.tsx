import { goBack } from '@/lib/nav';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import { BabySvg, GymBaby, SLOT_LABEL } from '@/components/gym-baby';
import { Card, H1, Icon, Kicker, Muted, Page, TopBar } from '@/components/ui';
import { OUTFITS } from '@/lib/baby';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { Slot } from '@/lib/types';

const RARITY = { common: C.sage, rare: C.lilac, legendary: C.butter };

export default function Closet() {
  const { baby, dress } = useStore();
  const slots: Slot[] = ['head', 'body', 'held', 'feet'];

  return (
    <Page>
      <TopBar title="Closet" onBack={() => goBack()} />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 18, paddingBottom: 40 }}>
        <Card tone={C.blush} style={{ alignItems: 'center' }}>
          <GymBaby baby={baby} size={200} />
          <H1>{baby.name}</H1>
          <Muted>Level {baby.level}. Hit pod goals to unlock more.</Muted>
        </Card>

        {slots.map((slot) => (
          <View key={slot} style={{ gap: 10 }}>
            <Kicker>{SLOT_LABEL[slot]}</Kicker>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              <Tile label="None" on={!baby.equipped[slot]} onPress={() => dress(slot, null)}>
                <Icon name="slash" size={26} color={C.faint} />
              </Tile>
              {OUTFITS.filter((o) => o.slot === slot).map((o) => {
                const unlocked = baby.unlocked.includes(o.id);
                return (
                  <Tile
                    key={o.id}
                    label={unlocked ? o.name : `Lv ${o.unlock_level}`}
                    on={baby.equipped[slot] === o.id}
                    locked={!unlocked}
                    color={RARITY[o.rarity]}
                    onPress={() => (unlocked ? dress(slot, o.id).catch((e) => Alert.alert('Couldn’t change it', e.message)) : Alert.alert('Locked', `Your baby needs level ${o.unlock_level} for the ${o.name}.`))}>
                    <View style={{ opacity: unlocked ? 1 : 0.35 }}>
                      <BabySvg baby={{ stage: baby.stage === 'egg' ? 'sprout' : baby.stage, mood: 'happy', strength: 0, equipped: { [slot]: o.id } }} size={74} />
                    </View>
                    {!unlocked ? (
                      <View style={{ position: 'absolute' }}>
                        <Icon name="lock" size={20} color={C.plum} />
                      </View>
                    ) : null}
                  </Tile>
                );
              })}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
    </Page>
  );
}

function Tile({ children, label, on, locked, color = C.surface2, onPress }: { children: React.ReactNode; label: string; on: boolean; locked?: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on, disabled: locked }} accessibilityLabel={label} style={{ width: 96, gap: 6, alignItems: 'center' }}>
      <View style={{ width: 96, height: 96, borderRadius: R.md, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 3 : 0, borderColor: C.berry }}>{children}</View>
      <Text numberOfLines={1} style={{ fontFamily: on ? F.bold : F.medium, fontSize: 12, color: C.inkSoft }}>
        {label}
      </Text>
    </Pressable>
  );
}
