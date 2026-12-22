import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import RevenueCatUI from 'react-native-purchases-ui';

import { useAccount } from '@/lib/account';
import { openPrivacy, openSubscriptions, openTerms } from '@/lib/app';
import { track } from '@/lib/analytics';
import { activeSubscription, buy, connect, hasPlan, loadOffers, restore, storeAvailable, type Offer, type OfferId } from '@/lib/purchases';
import { Body, Button, Card, H1, H2, IconButton, Label, Links, Muted, Notice, Screen, tap } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const BENEFITS = [
  ['✈️', 'Practice several scenes a day', 'Check in, find a taxi and order dinner in one sitting.'],
  ['💬', 'Rehearse your own plans', 'Try a specific request, like changing a hotel reservation.'],
  ['🎙️', 'More listening practice', '400 natural-voice replies a month in supported languages. Your phone’s voice takes over after that.'],
];

const PLAN: Record<Exclude<OfferId, 'topup'>, { title: string; period: string; note: string }> = {
  annual: { title: 'Annual', period: 'per year', note: 'Cancel any time' },
  monthly: { title: 'Monthly', period: 'per month', note: 'Cancel any time' },
  trip: { title: 'Trip pass', period: 'once', note: '30 days, no renewal' },
};
const ORDER = ['trip', 'monthly', 'annual'] as const;

const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
};
/** Leaves the plans screen: back to where the learner came from, or home when it was opened first (a link, a reload). */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

const dateText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** Plans and prices. Opens when the free plan runs out, or from Settings. */
export default function Upgrade() {
  const { account, sync } = useAccount();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [selected, setSelected] = useState<OfferId>('trip');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [current, setCurrent] = useState<OfferId | 'none' | null>(null); // the paid plan in use; null until known
  const [ownScreen, setOwnScreen] = useState(false); // the app's own plans screen, if the RevenueCat paywall can't load

  const canBuy = storeAvailable && !!account?.payments;
  // Counted once per visit, with what the free plan had left when it opened.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current || !account) return;
    viewed.current = true;
    track('paywall_viewed', { scenes_left: account.scenes_left });
  }, [account]);
  useEffect(() => {
    if (!canBuy) return;
    loadOffers()
      .then((list) => {
        setOffers(list);
        const first = ORDER.find((id) => list.some((o) => o.id === id));
        if (first) setSelected(first);
      })
      .catch(() => setNote("Couldn't load plans. Check your connection and try again."));
  }, [canBuy]);
  // On the full plan: which one, so the screen can offer the others. No subscription means a trip pass.
  const pro = !!account?.pro;
  useEffect(() => {
    if (!canBuy || !pro || !offers) return;
    activeSubscription()
      .then((product) => setCurrent(product ? (offers.find((o) => o.product === product)?.id ?? 'none') : 'trip'))
      .catch(() => setCurrent(null));
  }, [canBuy, pro, offers]);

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
    run('buy', () => buy(offer), (pro) => {
      track('purchase_completed', { plan: offer.id });
      if (offer.id === 'topup') return 'Natural-voice replies added.';
      if (!pro) return "Paid, but it hasn't shown up yet. Tap Restore purchases in a moment.";
      setCurrent(offer.id);
      return null;
    });
  const restorePurchases = () =>
    run('restore', () => restore().then(() => true), (pro) => (track('purchase_restored', { pro }), pro ? 'Welcome back. Your plan is restored.' : 'No active plan was found for this Apple account.'));

  const plans = ORDER.flatMap((id) => offers?.find((o) => o.id === id) ?? []);
  const topup = offers?.find((o) => o.id === 'topup');
  const choice = plans.find((o) => o.id === selected);
  const monthly = plans.find((o) => o.id === 'monthly');
  const annual = plans.find((o) => o.id === 'annual');
  const saving = monthly && annual ? Math.round((1 - annual.amount / (monthly.amount * 12)) * 100) : 0;
  // The subscriptions a paid learner can move to: the other one, or both after a trip pass.
  const switches = current === 'trip' ? [annual, monthly].flatMap((o) => o ?? []) : current === 'monthly' ? (annual ? [annual] : []) : current === 'annual' ? (monthly ? [monthly] : []) : [];

  // On a phone, free learners get the paywall designed in the RevenueCat dashboard.
  if (canBuy && account && !account.pro && Platform.OS !== 'web' && !ownScreen) {
    return <StorePaywall onUnavailable={() => setOwnScreen(true)} />;
  }

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="✕" label="Close" onPress={leave} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {account?.pro ? (
          <>
            <Text style={styles.hero}>🎉</Text>
            <H1 style={styles.centered}>You're on the full plan</H1>
            {account.pro_until && <Muted style={styles.centered}>Full access through {dateText(account.pro_until)}.</Muted>}
            <Card style={styles.card}>
              <Label>Natural voice</Label>
              <Body style={styles.bold}>{account.voice_left} natural-voice replies left</Body>
              <Muted>Your allowance refills each month. When it runs out, your phone's voice takes over, or you can add more.</Muted>
              {canBuy && topup && <Button title={`Add 300 replies · ${topup.price}`} kind="secondary" loading={busy === 'buy'} disabled={!!busy} onPress={() => purchase(topup)} />}
            </Card>
            {canBuy && switches.length > 0 && (
              <Card style={[styles.card, styles.switchCard]}>
                <Label>{current === 'trip' ? 'Keep practicing after your trip' : 'Change your plan'}</Label>
                <Body style={styles.bold}>
                  {current === 'trip' ? 'Your trip pass ends on its own. Subscribe to keep the full plan.' : `You're on the ${PLAN[current as 'monthly' | 'annual'].title.toLowerCase()} plan.`}
                </Body>
                {switches.map((offer) => (
                  <Button
                    key={offer.id}
                    title={`${offer.id === 'annual' ? 'Annual' : 'Monthly'} · ${offer.price} ${PLAN[offer.id as 'monthly' | 'annual'].period}${offer.id === 'annual' && saving > 0 ? ` · save ${saving}%` : ''}`}
                    kind={offer.id === 'annual' ? 'primary' : 'secondary'}
                    loading={busy === 'buy'}
                    disabled={!!busy}
                    onPress={() => purchase(offer)}
                  />
                ))}
                <Muted>
                  {current === 'trip'
                    ? 'Renews automatically until you cancel in your Apple account settings.'
                    : 'Apple handles the switch, so you never pay twice for the same days. Cancel or change any time in your Apple account settings.'}
                </Muted>
              </Card>
            )}
            {canBuy && Platform.OS === 'ios' && current !== 'trip' && <Button title="Manage in Apple settings" kind="ghost" onPress={openSubscriptions} />}
          </>
        ) : (
          <>
            <H1>Practice before takeoff</H1>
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

            {!storeAvailable && <Notice text="Purchases are unavailable in this version." />}
            {canBuy && offers && !plans.length && <Notice text="No plans are available right now." />}
            {canBuy && !offers && !note && <ActivityIndicator color={color.brand} style={{ marginVertical: space.xl }} />}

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
        {canBuy && !account?.pro && choice && (
          <>
            <Button title={selected === 'trip' ? `Get the trip pass · ${choice.price}` : `Subscribe · ${choice.price} ${PLAN[selected as keyof typeof PLAN].period}`} loading={busy === 'buy'} disabled={!!busy} onPress={() => purchase(choice)} />
            <Muted style={styles.small}>
              {selected === 'trip'
                ? '30 days from purchase. Pay once with your Apple account. No automatic renewal.'
                : 'Charged to your Apple account. Renews automatically at the same price until you cancel, which you can do any time in your Apple account settings, at least 24 hours before the period ends.'}
            </Muted>
          </>
        )}
        <Links
          items={[
            ...(canBuy ? [{ title: busy === 'restore' ? 'Restoring…' : 'Restore purchases', onPress: () => void (busy || restorePurchases()) }] : []),
            { title: 'Terms', onPress: openTerms },
            { title: 'Privacy', onPress: openPrivacy },
          ]}
        />
      </View>
    </Screen>
  );
}

