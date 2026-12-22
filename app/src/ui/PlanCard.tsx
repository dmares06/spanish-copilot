import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { Body, Card, Label, Muted } from '@/ui/kit';
import { color, space } from '@/ui/theme';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** The learner's plan, outlined in the brand colour so it is easy to find. Opens the plans screen. */
export function PlanCard() {
  const { account } = useAccount();
  if (!account?.payments) return null;
  const left = account.scenes_left;
  return (
    <Card style={styles.card} onPress={() => router.push('/upgrade')} label={account.pro ? 'Your plan: full plan. Manage' : 'Your plan: free. See plans'}>
      <Label>Your plan</Label>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Body style={styles.bold}>{account.pro ? `Full plan${account.pro_until ? ` · to ${day(account.pro_until)}` : ''}` : 'Free plan'}</Body>
          <Muted>
            {account.pro
              ? `${account.voice_left} natural-voice replies left`
              : left === null ? 'Upgrade for more conversations' : `${left} ${left === 1 ? 'conversation' : 'conversations'} left today`}
          </Muted>
        </View>
        <Text style={styles.action}>{account.pro ? 'Manage ›' : 'See plans ›'}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, borderWidth: 2, borderColor: color.brand },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bold: { fontWeight: '800' },
  action: { color: color.brand, fontWeight: '800', fontSize: 16 },
});
