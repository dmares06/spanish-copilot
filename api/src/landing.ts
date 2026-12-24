/**
 * The landing page: what the app is for (rehearsing a trip's conversations, not a language course)
 * and where to get it. No scripts and no outside files, so it loads at once and needs no consent banner.
 * The phone on the page is drawn in CSS; swap in real screenshots or a video when there are some.
 */

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const STYLE = `
:root{--blue:#0078C8;--brand:#FF5A36;--brand-soft:#FFE7DF;--ink:#1f1b16;--muted:#6f665c;--bg:#fff8f0;--card:#fff;--line:#eadfd2;--good:#159A66;--good-soft:#DDF5EA}
*{box-sizing:border-box}
body{margin:0;position:relative;font:17px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
header{display:flex;align-items:center;justify-content:space-between;padding:20px 0}
.brand{display:flex;align-items:center;gap:12px;font-weight:800;font-size:20px;text-decoration:none}
.brand img{width:44px;height:44px;border-radius:11px}
.serif{font-family:ui-serif,"New York",Georgia,"Times New Roman",serif;font-weight:700;letter-spacing:-.01em}
h1{font-size:clamp(38px,6.2vw,64px);line-height:1.04;margin:0 0 20px}
h1 em{font-style:italic;color:var(--brand)}
h2{font-size:clamp(28px,3.6vw,40px);line-height:1.12;margin:0 0 14px}
h3{font-size:19px;margin:0 0 6px}
p{margin:0 0 14px}
.lede{font-size:20px;color:var(--muted);max-width:30em}
.eyebrow{font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--brand);margin-bottom:14px}
.hero{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center;padding:36px 0 72px}
.cta{display:inline-flex;align-items:center;gap:10px;padding:15px 26px;border-radius:999px;background:var(--ink);color:#fff;font-weight:800;text-decoration:none;font-size:17px}
.cta.soon{background:var(--card);color:var(--ink);border:2px solid var(--ink)}
.cta:focus-visible,.brand:focus-visible,footer a:focus-visible{outline:3px solid var(--brand);outline-offset:3px}
.fine{font-size:15px;color:var(--muted);margin-top:14px}
.small{font-size:15px;color:var(--muted);margin:0}

.phone{width:min(330px,100%);margin:0 auto;background:var(--ink);border-radius:46px;padding:12px;box-shadow:0 30px 60px -20px rgba(80,40,10,.35);transform:rotate(2deg)}
.screen{background:var(--bg);border-radius:35px;overflow:hidden;min-height:570px;display:flex;flex-direction:column}
.bar{padding:18px 18px 10px;border-bottom:1px solid var(--line)}
.bar b{display:block;font-size:16px}
.bar span{font-size:13px;color:var(--muted)}
.goals{display:flex;gap:6px;padding:10px 14px 0;flex-wrap:wrap}
.goal{font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;background:var(--card);border:1px solid var(--line);color:var(--muted)}
.goal.done{background:var(--good-soft);border-color:transparent;color:var(--good)}
.chat{flex:1;padding:14px;display:flex;flex-direction:column;gap:10px}
.b{max-width:84%;padding:10px 13px;border-radius:18px;font-size:15px;line-height:1.35;font-weight:600}
.b small{display:block;font-weight:500;font-size:12.5px;opacity:.7;margin-top:3px}
.them{background:var(--card);border:1px solid var(--line);border-bottom-left-radius:6px;align-self:flex-start}
.me{background:var(--brand);color:#fff;border-bottom-right-radius:6px;align-self:flex-end}
.tip{align-self:flex-end;font-size:12.5px;font-weight:700;color:var(--good);background:var(--good-soft);padding:6px 10px;border-radius:12px}
.mic{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 0 20px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}
.mic i{width:58px;height:58px;border-radius:50%;background:var(--brand);display:block;position:relative}
.mic i:after{content:"";position:absolute;inset:-7px;border-radius:50%;border:2px solid var(--brand);opacity:.35}
.s1,.s2,.s3,.s4,.s5{opacity:0}
.s1{animation:a1 14s infinite}.s2{animation:a2 14s infinite}.s3{animation:a3 14s infinite}.s4{animation:a4 14s infinite}.s5{animation:a5 14s infinite}
@keyframes a1{0%,3%{opacity:0;transform:translateY(8px)}7%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes a2{0%,20%{opacity:0;transform:translateY(8px)}24%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes a3{0%,36%{opacity:0;transform:translateY(8px)}40%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes a4{0%,54%{opacity:0;transform:translateY(8px)}58%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes a5{0%,66%{opacity:0;transform:translateY(8px)}70%,94%{opacity:1;transform:none}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.s1,.s2,.s3,.s4,.s5{animation:none;opacity:1}}

.sky{position:absolute;top:0;left:0;width:100%;pointer-events:none;overflow:hidden;z-index:2}
.sky>svg{position:absolute;top:0;left:0}
.route{fill:none;stroke:var(--brand);stroke-width:2;stroke-dasharray:2 9;stroke-linecap:round;opacity:.45}
.plane{position:absolute;top:0;left:0;width:var(--size,34px);height:var(--size,34px);transition:transform .25s ease-out;will-change:transform}
.plane svg{display:block;width:100%;height:100%;fill:var(--brand);stroke:#fff;stroke-width:1.4;stroke-linejoin:round;paint-order:stroke;filter:drop-shadow(0 3px 4px rgba(80,40,10,.3))}
.beam{fill:none;stroke:var(--blue);stroke-linecap:round;transition:stroke-dashoffset .25s ease-out,stroke-dasharray .25s ease-out}
.beam0{stroke-width:5;opacity:.22;filter:blur(3px)}
.beam1{stroke-width:7;opacity:.4;filter:blur(2px)}
.beam2{stroke-width:9;opacity:.85;filter:drop-shadow(0 0 6px var(--blue))}
.say{position:absolute;transform:translate(-50%,calc(-100% - 30px)) scale(.9);opacity:0;transition:opacity .25s,transform .25s;background:var(--ink);color:#fff;padding:9px 16px 10px;border-radius:16px;text-align:center;white-space:nowrap;font-size:16px;line-height:1.25;box-shadow:0 8px 20px -8px rgba(80,40,10,.5)}
.say.on{opacity:1;transform:translate(-50%,calc(-100% - 30px))}
.say b{display:block}
.say small{font-size:12px;opacity:.75}
.say:after{content:"";position:absolute;left:50%;bottom:-6px;width:12px;height:12px;background:var(--ink);transform:translateX(-50%) rotate(45deg)}
@media (max-width:860px){.say{font-size:14px;padding:7px 12px 8px;transform:translate(-50%,calc(-100% - 18px)) scale(.9)}.say.on{transform:translate(-50%,calc(-100% - 18px))}}

section{padding:72px 0}
.band{background:var(--card);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.scenes{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:32px}
.scene{background:var(--bg);border:1px solid var(--line);border-radius:22px;padding:22px;display:flex;flex-direction:column;gap:10px}
.scene .where{font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.scene .b{max-width:92%;font-size:15px}
.scene.live{border-color:var(--brand);box-shadow:0 14px 30px -18px rgba(80,40,10,.4)}
.scene{transition:border-color .3s,box-shadow .3s}
.scene .me{align-self:flex-end}
.playing .line{opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s}
.playing .line.said{opacity:1;transform:none}
.deck{display:grid;gap:18px;margin-top:32px}
.pass{display:grid;grid-template-columns:132px 1fr;background:var(--card);border:2px solid var(--ink);border-radius:22px;overflow:hidden}
.pass>div{padding:26px}
.pass .stub{border-right:2px dashed var(--ink);font-size:13px;font-weight:800;letter-spacing:.12em;color:var(--brand);background:var(--brand-soft)}
.pass .stub b{display:block;font-size:44px;letter-spacing:-.02em;line-height:1;color:var(--ink);margin-bottom:6px}
.pass h3{font-size:24px}
.pass .small{font-size:17px}
.stacked.how{padding:0;height:calc(100vh + 150vh)}
.stacked .pin{position:sticky;top:0;height:100vh;height:100svh;display:flex;align-items:center}
.stacked .pin>.wrap{width:100%}
.stacked .deck{display:block;position:relative;height:250px;max-width:820px}
.stacked .pass{position:absolute;inset:0 0 auto 0;min-height:210px;will-change:transform;box-shadow:0 18px 40px -22px rgba(80,40,10,.45)}
.split{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:start}
.list{list-style:none;padding:0;margin:0;display:grid;gap:14px}
.list li{padding-left:30px;position:relative}
.list li:before{position:absolute;left:0;font-weight:800}
.no li:before{content:"✕";color:var(--muted)}
.yes li:before{content:"✓";color:var(--good)}
/* The room below the button is for the plane's last phrase, which must not cover it. */
.last{text-align:center;padding:84px 0 156px}
.last p{color:var(--muted);max-width:32em;margin:0 auto 26px;font-size:19px}
footer{border-top:1px solid var(--line);padding:26px 0 40px;font-size:15px;color:var(--muted);display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between}
footer nav{display:flex;gap:20px}
@media (max-width:860px){
  .hero,.split{grid-template-columns:1fr;gap:40px}
  .hero{padding-top:12px}
  .scenes{grid-template-columns:1fr}
  .pass{grid-template-columns:1fr}
  .pass>div{padding:18px 20px}
  .pass .stub{border-right:0;border-bottom:2px dashed var(--ink);display:flex;align-items:baseline;gap:12px}
  .pass .stub b{font-size:30px;margin:0}
  .stacked .deck{height:300px}
  .stacked .pass{min-height:250px}
  section{padding:56px 0}
  .phone{transform:none}
}
`;

