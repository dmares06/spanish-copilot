import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Country, Language, Level } from '@/lib/types';
import { useVoiceInput } from '@/lib/voice';
import { H2, IconButton, Muted, Notice, tap } from '@/ui/kit';
import { PhraseRow } from '@/ui/PhraseRow';
import { color, radius, shadow, space } from '@/ui/theme';

import type { Message, SceneSession } from './useScene';

type Props = { session: SceneSession; language: Language; country: Country; level: Level };

/** The conversation: what was said, the mission tracker, hints, and the microphone. */
export function Conversation({ session, language, country, level }: Props) {
  const { messages, goals, goalsDone, hints, busy, error, needsUpgrade, send, askForHints, speak, clearError } = session;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [hintsOpen, setHintsOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const heard = useCallback(
    async (text: string) => {
      if (!text) return setNote("Didn't catch that. Try again a little closer to the phone.");
      setNote(null);
      // If sending fails, keep the words so they can be re-sent from the keyboard.
      if (await send(text)) return;
      setDraft(text);
      setTyping(true);
    },
    [send],
  );
  const voice = useVoiceInput(language.code, heard, setNote);

  useEffect(() => {
    scroll.current?.scrollToEnd({ animated: true });
  }, [messages.length, busy]);

  const onMic = async () => {
    tap();
    clearError();
    if (voice.state === 'idle') voice.start();
    else if (voice.state === 'recording') heard(await voice.finish());
  };

  const sendDraft = async () => {
    const text = draft;
    setDraft('');
    if (!(await send(text))) setDraft(text);
  };

  const openHints = () => {
    setHintsOpen(true);
    askForHints();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {goals.length > 0 && (
        <View style={styles.goals}>
          {goals.map((goal, i) => {
            const done = goalsDone.includes(i + 1);
            return (
              <View key={goal} style={[styles.goal, done && styles.goalDone]} accessibilityLabel={`${goal}: ${done ? 'done' : 'to do'}`}>
                <Text style={[styles.goalText, done && { color: color.good }]} numberOfLines={1}>
                  {done ? '✓ ' : `${i + 1}. `}
                  {goal}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <ScrollView ref={scroll} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
        {messages.map((m) => (
          <Bubble key={m.id} message={m} onReplay={() => speak(m.text)} />
        ))}
        {busy && <ActivityIndicator color={color.muted} style={styles.thinking} />}
      </ScrollView>

      <View style={styles.dock}>
        {(error || note) && <Notice text={error ?? note!} action={error && needsUpgrade ? { title: 'See plans', onPress: () => router.push('/upgrade') } : undefined} />}
        {typing ? (
          <View style={styles.typeRow}>
            <IconButton icon="🎙️" label="Use the microphone" onPress={() => setTyping(false)} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={`Type in ${language.name}`}
              placeholderTextColor={color.muted}
              style={styles.input}
              maxLength={600}
              autoFocus
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={sendDraft}
              editable={!busy}
              accessibilityLabel="Your message"
            />
            <IconButton icon="➤" label="Send" onPress={sendDraft} />
          </View>
        ) : (
          <View style={styles.micRow}>
            <IconButton icon="💡" label="Show hints" onPress={openHints} style={styles.side} />
            <Mic state={busy ? 'transcribing' : voice.state} onPress={onMic} />
            <IconButton icon="⌨️" label="Type instead" onPress={() => setTyping(true)} style={styles.side} />
          </View>
        )}
        {!typing && (
          <Muted style={styles.micLabel}>
            {voice.state === 'recording' ? 'Listening… tap when you finish' : busy || voice.state === 'transcribing' ? 'One moment…' : 'Tap and speak'}
          </Muted>
        )}
      </View>

      <Modal visible={hintsOpen} transparent animationType="slide" onRequestClose={() => setHintsOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setHintsOpen(false)} accessibilityLabel="Close hints" />
        <View style={styles.sheet}>
          <H2>You could say…</H2>
          {hints.length === 0 ? (
            <ActivityIndicator color={color.brand} style={{ padding: space.xl }} />
          ) : (
            hints.map((h) => <PhraseRow key={h.text} phrase={h} locale={country.locale} rate={level.speech_rate} />)
          )}
          <Muted style={{ marginTop: space.md }}>Listen, close this, then say it yourself.</Muted>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function Bubble({ message, onReplay }: { message: Message; onReplay: () => void }) {
  const [showMeaning, setShowMeaning] = useState(false);
  if (message.role === 'user') {
    return (
      <View style={styles.mineWrap}>
        <View style={[styles.bubble, styles.mine]}>
          <Text style={[styles.bubbleText, { color: '#fff' }]}>{message.text}</Text>
        </View>
        {message.correction && (
          <View style={styles.correction}>
            <Text style={styles.correctionText}>💬 {message.correction}</Text>
          </View>
        )}
      </View>
    );
  }
  return (
    <Pressable
      style={[styles.bubble, styles.theirs]}
      onPress={() => setShowMeaning((v) => !v)}
      accessibilityHint="Tap to show or hide the English meaning">
      <Text style={styles.bubbleText}>{message.text}</Text>
      {message.romanization ? <Text style={styles.roman}>{message.romanization}</Text> : null}
      {showMeaning && <Text style={styles.meaning}>{message.translation}</Text>}
      <View style={styles.bubbleActions}>
        <Pressable onPress={onReplay} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hear it again">
          <Text style={styles.action}>🔊 Again</Text>
        </Pressable>
        <Text style={styles.action}>{showMeaning ? 'Hide meaning' : 'Tap for meaning'}</Text>
      </View>
    </Pressable>
  );
}

function Mic({ state, onPress }: { state: 'idle' | 'recording' | 'transcribing'; onPress: () => void }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (state !== 'recording') return pulse.setValue(0);
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [state, pulse]);

  return (
    <View style={styles.micWrap}>
      <Animated.View
        style={[styles.pulse, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={state === 'recording' ? 'Stop and send' : 'Start speaking'}
        disabled={state === 'transcribing'}
        onPress={onPress}
        style={({ pressed }) => [styles.mic, state === 'recording' && styles.micOn, pressed && { transform: [{ scale: 0.95 }] }]}>
        {state === 'transcribing' ? <ActivityIndicator color="#fff" /> : <Text style={styles.micIcon}>{state === 'recording' ? '■' : '🎙️'}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: space.lg, paddingBottom: space.sm },
  goal: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, maxWidth: '100%' },
  goalDone: { backgroundColor: color.goodSoft, borderColor: color.goodSoft },
  goalText: { fontSize: 12.5, fontWeight: '700', color: color.muted },
  messages: { padding: space.lg, gap: space.md },
  thinking: { alignSelf: 'flex-start', marginLeft: space.md },
  bubble: { maxWidth: '86%', padding: 14, borderRadius: 20 },
  theirs: { alignSelf: 'flex-start', backgroundColor: color.card, borderBottomLeftRadius: 6, ...shadow },
  mineWrap: { alignSelf: 'flex-end', alignItems: 'flex-end', maxWidth: '86%', gap: 6 },
  mine: { backgroundColor: color.brand, borderBottomRightRadius: 6, maxWidth: '100%' },
  bubbleText: { fontSize: 18, lineHeight: 25, color: color.ink, fontWeight: '600' },
  roman: { fontSize: 14, fontStyle: 'italic', color: color.muted, marginTop: 4 },
  meaning: { fontSize: 15, color: color.muted, marginTop: 6 },
  bubbleActions: { flexDirection: 'row', gap: space.lg, marginTop: space.sm },
  action: { fontSize: 13, fontWeight: '700', color: color.muted },
  correction: { backgroundColor: color.warnSoft, borderRadius: radius.md, padding: 10 },
  correctionText: { fontSize: 14, lineHeight: 19, color: color.warn },
  dock: { padding: space.lg, paddingTop: space.md, gap: space.sm, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg },
  micRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xxl },
  side: { width: 52, height: 52, borderRadius: 26 },
  micWrap: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: color.brand },
  mic: { width: 84, height: 84, borderRadius: 42, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center', ...shadow },
  micOn: { backgroundColor: color.bad },
  micIcon: { fontSize: 32, color: '#fff' },
  micLabel: { textAlign: 'center' },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, fontSize: 16, color: color.ink },
  backdrop: { flex: 1, backgroundColor: 'rgba(31,27,22,0.35)' },
  sheet: { backgroundColor: color.bg, padding: space.xl, paddingBottom: space.xxl, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
