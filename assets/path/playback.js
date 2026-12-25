// Plays the line from the start. The page follows the tip of it and every entry turns up when the
// line does. With the sound on, each one plucks a note, and which way it jumped is how high.

import { futures, line, path, say } from './path.js';

const TRAVEL = 16000, REST = 450, JUMP = 160;   // milliseconds: on the way, at each entry, and there before it jumps
const SCALE = [0, 2, 4, 7, 9];                  // there are no wrong notes in this one

const month = time => new Date(time).toLocaleString('en', { month: 'short', year: 'numeric' }).toLowerCase();
const add = (tag, className) => line.parentElement.appendChild(Object.assign(document.createElement(tag), { className }));

const note = say(`or <span class="offer"><button type="button">watch how it got here</button>,</span> <button type="button">with sound</button> if you like.`);
const [quiet, loud] = note.querySelectorAll('button');
quiet.addEventListener('click', () => play());
loud.addEventListener('click', () => play(new AudioContext()));

// a page that scrolls by itself is no fun if moving things make you ill
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const offer = () => { note.hidden = calm.matches; };
calm.addEventListener('change', offer);
offer();

// Every entry, oldest first: where it is on the page, when the tip gets there, when it moves on
// and how high its note is.
function plan() {
  let time = 800;
  const stops = path.past.map(row => ({ row, top: row.step.offsetTop, y: row.step.offsetTop + row.points[row.at][0] })).reverse();
  const pace = TRAVEL / (stops[0].y - stops.at(-1).y);
  stops.forEach((stop, i) => {
    stop.next = stops[i + 1];
    stop.arrive = time;
    stop.leave = time + REST;
    time = stop.leave + (stop.next ? (stop.y - stop.next.y) * pace : 0);
  });
  // whoever jumped furthest left gets the lowest note, furthest right the highest
  const landed = stops.map(({ row }) => row.points[Math.max(row.at - 1, 0)][1] - row.home);
  const low = Math.min(...landed), high = Math.max(...landed);
  stops.forEach((stop, i) => { stop.height = (landed[i] - low) / (high - low); });
  return stops;
}

// Everything there is to know about one moment of it.
export function moment(stops, time) {
  const stop = stops.findLast(({ arrive }) => arrive <= time) ?? stops[0], { row, next } = stop;
  const jumped = time >= stop.arrive + JUMP;
  if (!next || time < stop.leave) {
    const [along, c] = row.points[Math.max(row.at - (jumped ? 1 : 0), 0)];
    return { stop, jumped, travels: false, y: stop.y, row, along, c, scroll: next ? 1 : 0 };
  }
  const t = (time - stop.leave) / (next.arrive - stop.leave), eased = t * t * (3 - 2 * t);
  const y = stop.y + (next.y - stop.y) * eased, on = y >= stop.top ? stop : next;
  const [along, c] = on.row.points.findLast(([along]) => along <= y - on.top) ?? on.row.points[0];
  return { stop, jumped, travels: true, y, row: on.row, along, c, scroll: next.next ? 1 : 1 - eased };   // the last stretch ends at the top
}

let playing;

function play(sound) {
  playing?.end();
  const began = performance.now();
  const tip = add('span', 'tip'), date = add('span', 'date'), stop = add('button', 'stop');
  let stops = plan(), frame, scrolled, heard;

  // turn the phone and the line is drawn again somewhere else, so find it and carry on
  const replan = () => { stops = plan(); scrolled = undefined; };
  line.addEventListener('drawn', replan);

  date.ariaHidden = true;
  stop.type = 'button';
  stop.textContent = 'stop';
  line.classList.add('playing');

  const end = finished => {
    cancelAnimationFrame(frame);
    line.removeEventListener('drawn', replan);
    removeEventListener('keydown', escape);
    line.classList.remove('playing');
    path.past.forEach(({ step }) => step.classList.remove('later'));
    [tip, date, stop].forEach(element => element.remove());
    if (finished) {
      scrollTo({ top: 0, behavior: 'instant' });
      futures.querySelector('.again').click();
    }
    if (sound && finished) burst(sound); else sound?.close();
    playing = null;
    quiet.focus({ preventScroll: true });
  };
  const escape = event => { if (event.key === 'Escape') end(); };
  addEventListener('keydown', escape);
  stop.addEventListener('click', () => end());
  stop.focus({ preventScroll: true });

  const draw = () => {
    // if the page isn't where it was left, someone is scrolling, and it's theirs again
    if (scrolled !== undefined && Math.abs(scrollY - scrolled) > 3) return end();
    const time = performance.now() - began, at = moment(stops, time);
    if (time > stops.at(-1).leave) return end(true);

    for (const { row, arrive } of stops) row.step.classList.toggle('later', time < arrive + JUMP);
    if (at.jumped && heard !== at.stop.row.step) {
      heard = at.stop.row.step;
      if (sound) pluck(sound, at.stop.height);
    }
    const lane = at.row.drawing.getBoundingClientRect(), strip = line.getBoundingClientRect();
    const label = at.row.step.querySelector('.when').getBoundingClientRect();
    line.style.setProperty('--horizon', at.y + (at.jumped ? -2 : 2) + 'px');
    tip.style.left = lane.x + lane.width / 2 + at.c - strip.x + 'px';
    tip.style.top = date.style.top = at.y + 'px';
    date.style.left = label.x - strip.x + 'px';
    date.textContent = at.stop.next ? month(at.row.date(at.along)) : 'now';
    date.classList.toggle('travels', at.travels);
    scrollTo({ top: (strip.y + scrollY + at.y - innerHeight * 0.42) * at.scroll, behavior: 'instant' });
    scrolled = scrollY;
    frame = requestAnimationFrame(draw);
  };
  playing = { end };
  draw();
}

// --- the sound ------------------------------------------------------------------
// Two sine waves: the note, and a short bright tick where a finger would have let go of it.

function pluck(sound, height, wait = 0, loudness = 0.16) {
  const step = Math.round(Math.min(Math.max(height, 0), 1) * (SCALE.length * 2));
  const pitch = 220 * 2 ** (Math.floor(step / SCALE.length) + SCALE[step % SCALE.length] / 12);
  const start = sound.currentTime + wait;
  for (const [times, volume, lasts] of [[1, loudness, 1.6], [5.4, loudness / 5, 0.12]]) {
    const wave = new OscillatorNode(sound, { frequency: pitch * times }), fade = new GainNode(sound, { gain: 0 });
    fade.gain.setValueAtTime(0, start);
    fade.gain.linearRampToValueAtTime(volume, start + 0.006);
    fade.gain.exponentialRampToValueAtTime(0.0001, start + lasts);
    wave.connect(fade).connect(sound.destination);
    wave.start(start);
    wave.stop(start + lasts);
  }
}

// All the futures at once, from the bottom up.
function burst(sound) {
  for (let i = 0; i <= 10; i++) pluck(sound, i / 10, i * 0.055, 0.09);
  setTimeout(() => sound.close(), 3000);
}
