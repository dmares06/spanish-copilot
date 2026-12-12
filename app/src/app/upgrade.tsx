import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { openPrivacy, openTerms } from '@/lib/app';
import { buy, loadOffers, restore, storeAvailable, type Offer, type OfferId } from '@/lib/purchases';
import { Body, Button, Card, H1, H2, IconButton, Label, Links, Muted, Notice, Screen, tap } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const BENEFITS = [
  ['💬', 'Practice all day', 'Not just one conversation a day.'],
  ['🎙️', 'Natural voices', 'About 60 lifelike conversations a month.'],
  ['✈️', 'Ready for the trip', 'Every scene, plus your own situations.'],
];

const PLAN: Record<Exclude<OfferId, 'topup'>, { title: string; period: string; note: string }> = {
  annual: { title: 'Annual', period: 'per year', note: 'Cancel any time' },
  monthly: { title: 'Monthly', period: 'per month', note: 'Cancel any time' },
  trip: { title: 'Trip pass', period: 'once', note: '30 days, no renewal' },
};
const ORDER = ['annual', 'monthly', 'trip'] as const;

const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
};
const dateText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** Plans and prices. Opens when the free plan runs out, or from Settings. */
export default function Upgrade() {
  const { account, sync } = useAccount();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [selected, setSelected] = useState<OfferId>('annual');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!storeAvailable) return;
    loadOffers()
      .then((list) => {
        setOffers(list);
        const first = ORDER.find((id) => list.some((o) => o.id === id));
        if (first) setSelected(first);
      })
      .catch(() => setNote("Couldn't load plans. Check your connection and try again."));
  }, []);

  /** Runs a store action, then asks the server what the learner now has. */
  const run = async (kind: 'buy' | 'restore', action: () => Promise<boolean>, done: (pro: boolean) => string | null) => {
    setBusy(kind);
    setNote(null);
    try {
      if (await action()) setNote(done((await sync()).pro));
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const purchase = (offer: Offer) =>
    run('buy', () => buy(offer), (pro) => (offer.id === 'topup' ? 'Added. Enjoy the extra conversations.' : pro ? null : "Paid, but it hasn't shown up yet. Tap Restore purchases in a moment."));
  const restorePurchases = () =>
    run('restore', () => restore().then(() => true), (pro) => (pro ? 'Welcome back. Your plan is restored.' : 'No active plan was found for this Apple account.'));

  const plans = ORDER.flatMap((id) => offers?.find((o) => o.id === id) ?? []);
  const topup = offers?.find((o) => o.id === 'topup');
  const choice = plans.find((o) => o.id === selected);
  const monthly = plans.find((o) => o.id === 'monthly');
  const annual = plans.find((o) => o.id === 'annual');
  const saving = monthly && annual ? Math.round((1 - annual.amount / (monthly.amount * 12)) * 100) : 0;

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="✕" label="Close" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {account?.pro ? (
          <>
            <Text style={styles.hero}>🎉</Text>
            <H1 style={styles.centered}>You're on the full plan</H1>
            {account.pro_until && <Muted style={styles.centered}>Your plan runs to {dateText(account.pro_until)}. A subscription renews on that day.</Muted>}
            <Card style={styles.card}>
              <Label>Natural voice</Label>
              <Body style={styles.bold}>About {Math.ceil(account.voice_left / 10)} conversations left</Body>
              <Muted>Your allowance refills each month. When it runs out, your phone's voice takes over, or you can add more.</Muted>
              {topup && <Button title={`Add 30 conversations · ${topup.price}`} kind="secondary" loading={busy === 'buy'} disabled={!!busy} onPress={() => purchase(topup)} />}
            </Card>
          </>
        ) : (
          <>
            <H1>Get ready for the real conversation</H1>
            <View style={styles.benefits}>
              {BENEFITS.map(([emoji, title, detail]) => (
                <View key={title} style={styles.benefit}>
                  <Text style={styles.benefitEmoji}>{emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Body style={styles.bold}>{title}</Body>
                    <Muted>{detail}</Muted>
                  </View>
                </View>
              ))}
            </View>

            {!storeAvailable && <Notice text="Plans are sold in the iPhone app." />}
            {storeAvailable && !offers && !note && <ActivityIndicator color={color.brand} style={{ marginVertical: space.xl }} />}

            {plans.map((offer) => {
              const plan = PLAN[offer.id as keyof typeof PLAN];
              const on = offer.id === selected;
              return (
                <Pressable
                  key={offer.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${plan.title}, ${offer.price} ${plan.period}. ${plan.note}.`}
                  onPress={() => (tap(), setSelected(offer.id))}
                  style={[styles.plan, on && styles.planOn]}>
                  <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.dot} />}</View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <H2>{plan.title}</H2>
                      {offer.id === 'annual' && saving > 0 && <Text style={styles.badge}>Save {saving}%</Text>}
                    </View>
                    <Muted numberOfLines={1}>{offer.id === 'annual' ? `${money(offer.amount / 12, offer.currency)} a month` : plan.note}</Muted>
                  </View>
                  <View style={styles.price}>
                    <Text style={styles.amount}>{offer.price}</Text>
                    <Muted>{plan.period}</Muted>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}

        {note && <Notice text={note} />}
      </ScrollView>

      <View style={styles.footer}>
        {!account?.pro && choice && (
          <>
            <Button title={selected === 'trip' ? `Get the trip pass · ${choice.price}` : `Subscribe · ${choice.price} ${PLAN[selected as keyof typeof PLAN].period}`} loading={busy === 'buy'} disabled={!!busy} onPress={() => purchase(choice)} />
            <Muted style={styles.small}>
              {selected === 'trip'
                ? 'A one-time payment charged to your Apple account. It does not renew.'
                : 'Charged to your Apple account. Renews automatically at the same price until you cancel, which you can do any time in your Apple account settings, at least 24 hours before the period ends.'}
            </Muted>
          </>
        )}
        <Links
          items={[
            ...(storeAvailable ? [{ title: busy === 'restore' ? 'Restoring…' : 'Restore purchases', onPress: () => void (busy || restorePurchases()) }] : []),
            { title: 'Terms', onPress: openTerms },
            { title: 'Privacy', onPress: openPrivacy },
          ]}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.md },
  hero: { fontSize: 56, textAlign: 'center' },
  centered: { textAlign: 'center' },
  bold: { fontWeight: '800' },
  card: { gap: space.sm, marginTop: space.md },
  benefits: { gap: space.sm, marginVertical: space.sm },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  benefitEmoji: { fontSize: 28, width: 40, textAlign: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: color.card, borderWidth: 2, borderColor: color.line },
  planOn: { borderColor: color.brand, backgroundColor: color.brandSoft },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.line, alignItems: 'center', justifyContent: 'center', backgroundColor: color.card },
  radioOn: { borderColor: color.brand },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: color.brand },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  badge: { fontSize: 12, fontWeight: '800', color: '#fff', backgroundColor: color.good, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  price: { alignItems: 'flex-end' },
  amount: { fontSize: 19, fontWeight: '800', color: color.ink },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg, gap: space.md, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg },
  small: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
