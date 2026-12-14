import { fail } from './errors';

const dayMs = 86400000;
const hash = async (code: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
};

type Link = {
  host: string; guest: string | null; host_day: number | null; guest_day: number | null;
  expires: number | null; shared_day: number | null; streak: number;
};

export async function disconnect(db: D1Database, user: string) {
  await db.prepare('DELETE FROM buddy_links WHERE host=?1 OR guest=?1').bind(user).run();
}

// Membership always comes from the signed session. Never return identifiers or accept a target ID.
export async function buddy(db: D1Database, user: string, action: string, code = '', now = Date.now()) {
  const today = Math.floor(now / dayMs);
  if (action === 'leave') {
    await disconnect(db, user);
    return { status: 'none' };
  }
  if (action === 'invite') {
    const invite = crypto.randomUUID().replaceAll('-', '');
    const expires = now + dayMs;
    const changed = await db.prepare(`INSERT INTO buddy_links (host, invite_hash, expires)
      SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM buddy_links WHERE guest=?1)
      ON CONFLICT(host) DO UPDATE SET invite_hash=excluded.invite_hash, expires=excluded.expires
      WHERE buddy_links.guest IS NULL`).bind(user, await hash(invite), expires).run();
    if (!changed.meta.changes) fail(409, 'Disconnect your current buddy first.');
    return { status: 'pending', invite, expires };
  }
  if (action === 'join') {
    const changed = await db.prepare(`UPDATE buddy_links SET guest=?1, invite_hash=NULL, expires=NULL
      WHERE invite_hash=?2 AND expires>?3 AND guest IS NULL AND host<>?1
      AND NOT EXISTS (SELECT 1 FROM buddy_links WHERE guest=?1 OR host=?1)`)
      .bind(user, await hash(code), now).run();
    if (!changed.meta.changes) fail(409, 'Invite unavailable. Cancel any existing invite or connection and check the code.');
  }
  if (action === 'practice') {
    // In one statement the second partner to check in increments the streak exactly once.
    await db.prepare(`UPDATE buddy_links SET
      host_day=CASE WHEN host=?1 THEN ?2 ELSE host_day END,
      guest_day=CASE WHEN guest=?1 THEN ?2 ELSE guest_day END,
      streak=CASE WHEN (CASE WHEN host=?1 THEN guest_day ELSE host_day END)=?2 AND shared_day IS NOT ?2
        THEN CASE WHEN shared_day=?2-1 THEN streak+1 ELSE 1 END ELSE streak END,
      shared_day=CASE WHEN (CASE WHEN host=?1 THEN guest_day ELSE host_day END)=?2 THEN ?2 ELSE shared_day END
      WHERE guest IS NOT NULL AND (host=?1 OR guest=?1)`).bind(user, today).run();
  }
  const row = await db.prepare('SELECT * FROM buddy_links WHERE host=?1 OR guest=?1').bind(user).first<Link>();
  if (!row) return { status: 'none' };
  if (!row.guest) {
    if ((row.expires ?? 0) <= now) {
      await db.prepare('DELETE FROM buddy_links WHERE host=? AND guest IS NULL AND expires<=?').bind(user, now).run();
      return { status: 'none' };
    }
    return { status: 'pending', expires: row.expires };
  }
  return {
    status: 'paired',
    mine: (row.host === user ? row.host_day : row.guest_day) === today,
    theirs: (row.host === user ? row.guest_day : row.host_day) === today,
    streak: row.shared_day !== null && today - row.shared_day <= 1 ? row.streak : 0,
  };
}