/**
 * RevenueCat's paywall for the current offering, as designed in the RevenueCat dashboard. It handles
 * the purchase and restore itself; afterwards the server is asked what the learner now has.
 */
function StorePaywall({ onUnavailable }: { onUnavailable: () => void }) {
  const { sync } = useAccount();
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    connect().then(() => setReady(true)).catch(onUnavailable);
  }, [onUnavailable]);

  /** After a purchase or restore: the server decides what is unlocked. */
  const settle = async (bought: boolean) => {
    setNote(null);
    try {
      const fresh = await sync();
      if (fresh.pro) return leave();
      setNote(bought ? "Paid, but it hasn't shown up yet. Close this and tap Restore purchases in a moment." : 'No active plan was found for this Apple account.');
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  if (!ready) return <Screen style={styles.center}><ActivityIndicator color={color.brand} /></Screen>;
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {!!note && <View style={styles.paywallNote}><Notice text={note} /></View>}
      <RevenueCatUI.Paywall
        style={{ flex: 1 }}
        options={{ displayCloseButton: true }}
        onPurchaseCompleted={({ storeTransaction }) => {
          track('purchase_completed', { plan: storeTransaction.productIdentifier });
          void settle(true);
        }}
        onRestoreCompleted={({ customerInfo }) => {
          track('purchase_restored', { pro: hasPlan(customerInfo) });
          void settle(false);
        }}
        onPurchaseError={() => setNote("The purchase didn't go through. You have not been charged.")}
        onRestoreError={() => setNote("Couldn't restore purchases. Check your connection and try again.")}
        onDismiss={leave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  paywallNote: { padding: space.md },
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
  switchCard: { borderWidth: 2, borderColor: color.brand },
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
