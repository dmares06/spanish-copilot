/** The learner's plan (free or paid) and what is left of their allowances, as the server reports it. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { api } from './api';
import type { Account } from './types';

type AccountState = {
  account: Account | null; // null until the server has answered
  refresh: () => void; // re-read from the server
  sync: () => Promise<Account>; // ask the store again first (after a purchase or restore)
  setVoiceLeft: (left: number) => void; // the server reports this with every natural-voice reply
};

const AccountContext = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);

  const refresh = useCallback(() => {
    api.account().then(setAccount).catch(() => {}); // offline: keep what we know
  }, []);

  // Allowances reset with the day and the month, so look again whenever the app comes back to the front.
  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo<AccountState>(
    () => ({
      account,
      refresh,
      sync: async () => {
        const fresh = await api.syncAccount();
        setAccount(fresh);
        return fresh;
      },
      setVoiceLeft: (left) => setAccount((a) => a && { ...a, voice_left: left }),
    }),
    [account, refresh],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountState {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount must be used inside AccountProvider');
  return value;
}
