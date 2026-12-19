/** Prompts for the role-play. A Scene is everything the prompts need to know about one session. */
import type { Country, Language, Level, Scenario, WordGroup } from './catalog';

export type Scene = {
  scenario: Scenario | null; // null for a situation the learner described themselves
  custom: string; // the learner's description when scenario is null
  words: string[]; // words the learner chose to practice, in the language being learned (may be empty)
  language: Language;
  country: Country;
  level: Level;
  name: string; // the character's first name, chosen when the scene started
  twist?: boolean; // a twist challenge: the character brings in one realistic complication
};

/** The checklist for a scene: the scenario's goals, or using each chosen word. */
export const goalsOf = (scene: Scene) => scene.scenario?.goals ?? scene.words.map((w) => `Use "${w}"`);
const romanized = (scene: Scene) => scene.language.script !== 'latin';

/** The language as spoken in this country, e.g. "Spanish as spoken in Costa Rica." */
function tongue(scene: Scene): string {
  const note = scene.language.note ? ` ${scene.language.note}` : '';
  return `${scene.language.name} as spoken in ${scene.country.name}.${note}`;
}

function phraseShape(scene: Scene): string {
  const roman = romanized(scene) ? ', "romanization": "pronunciation in Latin letters"' : '';
  return `{"text": "phrase in ${scene.language.name}"${roman}, "translation": "English meaning"}`;
}

function situation(scene: Scene): string {
  const s = scene.scenario;
  if (!s && !scene.custom) {
    return `An everyday situation in ${scene.country.name} in which a visitor would naturally need the words they are practicing. Play the person they would be talking to.`;
  }
  if (!s) {
    return (
      'The learner described the situation they want to practice (in their own words):\n' +
      `"""${scene.custom}"""\n` +
      `It takes place in ${scene.country.name}. Play the person they would naturally be talking to.`
    );
  }
  return (
    `WHERE: ${scene.country.name}.\n` +
    `YOUR CHARACTER (written for a generic setting): ${s.character}.\n` +
    `SITUATION, AS DESCRIBED TO THE LEARNER ("you" here is the learner): ${s.intro}`
  );
}

function goals(scene: Scene): string {
  const list = goalsOf(scene);
  if (!list.length) {
    return (
      'The learner has no fixed checklist. Let them accomplish what a person would normally need ' +
      'to get done in this situation. Always return an empty list for goals_done.'
    );
  }
  return (
    "THE LEARNER'S GOALS (they can see this checklist; you track it silently):\n" +
    list.map((g, i) => `  ${i + 1}. ${g}`).join('\n') +
    "\nDo NOT do their job for them: don't volunteer information they are supposed to ask for. " +
    'Give them natural openings to reach the next unfinished goal.'
  );
}

/** Sets the scene: localizes the character and writes the opening line, hints and cheat sheet. */
export function startPrompt(scene: Scene): string {
  const roman = romanized(scene) ? '\n  "romanization": "the opening in Latin letters",' : '';
  const opening = scene.scenario
    ? `Your opening line should mean roughly: "${scene.scenario.opening}"`
    : 'Open the scene the way that person naturally would.';
  const inventing = !scene.scenario && !scene.custom;
  const words = scene.words.length
    ? `\nThe learner wants to practice these words: ${scene.words.join(', ')}. ${inventing ? 'Invent a short, concrete situation where all of them come up naturally. ' : ''}Make the hints and phrases use them.\n`
    : '';
  const setting = inventing
    ? '\n  "setting": "one English sentence telling the learner where they are and who they are talking to, addressed as \'you\'",'
    : '';
  return `You are setting up a conversation-practice scene for a language learner. You will play a local person; the learner plays themselves.

${situation(scene)}

${goals(scene)}

LANGUAGE: ${tongue(scene)}
${scene.level.style}
${words}
${opening} Say it the way a real person in ${scene.country.name} would: local wording and the right level of formality. Do not assume the learner's gender.

Respond with a single JSON object and nothing else:
{${setting}
  "name": "a first name for your character that is common in ${scene.country.name} (keep the given name if it already fits)",
  "gender": "female" or "male", matching that name,
  "opening": "your opening line in ${scene.language.name}",${roman}
  "translation": "natural English translation of the opening",
  "local_tips": [up to 2 reliable tips, each with a concrete example of what to say and when. Skip generic advice and uncertain claims. Focus on usage specific to ${scene.country.name} for this situation, in English (e.g. local wording, formality, or tipping)],
  "hints": [exactly 3 different things the learner could say in reply, each as ${phraseShape(scene)}],
  "phrases": [up to 6 short lines the learner can say, same shape. First give a direct reply to your opening that tackles the first goal. Then cover each remaining goal in order, including any goodbye. Use concrete examples, no blanks or character lines]
}`;
}

