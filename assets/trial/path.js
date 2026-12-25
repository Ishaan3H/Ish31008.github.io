// Draws one line down the page: forty futures that meet at "now", then the past, one jump per entry.
// It is a jump-diffusion standing on its end. Mostly things drift, and sometimes they don't.

const steps = [...document.querySelectorAll('.step')];
const futures = document.querySelector('.futures');
const verdict = futures.querySelector('.verdict');

const YEARS = 4, FUTURES = 40;

// The same seed always rolls the same numbers (mulberry32).
function dice(seed) {
  const roll = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const bell = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
  return { roll, bell };
}

function svg(tag, attributes = {}, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attributes) element.setAttribute(name, attributes[name]);
  element.append(...children);
  return element;
}

const line = points => 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
const middle = step => { const date = step.querySelector('.when'); return date.offsetTop + date.offsetHeight / 2; };
const months = step => {
  const date = step.querySelector('time')?.dateTime.split('-').map(Number);
  const today = new Date();
  return date ? date[0] * 12 + date[1] - 1 : today.getFullYear() * 12 + today.getMonth();
};

// How long nothing happened for, before each entry. The stylesheet turns it into room.
steps.forEach((step, i) => step.style.setProperty('--months', i ? Math.min(months(steps[i - 1]) - months(step), 60) : 0));

// The past always comes out the same, because the seed never changes.
function drawPast() {
  const { roll, bell } = dice(1905);
  let x = 0;

  steps.forEach((step, i) => {
    step.querySelector(':scope > svg')?.remove();
    const drawing = svg('svg', { 'aria-hidden': true });
    step.append(drawing);

    const { width, height } = drawing.getBoundingClientRect();
    const edge = width / 2 - 4, jump = middle(step);
    const first = i === 0, last = i === steps.length - 1;
    const points = [];

    const drift = (from, to) => {
      points.push([x, from]);
      for (let y = from + 2.6; y < to; y += 2.6) {
        x += bell() * width / 46 - x * 0.05;                          // pulled back to its lane
        x = Math.max(-edge, Math.min(edge, x));
        points.push([x, y]);
      }
      points.push([x, to]);
    };

    if (first) x = 0; else drift(0, jump);
    if (!first) x = -Math.sign(x || 1) * edge * (0.25 + 0.6 * roll());   // the entry itself
    const dot = x;
    if (last) points.push([x, jump]); else drift(jump, height);

    drawing.setAttribute('viewBox', `${-width / 2} 0 ${width} ${height}`);
    drawing.append(svg('path', { d: line(points) }));
    if (first || last) drawing.append(svg('circle', { cx: dot, cy: jump, r: 3.5 }));
  });
}

// The futures never come out the same.
let paths = [], limit = 0;

function drawFutures(seed) {
  const { roll, bell } = dice(seed);
  futures.querySelectorAll('.sky, .year').forEach(old => old.remove());

  const now = steps[0], lane = now.querySelector('svg').getBoundingClientRect();
  const caption = futures.querySelector('p');
  const width = document.documentElement.clientWidth, start = lane.left + lane.width / 2;
  const narrow = start < width / 4;                       // on a phone the lane is at the edge, so lean in
  const height = futures.offsetHeight + middle(now) - (narrow ? caption.offsetTop + caption.offsetHeight : 0);
  const lean = (width / 2 - start) * (narrow ? 1.15 : 0.25);
  const spread = narrow ? width / 4 : Math.min(start, 420) / 2;
  const count = 72, rise = height / count;
  limit = narrow ? width - 20 : caption.getBoundingClientRect().left - 20;

  paths = Array.from({ length: FUTURES }, () => {
    const pull = (lean + bell() * spread) / count;
    let x = start;
    return Array.from({ length: count + 1 }, (_, i) => {
      if (i) x += pull + bell() * rise * 0.95 + (roll() < 1.4 / count ? bell() * 26 : 0);
      return [x, height - i * rise];
    });
  });

  const sky = svg('svg', { class: 'sky', width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': true },
    ...paths.map(points => svg('path', { d: line(points) })));
  sky.style.left = -futures.getBoundingClientRect().left + 'px';
  sky.style.bottom = -middle(now) + 'px';
  futures.prepend(sky);

  const today = new Date();
  for (let year = 1; year < YEARS; year++) {
    const label = Object.assign(document.createElement('span'), { className: 'year', ariaHidden: 'true' });
    label.textContent = today.toLocaleString('en', { month: 'short' }).toLowerCase() + ' ' + (today.getFullYear() + year);
    label.style.bottom = height * year / YEARS - middle(now) + 'px';
    futures.append(label);
  }
  settle();
}

const highlight = chosen => [...futures.querySelector('.sky').children]
  .forEach((path, i) => path.classList.toggle('alright', i === chosen));

// Left alone, the one that looks alright is the one that gets furthest to the right without leaving.
function settle() {
  const furthest = paths.map(points => Math.max(...points.map(([x]) => x)));
  const within = furthest.map(x => x < limit ? x : 0);
  highlight(within.indexOf(Math.max(...within)));
  verdict.textContent = 'one of them looks alright';
}

futures.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || event.target.closest('p')) return settle();
  const { left, top } = futures.querySelector('.sky').getBoundingClientRect();
  const x = event.clientX - left, y = event.clientY - top;
  const height = paths[0][0][1], step = Math.round((height - y) / (height - paths[0].at(-1)[1]) * (paths[0].length - 1));
  if (step < 2 || step >= paths[0].length) return settle();
  const distances = paths.map(points => Math.abs(points[step][0] - x));
  const nearest = Math.min(...distances);
  if (nearest > 24) return settle();
  highlight(distances.indexOf(nearest));
  verdict.textContent = 'or maybe this one';
});
futures.addEventListener('pointerleave', settle);
futures.querySelector('button').addEventListener('click', () => drawFutures(Date.now()));

// Draw, and draw again when the words settle or the window changes. A resize keeps the same futures.
const seed = Date.now();
let drawnAt = 0;
function draw() {
  drawPast();
  if (drawnAt !== innerWidth) { drawnAt = innerWidth; drawFutures(seed); }
}
draw();
document.fonts.ready.then(draw);
addEventListener('resize', draw);
