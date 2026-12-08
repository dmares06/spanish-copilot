/**
 * Buying a plan through the App Store (via RevenueCat).
 *
 * The app only starts purchases and shows prices; the server decides what a purchase unlocks
 * (see api/src/billing.ts). After `buy` or `restore`, call `sync()` from useAccount.
 */
import { Platform } from 'react-native';
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import { api } from './api';

const API_KEY = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY });

/** What can be bought. Each id is the identifier of a package in the current RevenueCat offering. */
export type OfferId = 'monthly' | 'annual' | 'trip' | 'topup';
const PACKAGE_ID: Record<OfferId, string> = { monthly: '$rc_monthly', annual: '$rc_annual', trip: 'trip_pass', topup: 'voice_topup' };

export type Offer = { id: OfferId; price: string; amount: number; currency: string; handle: unknown };

/** False where purchases can't be made (the web build, or a build without a store key). */
export const storeAvailable = !!API_KEY;

let configuredFor: string | null = null;

/** Connects to the store as this install's anonymous user, so the server can look up what it bought. */
async function connect(): Promise<void> {
  if (!API_KEY) throw new Error('Purchases are not available in this version of the app.');
  const user = await api.userId();
  if (configuredFor === user) return;
  if (configuredFor) await Purchases.logIn(user);
  else Purchases.configure({ apiKey: API_KEY, appUserID: user });
  configuredFor = user;
}

/** The plans on sale, with prices in the learner's currency. */
export async function loadOffers(): Promise<Offer[]> {
  await connect();
  const packages = (await Purchases.getOfferings()).current?.availablePackages ?? [];
  return (Object.keys(PACKAGE_ID) as OfferId[]).flatMap((id) => {
    const found = packages.find((p) => p.identifier === PACKAGE_ID[id]);
    return found ? [{ id, price: found.product.priceString, amount: found.product.price, currency: found.product.currencyCode, handle: found }] : [];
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
