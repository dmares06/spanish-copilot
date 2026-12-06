/**
 * Copiloto API (Cloudflare Worker).
 *
 *   GET  /health
 *   GET  /v1/catalog          scenarios, categories, languages, levels (public)
 *   POST /v1/session          start an anonymous session; returns the token the other routes need
 *   POST /v1/scenes/start     localize the character; get the opening line, hints and cheat sheet
 *   POST /v1/scenes/turn      the learner said something; the character answers
 *   POST /v1/scenes/hints     what the learner could say next
 *   POST /v1/scenes/review    coaching summary after the scene
 *   POST /v1/transcribe       speech recording -> text
 *
 * No conversation is stored: the app sends the conversation so far with each request.
 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

import { createSession, forgetOldUsage, requireUser, useTurn } from './access';
import { CATALOG_JSON, LANGUAGES, LEVELS, SCENARIOS } from './catalog';
import { fail } from './errors';
import { complete, parseObject, phrases, strings, text, type Message } from './llm';
import { goalsOf, hintsPrompt, reviewPrompt, startPrompt, turnPrompt, type Scene } from './prompts';
import { transcribe } from './speech';

const SCENARIO_BY_ID = new Map(SCENARIOS.map((s) => [s.id, s]));
const LANGUAGE_BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

// ── Requests ─────────────────────────────────────────────────────────────────
const SceneRequest = z.object({
  scenario_id: z.string().max(40), // a catalog id, or "custom"
  custom: z.string().max(600).default(''), // the learner's own situation
  language: z.string().max(8),
  country: z.string().max(4).default(''),
  level: z.string().max(20).default('beginner'),
  name: z.string().max(40).regex(/^[^\n\r"{}<>]*$/).default(''), // character name from /start
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(80).default([]),
});
const TurnRequest = SceneRequest.extend({
  text: z.string().trim().min(1).max(1000),
  goals_done: z.array(z.number().int()).max(20).default([]),
});
type SceneRequest = z.infer<typeof SceneRequest>;

async function read<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) fail(422, 'That request is not valid.');
  return parsed.data;
}

/** Resolves a request's scenario, language, country and level. */
function sceneFrom(req: SceneRequest): Scene {
  const scenario = req.scenario_id === 'custom' ? null : SCENARIO_BY_ID.get(req.scenario_id);
  if (scenario === undefined) fail(404, 'Unknown scenario.');
  const custom = req.custom.trim();
  if (!scenario && !custom) fail(400, 'Describe the situation you want to practice.');
  const language = LANGUAGE_BY_CODE.get(req.language);
  if (!language) fail(404, 'Unknown language.');
  const country = language.countries.find((c) => c.id === req.country) ?? language.countries[0];
  const level = LEVELS.find((l) => l.id === req.level) ?? LEVELS[0];
  const name = req.name.trim() || (scenario ? scenario.character.split(',')[0] : 'your conversation partner');
  return { scenario, custom, language, country, level, name };
}

const transcript = (history: SceneRequest['history']) =>
  history.map((t) => `${t.role === 'user' ? 'LEARNER' : 'OTHER'}: ${t.content}`).join('\n');

const asLine = (data: Record<string, unknown>, key: string) =>
  phrases([{ text: data[key], translation: data.translation, romanization: data.romanization }], 1)[0];

// ── Routes ───────────────────────────────────────────────────────────────────
const app = new Hono<{ Bindings: Env; Variables: { user: string } }>();

app.use('*', async (c, next) => {
  const origins = c.env.CORS_ORIGINS.split(',').filter(Boolean);
  return origins.length ? cors({ origin: origins, allowMethods: ['GET', 'POST'], allowHeaders: ['Authorization', 'Content-Type'] })(c, next) : next();
});

app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ detail: error.message }, error.status);
  console.error(error);
  return c.json({ detail: 'Something went wrong. Try again.' }, 500);
});
app.notFound((c) => c.json({ detail: 'Not found.' }, 404));

app.get('/health', (c) => c.json({ status: 'ok' }));

app.get('/v1/catalog', (c) =>
  c.body(CATALOG_JSON, 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }),
);

app.post('/v1/session', async (c) => {
  const address = c.req.header('CF-Connecting-IP') ?? 'unknown';
  return c.json({ token: await createSession(c.env, address) });
});

// Everything below needs a session.
app.use('/v1/*', async (c, next) => {
  c.set('user', await requireUser(c.env, c.req.header('Authorization')));
  await next();
});

