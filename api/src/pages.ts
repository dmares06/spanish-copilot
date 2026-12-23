/** The public web pages the App Store asks for: privacy policy, terms of use and support. */
import privacy from '../legal/privacy.md';
import terms from '../legal/terms.md';

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Renders the small subset of Markdown the legal texts use: headings, paragraphs, lists and bold. */
function render(markdown: string): string {
  const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return markdown
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const heading = /^(#{1,2}) (.*)$/.exec(block);
      if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
      const lines = block.split('\n');
      if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n');
}

const STYLE =
  'body{font:17px/1.6 -apple-system,system-ui,sans-serif;color:#1f1b16;background:#fff8f0;margin:0;padding:24px}' +
  'main{max-width:680px;margin:0 auto}h1{font-size:30px;line-height:1.2}h2{font-size:20px;margin-top:32px}' +
  'li{margin:6px 0}a{color:#c8321e}nav{margin-top:40px;font-size:15px}nav a{margin-right:16px}';

/** `card`: how a link to the page looks when it is shared (title, a line of text, and the site's picture). */
function page(env: Env, title: string, body: string, card?: { title: string; text: string; origin: string }): string {
  const share = card
    ? `<meta property="og:title" content="${escape(card.title)}"><meta property="og:description" content="${escape(card.text)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${escape(env.APP_NAME)}">
<meta property="og:image" content="${escape(card.origin)}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · ${escape(env.APP_NAME)}</title><link rel="icon" href="/icon.jpg">${share}<style>${STYLE}</style></head>
<body><main>${body}<nav><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Support</a></nav></main></body></html>`;
}

function fill(env: Env, text: string): string {
  const values: Record<string, string> = {
    APP: env.APP_NAME,
    ENTITY: env.LEGAL_ENTITY || env.APP_NAME,
    EMAIL: env.SUPPORT_EMAIL || '(contact address not set)',
    DATE: env.LEGAL_DATE,
    LAW: env.GOVERNING_LAW || '(not set)',
  };
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}

export const privacyPage = (env: Env) => page(env, 'Privacy Policy', render(fill(env, privacy)));
export const termsPage = (env: Env) => page(env, 'Terms of Use', render(fill(env, terms)));

export function supportPage(env: Env): string {
  const email = escape(env.SUPPORT_EMAIL);
  const contact = email ? `<a href="mailto:${email}">${email}</a>` : '(contact address not set)';
  return page(
    env,
    'Support',
    `<h1>${escape(env.APP_NAME)} support</h1>
<p>Questions, problems or something the app said that it shouldn't have? Write to ${contact} and we'll help.</p>
<h2>Common questions</h2>
<p><strong>How do I cancel?</strong> Subscriptions are managed by Apple: open the Settings app on your iPhone, tap your name, then Subscriptions.</p>
<p><strong>I paid but the app shows the free plan.</strong> Open Settings in the app and tap "Restore purchases".</p>
<p><strong>The microphone doesn't work.</strong> Allow microphone access for the app in your iPhone's Settings. You can also type instead.</p>
<p><strong>How do I delete my data?</strong> Open Settings in the app and tap "Delete my data".</p>`,
  );
}

/**
 * The link a learner sends a travel buddy. Messages only make web links tappable, so the invite is a
 * web page that opens the app with the code filled in, and shows the code to paste if that fails.
 */
export function joinPage(env: Env, code: string, origin: string): string {
  const app = `localspeak://buddy?code=${code}`;
  return page(
    env,
    'Travel buddy invite',
    `<h1>You're invited to practice together</h1>
<p>Someone wants you as their travel buddy on ${escape(env.APP_NAME)}. Practice on the same day to build a shared streak.</p>
<p><a href="${app}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#c8321e;color:#fff;text-decoration:none;font-weight:700">Open in ${escape(env.APP_NAME)}</a></p>
<p>Don't have the app yet? Install ${escape(env.APP_NAME)} from the App Store, then come back and tap the button, or open Me → Travel buddy and paste this code:</p>
<p style="font:600 16px ui-monospace,monospace;word-break:break-all;user-select:all">${code}</p>
<p>The invite expires 24 hours after it was made.</p>`,
    { title: `Be my travel buddy on ${env.APP_NAME}`, text: 'Tap to pair up. Practice on the same day to build a shared streak.', origin },
  );
}
