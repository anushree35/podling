import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import { GymBaby } from '@/components/gym-baby';
import { Button, H1, Icon, Muted, Page } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { ShieldReason } from '@/lib/types';

const REASONS: { value: ShieldReason; label: string; emoji: string; free?: boolean; hint: string }[] = [
  { value: 'flare', label: 'Flare-up', emoji: '🔥', free: true, hint: 'PCOS, endo or any chronic flare' },
  { value: 'period', label: 'Period day', emoji: '🩸', free: true, hint: 'Cramps, heavy flow, low energy' },
  { value: 'sick', label: 'Sick', emoji: '🤒', hint: 'Cold, flu, migraine' },
  { value: 'injury', label: 'Injury', emoji: '🩹', hint: 'Something needs to heal' },
  { value: 'rest', label: 'Planned rest', emoji: '😴', hint: 'Recovery is training too' },
];

/** Recovery Shield: a rest day that protects the baby and keeps every streak alive. */
export default function ShieldScreen() {
  const { baby, shieldedToday, shieldsLeft, useShield: shield } = useStore();
  const [reason, setReason] = useState<ShieldReason>('flare');
  const [busy, setBusy] = useState(false);
  const picked = REASONS.find((r) => r.value === reason)!;
  const blocked = !picked.free && shieldsLeft <= 0;

  return (
    <Page>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, paddingBottom: 40 }}>
        <View style={{ alignItems: 'center' }}>
          <GymBaby baby={{ ...baby, mood: 'shielded' }} size={170} />
        </View>
        <H1 style={{ textAlign: 'center' }}>{shieldedToday ? 'You’re shielded today' : 'Take a Recovery Shield'}</H1>
        <Muted style={{ textAlign: 'center', fontSize: 15 }}>
          A shield turns today into a rest day that counts. {baby.name} stays happy, your daily streak holds, and your pod’s weekly goal treats it as done.
        </Muted>

        {shieldedToday ? (
          <Button label="Back to Home" onPress={() => goBack()} />
        ) : (
          <>
            <View style={{ gap: 8 }}>
              {REASONS.map((r) => {
                const on = r.value === reason;
                return (
                  <Pressable key={r.value} onPress={() => setReason(r.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: on ? C.sky : C.surface, borderWidth: 1, borderColor: on ? '#8EC8FF' : C.line }}>
                    <Text style={{ fontSize: 22 }}>{r.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{r.label}</Text>
                      <Muted>{r.hint}</Muted>
                    </View>
                    {r.free ? <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.sageDeep }}>ALWAYS FREE</Text> : null}
                    <Icon name={on ? 'check-circle' : 'circle'} color={on ? C.lilacDeep : C.faint} />
                  </Pressable>
                );
              })}
            </View>
            <Muted style={{ textAlign: 'center' }}>
              {picked.free ? 'Flare and period shields never use up your weekly shields.' : `${shieldsLeft} planned-rest shield${shieldsLeft === 1 ? '' : 's'} left this week.`} Your pod sees that you’re shielded, never why.
            </Muted>
            <Button
              label={blocked ? 'No shields left this week' : 'Shield today'}
              icon="shield"
              disabled={blocked}
              loading={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  await shield(reason);
                  goBack();
                } catch (e) {
                  Alert.alert('Couldn’t add a shield', (e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        )}
      </ScrollView>
    </Page>
  );
}
