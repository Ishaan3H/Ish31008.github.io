// Draws one line down the page: forty futures that meet at "now", then the past, one jump per entry.
// It is a jump-diffusion standing on its end. Mostly things drift, and sometimes they don't.
//
// A position is [along, across]. Along is time, in pixels: the past counts up and the future is
// below zero. Across is how far the line has wandered, and more is better. Only place() knows
// which way up that is on the page.

export const line = document.querySelector('.line');
export const steps = [...line.querySelectorAll('.step')];
export const futures = line.querySelector('.futures');
const caption = futures.querySelector('.caption'), verdict = caption.querySelector('.verdict');

const YEARS = 4, FUTURES = 40;

// What the other scripts on the page may change. Nothing is drawn until they have all had their turn.
export const path = {
  // the past
  lying: false,                                    // time runs right to left, not downwards
  lane: broad => broad,                            // how far the line may wander, given how broad its drawing is
  centre: step => along => 0,                      // where it wants to be, at any point of a step
  entry: step => middle(step.querySelector('.when')),       // how far into its step an entry happens
  jump: ({ c, home, edge, roll }) => home - Math.sign(c - home || 1) * edge * (0.25 + 0.6 * roll()),
  walk({ from, to, c, home, edge, lane, bell }) {
    const points = [[from, c]];
    for (let a = from + 2.6; a < to; a += 2.6) {
      c += bell() * lane / 46 - (c - home(a)) * 0.05;       // pulled back to its lane
      c = Math.max(home(a) - edge, Math.min(home(a) + edge, c));
      points.push([a, c]);
    }
    return [...points, [to, c]];
  },
  // the futures
  luck: 0, nerves: 1, surprises: 1.4,
  strides: reach => 72,                            // how many it takes to get to the edge of the page
  floor: null,                                     // how far down is too far, from now (0) to the edge of the page (1)
  room,                                            // how much of that there is. see below
  verdict: () => 'one of them looks alright',
  // what was drawn, for scripts that follow the line. each draw also fires "drawn" on .line
  past: [], ahead: [], drawn: null,
};

export const place = (along, across) => path.lying ? [-along, -across] : [across, along];
const middle = element => element.offsetTop + element.offsetHeight / 2;

// The same seed always rolls the same numbers (mulberry32).
export function dice(seed) {
  const roll = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const bell = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
  return { roll, bell };
}

export function svg(tag, attributes = {}, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attributes) element.setAttribute(name, attributes[name]);
  element.append(...children);
  return element;
}

export const trace = points => 'M' + points
  .map(([along, across]) => place(along, across).map(n => n.toFixed(1)).join(' ')).join('L');

// One more line in the caption, for a script with something to say or something to press.
export function say(html) {
  const p = document.createElement('p');
  p.innerHTML = html;
  caption.append(p);
  return p;
}

// --- when things happened -------------------------------------------------------

const month = step => {
  const [year, number] = step.querySelector('time')?.dateTime.split('-').map(Number)
    ?? [new Date().getFullYear(), new Date().getMonth() + 1];
  return year * 12 + number - 1;
};

// How long nothing happened for, before each entry. The stylesheet turns it into room.
steps.forEach((step, i) => step.style.setProperty('--months', i ? Math.min(month(steps[i - 1]) - month(step), 60) : 0));

// Entries only know their month, so the ones that share a month share it out evenly.
const dates = steps.map((step, i) => {
  if (!i) return Date.now();
  const same = steps.filter((other, j) => j && month(other) === month(step));
  const days = (same.length - same.indexOf(step) - 0.5) / same.length * 30;
  return new Date(Math.floor(month(step) / 12), month(step) % 12, 1 + days).getTime();
});

// --- the past -------------------------------------------------------------------
// It always comes out the same, because the seed never changes.

