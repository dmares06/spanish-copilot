/** The scenario library, languages and levels. Scenario text is language-neutral English. */
import languageList from './languages.json';
import adventure from './packs/adventure.json';
import business from './packs/business.json';
import culture from './packs/culture.json';
import dating from './packs/dating.json';
import expat from './packs/expat.json';
import family from './packs/family.json';
import food from './packs/food.json';
import health from './packs/health.json';
import home from './packs/home.json';
import shopping from './packs/shopping.json';
import social from './packs/social.json';
import sports from './packs/sports.json';
import survival from './packs/survival.json';
import transport from './packs/transport.json';
import travel from './packs/travel.json';
import tricky from './packs/tricky.json';
import work from './packs/work.json';
import vocabulary from './vocabulary.json';
import { NO_NATURAL_VOICE, VOICES } from './voices';

export type Scenario = {
  id: string;
  emoji: string;
  avatar: string;
  title: string;
  character: string; // "Name, who they are"
  intro: string; // the situation, addressed to the learner
  goals: string[];
  opening: string; // what the character says first, in English; localized when a scene starts
  difficulty: number; // 1 easy, 2 medium, 3 hard
  category: string;
};
export type Country = { id: string; name: string; flag: string; locale: string };
export type Language = { code: string; name: string; native: string; script: string; note: string; countries: Country[] };
export type Level = { id: string; name: string; speech_rate: number; style: string };

const PACKS = [survival, food, shopping, transport, travel, social, adventure, culture, sports, home, family, health, dating, work, business, expat, tricky];

export const CATEGORIES = PACKS.map((p) => p.category);
export const SCENARIOS: Scenario[] = PACKS.flatMap((p) => p.scenarios.map((s) => ({ ...s, category: p.category.id })));
export const LANGUAGES: Language[] = languageList;

/** The 1,000 most useful words and expressions, in English, in groups of 25. Translated on demand. */
export type WordGroup = { id: string; name: string; emoji: string; words: string[] };
export const VOCABULARY: WordGroup[] = vocabulary;

export const LEVELS: Level[] = [
  {
    id: 'beginner',
    name: 'Beginner',
    speech_rate: 0.8,
    style:
      'The learner is a BEGINNER. Speak like a patient local talking to a tourist who knows very little of the language: one short sentence at a time, present tense, only very common words. If they seem lost, rephrase more simply. Suggested phrases must be very short and simple.',
  },
  {
    id: 'intermediate',
    name: 'Intermediate',
    speech_rate: 0.92,
    style:
      'The learner is INTERMEDIATE. Speak clearly and naturally in 1-2 sentences. Past and future tenses are fine. Suggested phrases can be full, polite sentences.',
  },
  {
    id: 'advanced',
    name: 'Advanced',
    speech_rate: 1.0,
    style:
      'The learner is ADVANCED. Speak the way you really would: natural pace, colloquial, local expressions. Once or twice, add a realistic small complication (something is sold out, there is a delay, you need more information) so they have to adapt.',
  },
];

/** What the app downloads: everything above except the prompt-only fields. Built once. */
export const CATALOG_JSON = JSON.stringify({
  categories: CATEGORIES,
  scenarios: SCENARIOS.map(({ opening, ...rest }) => rest),
  languages: LANGUAGES.map(({ note, ...rest }) => ({ ...rest, natural_voice: !NO_NATURAL_VOICE.has(rest.code) })),
  levels: LEVELS.map(({ style, ...rest }) => rest),
  vocabulary: VOCABULARY,
  voices: VOICES.map(({ provider_id, ...rest }) => rest),
});
