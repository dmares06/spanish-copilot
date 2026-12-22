/**
 * Product analytics (PostHog): which features people use and where they drop off.
 *
 * Only events and their small properties are sent: never what the learner said, recordings,
 * or anything they typed. PostHog identifies an install by a random id it creates itself.
 * With no EXPO_PUBLIC_POSTHOG_KEY set, nothing is sent. The learner can switch it off in Settings.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import PostHog from 'posthog-react-native';

const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

const client = KEY
  ? new PostHog(KEY, {
      host: HOST,
      captureAppLifecycleEvents: true, // installs, opens and backgrounding: the basis of retention charts
      enableSessionReplay: false,
      disableGeoip: true, // no location from the IP address
      customStorage: AsyncStorage,
    })
  : null;

// In development, say loudly that events are going nowhere. Release builds stay quiet and send nothing.
if (!KEY && __DEV__) {
  console.error('EXPO_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once EXPO_PUBLIC_POSTHOG_KEY is configured');
}

type Value = string | number | boolean | null;

/** Every event the app sends, with its properties. Keep this list small and stable: charts depend on the names. */
export type Events = {
  onboarding_completed: { language: string; country: string; level: string; has_trip: boolean };
  scene_started: { scenario_id: string; category: string; difficulty: number; twist: boolean; kind: 'catalog' | 'custom' | 'words' };
  scene_finished: {
    scenario_id: string; category: string; difficulty: number; twist: boolean;
    stars: number; goals_done: number; goal_count: number; hints_used: number; turns: number; independent: boolean; xp: number;
  };
  scene_abandoned: { scenario_id: string; turns: number; goals_done: number };
  scene_unlocked: { scenario_id: string; category: string; difficulty: number };
  rank_up: { rank: string; xp: number };
  free_limit_hit: { first_day: boolean };
  paywall_viewed: { scenes_left: number | null };
  purchase_completed: { plan: string };
  purchase_restored: { pro: boolean };
  phrase_reviewed: { knew_it: boolean };
  trip_set: { days_until: number | null };
  trip_offer: { action: 'viewed' | 'opened' | 'dismissed'; days_until: number | null }; // the one-time trip-pass card after a first conversation
};

export function track<E extends keyof Events>(event: E, properties: Events[E]): void {
  try {
    client?.capture(event, properties as Record<string, Value>);
  } catch {
    // analytics must never break the app
  }
}

/** Properties sent with every later event, such as the language being practiced. */
export function describeLearner(properties: Record<string, Value>): void {
  try {
    void client?.register(properties);
  } catch {}
}

export const analyticsAvailable = !!client;
export const analyticsOn = () => !!client && !client.optedOut;

export async function setAnalytics(on: boolean): Promise<void> {
  if (!client) return;
  if (on) await client.optIn();
  else await client.optOut();
}

/** After "Delete my data": forget the install's analytics id and start a fresh one. */
export function resetAnalytics(): void {
  try {
    client?.reset();
  } catch {}
}
