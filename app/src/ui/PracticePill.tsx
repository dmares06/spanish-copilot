import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { usePractice } from '@/lib/selectors';

import { Card } from './kit';
import { color, radius, space } from './theme';

/** What is being practiced, as a button that opens the screen to change it. */
export function PracticePill() {
  const practice = usePractice();
  if (!practice) return null;
  return (
    <Card style={styles.pill} onPress={() => router.push('/practice')} label={`${practice.language.name} in ${practice.country.name}, ${practice.level.name}. Change language, place or level`}>
      <Text style={styles.text} numberOfLines={1}>
        {practice.country.flag} {practice.country.name} · {practice.level.name}
      </Text>
      <Text style={styles.change}>Change ▾</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingVertical: space.sm, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, shadowOpacity: 0, elevation: 0 },
  text: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: color.ink },
  change: { fontSize: 13, fontWeight: '800', color: color.brand },
});
