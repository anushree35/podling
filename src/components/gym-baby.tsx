import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { C } from '@/lib/theme';
import type { Baby, Slot } from '@/lib/types';

const native = Platform.OS !== 'web';

/** Body color by stage: it ripens from cream to berry as the pod levels up. */
const BODY: Record<Baby['stage'], [string, string]> = {
  egg: ['#FFF8EC', '#F3DFC8'],
  sprout: ['#FFE3EC', '#FFB8CF'],
  kiddo: ['#FFCADB', '#FF8FB1'],
  athlete: ['#FFB3C9', '#F0628F'],
  legend: ['#FFD98A', '#F5A623'],
};

/**
 * The pod's Gym Baby. Drawn in a 200×200 box. Bounces gently when happy,
 * droops when sad, and sits in a bubble when a Recovery Shield is up.
 */
export function GymBaby({ baby, size = 200, still }: { baby: Pick<Baby, 'stage' | 'mood' | 'equipped' | 'strength'>; size?: number; still?: boolean }) {
  const [bob] = useState(() => new Animated.Value(0));
  const sad = baby.mood === 'sad' || baby.mood === 'sleepy';

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: sad ? 1800 : 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: sad ? 1800 : 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, sad, still]);

  const y = bob.interpolate({ inputRange: [0, 1], outputRange: [0, sad ? 3 : -8] });
  const squash = bob.interpolate({ inputRange: [0, 1], outputRange: [1, sad ? 0.98 : 1.03] });

  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={`Gym Baby, ${baby.stage}, feeling ${baby.mood}`}>
      {/* shadow */}
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
        <Ellipse cx={100} cy={182} rx={52} ry={8} fill="rgba(59,33,64,0.10)" />
      </Svg>
      <Animated.View style={{ width: size, height: size, transform: [{ translateY: y }, { scaleY: squash }] }}>
        <BabySvg baby={baby} size={size} />
      </Animated.View>
    </View>
  );
}

export function BabySvg({ baby, size }: { baby: Pick<Baby, 'stage' | 'mood' | 'equipped' | 'strength'>; size: number }) {
  const [light, dark] = BODY[baby.stage];
  const e = baby.equipped;
  const egg = baby.stage === 'egg';
  const buff = baby.stage === 'athlete' || baby.stage === 'legend';
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <RadialGradient id="body" cx="40%" cy="35%" r="70%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
        <RadialGradient id="shield" cx="50%" cy="45%" r="55%">
          <Stop offset="0.7" stopColor="#CBE8FF" stopOpacity="0" />
          <Stop offset="1" stopColor="#8EC8FF" stopOpacity="0.55" />
        </RadialGradient>
      </Defs>

      {baby.stage === 'legend' ? <Sparkles /> : null}
      {e.body === 'cape' ? <Path d="M60 110 Q100 92 140 110 L156 176 Q100 186 44 176 Z" fill="#C42E62" /> : null}

      {/* legs + arms (not on the egg) */}
      {!egg ? (
        <G>
          <Rect x={76} y={156} width={16} height={22} rx={8} fill={dark} />
          <Rect x={108} y={156} width={16} height={22} rx={8} fill={dark} />
          {e.feet === 'pilates-socks' ? (
            <G>
              <Rect x={72} y={168} width={24} height={12} rx={6} fill="#FFE08A" />
              <Rect x={104} y={168} width={24} height={12} rx={6} fill="#FFE08A" />
            </G>
          ) : null}
          {buff ? (
            // flexing arms
            <G>
              <Path d="M48 118 Q30 104 36 84" stroke={dark} strokeWidth={14} strokeLinecap="round" fill="none" />
              <Circle cx={38} cy={86} r={11} fill={dark} />
              <Path d="M152 118 Q170 104 164 84" stroke={dark} strokeWidth={14} strokeLinecap="round" fill="none" />
              <Circle cx={162} cy={86} r={11} fill={dark} />
            </G>
          ) : (
            <G>
              <Path d="M50 124 Q36 132 38 146" stroke={dark} strokeWidth={12} strokeLinecap="round" fill="none" />
              <Path d="M150 124 Q164 132 162 146" stroke={dark} strokeWidth={12} strokeLinecap="round" fill="none" />
            </G>
          )}
        </G>
      ) : null}

      {/* body */}
      {egg ? (
        <Path d="M100 34 C140 34 158 96 156 124 C154 158 130 176 100 176 C70 176 46 158 44 124 C42 96 60 34 100 34 Z" fill="url(#body)" />
      ) : (
        <Path d="M100 44 C146 44 162 86 160 120 C158 154 134 170 100 170 C66 170 42 154 40 120 C38 86 54 44 100 44 Z" fill="url(#body)" />
      )}
      {egg ? <Path d="M58 104 L72 96 L84 106 L98 94 L112 106 L126 96 L142 104" stroke="#E2C6A8" strokeWidth={3} fill="none" strokeLinejoin="round" /> : null}

      {/* outfit: body */}
      {e.body === 'sports-bra' ? <Path d="M58 128 Q100 116 142 128 L140 144 Q100 136 60 144 Z" fill="#FFE08A" /> : null}
      {e.body === 'track-jacket' ? (
        <G>
          <Path d="M46 124 Q100 110 154 124 Q158 150 140 166 Q100 174 60 166 Q42 150 46 124 Z" fill="#7A5CD6" />
          <Path d="M100 116 L100 170" stroke="#FFFFFF" strokeWidth={3} />
          <Path d="M52 132 L64 160 M148 132 L136 160" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
        </G>
      ) : null}

      {/* face */}
      <Face mood={baby.mood} egg={egg} />

      {/* sprout leaf */}
      {baby.stage === 'sprout' && !e.head ? <Path d="M100 46 Q96 28 82 24 Q90 40 100 46 Q106 30 120 28 Q110 42 100 46 Z" fill={C.sageDeep} /> : null}

      {/* outfit: head */}
      {e.head === 'sweatband' ? <Path d="M60 70 Q100 56 140 70 L142 82 Q100 68 58 82 Z" fill={C.berry} /> : null}
      {e.head === 'scrunchie' ? <Ellipse cx={100} cy={44} rx={20} ry={10} fill={C.lilac} stroke={C.lilacDeep} strokeWidth={2} /> : null}
      {e.head === 'crown' ? <Path d="M70 50 L76 24 L90 40 L100 18 L110 40 L124 24 L130 50 Z" fill="#F5B83D" stroke="#C98A1A" strokeWidth={2} strokeLinejoin="round" /> : null}

      {/* held item */}
      {e.held === 'mini-dumbbell' && !egg ? (
        <G>
          <Rect x={150} y={136} width={22} height={6} rx={3} fill="#4B3A4F" />
          <Rect x={146} y={130} width={8} height={18} rx={3} fill={C.plum} />
          <Rect x={168} y={130} width={8} height={18} rx={3} fill={C.plum} />
        </G>
      ) : null}
      {e.held === 'matcha' && !egg ? (
        <G>
          <Path d="M150 128 L172 128 L168 156 L154 156 Z" fill="#FFFFFF" stroke={C.line} strokeWidth={2} />
          <Rect x={152} y={132} width={18} height={10} fill="#9CCB86" />
          <Rect x={163} y={116} width={3} height={14} fill={C.berry} />
        </G>
      ) : null}

      {baby.mood === 'shielded' ? <Circle cx={100} cy={106} r={92} fill="url(#shield)" stroke="#8EC8FF" strokeWidth={2} strokeDasharray="6 6" /> : null}
    </Svg>
  );
}

