import { Feather } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { C, F, MaxWidth, R } from '@/lib/theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export const TAB_BAR_HEIGHT = 68;

export function Icon({ name, size = 20, color = C.ink }: { name: IconName; size?: number; color?: string }) {
  return <Feather name={name} size={size} color={color} />;
}

/** Cream page with content capped to phone width (so web looks right too). */
export function Page({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bgDeep, alignItems: 'center' }}>
      <View style={[{ flex: 1, width: '100%', maxWidth: MaxWidth, backgroundColor: C.bg }, style]}>{children}</View>
    </View>
  );
}

/** A scrolling tab screen with safe-area padding and room for the tab bar. */
export function TabScroll({ children, header }: { children: ReactNode; header?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Page>
      {header}
      <ScrollView
        contentContainerStyle={{ paddingTop: header ? 8 : insets.top + 10, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 32, paddingHorizontal: 18, gap: 18 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </Page>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: F.display, fontSize: 32, lineHeight: 36, color: C.ink, letterSpacing: -0.5 }, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: F.display, fontSize: 22, lineHeight: 26, color: C.ink }, style]}>{children}</Text>;
}
export function Body({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.inkSoft }, style]}>
      {children}
    </Text>
  );
}
export function Muted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.muted }, style]}>
      {children}
    </Text>
  );
}
export function Kicker({ children, color = C.muted }: { children: ReactNode; color?: string }) {
  return <Text style={{ fontFamily: F.bold, fontSize: 11, letterSpacing: 1.4, color, textTransform: 'uppercase' }}>{children}</Text>;
}

export function Card({ children, style, onPress, tone = C.surface }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; tone?: string }) {
  const base: ViewStyle = { backgroundColor: tone, borderRadius: R.lg, padding: 16, borderWidth: tone === C.surface ? 1 : 0, borderColor: C.line };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [base, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'solid',
  loading,
  disabled,
  style,
  small,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'solid' | 'soft' | 'outline' | 'dark' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const bg = { solid: C.berry, soft: C.blush, outline: 'transparent', dark: C.plum, ghost: 'transparent' }[variant];
  const fg = { solid: C.onBerry, soft: C.berryDeep, outline: C.ink, dark: '#FFFFFF', ghost: C.berryDeep }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [
        {
          height: small ? 38 : 52,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: R.pill,
          backgroundColor: bg,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderColor: C.line,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : 1,
        },
        style,
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 15 : 18} color={fg} /> : null}
      <Text style={{ fontFamily: F.bold, fontSize: small ? 14 : 16, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, tone = C.surface, color = C.ink, size = 40 }: { icon: IconName; label: string; onPress?: () => void; tone?: string; color?: string; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone, alignItems: 'center', justifyContent: 'center', borderWidth: tone === C.surface ? 1 : 0, borderColor: C.line }, pressed && { opacity: 0.75 }]}>
      <Icon name={icon} size={size * 0.45} color={color} />
    </Pressable>
  );
}

export function Chip({ label, on, onPress, icon, tone }: { label: string; on?: boolean; onPress?: () => void; icon?: IconName; tone?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [
        { height: 36, paddingHorizontal: 14, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? C.plum : tone ?? C.surface, borderWidth: on ? 0 : 1, borderColor: C.line },
        pressed && { opacity: 0.8 },
      ]}>
      {icon ? <Icon name={icon} size={14} color={on ? '#FFFFFF' : C.inkSoft} /> : null}
      <Text style={{ fontFamily: F.semibold, fontSize: 14, color: on ? '#FFFFFF' : C.inkSoft }}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, color, size = 36, ring }: { name: string; color: string; size?: number; ring?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderWidth: ring ? 2.5 : 0, borderColor: ring }}>
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.4, color: '#FFFFFF' }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function Bar({ value, color = C.berry, track = C.surface2, height = 8 }: { value: number; color?: string; track?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Ring({ value, size = 64, stroke = 7, color = C.berry, track = C.surface2, children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))} />
      </Svg>
      {children}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.surface2, borderRadius: R.pill, padding: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, height: 36, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.surface : 'transparent' }}>
            <Text style={{ fontFamily: on ? F.bold : F.medium, fontSize: 14, color: on ? C.ink : C.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <H2>{title}</H2>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.berryDeep }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A thin top bar for pushed screens. */
export function TopBar({ title, onBack, right }: { title?: string; onBack: () => void; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <IconButton icon="chevron-left" label="Back" onPress={onBack} />
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function timeAgo(t: number): string {
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}
