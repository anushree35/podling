import { goBack } from '@/lib/nav';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, H1, Muted, Page, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { C, F, R } from '@/lib/theme';

/** Magic-link sign-in: no password. The link opens the app and signs you in. */
export default function SignIn() {
  const { session, sendLink, verifyCode, linkError } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = { height: 54, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink } as const;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    return (
      <Page>
        <TopBar onBack={() => goBack()} />
        <View style={{ padding: 20, gap: 14 }}>
          <H1>You’re in 💗</H1>
          <Muted>Signed in as {session.user.email}.</Muted>
          <Button label="Continue" onPress={() => goBack()} />
        </View>
      </Page>
    );
  }

  return (
    <Page>
      <TopBar onBack={() => goBack()} />
      <View style={{ padding: 20, gap: 14 }}>
        <H1>{sent ? 'Check your email' : 'Sign in'}</H1>
        <Muted>{sent ? `We sent a sign-in link to ${email}. Open it on this phone.` : 'No password: we email you a sign-in link.'}</Muted>
        {!sent ? (
          <>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@email.com" placeholderTextColor={C.faint} style={field} accessibilityLabel="Email" />
            <Button label="Email me a link" loading={busy} disabled={!/\S+@\S+\.\S+/.test(email)} onPress={() => run(async () => (await sendLink(email), setSent(true)))} />
          </>
        ) : (
          <>
            <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="Or type the code, if your email has one" placeholderTextColor={C.faint} style={field} accessibilityLabel="Code" />
            <Button label="Sign in with code" loading={busy} disabled={code.length < 6} onPress={() => run(() => verifyCode(email, code))} />
            <Button label="Use a different email" variant="ghost" onPress={() => setSent(false)} />
          </>
        )}
        {error || linkError ? <Muted style={{ color: C.danger }}>{error ?? `That link didn’t work: ${linkError}`}</Muted> : null}
      </View>
    </Page>
  );
}
