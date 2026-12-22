/**
 * One-time tips for the first conversation, and the one-time trip-pass offer after it.
 * Each is shown once per install: `seen` (kept in the store) lists the ones already shown.
 */

export type TipId = 'mic' | 'replay' | 'hints';
export const TRIP_OFFER = 'trip-offer';

/** Each tip belongs to one moment: before the learner's first, second and third line. */
const TIPS: { id: TipId; turn: number; handsFree: string; manual: string }[] = [
  { id: 'mic', turn: 0, handsFree: 'Just answer out loud: the microphone listens after each line. Prefer typing? Tap ⌨️.', manual: 'Tap the microphone and answer out loud. Prefer typing? Tap ⌨️.' },
  { id: 'replay', turn: 1, handsFree: 'Missed something? Tap Replay under a line to hear it again, or slow it down.', manual: 'Missed something? Tap Replay under a line to hear it again, or slow it down.' },
  { id: 'hints', turn: 2, handsFree: 'Stuck? Tap 💡 for things you could say.', manual: 'Stuck? Tap 💡 for things you could say.' },
];

/** The tip for this moment of the conversation, or null when there is none or it was already shown. */
export function tipFor(userTurns: number, seen: readonly string[], handsFree: boolean): { id: TipId; text: string } | null {
  const tip = TIPS.find((t) => t.turn === userTurns);
  if (!tip || seen.includes(tip.id)) return null;
  return { id: tip.id, text: handsFree ? tip.handsFree : tip.manual };
}

/** Tips whose moment has passed: they count as shown even if the learner never dismissed them. */
export const passedTips = (userTurns: number, seen: readonly string[]): TipId[] =>
  TIPS.filter((t) => t.turn < userTurns && !seen.includes(t.id)).map((t) => t.id);

/** What the trip-pass offer says. A pass lasts `passDays`, so it only "covers" a trip that starts within them. */
export function tripOfferText(daysToTrip: number | null, passDays = 30): string {
  const pass = `${passDays} days of full practice. Pay once, no subscription.`;
  if (daysToTrip !== null && daysToTrip > 0 && daysToTrip <= passDays) {
    return `Your trip is in ${daysToTrip} ${daysToTrip === 1 ? 'day' : 'days'}. The trip pass covers you until you go: ${pass}`;
  }
  return `Practice as much as you like before you go. The trip pass is ${pass}`;
}