/** Three short conversations, each in the language of the place. `me` marks the traveler's lines. */
const SCENES: { where: string; lines: [text: string, meaning: string, me?: true][] }[] = [
  {
    where: '🏨 Hotel check-in · Madrid',
    lines: [
      ['¡Buenas tardes! ¿Tiene una reserva?', 'Good afternoon! Do you have a reservation?'],
      ['Sí, dos noches, a nombre de Taylor.', 'Yes, two nights, under Taylor.', true],
      ['Perfecto. ¿Me deja su pasaporte?', 'Perfect. May I see your passport?'],
      ['Claro. ¿A qué hora es el desayuno?', 'Of course. What time is breakfast?', true],
      ['De siete a diez. Habitación 204.', 'From seven to ten. Room 204.'],
      ['¡Muchas gracias!', 'Thank you very much!', true],
    ],
  },
  {
    where: '🍝 Dinner · Rome',
    lines: [
      ['Buonasera! Avete prenotato?', 'Good evening! Do you have a booking?'],
      ['Sì, un tavolo per due, alle otto.', 'Yes, a table for two, at eight.', true],
      ['Prego. Avete già scelto?', 'This way. Have you decided?'],
      ['Per me la carbonara, e un bicchiere di rosso.', 'The carbonara for me, and a glass of red.', true],
      ['Ottima scelta. Altro?', 'Great choice. Anything else?'],
      ['No, grazie. Poi il conto, per favore.', 'No, thanks. Then the check, please.', true],
    ],
  },
  {
    where: '🚆 Train station · Kyoto',
    lines: [
      ['こんにちは。どちらまで行かれますか？', 'Hello. Where are you headed?'],
      ['奈良までお願いします。', 'To Nara, please.', true],
      ['片道ですか、往復ですか？', 'One way or round trip?'],
      ['往復でお願いします。何番線ですか？', 'Round trip, please. Which platform?', true],
      ['8番線です。10分後に出発します。', 'Platform 8. It leaves in ten minutes.'],
      ['ありがとうございます！', 'Thank you!', true],
    ],
  },
];