function drawPast() {
  const { roll, bell } = dice(1905);

  const rows = steps.map(step => {
    step.querySelector(':scope > svg')?.remove();
    const drawing = svg('svg', { 'aria-hidden': true });
    step.append(drawing);
    const { width, height } = drawing.getBoundingClientRect();
    const [long, broad] = path.lying ? [width, height] : [height, width];
    drawing.setAttribute('viewBox', path.lying ? `${-width} ${-height / 2} ${width} ${height}` : `${-width / 2} 0 ${width} ${height}`);
    return { step, drawing, long, lane: path.lane(broad), entry: path.entry(step), home: path.centre(step) };
  });

  // the date at any point of a row, counting evenly between one entry and the next
  const between = (i, a) => {
    const newer = rows[i - 1], older = rows[i];
    if (!newer || !older) return dates[newer ? i - 1 : i];
    const stretch = newer.long - newer.entry + older.entry;
    return dates[i - 1] + (dates[i] - dates[i - 1]) * a / stretch;
  };

  let c = rows[0].home(rows[0].entry);
  path.past = rows.map((row, i) => {
    const { step, drawing, long, lane, entry, home } = row;
    const edge = lane / 2 - 4, first = i === 0, last = i === rows.length - 1;
    const newer = rows[i - 1];
    const date = a => a < entry ? between(i, a + newer.long - newer.entry) : between(i + 1, a - entry);
    const walk = (from, to) => path.walk({ from, to, c, home, edge, lane, roll, bell, date });
    let points = [];

    if (!first) {
      points = walk(0, entry);
      c = path.jump({ c: points.at(-1)[1], home: home(entry), edge, roll });
    }
    const at = points.length;
    points.push(...(last ? [[entry, c]] : walk(entry, long)));
    c = points.at(-1)[1];

    drawing.append(svg('path', { d: trace(points) }));
    if (first || last) {
      const [cx, cy] = place(...points[at]);
      drawing.append(svg('circle', { cx, cy, r: 3.5 }));
    }
    return { step, drawing, points, at, long, lane, home: home(entry), date };
  });
}

// --- the futures ----------------------------------------------------------------
// They never come out the same.

let seed = Date.now();

