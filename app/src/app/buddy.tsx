import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, type Buddy } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Body, Button, Card, H1, H2, IconButton, Muted, Notice, Screen } from '@/ui/kit';
import { Pip } from '@/ui/Pip';
import { color, space } from '@/ui/theme';

export default function BuddyScreen() {
  const { set } = useStore();
  const [buddy, update] = useState<Buddy>();
  const [code, change] = useState('');
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  const [confirm, ask] = useState(false);
  useEffect(() => {
    let active = true;
    api.buddy('status').then(b => {
      if (active) {
        update(b);
        set({ buddyEnabled: b.status !== 'none' });
      }
    }).catch(e => { if (active) report(e.message); });
    return () => { active = false; };
  }, [set]);

  const run = async (action: 'join' | 'invite' | 'leave' | 'status') => {
    if (busy) return;
    report('');
    wait(true);
    try {
      const data = await api.buddy(action, action === 'join' ? code.trim().toLowerCase() : undefined);
      update(data);
      set({ buddyEnabled: data.status !== 'none', ...(action !== 'status' && { buddyPracticeAt: undefined }) });
      change('');
      ask(false);
    } catch (e) { report((e as Error).message); }
    finally { wait(false); }
  };

  return <Screen>
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Travel buddy</H1>
      </View>
      <Pip happy={buddy?.status === 'paired' && buddy.mine && buddy.theirs}
        message="Practice on the same day to build a shared streak. Your languages and plans can be different." />
      <Muted>One buddy at a time. Both of you share only today’s practice status and your shared streak. Days reset at midnight UTC. Either person can disconnect and clear the shared record.</Muted>
      {!!error && <Notice text={error} />}
      {!buddy && !error && <ActivityIndicator />}
      {buddy?.status === 'none' && <>
        <Card style={styles.card}>
          <H2>Invite someone</H2>
          <Muted>Your code expires in 24 hours. The first person to use it stays paired until either of you disconnects. Send it privately to someone you trust. Practice after pairing to check in.</Muted>
          <Button title="Create private code" disabled={busy} onPress={() => run('invite')} />
        </Card>
        <Card style={styles.card}>
          <H2>Have a code?</H2>
          <TextInput value={code} autoCorrect={false} autoCapitalize="none" placeholder="Paste your buddy’s code" accessibilityLabel="Buddy code"
            maxLength={80} style={styles.input} onChangeText={change} />
          <Button title="Pair and share practice" kind="secondary" disabled={busy || !/^[a-f0-9]{32}$/i.test(code.trim())} onPress={() => run('join')} />
        </Card>
      </>}
      {buddy?.status === 'pending' && <Card style={styles.card}>
        <H2>Waiting for your buddy</H2>
        <Muted>Invite expires {new Date(buddy.expires).toLocaleString()}. Refresh to check if they joined.</Muted>
        {buddy.invite ? <>
          <Text selectable style={styles.code}>{buddy.invite}</Text>
          <Button title="Share code privately" onPress={() => Share.share({message: buddy.invite!}).catch(() => report('Select and copy the code instead.'))} />
        </> : <Button title="Replace invite code" disabled={busy} onPress={() => run('invite')} />}
      </Card>}
      {buddy?.status === 'paired' && <Card style={styles.card}>
        <H2>{buddy.streak} shared {buddy.streak === 1 ? 'day' : 'days'}</H2>
        <Body>You · {buddy.mine ? 'Practiced' : 'Up next'}</Body>
        <Body>Buddy · {buddy.theirs ? 'Practiced' : 'Up next'}</Body>
        <Button title="Back to practice" onPress={() => router.dismissTo('/')} />
      </Card>}
      {(buddy || error) && buddy?.status !== 'none' && <Button title="Refresh" disabled={busy} kind="secondary" onPress={() => run('status')} />}
      {buddy && buddy.status !== 'none' && <>
        <Button title={confirm ? 'Confirm and clear shared record' : buddy.status === 'pending' ? 'Cancel invite' : 'Disconnect buddy'} kind="danger"
          disabled={busy} onPress={() => confirm ? run('leave') : ask(true)} />
        {confirm && <Button title="Keep it" kind="ghost" onPress={() => ask(false)} />}
      </>}
    </ScrollView>
  </Screen>;
}
const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  card: { gap: space.md },
  code: { fontSize: 16, fontWeight: '700', color: color.ink },
  input: { padding: space.md, borderRadius: 12, backgroundColor: color.bg, color: color.ink, fontSize: 16 },
});
