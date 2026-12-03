import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, H1, Muted, Page, TopBar } from '@/components/ui';
import { friendly } from '@/lib/api';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

export default function JoinPod() {
  const { joinPod } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Page>
      <TopBar title="Join a pod" onBack={() => goBack()} />
      <View style={{ padding: 20, gap: 16 }}>
        <H1>Got a code?</H1>
        <Muted>Ask a friend in the pod for its 6-letter invite code.</Muted>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="BLOOM7"
          placeholderTextColor={C.faint}
          accessibilityLabel="Invite code"
          style={{ height: 64, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: error ? C.danger : C.line, textAlign: 'center', fontFamily: F.bold, fontSize: 28, letterSpacing: 8, color: C.ink }}
        />
        {error ? <Muted style={{ color: C.danger }}>{error}</Muted> : null}
        <Button
          label="Join"
          disabled={code.length !== 6}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              await joinPod(code);
              goBack();
            } catch (e) {
              setError(friendly(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
    </Page>
  );
}
