import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { rates, speeds } from '@/lib/speed';
import { api } from '@/lib/api';
import { recognized, wordsOf } from '@/lib/pronunciation';
import { useSpeaker } from '@/lib/speaker';
import { stopSpeaking, useVoiceInput } from '@/lib/voice';
import { Body, Button, Chip, H1, H2, Muted, Notice, Screen } from '@/ui/kit';
import { Pip } from '@/ui/Pip';
import { color, space } from '@/ui/theme';

type Props = { words: string[]; suggested?: string; language: string; country: string; locale: string; close: () => void };

export function WordCoach({ words, suggested, language, country, locale, close }: Props) {
  const [word, select] = useState(suggested ?? '');
  const [custom, change] = useState('');
  const [tip, setTip] = useState('');
  const [note, report] = useState('');
  const [heard, setHeard] = useState('');
  const [misses, count] = useState(0);
  const speak = useSpeaker();
  const alive = useRef(true);
  const success = !!heard && recognized(word, heard);
  const check = (text: string) => {
    if (!alive.current) return;
    if (!text.trim()) return report('I couldn’t hear that. Try once more.');
    setHeard(text);
    if (recognized(word, text)) {
      speak('Nice work! I heard that clearly.', { english: true });
    } else {
      count(n => n + 1);
      speak('Let’s break it down. ' + (tip || 'Listen slowly, then try again.'), {
        english: true, rate: 0.9, onDone: () => { if (alive.current) speak(word, { rate: rates.Slow }); },
      });
    }
  };
  const voice = useVoiceInput(language, check, report);
  const locked = voice.state !== 'idle';
  useEffect(() => {
    alive.current = true;
    return () => { if (alive.current) stopSpeaking(); alive.current = false; };
  }, []);
  useEffect(() => {
    if (!word) return;
    let active = true;
    api.pronunciation(word, language, country).then(r => { if (active) setTip(r.tip); })
      .catch(() => { if (active) setTip('Listen slowly and echo the rhythm. Then try at normal speed.'); });
    return () => { active = false; };
  }, [word, language, country]);
  const choose = (value: string) => {
    if (locked || value === word) return;
    stopSpeaking();
    select(value);
    setTip('');
    report('');
    count(0);
    setHeard('');
    if (value) speak(value, { rate: rates.Slow });
  };
  const record = async () => {
    report('');
    if (voice.state === 'idle') {
      setHeard('');
      await voice.start();
    } else if (voice.state === 'recording') {
      const result = await voice.finish();
      if (result !== null) check(result);
    }
  };
  const leave = async () => {
    alive.current = false;
    stopSpeaking();
    await voice.cancel();
    close();
  };
  return <Modal visible animationType="slide" onRequestClose={leave}>
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <H1>Word coach</H1>
        {!word ? <>
          <Pip message="Pick a word, listen to it slowly, then try it yourself. Your conversation is paused." />
          <Muted>Selected words go to the AI coach for a tip. Leave personal details out.</Muted>
          <View style={styles.wrap}>
            {words.map(w => <Chip key={w} title={w} onPress={() => choose(w)} />)}
          </View>
          <TextInput style={styles.input} placeholder="Or type one word" maxLength={60} value={custom} onChangeText={change} autoCorrect={false} />
          <Button title="Practice this word" disabled={!custom.trim() || wordsOf(custom.trim())[0] !== custom.trim()} onPress={() => choose(custom.trim())} />
        </> : <>
          <H2>{word}</H2>
          <Pip happy={success} message={success ? 'I heard it! Try using it in your next reply.'
            : misses > 0 ? 'I heard something different. Listen to the rhythm, then try again.'
            : 'Let’s say this one together.'} />
          <Body>{tip || 'Getting a sound tip…'}</Body>
          <View style={styles.wrap}>
            {speeds.map(speed => (
              <Chip key={speed} title={speed} onPress={() => !locked && speak(word, { rate: rates[speed] })} />
            ))}
            {tip && <Chip title="Hear tip" onPress={() => !locked && speak(tip, { english: true, rate: 0.9 })} />}
          </View>
          {!!heard && <Body>Heard “{heard}”</Body>}
          {!!note && <Notice text={note} />}
          <Button loading={voice.state === 'transcribing' || voice.state === 'starting'} title={voice.state === 'recording' ? 'Stop and check' : heard ? 'Try again' : 'Say it now'} onPress={record} />
          <Muted>This checks what speech recognition picked up. It can miss a good pronunciation.</Muted>
          <Button disabled={locked} title="Choose another word" kind="ghost" onPress={() => choose('')} />
        </>}
      </ScrollView>
      <View style={{padding:space.md}}><Button title="Return to conversation" kind="secondary" onPress={leave} /></View>
    </Screen>
  </Modal>;
}
const styles = StyleSheet.create({
  page: { padding: space.xl, gap: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { padding: space.md, borderWidth: 1, borderColor: color.line, borderRadius: 12, backgroundColor: color.card, fontSize: 17 },
});
