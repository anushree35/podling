import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';

import { GymBaby } from '@/components/gym-baby';
import { Button, Chip, H1, Kicker, Muted, Page, TopBar } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

const EMOJI = ['🌸', '🍑', '🔥', '🌿', '🍵', '🦋', '💪', '🌙', '🐾', '✨'];

export default function NewPod() {
  const { createPod } = useStore();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🌸');
  const [babyName, setBabyName] = useState('Bean');
  const [busy, setBusy] = useState(false);
  const field = { height: 52, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink } as const;

  return (
    <Page>
      <TopBar title="Start a pod" onBack={() => goBack()} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          <GymBaby baby={{ stage: 'egg', mood: 'happy', equipped: {}, strength: 0 }} size={150} />
        </View>
        <H1 style={{ textAlign: 'center' }}>Hatch your Gym Baby</H1>
        <Muted style={{ textAlign: 'center' }}>2–5 friends co-parent one baby. Everyone’s workout and meal vlogs feed it.</Muted>
        <Kicker>Pod name</Kicker>
        <TextInput value={name} onChangeText={setName} maxLength={40} placeholder="Hot Girl Lifters" placeholderTextColor={C.faint} style={field} accessibilityLabel="Pod name" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EMOJI.map((e) => (
            <Chip key={e} label={e} on={emoji === e} onPress={() => setEmoji(e)} />
          ))}
        </View>
        <Kicker>Baby’s name</Kicker>
        <TextInput value={babyName} onChangeText={setBabyName} maxLength={20} placeholder="Bean" placeholderTextColor={C.faint} style={field} accessibilityLabel="Baby name" />
        <Button
          label="Hatch it"
          icon="plus"
          disabled={!name.trim()}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await createPod(name.trim(), emoji, babyName.trim() || 'Bean');
              goBack();
            } catch (e) {
              Alert.alert('Couldn’t start the pod', (e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
      </ScrollView>
    </Page>
  );
}
