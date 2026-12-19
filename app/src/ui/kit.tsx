/** The app's small set of building blocks. */
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, radius, shadow, space } from './theme';

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/** `tab`: a screen above the tab bar, which already keeps clear of the bottom edge. */
export function Screen({ children, style, tab }: { children: ReactNode; style?: StyleProp<ViewStyle>; tab?: boolean }) {
  return (
    <SafeAreaView style={styles.screen} edges={tab ? ['top', 'left', 'right'] : undefined}>
      <View style={[styles.column, style]}>{children}</View>
    </SafeAreaView>
  );
}

type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };
export const H1 = ({ style, ...p }: TextProps) => <Text accessibilityRole="header" style={[styles.h1, style]} {...p} />;
export const H2 = ({ style, ...p }: TextProps) => <Text accessibilityRole="header" style={[styles.h2, style]} {...p} />;
export const Body = ({ style, ...p }: TextProps) => <Text style={[styles.body, style]} {...p} />;
export const Muted = ({ style, ...p }: TextProps) => <Text style={[styles.muted, style]} {...p} />;
export const Label = ({ style, ...p }: TextProps) => <Text style={[styles.label, style]} {...p} />;

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (tap(), onPress())}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, kind = 'primary', loading, disabled, style }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => (tap(), onPress())}
      style={({ pressed }) => [styles.button, styles[kind], off && styles.off, pressed && styles.pressed, style]}>
      {loading ? (
        <ActivityIndicator color={kind === 'primary' ? '#fff' : color.ink} />
      ) : (
        <Text numberOfLines={1} style={[styles.buttonText, kind === 'primary' && { color: '#fff' }, kind === 'danger' && { color: color.bad }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, style }: { icon: string; label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => (tap(), onPress())}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, style]}>
      <Text style={styles.icon}>{icon}</Text>
    </Pressable>
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => (tap(), onPress())}
      style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

export function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <Text accessibilityLabel={`${count} of 3 stars`} style={{ fontSize: size, letterSpacing: 1 }}>
      {[1, 2, 3].map((n) => (
        <Text key={n} style={{ color: n <= count ? color.gold : color.line }}>
          ★
        </Text>
      ))}
    </Text>
  );
}

export function ProgressBar({ value, tone = color.brand }: { value: number; tone?: string }) {
  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={[styles.fill, { width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, backgroundColor: tone }]} />
    </View>
  );
}

/** A short message about something that went wrong or changed, with at most one thing to do about it. */
export function Notice({ text, onRetry, action }: { text: string; onRetry?: () => void; action?: { title: string; onPress: () => void } }) {
  const button = action ?? (onRetry && { title: 'Retry', onPress: onRetry });
  return (
    <View style={styles.notice} accessibilityRole="alert">
      <Text style={styles.noticeText}>{text}</Text>
      {button && (
        <Pressable accessibilityRole="button" onPress={button.onPress} hitSlop={8}>
          <Text style={[styles.noticeText, styles.noticeAction]}>{button.title}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A line of small tappable links, e.g. "Terms · Privacy". */
export function Links({ items }: { items: { title: string; onPress: () => void }[] }) {
  return (
    <View style={styles.links}>
      {items.map((item) => (
        <Pressable key={item.title} accessibilityRole="link" onPress={item.onPress} hitSlop={10}>
          <Text style={styles.link}>{item.title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  // A centered column keeps the layout phone-shaped on tablets and the web.
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  h1: { fontSize: 28, fontWeight: '800', color: color.ink, letterSpacing: -0.5 },
  h2: { fontSize: 19, fontWeight: '800', color: color.ink, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23, color: color.ink },
  muted: { fontSize: 14, lineHeight: 20, color: color.muted },
  label: { fontSize: 12, fontWeight: '800', color: color.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg, ...shadow },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  button: { minHeight: 54, borderRadius: radius.pill, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.brand },
  secondary: { backgroundColor: color.card, borderWidth: 1.5, borderColor: color.line },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color.line },
  off: { opacity: 0.5 },
  buttonText: { fontSize: 17, fontWeight: '800', color: color.ink },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.line },
  icon: { fontSize: 19 },
  chip: { paddingHorizontal: 14, height: 38, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, justifyContent: 'center' },
  chipOn: { backgroundColor: color.ink, borderColor: color.ink },
  chipText: { fontSize: 14, fontWeight: '700', color: color.ink },
  track: { height: 8, borderRadius: 4, backgroundColor: color.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  notice: { flexDirection: 'row', gap: space.md, alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.warnSoft, borderRadius: radius.md, padding: space.md },
  noticeText: { color: color.warn, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  noticeAction: { fontWeight: '800', flexShrink: 0 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.xl, rowGap: space.sm },
  link: { fontSize: 14, fontWeight: '700', color: color.muted, textDecorationLine: 'underline' },
});
