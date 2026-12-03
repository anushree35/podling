import { CameraView, useCameraPermissions, useMicrophonePermissions, type CameraType } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { GymBaby } from '@/components/gym-baby';
import { Button, Chip, H1, H2, Icon, IconButton, Kicker, Muted, Page } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { VlogKind } from '@/lib/types';

const MIN_S = 5;
const MAX_S = 8;
type Clip = { uri?: string; duration: number };
type Step = 'camera' | 'review' | 'posting' | 'done';

/** Full-screen camera → review → AI result. The heart of the daily check-in. */
export default function Record() {
  const params = useLocalSearchParams<{ kind?: VlogKind }>();
  const [kind, setKind] = useState<VlogKind>(params.kind === 'meal' ? 'meal' : 'workout');
  const [step, setStep] = useState<Step>('camera');
  const [clip, setClip] = useState<Clip | null>(null);
  const [result, setResult] = useState<{ summary?: string; tip?: string; error?: string } | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Page style={{ backgroundColor: step === 'camera' ? '#000' : C.bg }}>
      {step === 'camera' ? (
        <Camera
          kind={kind}
          onKind={setKind}
          onClose={close}
          onClip={(c) => {
            setClip(c);
            setStep('review');
          }}
        />
      ) : step === 'review' && clip ? (
        <Review
          kind={kind}
          clip={clip}
          onRetake={() => {
            setClip(null);
            setStep('camera');
          }}
          onPosted={(r) => {
            setResult(r);
            setStep('done');
          }}
          onPosting={() => setStep('posting')}
        />
      ) : step === 'posting' ? (
        <Center>
          <GymBaby baby={{ stage: 'sprout', mood: 'happy', equipped: {}, strength: 0 }} size={170} />
          <H2>{kind === 'meal' ? 'Reading your plate…' : 'Counting your reps…'}</H2>
          <Muted style={{ textAlign: 'center' }}>Uploading your vlog and asking the AI. This takes a few seconds.</Muted>
          <ActivityIndicator color={C.berry} />
        </Center>
      ) : (
        <Done kind={kind} result={result} onClose={close} />
      )}
    </Page>
  );
}

function Camera({ kind, onKind, onClose, onClip }: { kind: VlogKind; onKind: (k: VlogKind) => void; onClose: () => void; onClip: (c: Clip) => void }) {
  const insets = useSafeAreaInsets();
  const cam = useRef<CameraView>(null);
  const [camPerm, askCam] = useCameraPermissions();
  const [micPerm, askMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>(kind === 'meal' ? 'back' : 'front');
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const started = useRef(0);

  // A ticking timer for the ring (onRecordingProgress is native-only and coarse).
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 100);
    return () => clearInterval(t);
  }, [recording]);

  const start = async () => {
    if (!cam.current || recording) return;
    setHint(null);
    setElapsed(0);
    started.current = Date.now();
    setRecording(true);
    try {
      const out = await cam.current.recordAsync({ maxDuration: MAX_S });
      const duration = Math.min(MAX_S, (Date.now() - started.current) / 1000);
      setRecording(false);
      if (!out?.uri) return;
      if (duration < MIN_S - 0.3) {
        setHint(`Keep going: at least ${MIN_S} seconds.`);
        return;
      }
      onClip({ uri: out.uri, duration: Math.max(MIN_S, duration) });
    } catch {
      setRecording(false);
      setHint('Recording failed. Try again.');
    }
  };
  const stop = () => {
    if (!recording) return;
    cam.current?.stopRecording();
  };

  const web = Platform.OS === 'web';
  const needsPerm = !web && (!camPerm?.granted || !micPerm?.granted);

  return (
    <View style={{ flex: 1 }}>
      {web ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1d1320', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 }]}>
          <Text style={{ fontSize: 44 }}>📱</Text>
          <Text style={{ fontFamily: F.display, fontSize: 22, color: '#FFFFFF', textAlign: 'center' }}>Recording works on your phone</Text>
          <Muted style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>Open Podling in Expo Go to film a real 5–8 s vlog. On the web you can try the flow with a sample clip.</Muted>
          <Button label="Use a sample clip" icon="film" onPress={() => onClip({ duration: 6.4 })} style={{ marginTop: 8 }} />
        </View>
      ) : needsPerm ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }]}>
          <Text style={{ fontSize: 44 }}>🎥</Text>
          <Text style={{ fontFamily: F.display, fontSize: 22, color: '#FFFFFF', textAlign: 'center' }}>Camera and mic, please</Text>
          <Muted style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>Check-ins are 5–8 second vlogs. Your clips go to your pod only, unless you launch one to the Arena.</Muted>
          <Button
            label="Allow"
            onPress={async () => {
              await askCam();
              await askMic();
            }}
          />
        </View>
      ) : (
        <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} mode="video" onCameraReady={() => setReady(true)} videoQuality="720p" />
      )}

      {/* top bar */}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton icon="x" label="Close" tone="rgba(0,0,0,0.35)" color="#FFFFFF" onPress={onClose} />
        <View style={{ flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: R.pill, padding: 4 }}>
          {(['meal', 'workout'] as const).map((k) => (
            <Pressable key={k} disabled={recording} onPress={() => onKind(k)} accessibilityRole="tab" accessibilityState={{ selected: kind === k }} style={{ paddingHorizontal: 16, height: 34, borderRadius: R.pill, justifyContent: 'center', backgroundColor: kind === k ? '#FFFFFF' : 'transparent' }}>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: kind === k ? C.plum : '#FFFFFF' }}>{k === 'meal' ? '🥗 Meal' : '💪 Workout'}</Text>
            </Pressable>
          ))}
        </View>
        <IconButton icon="refresh-cw" label="Flip camera" tone="rgba(0,0,0,0.35)" color="#FFFFFF" onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} />
      </View>

      {/* bottom: tip + shutter */}
      {!web && !needsPerm ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 24, alignItems: 'center', gap: 14 }}>
          <Text style={{ fontFamily: F.semibold, fontSize: 14, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}>
            {hint ?? (recording ? (elapsed < MIN_S ? `${Math.ceil(MIN_S - elapsed)}…` : 'Tap to stop') : kind === 'meal' ? 'Pan slowly over the whole plate' : 'Show a set in action')}
          </Text>
          <Pressable onPress={recording ? stop : start} disabled={!ready || (recording && elapsed < MIN_S)} accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}>
            <Shutter progress={elapsed / MAX_S} recording={recording} armed={elapsed >= MIN_S} />
          </Pressable>
          <Text style={{ fontFamily: F.medium, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>
            {MIN_S}–{MAX_S} seconds
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function Shutter({ progress, recording, armed }: { progress: number; recording: boolean; armed: boolean }) {
  const size = 84;
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={42} cy={42} r={r} stroke="rgba(255,255,255,0.5)" strokeWidth={5} fill="none" />
        {recording ? <Circle cx={42} cy={42} r={r} stroke={armed ? C.butter : C.berry} strokeWidth={5} fill="none" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.min(1, progress))} strokeLinecap="round" /> : null}
      </Svg>
      <View style={{ width: recording ? 30 : 64, height: recording ? 30 : 64, borderRadius: recording ? 8 : 32, backgroundColor: C.berry }} />
    </View>
  );
}

