import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { isDue } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { ListeningBreak, useToday } from '@/ui/DailyPractice';
import { Body, Card, H1, Muted, Screen } from '@/ui/kit';
import { space } from '@/ui/theme';

/** Review: what the learner has collected and the quick things to go over between conversations. */
export default function Review() {
  const { state } = useStore();
  const { catalog } = useCatalog();
  const today = useToday();
  const mine = state.phrases.filter((p) => p.language === state.language);
  const due = mine.filter((p) => isDue(p.card)).length;
  const words = catalog?.vocabulary.reduce((n, g) => n + g.words.length, 0) ?? 1000;

  const items = [
    { emoji: '⭐', title: 'Saved phrases', detail: due ? `${due} to review today` : mine.length ? `${mine.length} saved · all caught up` : 'Save phrases in a conversation and review them here', to: '/phrases' },
    { emoji: '🗣️', title: 'Pocket phrases', detail: 'The essentials for any trip. Works offline once opened.', to: '/survival' },
    { emoji: '📖', title: `${words.toLocaleString()} most useful words`, detail: 'The words that carry everyday conversation, in groups', to: '/words' },
  ] as const;

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.list}>
        <H1>Review</H1>
        <Muted>Short things to go over between conversations.</Muted>
        {items.map((item) => (
          <Card key={item.to} style={styles.item} onPress={() => router.push(item.to)} label={`${item.title}. ${item.detail}`}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>{item.title}</Body>
              <Muted>{item.detail}</Muted>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Card>
        ))}
        <ListeningBreak today={today} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  emoji: { fontSize: 30 },
  chevron: { fontSize: 24, fontWeight: '800', opacity: 0.35 },
  bold: { fontWeight: '800' },
});