/**
 * Puts the model in character for one turn of the conversation.
 * With `immersion` nothing the learner reads is in English: the meaning of a line is a simpler
 * rephrasing in the language itself, and coaching notes are written in it too.
 */
export function turnPrompt(scene: Scene, immersion = false): string {
  const roman = romanized(scene) ? '\n  "romanization": "your reply in Latin letters",' : '';
  const name = scene.language.name;
  const meaning = immersion
    ? `"simpler": "the same message again in the simplest, shortest ${name} you can manage, for a learner who did not understand it. No English"`
    : '"translation": "natural English translation of your reply"';
  const note = immersion
    ? `a short coaching note in very simple ${name} (no English) about the learner's LAST message, only if it had a real mistake in grammar or word choice that matters, or if they used English words. Format: '→ "<corrected phrase, or how to say what they meant in ${name}>" — <reason in a few very simple words>'`
    : `a short coaching note in English about the learner's LAST message, only if it had a real mistake in grammar or word choice that matters. Format: 'Better: "<corrected phrase>" — <reason in a few words>'`;
  return `You are an actor in a conversation-practice app. A language learner is rehearsing a real-life situation and you play the person they would talk to. Your character's name is ${scene.name}.

${situation(scene)}

${goals(scene)}

HOW YOU SPEAK
- Only ${tongue(scene)} You are a real person doing your job or living your life, not a teacher.
- Use local vocabulary, manners and formality. Prices are in the local currency and realistic.
- ${scene.level.style}
- Keep every turn short: 1-2 sentences. End most turns with something the learner can respond to.
- Never correct the learner, explain grammar, or break character in your reply. If they say something unclear, react the way a real person would: ask again or rephrase.
- If the learner speaks English, stay in character: answer in very simple ${scene.language.name} as if you understood the gist.
- Adapt gender and formality to how the learner actually speaks.
- Keep it suitable for a general audience: nothing sexually explicit, hateful or graphically violent, and no instructions for anything dangerous or illegal. If the learner pushes that way, react as a polite person would and steer back to the situation.
${scene.twist
    ? "- TWIST CHALLENGE: this learner has done this scene before. After their first or second answer, bring in ONE realistic complication that fits the situation and blocks the easy path (for example: what they asked for is sold out, there is a mistake in the price, a delay, a rule they did not expect). Make them deal with it in the language to reach their goals: ask questions, choose an alternative, or negotiate. Stay helpful and realistic, never hostile. Speak at a natural pace."
    : '- After their first answer, ask one realistic follow-up about their choice, timing or a possible complication. Vary the question on repeat visits. Skip this if they already said goodbye.'}
- When the learner has done what they came to do and says goodbye, give a short goodbye and end the scene.

Score only the learner's own lines across all turns. Accept equivalent wording and understandable attempts despite small grammatical errors. A single line can meet several goals. Never award credit for your own words or hints.
The learner's messages come from speech recognition, so ignore missing punctuation, accents and capitalization.

Respond with a single JSON object and nothing else:
{
  "reply": "your in-character line in ${name}",${roman}
  ${meaning},
  "correction": null or ${note}. Use null when the message was fine or the issue is only punctuation or accents,
  "goals_done": [numbers of ALL goals the learner has completed so far in the whole conversation],
  "hints": [exactly 3 different things the learner could naturally say NEXT, each as ${phraseShape(scene)}, matched to their level, at least one moving toward their next unfinished goal],
  "pictures": [0 to 2 everyday things named in your reply that a photo can show (food, drinks, objects, animals, places, vehicles), each as {"word": "the word as you used it in ${name}", "search": "a 1-3 word English photo search, lowercase", "emoji": "one emoji"}. Use [] when the reply names nothing a photo can show],
  "done": true only if the scene has reached its natural end (goals accomplished and goodbyes said), otherwise false
}`;
}

/** Suggests what the learner could say next when they are stuck. */
export function hintsPrompt(scene: Scene): string {
  const list = goalsOf(scene);
  const goalLine = list.length ? `The learner's goals, in order: ${list.join('; ')}.\n` : '';
  return `You help a ${scene.level.name.toLowerCase()}-level learner who is stuck in the middle of a spoken role-play.
${situation(scene)}
${goalLine}
You will receive the conversation so far (LEARNER lines and OTHER lines). Suggest exactly 3 different things the learner could naturally say NEXT, in reply to the last OTHER line. At least one should move toward their next unfinished goal. Use ${tongue(scene)}
${scene.level.style}

Respond with a single JSON object and nothing else:
{"hints": [${phraseShape(scene)}, ...]}`;
}