/** `storeUrl`: the app's App Store page; until there is one, the button says the app is coming. */
export function landingPage(env: Env, origin: string): string {
  const name = escape(env.APP_NAME);
  const storeUrl = (env.APP_STORE_URL ?? '').trim();
  const cta = /^https:\/\/apps\.apple\.com\//.test(storeUrl)
    ? `<a class="cta" href="${escape(storeUrl)}"> Download on the App Store</a>`
    : `<span class="cta soon">Coming soon to the App Store</span>`;
  // On an iPhone, Safari shows a banner that opens the app, or its App Store page, once the store link is set.
  const appId = /\/id(\d+)/.exec(storeUrl)?.[1];
  const title = `${name} · Rehearse your trip's conversations`;
  const description = `Check in, order dinner, catch the train. ${env.APP_NAME} lets you practice the conversations your trip will really have, out loud, before you land.`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="website"><meta property="og:url" content="${escape(origin)}/"><meta property="og:site_name" content="${name}">
<meta property="og:image" content="${escape(origin)}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">${appId ? `\n<meta name="apple-itunes-app" content="app-id=${appId}">` : ''}
<link rel="icon" href="/icon.jpg"><link rel="apple-touch-icon" href="/icon.jpg">
<meta name="theme-color" content="#fff8f0"><style>${STYLE}</style></head>
<body>
<div class="wrap">
<header><a class="brand" href="/"><img src="/icon.jpg" alt="" width="44" height="44">${name}</a></header>

<main>
<div class="hero">
  <div>
    <div class="eyebrow">For your next trip</div>
    <h1 class="serif">Rehearse the conversations your trip will <em>actually</em> have.</h1>
    <p class="lede">Checking in. Ordering dinner. Finding the right platform. Practice them out loud with a patient local, before you land.</p>
    <p style="margin-top:28px">${cta}</p>
    <p class="fine">Free to start · No account needed · iPhone</p>
  </div>
  <div class="phone" role="img" aria-label="A practice conversation in the app: checking in at a hotel in Madrid, in Spanish, with the English meaning under each line.">
    <div class="screen" aria-hidden="true">
      <div class="bar"><b>Hotel check-in</b><span>🇪🇸 Madrid · Spanish</span></div>
      <div class="goals"><span class="goal done">✓ Give your name</span><span class="goal">2. Ask about breakfast</span></div>
      <div class="chat">
        <div class="b them s1">¡Buenas tardes! ¿Tiene una reserva?<small>Good afternoon! Do you have a reservation?</small></div>
        <div class="b me s2">Sí, a nombre de Taylor.</div>
        <div class="b them s3">Perfecto. ¿Me deja su pasaporte?<small>Perfect. May I see your passport?</small></div>
        <div class="b me s4">Claro. ¿A qué hora es el desayuno?</div>
        <div class="tip s5">✓ Goal met · you asked about breakfast</div>
      </div>
      <div class="mic"><i></i>Listening… just talk</div>
    </div>
  </div>
</div>
</main>
</div>

<section class="band leg"><div class="wrap">
  <div class="eyebrow">Your itinerary, not a syllabus</div>
  <h2 class="serif">Ten conversations beat ten thousand flashcards.</h2>
  <p class="lede">Tell ${name} where you're going and what you'll do. It builds the scenes you'll walk into and plays the other side.</p>
  <div class="scenes" id="scenes">
    ${SCENES.map((scene) => `<div class="scene"><div class="where">${scene.where}</div>
      ${scene.lines.map(([text, meaning, me]) => `<div class="b ${me ? 'me' : 'them'} line">${text}<small>${escape(meaning)}</small></div>`).join('\n      ')}</div>`).join('\n    ')}
  </div>
</div></section>

<section class="leg how" id="how"><div class="pin"><div class="wrap">
  <div class="eyebrow">How it works</div>
  <h2 class="serif">From booking to boarding.</h2>
  <div class="deck" id="deck">
    <div class="pass"><div class="stub"><b>01</b>PLAN</div><div><h3>Share your trip</h3><p class="small">Paste your itinerary or pick what you'll do. Choose your destination, your date and your level.</p></div></div>
    <div class="pass"><div class="stub"><b>02</b>REHEARSE</div><div><h3>Talk it through</h3><p class="small">Speak out loud in a two-minute scene. Stuck? Ask for a hint, replay a line, or slow it down.</p></div></div>
    <div class="pass"><div class="stub"><b>03</b>LAND READY</div><div><h3>See what's ready</h3><p class="small">After each scene, a coach shows what to say better. Your trip page tracks which conversations you can handle on your own.</p></div></div>
  </div>
</div></div></section>

<section class="band leg"><div class="wrap split">
  <div>
    <div class="eyebrow">Not a language course</div>
    <h2 class="serif">You have a flight in three weeks, not three years.</h2>
    <p class="lede">${name} skips the part where you learn to say “the boy eats an apple” and starts at the front desk.</p>
  </div>
  <div style="display:grid;gap:28px">
    <ul class="list no">
      <li>No alphabet drills or grammar tables</li>
      <li>No hundred-day streak before you can order coffee</li>
      <li>No sign-up: open it and start talking</li>
    </ul>
    <ul class="list yes">
      <li>Scenes built from your own plans, in 20 languages</li>
      <li>Local phrasing for the country you're visiting</li>
      <li>Honest coaching after every conversation</li>
      <li>A trip pass that ends when your trip does: pay once, no subscription</li>
    </ul>
  </div>
</div></section>

<section class="last leg"><div class="wrap">
  <h2 class="serif">Say it before you need it.</h2>
  <p>Your first conversations are free. Try one tonight, and walk up to that counter like you've done it before.</p>
  ${cta}
</div></section>

<div class="wrap leg"><footer>
  <span>© ${new Date().getFullYear()} ${escape(env.LEGAL_ENTITY || env.APP_NAME)}</span>
  <nav><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Support</a></nav>
</footer></div>
<script src="/plane.js" defer></script>
</body></html>`;
}
