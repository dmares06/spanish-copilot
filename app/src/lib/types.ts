/** Shapes shared with the API (see backend/server.py). */

export type Phrase = { text: string; translation: string; romanization?: string };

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
export type Language = { code: string; name: string; native: string; script: string; countries: Country[] };
export type Level = { id: string; name: string; speech_rate: number };

export type Catalog = { categories: Category[]; scenarios: Scenario[]; languages: Language[]; levels: Level[] };

export type Turn = { role: 'user' | 'assistant'; content: string };

/** What identifies a scene to the API. `custom` is the learner's own description. */
export type SceneRef = {
  scenario_id: string;
  custom: string;
  language: string;
  country: string;
  level: string;
  name: string;
};

export type SceneStart = { name: string; opening: Phrase; hints: Phrase[]; phrases: Phrase[] };
export type TurnResult = { reply: Phrase; correction: string | null; goals_done: number[]; hints: Phrase[]; done: boolean };
export type Review = {
  summary: string;
  went_well: string[];
  improve: { said: string; better: string; why: string }[];
  phrases: Phrase[];
};
