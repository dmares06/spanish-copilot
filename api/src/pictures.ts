/**
 * Photos for things mentioned in a reply (Pexels).
 *
 * The model names up to two picturable things with an English search term; each term is looked
 * up once and reused by everyone. Without a key, or when a lookup fails, the app shows the emoji.
 */
import { text } from './llm';

export type Photo = { url: string; page: string; credit: string };
export type Picture = { word: string; emoji: string; photo?: Photo };

const MAX_PICTURES = 2;
const SEARCH = /^(?=.{2,40}$)[a-z][a-z'-]*( [a-z][a-z'-]*){0,2}$/; // one to three plain English words: this is sent to the photo provider
const EMOJI = /^\p{Extended_Pictographic}/u;
const LOOKUP_MS = 1500; // a reply never waits longer than this for its photos
const PHOTO_HOST = 'https://images.pexels.com/';
const PAGE_HOST = 'https://www.pexels.com/';

type Wanted = { word: string; emoji: string; search: string };

/** Keeps the well-formed entries of what the model proposed. */
function wanted(items: unknown): Wanted[] {
  const out: Wanted[] = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue;
    const word = text(item.word, 60);
    const search = text(item.search, 60).toLowerCase();
    const emoji = text(item.emoji, 16);
    const entry = { word, emoji: EMOJI.test(emoji) ? emoji : '', search: SEARCH.test(search) ? search : '' };
    if (word && (entry.emoji || entry.search)) out.push(entry);
  }
  return out.slice(0, MAX_PICTURES);
}

/** One photo search. Returns null when nothing matches; throws when the provider cannot answer. */
async function search(env: Env, term: string): Promise<Photo | null> {
  const response = await fetch(`${env.PICTURES_BASE_URL}/search?per_page=1&query=${encodeURIComponent(term)}`, {
    headers: { Authorization: env.PICTURES_API_KEY },
    signal: AbortSignal.timeout(LOOKUP_MS),
  });
  if (!response.ok) throw new Error(`Pictures error ${response.status}`);
  const body = (await response.json()) as { photos?: { src?: { medium?: unknown }; url?: unknown; photographer?: unknown }[] };
  const found = body.photos?.[0];
  const url = text(found?.src?.medium, 500);
  const page = text(found?.url, 500);
  // The app loads these addresses, so they must be the provider's own.
  if (!url.startsWith(PHOTO_HOST) || !page.startsWith(PAGE_HOST)) return null;
  return { url, page, credit: text(found?.photographer, 60) };
}

/** The photo for a search term: from the shared cache, or looked up and remembered. */
async function photoFor(env: Env, term: string, later: (work: Promise<unknown>) => void): Promise<Photo | undefined> {
  const key = `picture:${term}`;
  const cached = await env.DB.prepare('select value from generated where key = ?').bind(key).first<string>('value');
  if (cached) return (JSON.parse(cached) as Photo | null) ?? undefined;
  try {
    const photo = await search(env, term);
    later(env.DB.prepare('insert or ignore into generated (key, value) values (?, ?)').bind(key, JSON.stringify(photo)).run());
    return photo ?? undefined;
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Pictures error'); // not remembered: the next reply tries again
    return undefined;
  }
}

/** Turns the model's proposals into pictures the app can show. Never fails: a missing photo falls back to the emoji. */
export async function picturesFor(env: Env, items: unknown, later: (work: Promise<unknown>) => void): Promise<Picture[]> {
  const pictures = await Promise.all(
    wanted(items).map(async ({ word, emoji, search: term }): Promise<Picture> => {
      const photo = term && env.PICTURES_API_KEY ? await photoFor(env, term, later) : undefined;
      return photo ? { word, emoji, photo } : { word, emoji };
    }),
  );
  return pictures.filter((p) => p.photo || p.emoji);
}