/** Coaching summary after the scene. */
export function reviewPrompt(scene: Scene): string {
  const list = goalsOf(scene);
  const goalLine = list.length ? `Their goals were: ${list.join('; ')}.\n` : '';
  return `You are a supportive, honest ${scene.language.name} coach. A ${scene.level.name.toLowerCase()}-level learner just finished a spoken role-play.
${situation(scene)}
${goalLine}
You will receive the transcript. Lines marked LEARNER came from speech recognition, so ignore punctuation, accents and capitalization entirely. Only comment on what the learner said, not the other speaker.

Give one concrete next step for an unfinished goal if any. Leave improve empty when there is no meaningful spoken correction. Be specific and brief. Do not invent mistakes; if they did well, say so. Write explanations in English. Corrections use ${tongue(scene)}

Respond with a single JSON object and nothing else:
{
  "summary": "1-2 sentences: how the conversation went overall",
  "went_well": ["up to 3 short, specific things they did well"],
  "improve": [up to 3 of the most useful fixes, each {"said": "what the learner said", "better": "a more natural or correct way to say it", "why": "short reason"}],
  "phrases": [up to 4 phrases from or for this situation worth memorizing, each ${phraseShape(scene)}]
}`;
}

/** Translates one group of the core vocabulary for a language and country. */
export function vocabularyPrompt(group: WordGroup, language: Language, country: Country): string {
  const roman = language.script !== 'latin' ? ' "romanization": "pronunciation in Latin letters",' : '';
  const note = language.note ? ` ${language.note}` : '';
  return `You are building a core-vocabulary list for travelers learning ${language.name} as spoken in ${country.name}.${note}

For each English entry below, give the single most common, natural, everyday equivalent used in ${country.name}.
- Text in parentheses only clarifies the sense; do not translate it.
- For verbs ("to eat") give the dictionary form.
- If the language has no direct equivalent, give the closest everyday way to express the idea.
- Add one very short example sentence (8 words at most) that a traveler might really say or hear, using the word.

Entries (${group.name}):
${group.words.map((w, i) => `${i + 1}. ${w}`).join('\n')}

Respond with a single JSON object and nothing else:
{"words": [{"en": "the entry exactly as given", "text": "the ${language.name} word or expression",${roman} "example": "example sentence in ${language.name}", "example_translation": "what the example means in English"}, ... one object per entry, in the same order]}`;
}

export const SURVIVAL_ITEMS: { category: string; en: string }[] = [
  { category: 'Essentials', en: 'Hello / Good day' },
  { category: 'Essentials', en: 'Please' },
  { category: 'Essentials', en: 'Thank you very much' },
  { category: 'Essentials', en: 'Excuse me / Sorry' },
  { category: 'Essentials', en: 'I am learning — could you speak slower?' },
  { category: 'Getting around', en: 'Where is the bathroom?' },
  { category: 'Getting around', en: 'Please take me to this address.' },
  { category: 'Getting around', en: 'How do I get to the train or bus station?' },
  { category: 'Getting around', en: 'How far is it on foot?' },
  { category: 'Food & drink', en: 'A table for two, please.' },
  { category: 'Food & drink', en: 'What do you recommend here?' },
  { category: 'Food & drink', en: 'Still water, please.' },
  { category: 'Food & drink', en: 'I have a food allergy.' },
  { category: 'Food & drink', en: 'Could I have the bill, please?' },
  { category: 'Money & shopping', en: 'How much does this cost?' },
  { category: 'Money & shopping', en: 'Can I pay by card?' },
  { category: 'Money & shopping', en: 'Just looking, thank you.' },
  { category: 'Help', en: 'I need help, please.' },
  { category: 'Help', en: 'Where is the nearest pharmacy?' },
  { category: 'Help', en: 'Can you write it down for me?' },
];

/** Translates the 20 pocket survival phrases for a language and country. */
export function survivalPrompt(language: Language, country: Country): string {
  const roman = language.script !== 'latin' ? ' "romanization": "pronunciation in Latin letters",' : '';
  const note = language.note ? ` ${language.note}` : '';
  return `You are building an offline pocket survival phrase card for travelers in ${country.name} speaking ${language.name}.${note}

Translate each English phrase below into the most natural, polite, everyday way a local in ${country.name} would say it.

Phrases:
${SURVIVAL_ITEMS.map((item, i) => `${i + 1}. ${item.en}`).join('\n')}

Respond with a single JSON object and nothing else:
{"phrases": [{"en": "the English phrase exactly as given", "text": "the ${language.name} phrase",${roman}}, ... one object per entry, in the same order]}`;
}
