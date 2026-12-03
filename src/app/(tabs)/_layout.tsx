import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, TAB_BAR_HEIGHT, type IconName } from '@/components/ui';
import { C, F, MaxWidth } from '@/lib/theme';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  arena: { label: 'Arena', icon: 'award' },
  coach: { label: 'Coach', icon: 'heart' },
};

/** A floating pill tab bar: three tabs, MVP-simple. */
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: Math.max(insets.bottom, 12) }}>
      <View
        style={{
          width: '100%',
          maxWidth: MaxWidth - 48,
          marginHorizontal: 24,
          height: TAB_BAR_HEIGHT - 8,
          borderRadius: 30,
          backgroundColor: C.plum,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          paddingHorizontal: 8,
          shadowColor: C.plum,
          shadowOpacity: 0.25,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              onPress={() => !focused && navigateToTab(route.key)}
              style={{ flex: 1, height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: focused ? C.berry : 'transparent' }}>
              <Icon name={meta.icon} size={19} color={focused ? '#FFFFFF' : 'rgba(255,255,255,0.6)'} />
              {focused ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' }}>{meta.label}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="arena" options={{ title: 'Arena' }} />
      <Tabs.Screen name="coach" options={{ title: 'Coach' }} />
    </Tabs>
  );
}
