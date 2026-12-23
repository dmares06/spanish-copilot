/**
 * The landing page's plane: it follows a dashed route down the page as the visitor scrolls. The route
 * runs down the side margins and crosses over in the empty space between sections, so it stays off
 * the text. At each crossing the plane pauses and a phrase in another language appears above it.
 * Behind it, letters from other alphabets trail off in the logo's blue, drop a little and fade.
 * Served as /plane.js. Without scripts, or with reduced motion, the page simply has no plane.
 */
export const PLANE_JS = String.raw`(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var legs = document.querySelectorAll('.leg');
  if (!legs.length || !document.createElementNS) return;
  var PHRASES = [
    ['¿Dónde está la estación?', 'Spanish · Where is the station?'],
    ['Un caffè, per favore.', 'Italian · A coffee, please.'],
    ['これをください。', 'Japanese · This one, please.'],
    ['L’addition, s’il vous plaît.', 'French · The check, please.'],
    ['Gute Reise!', 'German · Have a good trip!']
  ];
  var LETTERS = 'ñ é ü ß ç ø å あ の 旅 語 한 글 Ж д ω λ ع س ह क ¿ ¡ ê ã'.split(' ');
  var TRAIL_GAP = 16, TRAIL_MAX = 60; // pixels flown between letters; letters on the page at once
  var NS = 'http://www.w3.org/2000/svg';
  var DWELL = 70; // how far the page scrolls while the plane waits at a stop

  var layer = document.createElement('div');
  layer.className = 'sky';
  layer.setAttribute('aria-hidden', 'true');
  var svg = document.createElementNS(NS, 'svg');
  var route = document.createElementNS(NS, 'path');
  route.setAttribute('class', 'route');
  svg.appendChild(route);
  var plane = document.createElement('div');
  plane.className = 'plane';
  plane.innerHTML = '<svg viewBox="0 0 24 24"><path d="M22.5 12 15 9.4 10 2H7.6l2.9 7.2L5 9 3 6.4H1.4L3 12l-1.6 5.6H3L5 15l5.5-.2L7.6 22H10l5-7.4z"/></svg>';
  var bubble = document.createElement('div');
  bubble.className = 'say';
  layer.appendChild(svg);
  layer.appendChild(plane);
  layer.appendChild(bubble);
  document.body.appendChild(layer);

  var points = [], stops = [], inY = [], outY = [], shown = -1, small = false, lastAt = null, letter = 0;

  function layout() {
    var width = document.documentElement.clientWidth;
    var height = document.documentElement.scrollHeight;
    var content = Math.min(width, 1080);
    var gutter = (width - content) / 2 + 24; // free space beside the text
    var left = Math.max(15, gutter / 2), right = width - left, mid = width / 2;
    layer.style.height = height + 'px';
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    var size = Math.min(54, Math.max(28, gutter - 12)); // as large as the margin beside the text allows
    plane.style.setProperty('--size', size + 'px');
    small = size < 40;

    stops = [];
    var side = right, d = 'M' + right + ' 64';
    for (var i = 0; i < legs.length; i++) {
      var top = legs[i].getBoundingClientRect().top + scrollY;
      var last = i === legs.length - 1;
      var pad = parseFloat(getComputedStyle(legs[i]).paddingTop) || 56;
      var h = Math.min(56, pad * 0.75);
      var y = last ? top - 26 : top; // the last stop sits just above the footer
      var other = side === right ? left : right;
      d += ' L' + side + ' ' + (y - h);
      d += ' C' + side + ' ' + y + ' ' + (side + mid) / 2 + ' ' + y + ' ' + mid + ' ' + y;
      stops.push(y);
      if (!last) d += ' C' + (mid + other) / 2 + ' ' + y + ' ' + other + ' ' + y + ' ' + other + ' ' + (y + h);
      side = other;
    }
    route.setAttribute('d', d);

    points = [];
    var total = route.getTotalLength();
    for (var s = 0; s <= total; s += 4) points.push(route.getPointAtLength(s));
    points.push(route.getPointAtLength(total));

    // Where the plane is for a given place on the page: it waits at each stop while the page scrolls past.
    inY = [Math.min(innerHeight * 0.35, stops[0] - DWELL - 1)];
    outY = [64];
    for (var k = 0; k < stops.length; k++) {
      inY.push(stops[k] - DWELL, stops[k] + DWELL);
      outY.push(stops[k], stops[k]);
    }
    move();
  }

  function routeY(target) {
    if (target <= inY[0]) return outY[0];
    for (var i = 1; i < inY.length; i++) {
      if (target <= inY[i]) return outY[i - 1] + (outY[i] - outY[i - 1]) * (target - inY[i - 1]) / (inY[i] - inY[i - 1] || 1);
    }
    return outY[outY.length - 1];
  }

  function move() {
    if (!points.length) return;
    var max = document.documentElement.scrollHeight - innerHeight;
    var progress = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    var target = scrollY + innerHeight * (0.35 + 0.5 * progress);
    var y = routeY(target);
    var lo = 0, hi = points.length - 1;
    while (lo < hi) { var m = (lo + hi) >> 1; if (points[m].y < y) lo = m + 1; else hi = m; }
    var at = points[lo], ahead = points[Math.min(points.length - 1, lo + 3)], behind = points[Math.max(0, lo - 3)];
    var angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180 / Math.PI;
    var flip = Math.abs(angle) > 90 ? ' scaleY(-1)' : '';
    plane.style.transform = 'translate(' + at.x + 'px,' + at.y + 'px) translate(-50%,-50%) rotate(' + angle + 'deg)' + flip;

    // The trail: a letter left behind every few pixels flown. Each drops a little and fades (see .glyph).
    if (!lastAt) lastAt = { x: at.x, y: at.y };
    var flown = Math.hypot(at.x - lastAt.x, at.y - lastAt.y);
    if (flown > 600) lastAt = { x: at.x, y: at.y }; // a jump (a resize, a link to another part): no trail
    else if (flown >= TRAIL_GAP && layer.getElementsByClassName('glyph').length < TRAIL_MAX) {
      var g = document.createElement('span');
      g.className = 'glyph';
      g.textContent = LETTERS[letter++ % LETTERS.length];
      g.style.left = lastAt.x + 'px';
      g.style.top = lastAt.y + 'px';
      g.style.fontSize = (small ? 13 : 18) + (letter % 3) * 3 + 'px';
      g.style.setProperty('--dx', ((letter * 37) % 28 - 14) + 'px');
      g.style.setProperty('--dy', (small ? 44 : 70) + (letter * 53) % 40 + 'px');
      g.style.setProperty('--turn', ((letter * 71) % 50 - 25) + 'deg');
      g.addEventListener('animationend', function () { g.remove(); });
      layer.insertBefore(g, plane);
      lastAt = { x: at.x, y: at.y };
    }

    var stop = -1;
    for (var i = 0; i < stops.length; i++) if (Math.abs(target - stops[i]) <= DWELL || (i === stops.length - 1 && target > stops[i])) stop = i;
    if (stop !== shown) {
      shown = stop;
      if (stop >= 0) {
        var phrase = PHRASES[stop % PHRASES.length];
        bubble.innerHTML = '';
        var b = document.createElement('b'); b.textContent = phrase[0];
        var small = document.createElement('small'); small.textContent = phrase[1];
        bubble.appendChild(b); bubble.appendChild(small);
        bubble.style.left = document.documentElement.clientWidth / 2 + 'px';
        bubble.style.top = stops[stop] + 'px';
      }
      bubble.classList.toggle('on', stop >= 0);
    }
  }

  var queued = false;
  addEventListener('scroll', function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; move(); });
  }, { passive: true });
  addEventListener('resize', layout);
  addEventListener('load', layout);
  layout();
})();
`;
