/** Prompts for the role-play. A Scene is everything the prompts need to know about one session. */
import type { Country, Language, Level, Scenario } from './catalog';

export type Scene = {
  scenario: Scenario | null; // null for a situation the learner described themselves
  custom: string; // the learner's description when scenario is null
  language: Language;
  country: Country;
  level: Level;
  name: string; // the character's first name, chosen when the scene started
};

export const goalsOf = (scene: Scene) => scene.scenario?.goals ?? [];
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
  return `You are setting up a conversation-practice scene for a language learner. You will play a local person; the learner plays themselves.

${situation(scene)}

LANGUAGE: ${tongue(scene)}
${scene.level.style}

${opening} Say it the way a real person in ${scene.country.name} would: local wording and the right level of formality. Do not assume the learner's gender.

Respond with a single JSON object and nothing else:
{
  "name": "a first name for your character that is common in ${scene.country.name} (keep the given name if it already fits)",
  "opening": "your opening line in ${scene.language.name}",${roman}
  "translation": "natural English translation of the opening",
  "hints": [exactly 3 different things the learner could say in reply, each as ${phraseShape(scene)}],
  "phrases": [exactly 6 phrases the learner will find most useful in this situation, same shape]
}`;
}

/** Puts the model in character for one turn of the conversation. */
export function turnPrompt(scene: Scene): string {
  const roman = romanized(scene) ? '\n  "romanization": "your reply in Latin letters",' : '';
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
- When the learner has done what they came to do and says goodbye, give a short goodbye and end the scene.

The learner's messages come from speech recognition, so ignore missing punctuation, accents and capitalization.

Respond with a single JSON object and nothing else:
{
  "reply": "your in-character line in ${scene.language.name}",${roman}
  "translation": "natural English translation of your reply",
  "correction": null or a short coaching note in English about the learner's LAST message, only if it had a real mistake in grammar or word choice that matters. Format: 'Better: "<corrected phrase>" — <reason in a few words>'. Use null when the message was fine or the issue is only punctuation or accents,
  "goals_done": [numbers of ALL goals the learner has completed so far in the whole conversation],
  "hints": [exactly 3 different things the learner could naturally say NEXT, each as ${phraseShape(scene)}, matched to their level, at least one moving toward their next unfinished goal],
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

Be specific and brief. Do not invent mistakes; if they did well, say so. Write explanations in English. Corrections use ${tongue(scene)}

Respond with a single JSON object and nothing else:
{
  "summary": "1-2 sentences: how the conversation went overall",
  "went_well": ["up to 3 short, specific things they did well"],
  "improve": [up to 3 of the most useful fixes, each {"said": "what the learner said", "better": "a more natural or correct way to say it", "why": "short reason"}],
  "phrases": [up to 4 phrases from or for this situation worth memorizing, each ${phraseShape(scene)}]
}`;
}
