/** The web build has no store: plans are sold in the phone app only. See purchases.ts. */
import type { Offer } from './purchases';

export type { Offer, OfferId } from './purchases';

export const storeAvailable = false;
const unavailable = () => Promise.reject(new Error('Plans are sold in the phone app.'));
export const loadOffers = (): Promise<Offer[]> => unavailable();
export const buy = (_offer: Offer): Promise<boolean> => unavailable();
export const restore = (): Promise<void> => unavailable();
export const ENTITLEMENT = 'pro';
export const connect = (): Promise<void> => unavailable();
export const hasPlan = (_info: unknown) => false;
export const customerInfo = () => unavailable();
export const watchCustomerInfo = (_onChange: (info: never) => void) => () => {};
export const presentCustomerCenter = (_onChange: () => void): Promise<void> => unavailable();
export const activeSubscription = (): Promise<string | null> => unavailable();
