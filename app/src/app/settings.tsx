import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { api } from '@/lib/api';
import { sendCode, signOut, supabase, useSession, verifyCode } from '@/lib/auth';
import { setDailyReminder } from '@/lib/reminders';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import { Body, Button, Card, Chip, H1, IconButton, Label, Muted, Notice, Screen } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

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
    try {
      if (supabase) await api.deleteAccount();
      await setDailyReminder(null);
      await signOut();
      await reset();
      router.replace('/onboarding');
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const confirmErase = () => {
    const message = 'This permanently deletes your account, progress and saved phrases. It cannot be undone.';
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

        {supabase && <Account />}

        <Card style={styles.card}>
          <Label>Your data</Label>
          <Muted>
            Recordings are sent to be transcribed and are not stored. Conversations are not stored. Your progress and saved phrases are kept on this
            device{supabase ? ' and in your account' : ''}.
          </Muted>
          <Button title="Delete my account and data" kind="danger" onPress={confirmErase} />
        </Card>

        <Muted style={styles.version}>Copiloto {Constants.expoConfig?.version}</Muted>
      </ScrollView>
    </Screen>
  );
}

/** Adding an email keeps progress across devices. A 6-digit code is emailed; there are no passwords. */
function Account() {
  const { email } = useSession();
  const [address, setAddress] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (email) {
    return (
      <Card style={styles.card}>
        <Label>Account</Label>
        <Body style={styles.bold}>{email}</Body>
        <Muted>Your progress syncs to this account.</Muted>
        <Button title="Sign out" kind="secondary" loading={busy} onPress={() => run(signOut)} />
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <Label>Keep your progress</Label>
      <Muted>Add your email to keep your streak, stars and phrases if you change phones.</Muted>
      {error && <Notice text={error} />}
      {!sent ? (
        <>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="you@example.com"
            placeholderTextColor={color.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            style={styles.input}
            accessibilityLabel="Email address"
          />
          <Button
            title="Email me a code"
            loading={busy}
            disabled={!/^\S+@\S+\.\S+$/.test(address.trim())}
            onPress={() => run(async () => (await sendCode(address.trim()), setSent(true)))}
          />
        </>
      ) : (
        <>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
            placeholder="6-digit code"
            placeholderTextColor={color.muted}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
            style={styles.input}
            accessibilityLabel="Code from the email"
          />
          <Button title="Confirm" loading={busy} disabled={code.length !== 6} onPress={() => run(() => verifyCode(address.trim(), code))} />
          <Button title="Use a different email" kind="ghost" onPress={() => (setSent(false), setCode(''))} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  card: { gap: space.sm },
  bold: { fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { height: 50, borderRadius: radius.md, backgroundColor: color.bg, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, fontSize: 16, color: color.ink },
  version: { textAlign: 'center' },
});
