import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { colors, fontSize, radius } from '@/theme/tokens';

export const WHEEL_ITEM_HEIGHT = 36;
const VISIBLE_ITEMS = 5;
const SIDE_ITEMS = (VISIBLE_ITEMS - 1) / 2;

export interface WheelItem<T> {
  value: T;
  label: string;
}

function Item({
  label,
  index,
  scrollY,
  onPress,
}: {
  label: string;
  index: number;
  scrollY: Animated.Value;
  onPress: () => void;
}) {
  const center = index * WHEEL_ITEM_HEIGHT;
  const inputRange = [-2, -1, 0, 1, 2].map((step) => center + step * WHEEL_ITEM_HEIGHT);
  const opacity = scrollY.interpolate({
    inputRange,
    outputRange: [0.25, 0.5, 1, 0.5, 0.25],
    extrapolate: 'clamp',
  });
  const scale = scrollY.interpolate({
    inputRange,
    outputRange: [0.82, 0.92, 1, 0.92, 0.82],
    extrapolate: 'clamp',
  });
  const rotateX = scrollY.interpolate({
    inputRange,
    outputRange: ['-50deg', '-25deg', '0deg', '25deg', '50deg'],
    extrapolate: 'clamp',
  });
  return (
    <Pressable onPress={onPress} style={styles.item} importantForAccessibility="no">
      <Animated.Text
        numberOfLines={1}
        style={[styles.text, { opacity, transform: [{ perspective: 600 }, { rotateX }, { scale }] }]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function WheelPicker<T extends string | number>({
  items,
  value,
  onChange,
  label,
  flex = 1,
}: {
  items: WheelItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  flex?: number;
}) {
  const index = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );
  const [scrollY] = useState(() => new Animated.Value(index * WHEEL_ITEM_HEIGHT));
  const scroller = useRef<ScrollView>(null);
  const settled = useRef(index);

  useEffect(() => {
    if (settled.current === index) return;
    settled.current = index;
    scroller.current?.scrollTo({ y: index * WHEEL_ITEM_HEIGHT, animated: true });
  }, [index]);

  const choose = (next: number) => {
    const clamped = Math.min(Math.max(next, 0), items.length - 1);
    const item = items[clamped];
    if (!item) return;
    settled.current = clamped;
    if (item.value !== value) onChange(item.value);
  };

  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    choose(Math.round(event.nativeEvent.contentOffset.y / WHEEL_ITEM_HEIGHT));

  const jumpTo = (next: number) => {
    scroller.current?.scrollTo({ y: next * WHEEL_ITEM_HEIGHT, animated: true });
    choose(next);
  };

  return (
    <View
      style={[styles.wheel, { flex }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index]?.label ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        jumpTo(event.nativeEvent.actionName === 'increment' ? index + 1 : index - 1)
      }
    >
      <Animated.ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        contentOffset={{ x: 0, y: index * WHEEL_ITEM_HEIGHT }}
        onLayout={() => scroller.current?.scrollTo({ y: index * WHEEL_ITEM_HEIGHT, animated: false })}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(event) => {
          if (!event.nativeEvent.velocity?.y) settle(event);
        }}
      >
        {items.map((item, i) => (
          <Item
            key={String(item.value)}
            label={item.label}
            index={i}
            scrollY={scrollY}
            onPress={() => jumpTo(i)}
          />
        ))}
      </Animated.ScrollView>
    </View>
  );
}

export function WheelBand() {
  return <View pointerEvents="none" style={styles.band} />;
}

const styles = StyleSheet.create({
  wheel: { height: WHEEL_ITEM_HEIGHT * VISIBLE_ITEMS },
  content: { paddingVertical: WHEEL_ITEM_HEIGHT * SIDE_ITEMS },
  item: { height: WHEEL_ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: fontSize.lg, color: colors.text, fontVariant: ['tabular-nums'] },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: WHEEL_ITEM_HEIGHT * SIDE_ITEMS,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
});