function Face({ mood, egg }: { mood: Baby['mood']; egg: boolean }) {
  const ey = egg ? 118 : 108;
  const cheeks = (
    <G>
      <Ellipse cx={70} cy={ey + 18} rx={9} ry={5} fill="#FF7FA6" opacity={0.45} />
      <Ellipse cx={130} cy={ey + 18} rx={9} ry={5} fill="#FF7FA6" opacity={0.45} />
    </G>
  );
  if (mood === 'ecstatic') {
    return (
      <G>
        <Path d={`M72 ${ey} Q80 ${ey - 10} 88 ${ey}`} stroke={C.plum} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d={`M112 ${ey} Q120 ${ey - 10} 128 ${ey}`} stroke={C.plum} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d={`M88 ${ey + 16} Q100 ${ey + 30} 112 ${ey + 16} Z`} fill={C.plum} />
        {cheeks}
      </G>
    );
  }
  if (mood === 'sad' || mood === 'sleepy') {
    return (
      <G>
        <Path d={`M72 ${ey + 2} Q80 ${ey + 8} 88 ${ey + 2}`} stroke={C.plum} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d={`M112 ${ey + 2} Q120 ${ey + 8} 128 ${ey + 2}`} stroke={C.plum} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d={`M92 ${ey + 24} Q100 ${ey + 18} 108 ${ey + 24}`} stroke={C.plum} strokeWidth={3.5} strokeLinecap="round" fill="none" />
        {mood === 'sad' ? <Path d={`M130 ${ey + 8} q3 8 0 10 q-3 -2 0 -10 z`} fill="#8EC8FF" /> : null}
      </G>
    );
  }
  // happy / okay / shielded: big shiny eyes
  return (
    <G>
      <Circle cx={80} cy={ey} r={9} fill={C.plum} />
      <Circle cx={120} cy={ey} r={9} fill={C.plum} />
      <Circle cx={83} cy={ey - 3} r={3} fill="#FFFFFF" />
      <Circle cx={123} cy={ey - 3} r={3} fill="#FFFFFF" />
      {mood === 'okay' ? (
        <Path d={`M93 ${ey + 20} L107 ${ey + 20}`} stroke={C.plum} strokeWidth={3.5} strokeLinecap="round" />
      ) : (
        <Path d={`M90 ${ey + 17} Q100 ${ey + 26} 110 ${ey + 17}`} stroke={C.plum} strokeWidth={3.5} strokeLinecap="round" fill="none" />
      )}
      {cheeks}
    </G>
  );
}

function Sparkles() {
  const star = (x: number, y: number, s: number) => `M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z`;
  return (
    <G>
      <Path d={star(30, 50, 10)} fill="#F5B83D" />
      <Path d={star(172, 40, 8)} fill="#F5B83D" />
      <Path d={star(176, 150, 7)} fill="#FFB3C9" />
      <Path d={star(22, 150, 6)} fill="#FFB3C9" />
    </G>
  );
}

export const SLOT_LABEL: Record<Slot, string> = { head: 'Head', body: 'Body', feet: 'Feet', held: 'Hands' };
