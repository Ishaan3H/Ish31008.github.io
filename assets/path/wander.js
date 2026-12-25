// The line takes the scenic route: round one side of an entry, across the page, round the other
// side of the next. The longer nothing happened, the longer it takes to get across.

import { path, steps } from './path.js';

const { max, min, hypot, cos, PI } = Math;

// How far from the words the line likes to be. The stylesheet knows, because it knows how much room there is.
const words = step => step.querySelector(':scope > :not(svg, .when)');
const gap = () => parseFloat(getComputedStyle(words(steps[0])).getPropertyValue('scroll-margin-left'));

// Which side of an entry it goes round, measured from the middle of the page, and where the words end.
function bend(step) {
  const { offsetLeft, offsetWidth, offsetTop, offsetHeight } = words(step), right = step.offsetWidth - offsetLeft - offsetWidth;
  const home = offsetLeft < right ? offsetLeft + offsetWidth + gap() : offsetLeft - gap();
  return { home: home - step.offsetWidth / 2, end: offsetTop + offsetHeight + 12 };
}

path.lane = () => min(64, gap() * 2 - 8);            // so it never gets closer to them than 8 pixels
path.centre = step => {
  const next = steps[steps.indexOf(step) + 1], { home, end } = bend(step);
  if (!next) return () => home;
  const other = bend(next).home, room = step.offsetHeight - end - 6;
  return along => home + (other - home) * (1 - cos(PI * min(max((along - end) / room, 0), 1))) / 2;
};

// It wobbles across the way it's going, so it's as rough on the slopes as it is on the straights.
path.walk = ({ from, to, c, home, edge, lane, bell }) => {
  const points = [[from, c]];
  let along = from, off = c - home(from);
  while (along < to) {
    const slope = home(along + 1) - home(along), stretch = hypot(1, slope);
    along += 2.6 / stretch;
    off = max(-edge, min(edge, off + bell() * lane / 30 - off * 0.05));
    points.push([along - off * slope / stretch, home(along) + off / stretch]);
  }
  return points;
};
