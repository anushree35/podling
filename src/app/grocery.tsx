import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';

import { Card, H1, Icon, IconButton, Kicker, Muted, Page, TopBar } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

const AISLES: Record<string, string> = { produce: '🥬 Produce', protein: '🐟 Protein', dairy: '🥛 Dairy & eggs', grains: '🌾 Grains', pantry: '🫙 Pantry', frozen: '🧊 Frozen', snacks: '🍫 Snacks', drinks: '🧃 Drinks', other: '🛒 Other' };

export default function Grocery() {
  const { grocery, toggleGrocery, addGrocery } = useStore();
  const [text, setText] = useState('');
  const groups = Object.keys(AISLES)
    .map((a) => ({ aisle: a, items: grocery.items.filter((i) => (i.aisle in AISLES ? i.aisle : 'other') === a) }))
    .filter((g) => g.items.length);
  const left = grocery.items.filter((i) => !i.checked).length;

  return (
    <Page>
      <TopBar
        title="Groceries"
        onBack={() => goBack()}
        right={<IconButton icon="share" label="Share list" onPress={() => Share.share({ message: `${grocery.title}\n` + grocery.items.filter((i) => !i.checked).map((i) => `• ${i.name}${i.qty ? ` (${i.qty})` : ''}`).join('\n') })} />}
      />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View>
          <H1>{grocery.title}</H1>
          <Muted>
            {left} to get{grocery.cloned_from ? ' · cloned from a Leader' : ''}
          </Muted>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 14, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }}>
          <Icon name="plus" color={C.muted} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Add an item"
            placeholderTextColor={C.faint}
            returnKeyType="done"
            accessibilityLabel="Add an item"
            onSubmitEditing={() => {
              if (text.trim()) addGrocery(text.trim());
              setText('');
            }}
            style={{ flex: 1, fontFamily: F.medium, fontSize: 16, color: C.ink }}
          />
        </View>
        {groups.map((g) => (
          <Card key={g.aisle} style={{ gap: 2 }}>
            <Kicker>{AISLES[g.aisle]}</Kicker>
            {g.items.map((it) => (
              <Pressable key={it.id} onPress={() => toggleGrocery(it.id)} accessibilityRole="checkbox" accessibilityState={{ checked: it.checked }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
                <Icon name={it.checked ? 'check-circle' : 'circle'} color={it.checked ? C.sageDeep : C.faint} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.medium, fontSize: 15, color: it.checked ? C.muted : C.ink, textDecorationLine: it.checked ? 'line-through' : 'none' }}>
                    {it.name}
                    {it.qty ? <Text style={{ color: C.muted }}> · {it.qty}</Text> : null}
                  </Text>
                  {it.why ? <Muted style={{ fontSize: 12 }}>{it.why}</Muted> : null}
                </View>
              </Pressable>
            ))}
          </Card>
        ))}
        {!grocery.items.length ? <Muted style={{ textAlign: 'center' }}>Empty. Build a plan on the Coach tab, or clone a Leader’s cart.</Muted> : null}
      </ScrollView>
    </Page>
  );
}
