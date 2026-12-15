export const speeds = ['Slow', 'Medium', 'Fast'] as const;
export type Speed = typeof speeds[number];
export const rates = { Slow: 0.75, Medium: 1, Fast: 1.15 } as const;

// Use a gentler starting pace for beginners until the learner makes a choice.
export function speedFor(choice: Speed | undefined, levelRate: number): Speed {
  return choice ?? (levelRate <= 0.8 ? 'Slow' : 'Medium');
}
