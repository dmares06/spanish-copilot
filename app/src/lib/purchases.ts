/**
 * Buying a plan through the App Store (via RevenueCat).
 *
 * The app starts purchases, shows prices and RevenueCat's paywall and Customer Center; the server
 * decides what a purchase unlocks (see api/src/billing.ts). After a purchase or restore, call
 * `sync()` from useAccount. `watchCustomerInfo` does that too when RevenueCat reports a change
 * made outside the app, such as a renewal, a cancellation or a refund.
 */
import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';

import { api } from './api';

const API_KEY = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY });

/** What can be bought. Each id is the identifier of a package in the current RevenueCat offering. */
export type OfferId = 'monthly' | 'annual' | 'trip' | 'topup';
const PACKAGE_ID: Record<OfferId, string> = { monthly: '$rc_monthly', annual: '$rc_annual', trip: 'trip_pass', topup: 'voice_topup' };

export type Offer = { id: OfferId; product: string; price: string; amount: number; currency: string; handle: unknown };

/** False where purchases can't be made (the web build, or a build without a store key). */
export const storeAvailable = !!API_KEY;

/** The RevenueCat entitlement that the monthly and annual subscriptions grant (see LAUNCH.md). */
export const ENTITLEMENT = 'pro';

let configuredFor: string | null = null;

/**
 * Connects to the store as this install's anonymous user, so the server can look up what it bought.
 * Every other call here runs it first, so RevenueCat is always configured before it is used.
 */
export async function connect(): Promise<void> {
  if (!API_KEY) throw new Error('Purchases are not available in this version of the app.');
  const user = await api.userId();
  if (configuredFor === user) return;
  if (configuredFor) await Purchases.logIn(user);
  else {
    if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    Purchases.configure({ apiKey: API_KEY, appUserID: user });
  }
  configuredFor = user;
}

/** Whether this customer has the paid plan, as RevenueCat sees it on the device. The server's answer still decides access. */
export const hasPlan = (info: CustomerInfo) => !!info.entitlements.active[ENTITLEMENT];

/** What RevenueCat knows about this customer now: active entitlements, subscriptions, expiry dates. */
export async function customerInfo(): Promise<CustomerInfo> {
  await connect();
  return Purchases.getCustomerInfo();
}

/**
 * Calls `onChange` whenever RevenueCat reports new customer info: a purchase, a renewal, an expiry
 * or a refund, including ones made outside the app. Returns a function that stops watching.
 */
export function watchCustomerInfo(onChange: (info: CustomerInfo) => void): () => void {
  let stopped = false;
  let remove = () => {};
  connect()
    .then(() => {
      if (stopped) return;
      Purchases.addCustomerInfoUpdateListener(onChange);
      remove = () => Purchases.removeCustomerInfoUpdateListener(onChange);
    })
    .catch(() => {}); // no store key, or offline: nothing to watch
  return () => {
    stopped = true;
    remove();
  };
}

/**
 * Which subscription the store says is active: the product id behind the `pro` entitlement, or null
 * (no subscription: the free plan, or a trip pass, which grants the plan without the entitlement).
 */
export async function activeSubscription(): Promise<string | null> {
  const info = await customerInfo();
  return info.entitlements.active[ENTITLEMENT]?.productIdentifier ?? null;
}

/**
 * RevenueCat's Customer Center: the learner sees their plan, restores purchases, cancels, asks for a
 * refund or changes plan, without leaving the app. `onChange` runs after a restore.
 */
export async function presentCustomerCenter(onChange: () => void): Promise<void> {
  await connect();
  await RevenueCatUI.presentCustomerCenter({
    callbacks: {
      onRestoreCompleted: () => onChange(),
      onRefundRequestCompleted: () => onChange(),
    },
  });
}

/** The plans on sale, with prices in the learner's currency. */
export async function loadOffers(): Promise<Offer[]> {
  await connect();
  const packages = (await Purchases.getOfferings()).current?.availablePackages ?? [];
  return (Object.keys(PACKAGE_ID) as OfferId[]).flatMap((id) => {
    const found = packages.find((p) => p.identifier === PACKAGE_ID[id]);
    return found ? [{ id, product: found.product.identifier, price: found.product.priceString, amount: found.product.price, currency: found.product.currencyCode, handle: found }] : [];
  });
}

/** Starts a purchase. Resolves false if the learner backed out. */
export async function buy(offer: Offer): Promise<boolean> {
  await connect();
  try {
    await Purchases.purchasePackage(offer.handle as PurchasesPackage);
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false;
    throw new Error("The purchase didn't go through. You have not been charged.");
  }
}

/** Brings back subscriptions bought earlier with the same Apple account. */
export async function restore(): Promise<void> {
  await connect();
  await Purchases.restorePurchases();
}
