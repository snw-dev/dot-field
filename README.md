# dot-field

A calm, living dot-grid background. The dots drift gently, and every few seconds a signal dot
runs along a random row. One small file, plain WebGL, no dependencies, MIT licence.

**Live demo:** https://snw.com.au/demos/dot-field (or just open `demo/index.html` in your
browser).

## Use it

Add a canvas, size it with CSS, and start the field:

```html
<canvas id="field" style="position: fixed; inset: 0; z-index: 0; width: 100%; height: 100%"></canvas>
```

Give your page content `position: relative; z-index: 1` so it sits above the canvas.

```js
import { dotField } from './dot-field.js';

const field = dotField(document.getElementById('field'), {
  colors: { background: '#fafaf9', dots: '#d6d3d1', accent: '#ff4b26' },
});
```

Plain `<script>`, no modules or server needed (works from `file://` too):

```html
<script src="dot-field.global.js"></script>
<script>
  DotField.dotField(document.getElementById('field'));
</script>
```

`dot-field.global.js` is generated from `dot-field.js` with `node build.mjs`; edit the module and
rebuild, never the global file.

Without WebGL, `dotField()` returns `null`, so give the page a plain background colour as a
fallback.

## Options

| Option       | Default                                     | What it does                                                   |
| ------------ | ------------------------------------------- | -------------------------------------------------------------- |
| `colors`     | `{ background, dots, accent }` (light grey) | Any CSS colours.                                               |
| `darkColors` | `null`                                      | Colours to use while the system is in dark mode.               |
| `cell`       | `24`                                        | Distance between dots, in CSS pixels.                          |
| `warp`       | `0.7`                                       | How far the drift bends the grid, in cells. `0` = still grid.  |
| `period`     | `7`                                         | Seconds between signal runs.                                   |
| `signal`     | `true`                                      | Show the running signal dot.                                   |
| `top`        | `0`                                         | Empty band at the top in CSS pixels, e.g. under a fixed header. |
| `speed`      | `1`                                         | Animation speed. `0` freezes it.                               |
| `dpr`        | `1`                                         | Render resolution. `1` is crisp enough and cheapest.           |

The controller has `setColors(colors, instant?)` (colours fade over 0.4 s, handy for a theme
switch), `set(options)` to change anything else live, and `destroy()`.

## How it works

It's custom code: one small WebGL shader, with no libraries.

1. **One triangle.** A single triangle covers the whole canvas, so the shader runs once per pixel.
2. **The grid.** For each pixel the shader works out which grid cell it's in and how far it is
   from the cell's centre, and draws a soft round dot there.
3. **The drift.** Smooth "value noise" that slowly changes over time nudges the grid, so the
   dots sway gently instead of sitting still.
4. **The signal.** Every few seconds a random row is picked and a short trail of dots along it
   turns the accent colour, moving left to right.
5. **Cheap.** It renders at 1 device pixel per CSS pixel and pauses when the canvas is off
   screen or the tab is hidden, so it costs well under 1 ms a frame.

## Licence

MIT. See `LICENSE`. Made by [SNW Labs](https://snw.com.au). Co-author: [bellidux-dev](https://github.com/bellidux-dev).
