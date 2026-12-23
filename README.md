# Ish31008.github.io

Personal site: [ishaanharish.me](https://ishaanharish.me)

Plain HTML and one stylesheet. No framework, no build step.

```
index.html        home
reading.html      reading log
projects.html     projects, and other people's bugs
timeline.html     how did my life go?
eventually.html   things to get to. not linked from anywhere for now
research.html     research
desk.html         the desk. the only page with javascript, for moving things around
building.html     folded into projects, just redirects there now
assets/site.css   all the styling, except the desk
assets/fonts/     EB Garamond (OFL licence included)
images/desk/      one svg per thing on the desk
```

To edit a page, open its `.html` file and change the text. The nav is repeated at
the top of every page, so a new page needs adding to all of them.

To swap something on the desk for a photo, change its `img src` in `desk.html`.
Positions are in the `<style>` block at the top of the same file.
