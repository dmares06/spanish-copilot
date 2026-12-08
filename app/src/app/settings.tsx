import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { dayKey } from '@/lib/progress';
import { setDailyReminder } from '@/lib/reminders';
import { clearToken } from '@/lib/session';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import { Body, Button, Card, Chip, H1, IconButton, Label, Muted, Notice, Screen } from '@/ui/kit';
import { space } from '@/ui/theme';

const REMINDER_HOURS = [8, 12, 18, 20];
const REPLIES_PER_CONVERSATION = 10; // a typical scene, for showing what is left in terms people think in
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'am' : 'pm'}`;

export default function Settings() {
  const { state, set, reset } = useStore();
  const practice = usePractice();
  const { catalog } = useCatalog();
  const [note, setNote] = useState<string | null>(null);

  const remind = async (hour: number | null) => {
    const ok = await setDailyReminder(hour);
    if (ok) set({ reminderHour: hour });
    else setNote('Notifications are turned off for Copiloto. Turn them on in your phone settings.');
  };

  /** What to say about the natural voice. Nothing until the learner is close to this month's allowance. */
  const voiceNote = () => {
    if (practice && !practice.language.natural_voice) return `Natural voices aren't available in ${practice.language.name} yet, so your phone's voice is used.`;
    if (state.voice === 'phone' || state.voiceLeft === null || state.voiceMonth !== dayKey().slice(0, 7)) return null;
    if (state.voiceLeft === 0) return "This month's natural voice is used up. Conversations continue with your phone's voice until next month.";
    const conversations = Math.ceil(state.voiceLeft / REPLIES_PER_CONVERSATION);
    return conversations <= 10 ? `About ${conversations} conversation${conversations === 1 ? '' : 's'} of natural voice left this month.` : null;
  };
  const voiceStatus = voiceNote();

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

        <Card style={styles.card}>
          <Label>Voice</Label>
          <View style={styles.chips}>
            <Chip title="Match the person" selected={state.voice === 'auto'} onPress={() => set({ voice: 'auto' })} />
            {catalog?.voices.map((v) => (
              <Chip key={v.id} title={v.name} selected={state.voice === v.id} onPress={() => set({ voice: v.id })} />
            ))}
            <Chip title="Phone voice" selected={state.voice === 'phone'} onPress={() => set({ voice: 'phone' })} />
          </View>
          <Muted>{voiceStatus ?? 'Who you hear in conversations. "Match the person" picks a voice that fits whoever you are talking to.'}</Muted>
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
            Recordings are sent to be transcribed and are not stored. Conversations are not stored; the other person's lines are sent to a voice service to be read aloud. Your progress and saved phrases are kept only on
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
