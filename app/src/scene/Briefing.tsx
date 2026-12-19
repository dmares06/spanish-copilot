import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { RANKS, twistOpen } from '@/lib/progress';
import { sceneKey, useStore } from '@/lib/store';
import type { Country, Level, Scenario } from '@/lib/types';
import { Body, Button, Card, H1, H2, Label, Muted } from '@/ui/kit';
import { PhraseRow } from '@/ui/PhraseRow';
import { color, space } from '@/ui/theme';

import type { SceneSession } from './useScene';

type Props = { session: SceneSession; scenario: Scenario | null; title: string; country: Country; level: Level };

/** Before the conversation: where you are, who you'll talk to, what to get done, phrases to lean on. */
export function Briefing({ session, scenario, title, country, level }: Props) {
  const { start, custom, goals, begin } = session;
  const { state } = useStore();
  if (!start) return null;
  const record = scenario ? state.scenes[sceneKey(state.language, scenario.id)] : undefined;
  const canTwist = !!scenario && twistOpen(state.xp, record?.stars ?? 0);
  const originalName = scenario?.character.split(',')[0].trim();
  const intro = scenario && originalName && /^\p{Lu}[\p{L} .'-]*$/u.test(originalName)
    ? scenario.intro.replaceAll(originalName, () => start.name)
    : scenario?.intro ?? custom;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.emoji}>{scenario?.emoji ?? '✨'}</Text>
        <H1>{title}</H1>
        <Muted style={styles.where}>
          {country.flag} {country.name} · {level.name}
        </Muted>
        <Body>{intro}</Body>

        {!!start.phrases.length && (
          <Card style={styles.card}>
            <Label>Try saying this first</Label>
            <PhraseRow phrase={start.phrases[0]} locale={country.locale} rate={level.speech_rate} />
            <Muted>Tap the speaker to listen, then say it out loud.</Muted>
          </Card>
        )}

        <Card style={styles.card}>
          <Label>You'll talk to</Label>
          <Body style={styles.bold}>
            {scenario?.avatar ?? '🙂'} {start.name}
          </Body>
        </Card>

        {goals.length > 0 && (
          <Card style={styles.card}>
            <Label>Your mission</Label>
            {goals.map((goal, i) => (
              <Body key={goal}>
                <Text style={styles.number}>{i + 1}. </Text>
                {goal}
              </Body>
            ))}
          </Card>
        )}

        {record && (record.stars > 0 || record.independent || record.twist) && (
          <Card style={styles.card}>
            <Label>Your mastery</Label>
            <Body>{'★'.repeat(record.stars) + '☆'.repeat(3 - record.stars)}  {record.independent ? '🎯 Solo' : '🎯 Solo: meet every goal with no hints'}</Body>
            <Body>{record.twist ? '🌀 Twist cleared' : canTwist ? '🌀 Twist ready: something will go wrong mid-conversation' : record.stars >= 2 ? `🌀 Twist opens at ${RANKS[1].name} (${RANKS[1].xp} XP)` : '🌀 Twist opens after 2 stars'}</Body>
          </Card>
        )}

        {!!start.local_tips?.length && (
          <Card style={[styles.card, styles.tipsCard]}>
            <Label style={{ color: color.warn }}>Local tips · {country.name}</Label>
            {start.local_tips.map((tip) => (
              <Body key={tip} style={styles.tipText}>
                • {tip}
              </Body>
            ))}
          </Card>
        )}

        {start.phrases.length > 1 && (
          <View>
            <H2 style={{ marginTop: space.md }}>Phrases you might need</H2>
            <Muted>Tap 🔊 to hear one, ☆ to keep it.</Muted>
            {start.phrases.slice(1).map((p) => (
              <PhraseRow key={p.text} phrase={p} locale={country.locale} rate={level.speech_rate} />
            ))}
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Start talking" onPress={() => begin(false)} />
        {canTwist && <Button title="🌀 Start with a twist" kind="ghost" onPress={() => begin(true)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.xl, gap: space.sm },
  emoji: { fontSize: 56 },
  where: { marginBottom: space.sm },
  card: { marginTop: space.md, gap: space.xs },
  tipsCard: { backgroundColor: color.warnSoft, shadowOpacity: 0, elevation: 0 },
  tipText: { fontSize: 15, lineHeight: 22, color: color.ink },
  bold: { fontWeight: '800' },
  number: { fontWeight: '800', color: color.brand },
  footer: { padding: space.lg, gap: space.xs, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg },
});
