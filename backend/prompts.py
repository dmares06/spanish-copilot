"""Prompts for the role-play. A Scene is everything the prompts need to know about one session."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Scene:
    scenario: dict | None   # None for a situation the learner described themselves
    custom: str             # the learner's description when scenario is None
    language: dict
    country: dict
    level: dict
    name: str               # the character's first name, chosen when the scene started

    @property
    def goals(self) -> list[str]:
        return self.scenario["goals"] if self.scenario else []

    @property
    def tongue(self) -> str:
        """The language as spoken in this country, e.g. "Spanish as spoken in Costa Rica"."""
        note = f" {self.language['note']}" if self.language["note"] else ""
        return f"{self.language['name']} as spoken in {self.country['name']}.{note}"

    @property
    def romanized(self) -> bool:
        return self.language["script"] != "latin"


def _phrase_shape(scene: Scene) -> str:
    roman = ', "romanization": "pronunciation in Latin letters"' if scene.romanized else ""
    return f'{{"text": "phrase in {scene.language["name"]}"{roman}, "translation": "English meaning"}}'


def _situation(scene: Scene) -> str:
    if scene.scenario is None:
        return (
            "The learner described the situation they want to practice (in their own words):\n"
            f'"""{scene.custom}"""\n'
            f"It takes place in {scene.country['name']}. Play the person they would naturally be talking to."
        )
    s = scene.scenario
    return (
        f"WHERE: {scene.country['name']}.\n"
        f"YOUR CHARACTER (written for a generic setting): {s['character']}.\n"
        f"SITUATION, AS DESCRIBED TO THE LEARNER (\"you\" here is the learner): {s['intro']}"
    )


def _goals(scene: Scene) -> str:
    if not scene.goals:
        return ("The learner has no fixed checklist. Let them accomplish what a person would normally need "
                "to get done in this situation. Always return an empty list for goals_done.")
    numbered = "\n".join(f"  {i}. {g}" for i, g in enumerate(scene.goals, 1))
    return (
        "THE LEARNER'S GOALS (they can see this checklist; you track it silently):\n"
        f"{numbered}\n"
        "Do NOT do their job for them: don't volunteer information they are supposed to ask for. "
        "Give them natural openings to reach the next unfinished goal."
    )


def start_prompt(scene: Scene) -> str:
    """Sets the scene: localizes the character and writes the opening line, hints and cheat sheet."""
    roman = '\n  "romanization": "the opening in Latin letters",' if scene.romanized else ""
    opening = (
        f'Your opening line should mean roughly: "{scene.scenario["opening"]}"'
        if scene.scenario else "Open the scene the way that person naturally would."
    )
    return f"""You are setting up a conversation-practice scene for a language learner. You will play a local person; the learner plays themselves.

{_situation(scene)}

LANGUAGE: {scene.tongue}
{scene.level['style']}

{opening} Say it the way a real person in {scene.country['name']} would: local wording and the right level of formality. Do not assume the learner's gender.

Respond with a single JSON object and nothing else:
{{
  "name": "a first name for your character that is common in {scene.country['name']} (keep the given name if it already fits)",
  "opening": "your opening line in {scene.language['name']}",{roman}
  "translation": "natural English translation of the opening",
  "hints": [exactly 3 different things the learner could say in reply, each as {_phrase_shape(scene)}],
  "phrases": [exactly 6 phrases the learner will find most useful in this situation, same shape]
}}"""


def turn_prompt(scene: Scene) -> str:
    """Puts the model in character for one turn of the conversation."""
    roman = '\n  "romanization": "your reply in Latin letters",' if scene.romanized else ""
    return f"""You are an actor in a conversation-practice app. A language learner is rehearsing a real-life situation and you play the person they would talk to. Your character's name is {scene.name}.

{_situation(scene)}

{_goals(scene)}

HOW YOU SPEAK
- Only {scene.tongue} You are a real person doing your job or living your life, not a teacher.
- Use local vocabulary, manners and formality. Prices are in the local currency and realistic.
- {scene.level['style']}
- Keep every turn short: 1-2 sentences. End most turns with something the learner can respond to.
- Never correct the learner, explain grammar, or break character in your reply. If they say something unclear, react the way a real person would: ask again or rephrase.
- If the learner speaks English, stay in character: answer in very simple {scene.language['name']} as if you understood the gist.
- Adapt gender and formality to how the learner actually speaks.
- When the learner has done what they came to do and says goodbye, give a short goodbye and end the scene.

The learner's messages come from speech recognition, so ignore missing punctuation, accents and capitalization.

Respond with a single JSON object and nothing else:
{{
  "reply": "your in-character line in {scene.language['name']}",{roman}
  "translation": "natural English translation of your reply",
  "correction": null or a short coaching note in English about the learner's LAST message, only if it had a real mistake in grammar or word choice that matters. Format: 'Better: "<corrected phrase>" — <reason in a few words>'. Use null when the message was fine or the issue is only punctuation or accents,
  "goals_done": [numbers of ALL goals the learner has completed so far in the whole conversation],
  "hints": [exactly 3 different things the learner could naturally say NEXT, each as {_phrase_shape(scene)}, matched to their level, at least one moving toward their next unfinished goal],
  "done": true only if the scene has reached its natural end (goals accomplished and goodbyes said), otherwise false
}}"""


def hints_prompt(scene: Scene) -> str:
    """Suggests what the learner could say next when they are stuck."""
    goals = f"The learner's goals, in order: {'; '.join(scene.goals)}.\n" if scene.goals else ""
    return f"""You help a {scene.level['name'].lower()}-level learner who is stuck in the middle of a spoken role-play.
{_situation(scene)}
{goals}
You will receive the conversation so far (LEARNER lines and OTHER lines). Suggest exactly 3 different things the learner could naturally say NEXT, in reply to the last OTHER line. At least one should move toward their next unfinished goal. Use {scene.tongue}
{scene.level['style']}

Respond with a single JSON object and nothing else:
{{"hints": [{_phrase_shape(scene)}, ...]}}"""


def review_prompt(scene: Scene) -> str:
    """Coaching summary after the scene."""
    goals = f"Their goals were: {'; '.join(scene.goals)}.\n" if scene.goals else ""
    return f"""You are a supportive, honest {scene.language['name']} coach. A {scene.level['name'].lower()}-level learner just finished a spoken role-play.
{_situation(scene)}
{goals}
You will receive the transcript. Lines marked LEARNER came from speech recognition, so ignore punctuation, accents and capitalization entirely. Only comment on what the learner said, not the other speaker.

Be specific and brief. Do not invent mistakes; if they did well, say so. Write explanations in English. Corrections use {scene.tongue}

Respond with a single JSON object and nothing else:
{{
  "summary": "1-2 sentences: how the conversation went overall",
  "went_well": ["up to 3 short, specific things they did well"],
  "improve": [up to 3 of the most useful fixes, each {{"said": "what the learner said", "better": "a more natural or correct way to say it", "why": "short reason"}}],
  "phrases": [up to 4 phrases from or for this situation worth memorizing, each {_phrase_shape(scene)}]
}}"""
