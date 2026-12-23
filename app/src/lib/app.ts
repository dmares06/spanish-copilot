/** The app's name and its public web pages, in one place. */
import Constants from 'expo-constants';
import { Linking } from 'react-native';

import { BASE_URL } from './api';

export const APP_NAME = Constants.expoConfig?.name ?? 'This app';
export const APP_VERSION = Constants.expoConfig?.version ?? '';

const open = (url: string) => Linking.openURL(url).catch(() => {});
/** The public site, for links people share. In development it is the server being tested. */
export const SITE_URL = __DEV__ ? BASE_URL : 'https://localspeak.app';

export const openPrivacy = () => open(`${SITE_URL}/privacy`);
export const openTerms = () => open(`${SITE_URL}/terms`);
export const openSupport = () => open(`${SITE_URL}/support`);
/** Where Apple lets people change or cancel a subscription. */
export const openSubscriptions = () => open('https://apps.apple.com/account/subscriptions');
