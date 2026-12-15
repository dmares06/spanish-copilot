import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { rankFor, restAvailable, streakMessage } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { Body, Button, Card, H1, IconButton, Label, Muted, ProgressBar, Screen } from '@/ui/kit';
import { ReminderPicker } from '@/ui/ReminderPicker';
import { color, space } from '@/ui/theme';

/** Streak, rank, and the daily reminder. Practice on this device is what moves the streak. */
export default function Progress() {
  const { state } = useStore();
  const { count, message, protectedToday } = streakMessage(state.streak);
  const { rank, next, progress } = rankFor(state.xp);


  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Your streak</H1>
      </View>
      <ScrollView contentContainerStyle={styles.content}>

        <Card style={styles.hero}>
          <Text style={styles.flame}>🔥</Text>
          <Text style={styles.count}>{count}</Text>
          <Text style={styles.unit}>{count === 1 ? 'practice day' : 'practice days'}</Text>
          <Text style={styles.heroMessage}>{message}</Text>
        </Card>

        <Card style={styles.card}>
          <Label>What counts</Label>
          <Body>Finish a conversation, check a listening prompt or review a phrase. Each day counts once.</Body>
          <Muted>After three practice days you earn one rest day per streak. It automatically covers a missed day without adding to your count.</Muted>
          <Muted>{count && (protectedToday || state.streak.restDay) ? 'Rest day used' : count && restAvailable(state.streak) ? 'Rest day available' : 'Practice on three days in a row to earn a rest day.'}</Muted>
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rankEmoji}>{rank.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>{rank.name}</Body>
              <Muted>{next ? `${next.xp - state.xp} XP to ${next.name}` : 'Top rank.'}</Muted>
            </View>
            <Text style={styles.xp}>{state.xp} XP</Text>
          </View>
          <ProgressBar value={progress} />
        </Card>

        <Button title="Travel buddy" kind="secondary" onPress={() => router.push('/buddy')} />
        <ReminderPicker />

        <Button title="Back to practice" onPress={() => router.back()} />
        <Button title="Voice, reminders, and plan" kind="secondary" onPress={() => router.push('/settings')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.lg },
  hero: { backgroundColor: color.ink, alignItems: 'center', gap: space.xs },
  flame: { fontSize: 36 },
  count: { fontSize: 64, fontWeight: '800', color: '#fff', lineHeight: 68 },
  unit: { fontSize: 16, fontWeight: '800', color: '#FFD9CF' },
  heroMessage: { fontSize: 16, lineHeight: 22, color: '#fff', textAlign: 'center', marginTop: space.sm },
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rankEmoji: { fontSize: 30 },
  bold: { fontWeight: '800' },
  xp: { fontSize: 16, fontWeight: '800', color: color.brand },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
