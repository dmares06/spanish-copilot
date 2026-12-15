import { useState } from 'react';
import { Platform, View } from 'react-native';

import { dayKey, reminderDates } from '@/lib/progress';
import { setDailyReminder } from '@/lib/reminders';
import { useStore } from '@/lib/store';

import { Card, Chip, Label, Muted, Notice } from './kit';
import { space } from './theme';

export function ReminderPicker() {
  const { state, set } = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (Platform.OS === 'web') return null;

  const remind = async (hour: number | null) => {
    if (busy) return;
    setBusy(true);
    setNote('');
    const anchor = dayKey();
    try {
      const ok = await setDailyReminder(hour, anchor);
      if (ok) set({ reminderHour: hour, reminderAnchor: anchor });
      else setNote('Notifications are off. Enable them in your phone settings to use reminders.');
    } catch {
      setNote('Couldn’t update reminders. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const paused = state.reminderHour !== null && state.reminderAnchor &&
    !reminderDates(state.reminderHour, state.streak.last > state.reminderAnchor ? state.streak.last : state.reminderAnchor).length;
  return (
    <Card style={{ gap: space.md }}>
      <Label>Daily reminder</Label>
      <Muted>{paused ? 'Paused. Practice or pick a time to resume.' : 'Starts tomorrow. Reminders pause after five days without practice and resume when you practice again.'}</Muted>
      <View pointerEvents={busy ? 'none' : 'auto'} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip title="Off" selected={state.reminderHour === null} onPress={() => remind(null)} />
        {[8, 12, 18, 20].map(hour => (
          <Chip key={hour} title={(hour % 12 || 12) + (hour < 12 ? ' am' : ' pm')} selected={state.reminderHour === hour} onPress={() => remind(hour)} />
        ))}
      </View>
      {state.reminderHour !== null && <>
        <Muted>Show your next trip goal on the lock screen?</Muted>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip title="Keep private" selected={!state.goalReminders} onPress={() => set({ goalReminders: false })} />
          <Chip title="Show goal" selected={!!state.goalReminders} onPress={() => set({ goalReminders: true })} />
        </View>
      </>}
      {!!note && <Notice text={note} />}
    </Card>
  );
}