// Where the dot is, on the screen.
export function now() {
  const { x, y, width, height } = path.past[0].drawing.querySelector('circle').getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

// The room there is, seen from the dot: how far ahead and to either side, which way the futures
// lean, how far apart they get, and how high the good one can go before it's behind the caption.
function room(dot) {
  const words = caption.getBoundingClientRect(), page = document.documentElement.clientWidth;
  const narrow = dot.x < page / 4;                           // on a phone the lane is at the edge, so lean in
  return {
    reach: dot.y - (narrow ? words.bottom : futures.getBoundingClientRect().top),
    low: -dot.x,
    high: page - dot.x,
    lean: (page / 2 - dot.x) * (narrow ? 1.15 : 0.25),
    spread: narrow ? page / 4 : Math.min(dot.x, 420) / 2,
    limit: (narrow ? page : words.left) - 20 - dot.x,
  };
}

export function drawFutures(fresh = true) {
  const { roll, bell } = dice(seed);
  const around = futures.getBoundingClientRect(), space = path.room(now()), { reach, low, high, lean, spread } = space;

  const count = path.strides(reach), rise = reach / count, floor = path.floor?.(space) ?? (() => -Infinity);
  path.drawn = { reach, floor };
  path.ahead = Array.from({ length: FUTURES }, () => {
    const pull = (lean + (bell() + path.luck) * spread) / count, points = [[0, 0]];
    let c = 0, bust = false;
    for (let i = 1; i <= count; i++) {
      // always four rolls a step, so changing the odds bends the same futures instead of dealing new ones
      const push = bell(), chance = roll(), shock = bell(), nerve = roll();
      if (!bust) {
        c += pull + push * rise * 0.95 * path.nerves + (chance < path.surprises / count ? shock * 26 : 0);
        const bottom = floor(i / count);
        if (c < bottom) {
          bust = nerve < 0.35;                                // sometimes you bounce, sometimes you don't
          c = bust ? bottom : 2 * bottom - c;
        }
      }
      points.push(bust && points.bust ? points.at(-1) : [-i * rise, c]);
      points.bust ||= bust;
    }
    return points;
  });

  // a new sky, or the old one with its lines bent
  let sky = futures.querySelector('.sky');
  if (fresh || !sky) {
    const [x1, y1] = place(-reach, low), [x2, y2] = place(0, high);
    const x = Math.min(x1, x2), y = Math.min(y1, y2), width = Math.abs(x1 - x2), height = Math.abs(y1 - y2);
    futures.querySelectorAll('.sky, .year').forEach(old => old.remove());
    sky = svg('svg', { class: 'sky', width, height, viewBox: `${x} ${y} ${width} ${height}`, 'aria-hidden': true },
      ...path.ahead.map(() => svg('path')));
    const dot = now();
    sky.style.left = dot.x + x - around.left + 'px';
    sky.style.top = dot.y + y - around.top + 'px';
    futures.prepend(sky);

    const today = new Date();
    for (let year = 1; year < YEARS; year++) {
      const [x, y] = place(-reach * year / YEARS, 0);
      const label = Object.assign(document.createElement('span'), { className: 'year', ariaHidden: 'true' });
      label.textContent = today.toLocaleString('en', { month: 'short' }).toLowerCase() + ' ' + (today.getFullYear() + year);
      label.style.setProperty('--x', dot.x + x - around.left + 'px');
      label.style.setProperty('--y', dot.y + y - around.top + 'px');
      futures.append(label);
    }
  }
  path.ahead.forEach((points, i) => sky.children[i].setAttribute('d', trace(points)));
  settle();
}

const highlight = chosen => [...futures.querySelectorAll('.sky > path')]
  .forEach((future, i) => future.classList.toggle('alright', i === chosen));

// Left alone, the one that looks alright is the one that does best without leaving the page.
function settle() {
  const { limit } = path.room(now());
  const best = path.ahead.map(points => points.bust ? -Infinity : Math.max(...points.map(([, c]) => c)));
  const within = best.map(c => c < limit ? c : -Infinity);
  highlight(within.indexOf(Math.max(...within)));
  verdict.textContent = path.verdict(path.ahead);
}

futures.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || event.target.closest('.caption')) return settle();
  const dot = now(), x = event.clientX - dot.x, y = event.clientY - dot.y;
  const [ahead, across] = path.lying ? [x, -y] : [-y, x];
  const step = Math.round(ahead / -path.ahead[0][1][0]);
  if (step < 2 || step >= path.ahead[0].length) return settle();
  const distances = path.ahead.map(points => Math.abs(points[step][1] - across));
  const nearest = Math.min(...distances);
  if (nearest > 24) return settle();
  const chosen = distances.indexOf(nearest);
  highlight(chosen);
  verdict.textContent = path.ahead[chosen].bust ? 'not this one' : 'or maybe this one';
});
futures.addEventListener('pointerleave', settle);
caption.querySelector('.again').addEventListener('click', () => { seed = Date.now(); drawFutures(); line.dispatchEvent(new Event('drawn')); });

// --- draw, and draw again when the words settle or the window changes ------------
// A resize keeps the same futures. They're only drawn again if there's more or less room for them,
// so a phone hiding its address bar doesn't count, and they only make an entrance once.

let drawnFor = '';
export function draw(event) {
  drawPast();
  const { reach, low, high } = path.room(now()), size = [reach, low, high].map(Math.round).join(' ');
  if (size !== drawnFor) {
    drawnFor = size;
    drawFutures();
    if (event?.type === 'resize') futures.querySelector('.sky').style.animation = 'none';
  }
  line.dispatchEvent(new Event('drawn'));
}
addEventListener('DOMContentLoaded', () => {
  draw();
  document.fonts.ready.then(() => draw());
  addEventListener('resize', draw);
});
