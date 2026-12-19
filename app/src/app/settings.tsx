import { router } from 'expo-router';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useState } from 'react';

import { useAccount } from '@/lib/account';
import { analyticsAvailable, analyticsOn, resetAnalytics, setAnalytics } from '@/lib/analytics';
import { api } from '@/lib/api';
import { APP_NAME, APP_VERSION, openPrivacy, openSubscriptions, openSupport, openTerms } from '@/lib/app';
import { useCatalog } from '@/lib/catalog';
import { dayKey } from '@/lib/progress';
import { setDailyReminder } from '@/lib/reminders';
import { speeds } from '@/lib/speed';
import { presentCustomerCenter, storeAvailable } from '@/lib/purchases';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import { say, sayNaturally, stopSpeaking } from '@/lib/voice';
import { Body, Button, Card, Chip, H1, IconButton, Label, Links, Muted, Screen } from '@/ui/kit';
import { ReminderPicker } from '@/ui/ReminderPicker';
import { space } from '@/ui/theme';

export default function Settings() {
  const { state, set, reset } = useStore();
  const [shareStats, setShareStats] = useState(analyticsOn);
  const practice = usePractice();
  const { catalog } = useCatalog();
  const { account, refresh, sync } = useAccount();
  // RevenueCat's Customer Center: cancel, change plan, restore or ask for a refund in the app.
  // Without a store (web, or a build with no key) Apple's subscription page opens instead.
  const manageSubscription = () => {
    if (!storeAvailable) return openSubscriptions();
    presentCustomerCenter(() => void sync().catch(() => {})).catch(openSubscriptions);
  };

  /** What to say about the natural voice. Nothing until the learner is close to this month's allowance. */
  const voiceNote = () => {
    if (practice && !practice.language.natural_voice) return `Natural voices aren't available in ${practice.language.name} yet, so your phone's voice is used.`;
    if (state.voice === 'phone' || !account) return null;
    if (account.voice_left === 0) return "This month's natural voice is used up. Conversations continue with your phone's voice.";
    return account.voice_left <= 100 ? account.voice_left + ' natural-voice replies left.' : null;
  };
  const voiceStatus = voiceNote();

  const planLine = () => {
    if (!account) return '…';
    if (!account.pro) return 'Free plan · one conversation a day';
    return account.pro_until ? `Full plan · to ${new Date(account.pro_until).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Full plan';
  };

  const eraseEverything = async () => {
    await setDailyReminder(null, dayKey()).catch(() => {});
    await api.deleteAccount();
    await reset();
    resetAnalytics();
    refresh();
    router.replace('/onboarding');
  };

  const confirmErase = () => {
    const message =
      'This permanently deletes your progress and saved phrases from this device, and your usage records from our server. It cannot be undone. A subscription is not cancelled by this: manage it in your Apple account.';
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

        <Card style={styles.card} onPress={() => router.push('/practice')} label="Change language, place, or how we talk to you">
          <Label>Practicing</Label>
          <Body style={styles.bold}>
            {practice ? `${practice.country.flag} ${practice.language.name} in ${practice.country.name} · ${practice.level.name}` : '…'}
          </Body>
          <Muted>Tap to change language, place, or pace. Your progress in each language is kept.</Muted>
        </Card>

        {account?.payments && (
          <Card style={styles.card} onPress={() => router.push('/upgrade')} label="Your plan">
            <Label>Plan</Label>
            <Body style={styles.bold}>{planLine()}</Body>
            <Muted>{account.pro ? 'View your natural-voice allowance.' : 'Tap to see plans, or to restore a purchase.'}</Muted>
          </Card>
        )}
        {account?.pro && account.payments && <Button title="Manage subscription" kind="secondary" onPress={manageSubscription} />}

        <Card style={styles.card}>
          <Label>Voice</Label>
          <View style={styles.chips}>
            <Chip title="Auto (match character)" selected={state.voice === 'auto'} onPress={() => { stopSpeaking(); set({ voice: 'auto' }); }} />
            {catalog?.voices.map((v) => (
              <Chip
                key={v.id}
                title={`${v.gender === 'female' ? '♀' : '♂'} ${v.name}`}
                selected={state.voice === v.id}
                onPress={() => {
                  set({ voice: v.id });
                  if (practice?.language.natural_voice && account?.voice_left !== 0) {
                    void sayNaturally(`Hi, I'm ${v.name}.`, v.id, practice.language.code, practice.country.locale, practice.level.speech_rate, undefined, true);
                  } else if (practice) {
                    say(`Hi, I'm ${v.name}.`, practice.country.locale, practice.level.speech_rate);
                  }
                }}
              />
            ))}
            <Chip title="Phone voice" selected={state.voice === 'phone'} onPress={() => { stopSpeaking(); set({ voice: 'phone' }); }} />
          </View>
          <Muted>{voiceStatus ?? 'Tap a female (♀) or male (♂) voice to select and preview it.'}</Muted>
        </Card>

        <Card style={styles.card}>
          <Label>Speaking speed</Label>
          <View style={styles.chips}>
            {speeds.map(speed => (
              <Chip key={speed} title={speed} selected={practice?.speed === speed}
                onPress={() => { stopSpeaking(); set({ speed }); }} />
            ))}
          </View>
          <Muted>Adjust how fast your partner speaks. Your level and time to answer stay the same.</Muted>
        </Card>

        <Card style={styles.card}>
          <Label>Conversation</Label>
          <View style={styles.chips}>
            <Chip title="Hands-free" selected={state.handsFree} onPress={() => set({ handsFree: true })} />
            <Chip title="Tap to talk" selected={!state.handsFree} onPress={() => set({ handsFree: false })} />
          </View>
          <Muted>
            {state.handsFree
              ? 'Just talk: the microphone opens after each reply and hears when you stop.'
              : 'Tap the microphone to speak, and again when you finish.'}
          </Muted>
        </Card>

        <Card style={styles.card}>
          <Label>Immersion</Label>
          <View style={styles.chips}>
            <Chip title="Off" selected={!state.immersion} onPress={() => set({ immersion: false })} />
            <Chip title="On" selected={state.immersion} onPress={() => set({ immersion: true })} />
          </View>
          <Muted>
            {state.immersion
              ? `No English while you talk. Corrections come in simple ${practice?.language.name ?? 'words'}, and tapping a line says it more simply instead of translating it.`
              : 'Tap a line to see what it means in English, and get corrections in English.'}
          </Muted>
        </Card>

        <ReminderPicker />

        <Card style={styles.card}>
          <Label>Your data</Label>
          <Muted>
            What you say and type is sent to AI services to run the conversation, and is not stored. Your progress and saved phrases are kept only on
            this device. There is no account.
          </Muted>
          {analyticsAvailable && <>
            <Muted>Anonymous usage stats (which screens and features are used, never what you say) help improve the app.</Muted>
            <View style={styles.chips}>
              <Chip title="Share usage stats" selected={shareStats} onPress={() => { setShareStats(true); void setAnalytics(true); }} />
              <Chip title="Don't share" selected={!shareStats} onPress={() => { setShareStats(false); void setAnalytics(false); }} />
            </View>
          </>}
          <Button title="Delete my data" kind="danger" onPress={confirmErase} />
        </Card>

        <Links
          items={[
            { title: 'Help', onPress: openSupport },
            { title: 'Terms', onPress: openTerms },
            { title: 'Privacy', onPress: openPrivacy },
          ]}
        />
        <Muted style={styles.version}>
          {APP_NAME} {APP_VERSION}
        </Muted>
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
