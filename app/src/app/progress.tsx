import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '@/lib/app';
import { rankFor, streakMessage } from '@/lib/progress';
import { setDailyReminder } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { Body, Button, Card, Chip, H1, IconButton, Label, Muted, Notice, ProgressBar, Screen } from '@/ui/kit';
import { color, space } from '@/ui/theme';

const REMINDER_HOURS = [8, 12, 18, 20];
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'am' : 'pm'}`;

/** Streak, rank, and the daily reminder. Practice on this device is what moves the streak. */
export default function Progress() {
  const { state, set } = useStore();
  const [note, setNote] = useState<string | null>(null);
  const { count, message } = streakMessage(state.streak);
  const { rank, next, progress } = rankFor(state.xp);

  const remind = async (hour: number | null) => {
    const ok = await setDailyReminder(hour);
    if (ok) set({ reminderHour: hour });
    else setNote(`Notifications are turned off for ${APP_NAME}. Turn them on in your phone settings.`);
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Your streak</H1>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {note && <Notice text={note} />}

        <Card style={styles.hero}>
          <Text style={styles.flame}>🔥</Text>
          <Text style={styles.count}>{count}</Text>
          <Text style={styles.unit}>{count === 1 ? 'day in a row' : 'days in a row'}</Text>
          <Text style={styles.heroMessage}>{message}</Text>
        </Card>

        <Card style={styles.card}>
          <Label>What counts</Label>
          <Body>A conversation or a phrase review adds today to your streak. Opening the app leaves it as it is.</Body>
          <Muted>Miss a full day and the count goes back to zero. Your stars, phrases, and XP stay.</Muted>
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

        {Platform.OS !== 'web' && (
          <Card style={styles.card}>
            <Label>Daily reminder</Label>
            <Muted>A nudge at the time you pick, so the streak has a better chance tomorrow.</Muted>
            <View style={styles.chips}>
              <Chip title="Off" selected={state.reminderHour === null} onPress={() => remind(null)} />
              {REMINDER_HOURS.map((h) => (
                <Chip key={h} title={hourLabel(h)} selected={state.reminderHour === h} onPress={() => remind(h)} />
              ))}
            </View>
          </Card>
        )}

        <Button title="Practice now" onPress={() => router.back()} />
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
