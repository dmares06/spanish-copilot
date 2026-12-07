import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import { Body, Card, H1, IconButton, Muted, Screen } from '@/ui/kit';
import { space } from '@/ui/theme';

/** The word bank: the 1,000 most useful words and expressions, in groups. A reference, not a course. */
export default function Words() {
  const { catalog } = useCatalog();
  const practice = usePractice();
  if (!catalog || !practice) return null;
  const total = catalog.vocabulary.reduce((n, g) => n + g.words.length, 0);

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>The {total.toLocaleString()} words</H1>
      </View>
      <FlatList
        data={catalog.vocabulary}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Muted style={styles.intro}>
            The words that carry most everyday conversation in {practice.language.name}. Look them up when you need them, or pick a few and use them in
            a real conversation.
          </Muted>
        }
        renderItem={({ item }) => (
          <Card
            style={styles.group}
            onPress={() => router.push({ pathname: '/words/[group]', params: { group: item.id } })}
            label={`${item.name}, ${item.words.length} words`}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>{item.name}</Body>
              <Muted numberOfLines={1}>{item.words.slice(0, 5).join(', ')}…</Muted>
            </View>
            <Muted>{item.words.length}</Muted>
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  list: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  intro: { fontSize: 15, marginBottom: space.sm },
  group: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  emoji: { fontSize: 28 },
  bold: { fontWeight: '800' },
});
