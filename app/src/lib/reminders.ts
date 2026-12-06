/** One gentle daily reminder to practice, scheduled on the device (no push server involved). */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Turns the reminder on at the given hour (0-23), or off with null. Returns false if permission was refused. */
export async function setDailyReminder(hour: number | null): Promise<boolean> {
  if (Platform.OS === 'web') return hour === null;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (hour === null) return true;

  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: { title: 'Two minutes of real conversation?', body: 'Your scene of the day is waiting. Keep your streak alive.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
  });
  return true;
}
