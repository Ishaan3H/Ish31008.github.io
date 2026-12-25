// The line lies down: the past goes off to the left, the futures climb to the right.

import { futures, line, path, steps } from './path.js';

const narrow = matchMedia('(max-width: 52rem)');
const [today] = steps, when = today.querySelector('.when');

path.lying = true;
path.lane = () => 128;
path.centre = () => () => 18;                      // a little high, so the low bits stay clear of the dates
path.entry = step => step.offsetWidth - step.querySelector('.when').offsetLeft;
path.strides = reach => Math.round(reach / 5.5);     // it's further to the edge this way
path.room = dot => {
  const top = narrow.matches ? futures.querySelector('.caption').getBoundingClientRect().bottom : line.getBoundingClientRect().top;
  const high = dot.y - top - 8;
  return {
    reach: futures.getBoundingClientRect().right - dot.x,
    low: dot.y - when.getBoundingClientRect().top + 4,           // they can dip, but not into the words
    high,
    lean: high * 0.36,
    spread: high * 0.36,
    limit: high - 10,
  };
};

// "now" and the entries are ordinary links. "before" goes back a screen, and then another.
line.tabIndex = 0;
line.role = 'region';
line.ariaLabel = 'timeline, scrolls sideways';
const before = document.querySelector('nav [href="#before"]');
before.textContent = '← before';
before.parentElement.prepend(before);
before.addEventListener('click', event => {
  event.preventDefault();
  line.scrollBy({ left: line.clientWidth * -0.8 });
});