function Review({ kind, clip, onRetake, onPosting, onPosted }: { kind: VlogKind; clip: Clip; onRetake: () => void; onPosting: () => void; onPosted: (r: { summary?: string; tip?: string; error?: string }) => void }) {
  const insets = useSafeAreaInsets();
  const { me, postVlog } = useStore();
  const [caption, setCaption] = useState('');
  const [minutes, setMinutes] = useState(45);
  const [arena, setArena] = useState(false);

  const post = async () => {
    onPosting();
    const r = await postVlog({ kind, uri: clip.uri ?? '', duration_s: clip.duration, caption: caption.trim() || undefined, visibility: arena ? 'arena' : 'pod', minutes: kind === 'workout' ? minutes : undefined });
    onPosted(r);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="chevron-left" label="Retake" onPress={onRetake} />
          <Kicker>{kind === 'meal' ? 'Meal vlog' : 'Workout vlog'} · {clip.duration.toFixed(1)} s</Kicker>
          <View style={{ width: 40 }} />
        </View>

        <View style={{ alignSelf: 'center', width: 200, height: 300, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.surface2 }}>
          {clip.uri ? <Preview uri={clip.uri} /> : <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: kind === 'meal' ? C.butter : C.lilac }]}><Text style={{ fontSize: 60 }}>{kind === 'meal' ? '🥗' : '🏋️‍♀️'}</Text><Muted>Sample clip</Muted></View>}
        </View>

        <TextInput
          value={caption}
          onChangeText={setCaption}
          maxLength={140}
          placeholder={kind === 'meal' ? 'Caption (optional): “post-lift salmon bowl”' : 'Caption (optional): “hip thrust PR 🍑”'}
          placeholderTextColor={C.faint}
          accessibilityLabel="Caption"
          style={{ minHeight: 52, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink }}
        />

        {kind === 'workout' ? (
          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>How long was the whole session?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[15, 20, 30, 45, 60, 75, 90].map((m) => (
                <Chip key={m} label={`${m} min`} on={minutes === m} onPress={() => setMinutes(m)} />
              ))}
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => (me.arena_opt_in ? setArena((a) => !a) : router.push('/onboarding?step=arena'))}
          accessibilityRole="switch"
          accessibilityState={{ checked: arena }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: arena ? C.blush : C.surface, borderWidth: 1, borderColor: arena ? C.berry : C.line }}>
          <Text style={{ fontSize: 22 }}>🏆</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>Also launch to the Arena</Text>
            <Muted>{me.arena_opt_in ? 'Public: your state’s leaderboard and Inspo feed.' : 'Turn on the Arena to compete publicly.'}</Muted>
          </View>
          <Icon name={arena ? 'check-circle' : 'circle'} color={arena ? C.berry : C.faint} />
        </Pressable>

        <Button label={arena ? 'Post to pod + Arena' : 'Post to my pod'} icon="send" onPress={post} />
        <Muted style={{ textAlign: 'center' }}>Only you and your pod see pod vlogs. The AI looks at 3 still frames to log it.</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Preview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

function Done({ kind, result, onClose }: { kind: VlogKind; result: { summary?: string; tip?: string; error?: string } | null; onClose: () => void }) {
  const { baby } = useStore();
  const ok = result && !result.error;
  return (
    <Center>
      <GymBaby baby={{ ...baby, mood: ok ? 'ecstatic' : 'okay' }} size={200} />
      <Kicker color={ok ? C.sageDeep : C.berryDeep}>{ok ? `${baby.name} is fed!` : 'Posted, but…'}</Kicker>
      <H1 style={{ textAlign: 'center' }}>{ok ? result!.summary : 'We couldn’t log it'}</H1>
      <Muted style={{ textAlign: 'center', fontSize: 15 }}>{ok ? result!.tip : result?.error}</Muted>
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 12 }}>
        <Button label="Done" onPress={onClose} />
        {kind === 'meal' ? (
          <Button
            label={ok ? 'Fix the numbers' : 'Log it by hand'}
            variant="outline"
            onPress={() => {
              onClose();
              router.navigate('/coach');
            }}
          />
        ) : null}
      </View>
    </Center>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 }}>{children}</View>;
}
