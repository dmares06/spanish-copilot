import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { setDailyReminder } from '@/lib/reminders';
import { clearToken } from '@/lib/session';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import { Body, Button, Card, Chip, H1, IconButton, Label, Muted, Notice, Screen } from '@/ui/kit';
import { space } from '@/ui/theme';

const REMINDER_HOURS = [8, 12, 18, 20];
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'am' : 'pm'}`;

export default function Settings() {
  const { state, set, reset } = useStore();
  const practice = usePractice();
  const [note, setNote] = useState<string | null>(null);

  const remind = async (hour: number | null) => {
    const ok = await setDailyReminder(hour);
    if (ok) set({ reminderHour: hour });
    else setNote('Notifications are turned off for Copiloto. Turn them on in your phone settings.');
  };

  const eraseEverything = async () => {
    await setDailyReminder(null);
    await clearToken();
    await reset();
    router.replace('/onboarding');
  };

  const confirmErase = () => {
    const message = 'This permanently deletes your progress and saved phrases from this device. It cannot be undone.';
    if (Platform.OS === 'web') return void (window.confirm(message) && eraseEverything());
    Alert.alert('Delete everything?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: eraseEverything },
    ]);
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Settings</H1>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {note && <Notice text={note} />}

        <Card style={styles.card} onPress={() => router.push('/onboarding')} label="Change language, country or level">
          <Label>Practicing</Label>
          <Body style={styles.bold}>
            {practice ? `${practice.country.flag} ${practice.language.name} in ${practice.country.name} · ${practice.level.name}` : '…'}
          </Body>
          <Muted>Tap to change. Your progress in each language is kept.</Muted>
        </Card>

        {Platform.OS !== 'web' && (
          <Card style={styles.card}>
            <Label>Daily reminder</Label>
            <View style={styles.chips}>
              <Chip title="Off" selected={state.reminderHour === null} onPress={() => remind(null)} />
              {REMINDER_HOURS.map((h) => (
                <Chip key={h} title={hourLabel(h)} selected={state.reminderHour === h} onPress={() => remind(h)} />
              ))}
            </View>
          </Card>
        )}

        <Card style={styles.card}>
          <Label>Your data</Label>
          <Muted>
            Recordings are sent to be transcribed and are not stored. Conversations are not stored. Your progress and saved phrases are kept only on
            this device. There is no account.
          </Muted>
          <Button title="Delete my data" kind="danger" onPress={confirmErase} />
        </Card>

        <Muted style={styles.version}>Copiloto {Constants.expoConfig?.version}</Muted>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  card: { gap: space.sm },
  bold: { fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  version: { textAlign: 'center' },
});
