/** The web build has no store: plans are sold in the phone app only. See purchases.ts. */
import type { Offer } from './purchases';

export type { Offer, OfferId } from './purchases';

export const storeAvailable = false;
const unavailable = () => Promise.reject(new Error('Plans are sold in the phone app.'));
export const loadOffers = (): Promise<Offer[]> => unavailable();
export const buy = (_offer: Offer): Promise<boolean> => unavailable();
export const restore = (): Promise<void> => unavailable();
