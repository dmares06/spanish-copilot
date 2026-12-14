/** One gentle daily reminder to practice, scheduled on the device (no push server involved). */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { reminderDates } from './progress';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const prefix = 'localspeak-practice-';
let queue = Promise.resolve();

// Serialize edits so a fast change to Off cannot leave a previous request scheduled.
export function schedulePractice(hour: number | null, anchor: string, goal?: string) {
  if (Platform.OS === 'web') return Promise.resolve();
  const task = queue.then(async () => {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of pending) {
      if (request.identifier.startsWith(prefix) || request.content.title === 'Two minutes of real conversation?') {
        await Notifications.cancelScheduledNotificationAsync(request.identifier);
      }
    }
    if (hour === null || !(await Notifications.getPermissionsAsync()).granted) return;
    const dates = reminderDates(hour, anchor);
    const tips = [
      goal ? 'Pip’s next challenge · ' + goal : 'Try one conversation. Listen for the question and answer in your own words.',
      'Replay a line slowly, then try answering at normal speed.',
      'Try a scene you know without peeking at the translation.',
      'Practice asking someone to repeat a question. That counts in real life too.',
      'We’ll pause reminders here. Your progress is saved for whenever you return.',
    ];
    for (const [i, date] of dates.entries()) {
      const index = tips.length - dates.length + i;
      await Notifications.scheduleNotificationAsync({
        identifier: prefix + index,
        content: { title: index === 4 ? 'Taking a break?' : 'Two minutes for your next conversation?', body: tips[index] },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  });
  queue = task.catch(() => {});
  return task;
}

export async function setDailyReminder(hour: number | null, anchor: string): Promise<boolean> {
  if (Platform.OS === 'web') return hour === null;
  if (hour !== null && !(await Notifications.requestPermissionsAsync()).granted) return false;
  await schedulePractice(hour, anchor);
  return true;
}
