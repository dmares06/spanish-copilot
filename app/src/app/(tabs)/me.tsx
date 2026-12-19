import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { factsFor } from '@/lib/achievements';
import { BADGES, weekProgress } from '@/lib/badges';
import { useCatalog } from '@/lib/catalog';
import { rankFor, RANKS, restAvailable, skillTrend, streakMessage } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { daysUntil } from '@/lib/trip';
import { useToday } from '@/ui/DailyPractice';
import { Body, Button, Card, H1, H2, Label, Muted, ProgressBar, Screen } from '@/ui/kit';
import { ReminderPicker } from '@/ui/ReminderPicker';
import { color, radius, space } from '@/ui/theme';

/** Me: what the learner is working on and what they have achieved. Everything here is kept on this device. */
export default function Me() {
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { account } = useAccount();
  const practice = usePractice();
  const today = useToday();

  const { count, message, protectedToday } = streakMessage(state.streak, today);
  const { rank, next, progress } = rankFor(state.xp);
  const facts = factsFor(state, catalog?.scenarios ?? [], today);
  const week = weekProgress(state.log.map((entry) => entry.day), today);
  const trend = skillTrend(state.log);
  const earned = state.badges ?? {};
  const handled = (catalog?.scenarios ?? []).filter((s) => {
    const record = state.scenes[sceneKey(state.language, s.id)];
    return record?.independent || record?.twist;
  });
  const tripDays = state.trip ? daysUntil(state.trip.date) : null;
  const one = (n: number) => (Math.round(n * 10) / 10).toString();
  const stats = [
    { value: facts.conversations, label: 'conversations' },
    { value: facts.solo, label: 'on your own' },
    { value: facts.phrases, label: 'phrases saved' },
    { value: facts.bestStreak, label: 'best streak' },
  ];

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.head}>
          <H1>Me</H1>
          <Button title="⚙️ Settings" kind="secondary" onPress={() => router.push('/settings')} />
        </View>

        {practice && (
          <Card style={styles.card} onPress={() => router.push('/practice')} label="Change language, place or level">
            <Label>Learning</Label>
            <View style={styles.row}>
              <Text style={styles.big}>{practice.country.flag}</Text>
              <View style={{ flex: 1 }}>
                <Body style={styles.bold}>{practice.language.name} in {practice.country.name}</Body>
                <Muted>{practice.level.name}{state.trip ? ` · ${state.trip.destination}${tripDays !== null && tripDays > 0 ? `, ${tripDays} ${tripDays === 1 ? 'day' : 'days'} to go` : ''}` : ''}</Muted>
              </View>
              <Text style={styles.change}>Change ›</Text>
            </View>
          </Card>
        )}

        <Card style={styles.streak}>
          <Text style={styles.flame}>🔥</Text>
          <Text style={styles.count}>{count}</Text>
          <Text style={styles.unit}>{count === 1 ? 'practice day in a row' : 'practice days in a row'}</Text>
          <Text style={styles.streakMessage}>{message}</Text>
          <Text style={styles.rest}>
            {count && (protectedToday || state.streak.restDay) ? 'Rest day used' : count && restAvailable(state.streak) ? '☾ Rest day ready: it covers one missed day' : 'Three days in a row earns a rest day'}
          </Text>
        </Card>

        <Card style={styles.card}>
          <View style={styles.between}>
            <Label>This week</Label>
            <Muted style={styles.bold}>{Math.min(week.done, week.goal)} of {week.goal} conversations</Muted>
          </View>
          <ProgressBar value={Math.min(1, week.done / week.goal)} tone={week.met ? color.good : color.brand} />
          <Muted>{week.met ? 'Weekly goal reached. Anything more is a bonus.' : 'A new week starts every Monday.'}</Muted>
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.big}>{rank.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>{rank.name}</Body>
              <Muted>{next ? `${next.xp - state.xp} XP to ${next.name}` : 'Top rank.'}</Muted>
            </View>
            <Text style={styles.xp}>{state.xp} XP</Text>
          </View>
          <ProgressBar value={progress} />
          {RANKS.filter((r) => r.perk).map((r) => (
            <Muted key={r.name}>{state.xp >= r.xp ? '✓' : '🔒'} {r.name}: {r.perk}</Muted>
          ))}
        </Card>

        <View style={styles.stats}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Muted style={styles.statLabel}>{s.label}</Muted>
            </View>
          ))}
        </View>

        <H2>Badges · {Object.keys(earned).length} of {BADGES.length}</H2>
        <View style={styles.badges}>
          {BADGES.map((b) => {
            const have = !!earned[b.id];
            return (
              <View key={b.id} style={[styles.badge, !have && styles.locked]} accessible accessibilityLabel={`${b.name}, ${have ? 'earned' : 'not earned yet'}. ${b.how}`}>
                <Text style={[styles.badgeEmoji, !have && styles.dim]}>{have ? b.emoji : '🔒'}</Text>
                <Body style={styles.badgeName} numberOfLines={1}>{b.name}</Body>
                <Muted style={styles.badgeHow} numberOfLines={3}>{b.how}</Muted>
              </View>
            );
          })}
        </View>

        <Card style={styles.card}>
          <Label>Your speaking</Label>
          {trend ? <>
            <Body>Hints per conversation: {one(trend.first.hints)} in your first ones, {one(trend.recent.hints)} lately{trend.recent.hints < trend.first.hints ? '. You need less help.' : '.'}</Body>
            <Body>Goals met: {Math.round(trend.first.goals * 100)}% at first, {Math.round(trend.recent.goals * 100)}% lately.</Body>
          </> : <Muted>Finish a few conversations and you'll see how you're improving here.</Muted>}
          <Label style={{ marginTop: space.sm }}>Situations you can handle on your own · {handled.length}</Label>
          {handled.length
            ? handled.slice(0, 12).map((s) => <Body key={s.id}>{s.emoji} {s.title}</Body>)
            : <Muted>Meet every goal of a scene without hints and it shows up here.</Muted>}
          {handled.length > 12 && <Muted>and {handled.length - 12} more</Muted>}
        </Card>

        <ReminderPicker />
        <Button title={state.buddyEnabled ? '🤝 My travel buddy' : '🤝 Practice with a travel buddy'} kind="secondary" onPress={() => router.push('/buddy')} />
        {account?.payments && !account.pro && <Button title="View plans" kind="secondary" onPress={() => router.push('/upgrade')} />}
        <Muted style={styles.note}>Your progress is kept on this phone. There is no account.</Muted>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  big: { fontSize: 30 },
  bold: { fontWeight: '800' },
  change: { fontSize: 14, fontWeight: '800', color: color.brand },
  xp: { fontSize: 16, fontWeight: '800', color: color.brand },
  streak: { backgroundColor: color.ink, alignItems: 'center', gap: space.xs },
  flame: { fontSize: 36 },
  count: { fontSize: 64, fontWeight: '800', color: '#fff', lineHeight: 68 },
  unit: { fontSize: 16, fontWeight: '800', color: '#FFD9CF' },
  streakMessage: { fontSize: 16, lineHeight: 22, color: '#fff', textAlign: 'center', marginTop: space.sm },
  rest: { fontSize: 13, color: '#D9CFC4', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, alignItems: 'center', backgroundColor: color.card, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.xs },
  statValue: { fontSize: 24, fontWeight: '800', color: color.ink },
  statLabel: { fontSize: 12, textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { width: '31.5%', flexGrow: 1, alignItems: 'center', backgroundColor: color.card, borderRadius: radius.md, padding: space.sm, gap: 2 },
  locked: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.line },
  badgeEmoji: { fontSize: 30 },
  dim: { opacity: 0.35 },
  badgeName: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  badgeHow: { fontSize: 11, lineHeight: 14, textAlign: 'center' },
  note: { textAlign: 'center' },
});
