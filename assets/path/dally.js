// Click "dilly-dallying" and one of the futures is yours. Hold to build, let go to dilly-dally.
// It's the same jumpy walk as the rest of the page, except that this time someone is steering it.

import { dice, futures, line, now, path, say, svg } from './path.js';

// --- the rules ------------------------------------------------------------------
// Positions are in pixels: up is time passing, across is how hard you're working.

const YEAR = 240, STEP = 1 / 60;
const born = () => ({ up: 0, across: 0, speed: 0, seconds: 0, points: [[0, 0]], ended: '' });

// Broke on the left, burnt out on the right, and a bit less room every year.
function walls(up, middle) {
  const half = Math.max(34, 118 - up / YEAR * 9), eased = Math.min(up / 220, 1);
  const centre = middle * eased * eased * (3 - 2 * eased);
  return [centre - half, centre + half];
}

function live(life, building, middle, { roll, bell }) {
  life.seconds += STEP;
  const push = 210 + 42 * Math.min(life.seconds, 10);          // life starts easy and speeds up
  life.up += (62 + life.seconds * 2.4) * STEP;
  life.speed += ((building ? push : -push) - life.speed * 1.7) * STEP;
  life.across += life.speed * STEP + bell() * 1.6;
  life.points.push([life.up, life.across]);
  if (roll() < (0.2 + life.seconds * 0.02) * STEP) {           // and sometimes something just happens
    life.across += bell() * 24;
    life.points.push([life.up, life.across]);
  }
  const [broke, burnt] = walls(life.up, middle);
  if (life.across < broke) life.ended = 'went broke';
  if (life.across > burnt) life.ended = 'burnt out';
}

// --- the page -------------------------------------------------------------------

const month = up => new Date(Date.now() + up / YEAR * 365.25 * 864e5).toLocaleString('en', { month: 'long', year: 'numeric' }).toLowerCase();
const leave = `<button type="button">get back to work</button>`;
const how = matchMedia('(pointer: coarse)').matches ? 'hold anywhere' : 'hold space, or the mouse button,';

// the word itself is the way in: whichever one has class="dally" on the page
const marked = document.querySelector('.dally'), word = document.createElement('button');
word.type = 'button';
word.className = 'dally';
word.textContent = marked?.textContent;
word.addEventListener('click', open);
marked?.replaceWith(word);

const luck = dice(Date.now());
const status = say('');
status.className = 'life';
status.hidden = true;
status.addEventListener('click', event => { if (event.target.closest('button')) close(); });

const hands = Object.assign(document.createElement('div'), { className: 'hands', tabIndex: -1, role: 'application', ariaLabel: 'hold space to build, let go to dilly-dally, escape to stop' });
hands.addEventListener('pointerdown', hold);
hands.addEventListener('contextmenu', event => event.preventDefault());

const trace = points => 'M' + points.map(([up, across]) => `${across.toFixed(1)} ${(-up).toFixed(1)}`).join('L');
let life, building, middle, reach, world, trail, tip, frame, last, owed, over;
let best = 0;
try { best = Number(localStorage.dally) || 0; } catch { /* then it only remembers until you leave */ }

function open() {
  scrollTo({ top: 0 });
  line.classList.add('dallying');
  status.hidden = false;
  status.innerHTML = `${how} to build. let go to <span>dilly-dally</span>. too far left is broke, too far right is burnt out. or ${leave}`;
  document.body.append(hands);
  hands.focus({ preventScroll: true });
  life = null;

  const dot = now(), around = futures.getBoundingClientRect(), page = document.documentElement.clientWidth;
  ({ reach } = path.room(dot));
  middle = dot.x < page / 4 ? page / 2 - dot.x : 60;

  const heights = Array.from({ length: 400 }, (_, i) => i * 24 + 26), wall = side => 'M' + heights.map(up => `${walls(up, middle)[side].toFixed(1)} ${-up}`).join('L');
  const years = Array.from({ length: 39 }, (_, i) => {
    const label = svg('text', { x: around.left - dot.x, y: -(i + 1) * YEAR });
    label.textContent = month((i + 1) * YEAR).replace(/^(...)\S*/, '$1');
    return label;
  });
  tip = svg('circle', { r: 3.5 });
  world = svg('svg', { class: 'world', width: page, height: reach, viewBox: `${-dot.x} ${-reach} ${page} ${reach}`, 'aria-hidden': true },
    svg('g', {}, ...[0, 1].map(side => svg('path', { class: 'wall', d: wall(side) })), ...years, tip));
  world.style.left = -around.left + 'px';
  world.style.top = dot.y - reach - around.top + 'px';
  futures.append(world);
}

function close() {
  cancelAnimationFrame(frame);
  line.classList.remove('dallying');
  status.hidden = true;
  hands.remove();
  world?.remove();
  world = null;
  word.focus({ preventScroll: true });
}

function hold() {
  building = true;
  if (life && !(life.ended && performance.now() - over > 500)) return;
  status.ariaLive = 'off';                                     // the months go by too fast to read out
  trail?.setAttribute('class', 'ghost');                       // the last one becomes one of the futures
  trail = svg('path');
  tip.before(trail);
  life = born();
  last = performance.now();
  owed = 0;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(play);
}

function play(time) {
  owed = Math.min(owed + (time - last) / 1000, 0.1);
  last = time;
  for (; owed >= STEP && !life.ended; owed -= STEP) live(life, building, middle, luck);

  const seen = Math.max(0, life.up - reach * 0.55), first = life.points.findIndex(([up]) => up > seen - 30);
  world.firstChild.setAttribute('transform', `translate(0 ${seen.toFixed(1)})`);
  world.style.setProperty('--near', Math.max(0, 1 - seen / 60));
  trail.setAttribute('d', trace(life.points.slice(first)));
  tip.setAttribute('cx', life.across);
  tip.setAttribute('cy', -life.up);

  if (life.ended) return finish();
  const [broke, burnt] = walls(life.up, middle), share = (life.across - broke) / (burnt - broke);
  status.textContent = `${month(life.up)}. ${share < 0.22 ? `money's tight` : share > 0.78 ? `you're tired` : `you're fine`}.`;
  frame = requestAnimationFrame(play);
}

function finish() {
  over = performance.now();
  trail.setAttribute('d', trace(life.points));                  // all of it, for when it's a faint one
  const record = life.up > best, former = best;
  if (record) best = life.up;
  try { localStorage.dally = best; } catch { /* fine */ }
  const compared = !former ? '' : record ? ` that's the best yet.` : ` the best so far is ${month(best)}.`;
  status.ariaLive = 'polite';
  status.innerHTML = `you ${life.ended} in ${month(life.up)}.${compared} hold to go again, or ${leave}`;
}

addEventListener('pointerup', () => { building = false; });
addEventListener('pointercancel', () => { building = false; });
addEventListener('blur', () => { building = false; });
addEventListener('keyup', () => { building = false; });
addEventListener('keydown', event => {
  if (!world) return;
  if (event.key === 'Escape') return close();
  if (event.target.closest?.('button') || ![' ', 'Enter', 'ArrowRight', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  if (!event.repeat) hold();
});

// if the page changes shape, so would the walls
const shape = () => innerWidth + ' ' + futures.offsetHeight;
let was = shape();
line.addEventListener('drawn', () => {
  if (world && shape() !== was) close();
  was = shape();
});
