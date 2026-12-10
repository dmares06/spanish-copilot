/**
 * Hands-free turn-taking: decides from the microphone level when the learner has finished speaking.
 * Levels are in decibels, where 0 is the loudest the microphone can report and silence is far below.
 */

/** What has been heard since the microphone opened. */
export type Ear = { floor: number | null; spokenMs: number; quietMs: number; waitedMs: number };
export type Verdict = 'listening' | 'finished' | 'nobody';

export const newEar = (): Ear => ({ floor: null, spokenMs: 0, quietMs: 0, waitedMs: 0 });

const ABOVE_ROOM = 12; // speech stands at least this far above the room's background level…
const QUIETEST_VOICE = -50; // …but a level below this is never taken for speech,
const LOUDEST_ROOM = -25; // …and a level above this always is, however noisy the room.
const REAL_SPEECH_MS = 250; // shorter bursts are a cough or a bump, not a turn
const SILENT_ROOM = -100; // readings at or below this are no sound at all; they count as a silent room, not lower
const ROOM_DRIFT_PER_S = 1; // the background estimate creeps up, so one odd quiet reading doesn't stick
const NOBODY_MS = 8000; // stop listening if the learner hasn't started by now

/** How long a pause ends a turn. Slower speech for beginners comes with more time to think. */
export const pauseFor = (speechRate: number) => Math.round(1500 / speechRate);

/**
 * Takes one more reading: `level` now, `elapsedMs` since the previous reading.
 * 'finished' means the learner spoke and has now been quiet for `pauseMs`;
 * 'nobody' means they never started.
 */
export function hear(ear: Ear, level: number, elapsedMs: number, pauseMs: number): { ear: Ear; verdict: Verdict } {
  const heard = Number.isFinite(level) ? Math.max(level, SILENT_ROOM) : null; // a reading that isn't a number tells us nothing
  // The room's background level: the quietest reading so far, drifting up slowly in between.
  const floor = heard === null ? ear.floor : ear.floor === null ? heard : Math.min(heard, ear.floor + (ROOM_DRIFT_PER_S * elapsedMs) / 1000);
  const speaking = heard !== null && floor !== null && heard > Math.min(LOUDEST_ROOM, Math.max(QUIETEST_VOICE, floor + ABOVE_ROOM));
  const next: Ear = {
    floor,
    spokenMs: ear.spokenMs + (speaking ? elapsedMs : 0),
    quietMs: speaking ? 0 : ear.quietMs + elapsedMs,
    waitedMs: ear.waitedMs + elapsedMs,
  };
  const spoke = next.spokenMs >= REAL_SPEECH_MS;
  const verdict = spoke ? (next.quietMs >= pauseMs ? 'finished' : 'listening') : next.waitedMs >= NOBODY_MS ? 'nobody' : 'listening';
  return { ear: next, verdict };
}