app.post('/v1/scenes/start', async (c) => {
  const req = await read(c.req.raw, SceneRequest);
  const scene = sceneFrom(req);

  // Openings for catalog scenes are the same for everyone, so they are generated once and reused.
  const key = scene.scenario && [scene.scenario.id, scene.language.code, scene.country.id, scene.level.id].join(':');
  if (key) {
    const cached = await c.env.DB.prepare('select value from scene_starts where key = ?').bind(key).first<string>('value');
    if (cached) return c.body(cached, 200, { 'Content-Type': 'application/json; charset=utf-8' });
  }

  await useTurn(c.env, c.get('user'));
  const data = parseObject(await complete(c.env, startPrompt(scene), [{ role: 'user', content: 'Begin.' }], 700)) ?? {};
  const opening = asLine(data, 'opening');
  if (!opening) fail(502, "Couldn't set up the scene. Try again.");

  const result = JSON.stringify({
    name: text(data.name, 40) || scene.name,
    opening,
    hints: phrases(data.hints, 3),
    phrases: phrases(data.phrases, 6),
  });
  if (key) c.executionCtx.waitUntil(c.env.DB.prepare('insert or ignore into scene_starts (key, value) values (?, ?)').bind(key, result).run());
  return c.body(result, 200, { 'Content-Type': 'application/json; charset=utf-8' });
});

app.post('/v1/scenes/turn', async (c) => {
  const req = await read(c.req.raw, TurnRequest);
  const scene = sceneFrom(req);
  await useTurn(c.env, c.get('user'));

  // Assistant turns go back in the same JSON shape the model is asked to produce.
  const messages: Message[] = req.history.map((t) => ({
    role: t.role,
    content: t.role === 'assistant' ? JSON.stringify({ reply: t.content }) : t.content,
  }));
  messages.push({ role: 'user', content: req.text });

  const raw = await complete(c.env, turnPrompt(scene), messages);
  // If the model ignored the format, treat the whole response as the spoken line.
  const data = parseObject(raw) ?? { reply: raw };
  const reply = asLine(data, 'reply');
  if (!reply) fail(502, 'No reply came back. Try again.');

  const goalCount = goalsOf(scene).length;
  const reported: unknown[] = Array.isArray(data.goals_done) ? data.goals_done : [];
  const done = [...req.goals_done, ...reported].filter((g): g is number => Number.isInteger(g) && (g as number) >= 1 && (g as number) <= goalCount);

  return c.json({
    reply,
    correction: text(data.correction, 300) || null,
    goals_done: [...new Set(done)].sort((a, b) => a - b),
    hints: phrases(data.hints, 3),
    done: data.done === true,
  });
});

app.post('/v1/scenes/hints', async (c) => {
  const req = await read(c.req.raw, SceneRequest);
  const scene = sceneFrom(req);
  await useTurn(c.env, c.get('user'));
  const content = transcript(req.history) || '(The conversation has not started yet.)';
  const raw = await complete(c.env, hintsPrompt(scene), [{ role: 'user', content }], 300);
  return c.json({ hints: phrases(parseObject(raw)?.hints, 3) });
});

app.post('/v1/scenes/review', async (c) => {
  const req = await read(c.req.raw, SceneRequest);
  const scene = sceneFrom(req);
  if (!req.history.some((t) => t.role === 'user')) fail(400, 'Nothing to review yet.');
  await useTurn(c.env, c.get('user'));

  const data = parseObject(await complete(c.env, reviewPrompt(scene), [{ role: 'user', content: transcript(req.history) }], 700));
  if (!data) fail(502, "The review couldn't be read. Try again.");

  const improve = (Array.isArray(data.improve) ? data.improve : [])
    .filter((i) => i && typeof i === 'object' && text(i.better))
    .slice(0, 3)
    .map((i) => ({ said: text(i.said, 300), better: text(i.better, 300), why: text(i.why, 300) }));
  return c.json({ summary: text(data.summary), went_well: strings(data.went_well, 3), improve, phrases: phrases(data.phrases, 4) });
});

app.post('/v1/transcribe', async (c) => {
  const form = await c.req.formData().catch(() => null);
  const language = form?.get('language');
  const audio = form?.get('audio');
  if (typeof language !== 'string' || !LANGUAGE_BY_CODE.has(language)) fail(404, 'Unknown language.');
  if (!(audio instanceof File)) fail(400, 'The recording was empty.');
  await useTurn(c.env, c.get('user'));
  return c.json({ text: await transcribe(c.env, audio, language) });
});

export default {
  fetch: app.fetch,
  scheduled: (_event, env) => forgetOldUsage(env),
} satisfies ExportedHandler<Env>;
