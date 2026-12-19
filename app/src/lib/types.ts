/** Shapes shared with the API (see api/src/index.ts). */

/** `translation` is the meaning shown on request: English, or in immersion mode a simpler rephrasing in the language itself. */
export type Phrase = { text: string; translation: string; romanization?: string };
/** Something a reply mentions, shown as a photo when one was found and as its emoji otherwise. */
export type Picture = { word: string; emoji: string; photo?: { url: string; page: string; credit: string } };

export type Scenario = {
  id: string;
  emoji: string;
  avatar: string;
  title: string;
  character: string;
  intro: string;
  goals: string[];
  difficulty: 1 | 2 | 3;
  category: string;
};

export type Category = { id: string; name: string; emoji: string; hue: number };
export type Country = { id: string; name: string; flag: string; locale: string };
export type Language = { code: string; name: string; native: string; script: string; natural_voice: boolean; countries: Country[] };
/** A natural voice the learner can choose for the people they talk to. */
export type Voice = { id: string; name: string; gender: 'female' | 'male' };
export type Level = { id: string; name: string; speech_rate: number };

/** A group of the core 1,000 words, in English. Translations are fetched per group. */
export type WordGroup = { id: string; name: string; emoji: string; words: string[] };
export type Word = Phrase & { example: string; example_translation: string };

export type Catalog = { categories: Category[]; scenarios: Scenario[]; languages: Language[]; levels: Level[]; vocabulary: WordGroup[]; voices: Voice[] };

export type Turn = { role: 'user' | 'assistant'; content: string };

/** What identifies a scene to the API. `custom` is the learner's own description; `words` are words they chose to practice. */
export type SceneRef = {
  scenario_id: string;
  custom: string;
  words: string[];
  language: string;
  country: string;
  level: string;
  name: string;
  twist?: boolean; // a twist challenge: the character brings in a complication
};

export type SceneStart = { name: string; gender: 'female' | 'male'; setting?: string; opening: Phrase; local_tips?: string[]; hints: Phrase[]; phrases: Phrase[] };
export type SurvivalPhrase = Phrase & { category: string };
export type TurnResult = { reply: Phrase; correction: string | null; goals_done: number[]; hints: Phrase[]; pictures: Picture[]; done: boolean };
export type Review = {
  summary: string;
  went_well: string[];
  improve: { said: string; better: string; why: string }[];
  phrases: Phrase[];
};

/** The learner's plan. `scenes_left` is today's free conversations (null on the paid plan); `voice_left` is natural-voice replies. */
/** `first_day`: the learner's first day, when the free plan is more generous. */
export type Account = { payments: boolean; pro: boolean; pro_until: string | null; scenes_left: number | null; voice_left: number; first_day?: boolean };
