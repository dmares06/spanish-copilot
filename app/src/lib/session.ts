/**
 * The app's anonymous session token. The API issues one per install so usage limits apply
 * per person; it carries no personal data. Kept in the Keychain / Keystore on devices.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'copiloto.session';
const onWeb = Platform.OS === 'web';

export const loadToken = async () => (onWeb ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
export const saveToken = async (token: string) => (onWeb ? localStorage.setItem(KEY, token) : SecureStore.setItemAsync(KEY, token));
export const clearToken = async () => (onWeb ? localStorage.removeItem(KEY) : SecureStore.deleteItemAsync(KEY));
