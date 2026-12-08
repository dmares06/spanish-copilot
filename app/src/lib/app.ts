/** The app's name and its public web pages, in one place. */
import Constants from 'expo-constants';
import { Linking } from 'react-native';

import { BASE_URL } from './api';

export const APP_NAME = Constants.expoConfig?.name ?? 'This app';
export const APP_VERSION = Constants.expoConfig?.version ?? '';

const open = (url: string) => Linking.openURL(url).catch(() => {});
export const openPrivacy = () => open(`${BASE_URL}/privacy`);
export const openTerms = () => open(`${BASE_URL}/terms`);
export const openSupport = () => open(`${BASE_URL}/support`);
/** Where Apple lets people change or cancel a subscription. */
export const openSubscriptions = () => open('https://apps.apple.com/account/subscriptions');
