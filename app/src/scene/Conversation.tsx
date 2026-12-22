import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { repeatedMiss, wordsOf } from '@/lib/pronunciation';
import { rates, speeds, type Speed } from '@/lib/speed';
import { passedTips, tipFor } from '@/lib/tips';
import { useStore } from '@/lib/store';
import { pauseFor } from '@/lib/turnTaking';
import type { Country, Language, Level, Picture } from '@/lib/types';
import { stopSpeaking, useVoiceInput } from '@/lib/voice';
import { Chip, H2, IconButton, Muted, Notice, tap } from '@/ui/kit';
import { PhraseRow } from '@/ui/PhraseRow';
import { color, radius, shadow, space } from '@/ui/theme';

import type { Message, SceneSession } from './useScene';
import { WordCoach } from './WordCoach';

type Props = { speed: Speed; baseRate: number; session: SceneSession; language: Language; country: Country; level: Level };

/**
 * The conversation: what was said, the mission tracker, hints, and the microphone.
 * Hands-free, the microphone opens by itself whenever a line has been heard out, and closes while
 * anything else is playing so it never records the app's own voice.
 */
export function Conversation({ session, language, country, level, speed, baseRate }: Props) {
  const { messages, goals, goalsDone, hints, busy, error, needsUpgrade, listenCue, send, askForHints, speak, playMine, clearError } = session;
  const { state: { handsFree, immersion, seen = [] }, set, markSeen } = useStore();
  // One-time tips for a first conversation: one per moment, until the learner has said three lines.
  const userTurns = messages.filter((m) => m.role === 'user').length;
  const tip = messages.length > 0 ? tipFor(userTurns, seen, handsFree) : null;
  useEffect(() => {
    const passed = passedTips(userTurns, seen);
    if (passed.length) markSeen(...passed);
  }, [userTurns, seen, markSeen]);
  const [coaching, setCoaching] = useState(false);
  const [spoken, setSpoken] = useState<string[]>([]);
  const words = [...new Set([...(session.start?.phrases ?? []), ...hints, ...messages.filter(m => m.role === 'assistant').slice(-1)]
    .flatMap(p => wordsOf(p.text)))].slice(0, 40);
  const suggested = repeatedMiss(spoken, words);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [hintsOpen, setHintsOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const heard = useCallback(
    async (text: string, audioUri?: string) => {
      if (!text) return setNote("Didn't catch that. Try again a little closer to the phone.");
      setNote(null);
      setSpoken(previous => [...previous.slice(-1), text]);
      // If sending fails, keep the words so they can be re-sent from the keyboard.
      if (await send(text, audioUri)) return;
      setDraft(text);
      setTyping(true);
    },
    [send],
  );
  const paused = useCallback(() => setNote("Paused. Tap the microphone when you're ready."), []);
  const voice = useVoiceInput(language.code, heard, setNote, handsFree ? { pauseMs: pauseFor(baseRate), onNobody: paused } : null, true);
  const { start: listen, cancel: stopListening } = voice;
  const canListen = handsFree && !typing && !hintsOpen && !coaching;
  const openCoach = async () => {
    if (busy || voice.state === 'transcribing') return;
    stopSpeaking();
    await stopListening();
    session.revealMeaning();
    setCoaching(true);
  };
  const closeCoach = () => {
    setCoaching(false);
    setSpoken([]);
    if (handsFree && !typing) void listen();
  };

  // A line has been heard out: it's the learner's turn.
  const lastCue = useRef(listenCue);
  useEffect(() => {
    if (listenCue === lastCue.current) return;
    lastCue.current = listenCue;
    if (canListen) listen();
    // Only a new cue opens the microphone; closing hints or the keyboard does it explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenCue]);

  useEffect(() => {
    scroll.current?.scrollToEnd({ animated: true });
  }, [messages.length, busy]);

  const onMic = async () => {
    tap();
    clearError();
    setNote(null);
    if (voice.state === 'idle') return listen();
    const text = voice.state === 'recording' ? await voice.finish() : null;
    if (text !== null) heard(text, voice.lastUri.current ?? undefined);
  };

  const replay = async (text: string, choice?: Speed) => {
    stopSpeaking();
    await stopListening();
    if (choice) set({ speed: choice });
    speak(text, undefined, rates[choice ?? speed]);
  };

  const replayMine = async (uri: string) => {
    await stopListening();
    playMine(uri);
  };

  const type = () => {
    stopSpeaking();
    stopListening();
    setTyping(true);
  };

  const useMic = () => {
    setTyping(false);
    if (!busy) void onMic();
  };

  const sendDraft = async () => {
    const text = draft;
    setDraft('');
    if (!(await send(text))) setDraft(text);
  };

  const openHints = () => {
    stopSpeaking();
    stopListening(); // the hints are read aloud
    setHintsOpen(true);
    askForHints();
  };

  const closeHints = () => {
    stopSpeaking();
    setHintsOpen(false);
    if (handsFree && !typing) listen();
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
          <Bubble key={m.id} message={m} immersion={immersion} onMeaning={session.revealMeaning} speed={speed} onSpeed={choice => replay(m.text, choice)} onReplay={() => replay(m.text)} onReplayMine={m.audioUri ? () => replayMine(m.audioUri!) : undefined} />
        ))}
        {busy && <ActivityIndicator color={color.muted} style={styles.thinking} />}
      </ScrollView>

      {coaching && <WordCoach language={language.code} country={country.id} locale={country.locale}
        words={words} suggested={suggested} close={closeCoach} />}
      <View style={styles.dock}>
        <Pressable accessibilityRole="button" disabled={busy || voice.state === 'transcribing'} onPress={openCoach}
          style={{ paddingVertical: space.sm, alignItems: 'center' }}>
          <Text style={styles.action}>{suggested ? 'Pip · Did you mean “' + suggested + '”? Practice it' : 'Word coach · Practice pronunciation'}</Text>
        </Pressable>
        {tip && !error && !note && (
          <View style={styles.tip} accessibilityRole="alert">
            <Text style={styles.tipText}>{tip.text}</Text>
            <Pressable accessibilityRole="button" onPress={() => (tap(), markSeen(tip.id))} hitSlop={10}>
              <Text style={styles.tipAction}>Got it</Text>
            </Pressable>
          </View>
        )}
        {(error || note) && <Notice text={error ?? note!} action={error && needsUpgrade ? { title: 'See plans', onPress: () => router.push('/upgrade') } : undefined} />}
        {typing ? (
          <View style={styles.typeRow}>
            <IconButton icon="🎙️" label="Use the microphone" onPress={useMic} />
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
            <IconButton icon="⌨️" label="Type instead" onPress={type} style={styles.side} />
          </View>
        )}
        {!typing && (
          <Muted style={styles.micLabel}>
            {voice.state === 'starting' ? 'Starting microphone…' : voice.state === 'recording' ? (handsFree ? 'Listening… just talk' : 'Listening… tap when you finish') : busy || voice.state === 'transcribing' ? 'One moment…' : 'Tap and speak'}
          </Muted>
        )}
      </View>

      <Modal visible={hintsOpen} transparent animationType="slide" onRequestClose={closeHints}>
        <Pressable style={styles.backdrop} onPress={closeHints} accessibilityLabel="Close hints" />
        <View style={styles.sheet}>
          <H2>You could say…</H2>
          {hints.length === 0 ? (
            <ActivityIndicator color={color.brand} style={{ padding: space.xl }} />
          ) : (
            hints.map((h) => <PhraseRow key={h.text} phrase={h} locale={country.locale} rate={level.speech_rate} hideMeaning={immersion} />)
          )}
          <Muted style={{ marginTop: space.md }}>Listen, close this, then say it yourself.</Muted>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function Bubble({ message, immersion, onMeaning, speed, onSpeed, onReplay, onReplayMine }: { speed: Speed; onSpeed: (choice: Speed) => void; onMeaning: () => void; message: Message; immersion: boolean; onReplay: () => void; onReplayMine?: () => void }) {
  const [choosing, setChoosing] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  if (message.role === 'user') {
    return (
      <View style={styles.mineWrap}>
        <View style={[styles.bubble, styles.mine]}>
          <Text style={[styles.bubbleText, { color: '#fff' }]}>{message.text}</Text>
          {onReplayMine && (
            <Pressable onPress={onReplayMine} hitSlop={10} style={styles.mineAction} accessibilityRole="button" accessibilityLabel="Play my voice">
              <Text style={styles.mineActionText}>▶ My voice</Text>
            </Pressable>
          )}
        </View>
        {message.correction && (
          <View style={styles.correction}>
            <Text style={styles.correctionText}>💬 {message.correction}</Text>
          </View>
        )}
      </View>
    );
  }
  const toggleMeaning = () => {
    if (!showMeaning) onMeaning();
    setShowMeaning(!showMeaning);
  };
  return (
    <View style={[styles.bubble, styles.theirs]}>
      <Pressable onPress={toggleMeaning} disabled={!message.translation}
        accessibilityHint={immersion ? 'Tap to show or hide a simpler way to say it' : 'Tap to show or hide the English meaning'}>
        <Text style={styles.bubbleText}>{message.text}</Text>
        {message.romanization ? <Text style={styles.roman}>{message.romanization}</Text> : null}
        {showMeaning && <Text style={styles.meaning}>{message.translation}</Text>}
      </Pressable>
      {message.pictures?.length ? <Pictures pictures={message.pictures} /> : null}
      <View style={styles.bubbleActions}>
        <Pressable onPress={onReplay} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hear native voice">
          <Text style={styles.action}>Replay</Text>
        </Pressable>
        <Pressable onPress={() => setChoosing(!choosing)} hitSlop={6} accessibilityRole="button"
          accessibilityLabel={'Speaking speed, ' + speed} accessibilityState={{ expanded: choosing }}>
          <Text style={styles.action}>{speed} {choosing ? '▴' : '▾'}</Text>
        </Pressable>
        {message.translation ? <Text accessibilityRole="button" onPress={toggleMeaning} style={styles.action}>{showMeaning ? 'Hide' : immersion ? 'Say it simpler' : 'Tap for meaning'}</Text> : null}
      </View>
      {choosing && (
        <View>
          <Muted>Replay and set speaking speed</Muted>
          <View style={styles.speedOptions}>
            {speeds.map(choice => (
              <Chip key={choice} title={choice} selected={choice === speed}
                onPress={() => { setChoosing(false); onSpeed(choice); }} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** Photos of things the line mentions, labelled in the language being learned. */
function Pictures({ pictures }: { pictures: Picture[] }) {
  const credited = pictures.find((p) => p.photo)?.photo;
  return (
    <View style={styles.pictures}>
      <View style={styles.pictureRow}>
        {pictures.map((p) => (
          <PictureCard key={p.word} picture={p} />
        ))}
      </View>
      {credited && (
        <Pressable onPress={() => Linking.openURL(credited.page).catch(() => {})} hitSlop={8} accessibilityRole="link">
          <Text style={styles.credit}>Photos from Pexels</Text>
        </Pressable>
      )}
    </View>
  );
}

function PictureCard({ picture }: { picture: Picture }) {
  const [failed, setFailed] = useState(false);
  const photo = failed ? undefined : picture.photo;
  return (
    <View style={styles.picture} accessible accessibilityLabel={picture.word}>
      {photo ? (
        <Image source={{ uri: photo.url }} style={styles.photo} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <View style={[styles.photo, styles.emojiBox]}>
          <Text style={styles.emoji}>{picture.emoji || '🖼️'}</Text>
        </View>
      )}
      <Text style={styles.pictureWord} numberOfLines={1}>
        {picture.word}
      </Text>
    </View>
  );
}

function Mic({ state, onPress }: { state: 'idle' | 'starting' | 'recording' | 'transcribing'; onPress: () => void }) {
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
        disabled={state === 'transcribing' || state === 'starting'}
        onPress={onPress}
        style={({ pressed }) => [styles.mic, state === 'recording' && styles.micOn, pressed && { transform: [{ scale: 0.95 }] }]}>
        {state === 'transcribing' || state === 'starting' ? <ActivityIndicator color="#fff" /> : <Text style={styles.micIcon}>{state === 'recording' ? '■' : '🎙️'}</Text>}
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
  mineAction: { marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.22)' },
  mineActionText: { fontSize: 12.5, fontWeight: '800', color: '#fff' },
  bubbleText: { fontSize: 18, lineHeight: 25, color: color.ink, fontWeight: '600' },
  roman: { fontSize: 14, fontStyle: 'italic', color: color.muted, marginTop: 4 },
  meaning: { fontSize: 15, color: color.muted, marginTop: 6 },
  speedOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  bubbleActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, marginTop: space.sm },
  action: { fontSize: 13, fontWeight: '700', color: color.muted },
  pictures: { marginTop: space.sm, gap: space.xs },
  pictureRow: { flexDirection: 'row', gap: space.sm },
  picture: { width: 112, borderRadius: radius.md, backgroundColor: color.bg, overflow: 'hidden' },
  photo: { width: 112, height: 96 },
  emojiBox: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandSoft },
  emoji: { fontSize: 44 },
  pictureWord: { fontSize: 14, fontWeight: '800', color: color.ink, textAlign: 'center', paddingVertical: 6, paddingHorizontal: 6 },
  credit: { fontSize: 11, color: color.muted, textDecorationLine: 'underline' },
  correction: { backgroundColor: color.warnSoft, borderRadius: radius.md, padding: 10 },
  correctionText: { fontSize: 14, lineHeight: 19, color: color.warn },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: color.brandSoft, borderWidth: 1, borderColor: color.brand },
  tipText: { flex: 1, fontSize: 15, lineHeight: 20, color: color.ink },
  tipAction: { fontSize: 15, fontWeight: '800', color: color.brand },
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
