import { usePathname } from 'expo-router';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { useAchievements } from '@/lib/achievements';
import { BADGES } from '@/lib/badges';
import { RANKS } from '@/lib/progress';
import { useStore } from '@/lib/store';

import { Body, Button, H1, Muted } from './kit';
import { color, radius, space } from './theme';

type Win = { emoji: string; name: string; detail: string };

function winFor(id: string): Win | null {
  if (id.startsWith('rank:')) {
    const rank = RANKS.find((r) => `rank:${r.name}` === id);
    return rank ? { emoji: rank.emoji, name: `You're now ${/^[AEIOU]/.test(rank.name) ? 'an' : 'a'} ${rank.name}`, detail: rank.perk || 'A new rank.' } : null;
  }
  const badge = BADGES.find((b) => b.id === id);
  return badge ? { emoji: badge.emoji, name: badge.name, detail: badge.how } : null;
}

/**
 * Celebrates new badges and ranks, once each. It also keeps the badges up to date, so it lives
 * with the tabs. It waits while a conversation is open: a pop-up there would cut the learner off.
 */
export function Cheer() {
  useAchievements();
  const { state, set } = useStore();
  const pathname = usePathname();
  const wins = (state.cheer ?? []).map(winFor).filter((w): w is Win => !!w);
  if (!wins.length || pathname.startsWith('/scene')) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => set({ cheer: [] })}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.emoji}>{wins.length === 1 ? wins[0].emoji : '🎉'}</Text>
          <H1 style={styles.center}>{wins.length === 1 ? wins[0].name : `${wins.length} new achievements`}</H1>
          {wins.length === 1 ? (
            <Muted style={styles.center}>{wins[0].detail}</Muted>
          ) : (
            wins.map((w) => (
              <Body key={w.name} style={styles.center}>
                {w.emoji} {w.name}
              </Body>
            ))
          )}
          <Button title="Nice!" onPress={() => set({ cheer: [] })} style={styles.button} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31, 27, 22, 0.55)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: { width: '100%', maxWidth: 380, backgroundColor: color.card, borderRadius: radius.lg, padding: space.xl, gap: space.sm, alignItems: 'center' },
  emoji: { fontSize: 64 },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: space.md },
});
