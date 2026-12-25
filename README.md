# Ish31008.github.io

Personal site: [ishaanharish.me](https://ishaanharish.me)

Plain HTML, CSS and JavaScript. No framework, no build step.

```
index.html        home. one line down the page: forty futures, then everything so far
sideways.html     the same page with the line lying down, to try out. not linked from anywhere
trial.html        the home page before wander, playback and dally. not linked from anywhere
desk.html         the desk. things on it can be moved around

reading.html      reading log    these four are from before the home page had everything
projects.html     projects       on it. they still work, and they link to each other,
timeline.html     timeline       but the home page doesn't link to them
research.html     research
eventually.html   things to get to. not linked from anywhere for now
building.html     folded into projects, just redirects there now

assets/path/      the home page and sideways, see below
assets/trial/     trial.html
assets/site.css   all the other pages, except the desk
assets/fonts/     EB Garamond (OFL licence included)
images/desk/      one svg per thing on the desk
```

## The home page

To change the words, open `index.html` and change them. When something new happens, copy one
of the `<li class="step">` entries, put it in the right place (newest first) and change its
date in both places. The line makes room for it by itself.

Everything that moves is in `assets/path/`:

```
path       the page and the line. works on its own
wander     the line goes round the words instead of straight down
playback   "watch how it got here"
dally      the game behind the word "dilly-dallying"
sideways   the line lying down. doesn't go with the three above
```

Each of these is one stylesheet and one script. To lose one, delete its two lines at the top
of `index.html`. Nothing else needs changing. Without JavaScript the page is an ordinary list.

## The other pages

To edit one, open its `.html` file and change the text. The nav is repeated at the top of each
of them, so a new page needs adding to all of them.

To swap something on the desk for a photo, change its `img src` in `desk.html`.
Positions are in the `<style>` block at the top of the same file.
