import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, Icon, timeAgo } from '@/components/ui';
import { C, F, R } from '@/lib/theme';
import type { Vlog } from '@/lib/types';

const GRADS: Record<Vlog['kind'], [string, string]> = {
  meal: ['#FFE08A', '#FF9FBF'],
  workout: ['#D9CBFF', '#FF8FB1'],
};

/** The clip itself: plays muted on loop when there is a file, otherwise a colored card. */
export function VlogMedia({ vlog, playing = true }: { vlog: Vlog; playing?: boolean }) {
  if (vlog.uri && /\.(mp4|mov)|token=/i.test(vlog.uri)) return <ClipPlayer uri={vlog.uri} playing={playing} />;
  return (
    <View style={StyleSheet.absoluteFill}>
      {vlog.thumb ? (
        <Image source={{ uri: vlog.thumb }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <LinearGradient colors={GRADS[vlog.kind]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ fontSize: 54 }}>{vlog.kind === 'meal' ? '🥗' : '🏋️‍♀️'}</Text>
        </LinearGradient>
      )}
    </View>
  );
}

function ClipPlayer({ uri, playing }: { uri: string; playing: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    if (playing) p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

/** A tall card for the pod and Arena feeds. */
export function VlogCard({ vlog, onCheer, onLaunch, onAuthor, width = 168, height = 250 }: { vlog: Vlog; onCheer?: () => void; onLaunch?: () => void; onAuthor?: () => void; width?: number | `${number}%`; height?: number }) {
  return (
    <View style={{ width, height, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.surface2 }}>
      <VlogMedia vlog={vlog} />
      <LinearGradient colors={['rgba(42,26,46,0.35)', 'rgba(42,26,46,0)', 'rgba(42,26,46,0.85)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />

      <Pressable onPress={onAuthor} disabled={!onAuthor} style={{ position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Avatar name={vlog.author} color={vlog.author_color} size={24} ring="#FFFFFF" />
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: 13, color: '#FFFFFF' }}>
          {vlog.author}
        </Text>
        {vlog.is_leader ? <Icon name="award" size={13} color={C.butter} /> : null}
        <Text style={{ fontFamily: F.medium, fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>{timeAgo(vlog.recorded_at)}</Text>
      </Pressable>

      <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10, gap: 6 }}>
        {vlog.caption ? (
          <Text numberOfLines={2} style={{ fontFamily: F.semibold, fontSize: 14, lineHeight: 18, color: '#FFFFFF' }}>
            {vlog.caption}
          </Text>
        ) : null}
        {vlog.ai_status === 'processing' || vlog.ai_status === 'pending' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={{ fontFamily: F.medium, fontSize: 12, color: '#FFFFFF' }}>AI is logging it…</Text>
          </View>
        ) : vlog.ai_status === 'failed' ? (
          <Text numberOfLines={2} style={{ fontFamily: F.medium, fontSize: 12, color: C.butter }}>
            {vlog.ai_error ?? 'Couldn’t log this one'}
          </Text>
        ) : vlog.summary ? (
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.92)', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.plum }}>{vlog.summary}</Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {onCheer ? (
            <Pressable onPress={onCheer} accessibilityRole="button" accessibilityLabel={vlog.cheered ? 'Remove cheer' : 'Cheer'} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={{ fontSize: 16 }}>{vlog.cheered ? '💖' : '🤍'}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 12, color: '#FFFFFF' }}>{vlog.cheers >= 1000 ? `${(vlog.cheers / 1000).toFixed(1)}k` : vlog.cheers}</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {onLaunch && vlog.visibility === 'pod' && vlog.ai_status === 'done' ? (
            <Pressable onPress={onLaunch} accessibilityRole="button" accessibilityLabel="Launch to the Arena" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: C.berry }}>
              <Icon name="send" size={11} color="#FFFFFF" />
              <Text style={{ fontFamily: F.bold, fontSize: 11, color: '#FFFFFF' }}>Arena</Text>
            </Pressable>
          ) : vlog.visibility === 'arena' ? (
            <Text style={{ fontFamily: F.bold, fontSize: 11, color: C.butter }}>+{vlog.points} pts</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
