/*!
 * dot-field: a calm, living dot-grid background. A grid of dots drifts gently with
 * low-frequency noise, and every few seconds a signal dot runs along a random row.
 * MIT licence. No dependencies (plain WebGL). https://snw.com.au/demos/dot-field
 *
 * How it works: one full-screen triangle and one small fragment shader. For each pixel the
 * shader finds the nearest grid cell, nudges the grid with smooth noise that changes over time,
 * and draws a soft round dot. A second pass in the same shader lights up a short trail of dots
 * along one row. Rendered at 1 device pixel per CSS pixel by default, it costs well under 1 ms a
 * frame, and pauses itself when the canvas is off screen or the tab is hidden.
 */
// Generated from dot-field.js by build.mjs. Do not edit. Exposes window.DotField.
(function () {

  const VERT = `
  attribute vec2 p;
  void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `
  precision mediump float;
  uniform float uTime;
  uniform vec2 uRes;
  uniform float uTop;
  uniform float uScale;
  uniform float uCell;
  uniform float uWarp;
  uniform float uSignal;
  uniform float uPeriod;
  uniform vec3 uBg;
  uniform vec3 uDot;
  uniform vec3 uAccent;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    float cell = uCell * uScale;
    // Measured from the top (below an optional header gap) so the first row of dots is whole.
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y - uTop);
    vec2 n = vec2(noise(px / 420.0 + uTime * 0.05), noise(px / 420.0 + 17.0 - uTime * 0.04)) - 0.5;
    vec2 g = px / cell + n * uWarp * smoothstep(0.0, 3.0 * cell, px.y);
    vec2 f = fract(g) - 0.5;
    float d = length(f);
    float dotA = 1.0 - smoothstep(0.05, 0.1, d);
    vec3 col = mix(uBg, uDot, dotA);

    // Signal: every uPeriod seconds a dot runs along a random row in the top 70% of the field.
    float k = floor(uTime / uPeriod);
    float tt = fract(uTime / uPeriod);
    float rows = max(1.0, floor((uRes.y * 0.7 - uTop) / cell));
    float row = floor(hash(vec2(k, 7.0)) * rows);
    float cols = uRes.x / cell;
    float head = tt * (cols + 8.0) - 4.0;
    float onRow = 1.0 - step(0.5, abs(floor(g.y) - row));
    float trail = smoothstep(-6.0, 0.0, g.x - head) * (1.0 - step(0.0, g.x - head - 0.6));
    float sig = onRow * trail * (1.0 - smoothstep(0.06, 0.14, d)) * uSignal;
    col = mix(col, uAccent, clamp(sig, 0.0, 1.0) * 0.9);

    if (px.y < 0.0) col = uBg;
    gl_FragColor = vec4(col, 1.0);
  }`;

  const DEFAULTS = {
    /** Background, dot and signal colours (any CSS colour). */
    colors: { background: '#fafaf9', dots: '#d6d3d1', accent: '#ff4b26' },
    /**
     * Optional colours for dark mode; used while the system is set to dark.
     * @type {{ background: string, dots: string, accent: string } | null}
     */
    darkColors: null,
    /** Distance between dots, in CSS pixels. */
    cell: 24,
    /** How far the noise bends the grid, in cells (0 = a still, perfect grid). */
    warp: 0.7,
    /** Seconds between signal runs. */
    period: 7,
    /** Show the running signal dot. */
    signal: true,
    /** Empty band at the top in CSS pixels (e.g. under a fixed header). */
    top: 0,
    /** Animation speed multiplier (0 = frozen). */
    speed: 1,
    /** Render resolution in device pixels per CSS pixel. 1 is crisp enough and cheapest. */
    dpr: 1,
  };

  /**
   * CSS colour to [r, g, b] in 0..1. Hex and rgb() are parsed directly (no canvas read, so privacy
   * settings that scramble canvas data can't break it); other names go through computed style.
   */
  function rgb(color) {
    let c = String(color).trim();
    if (!/^#|^rgb/i.test(c)) {
      const probe = document.createElement('i');
      probe.style.color = c;
      document.body.append(probe);
      c = getComputedStyle(probe).color;
      probe.remove();
    }
    const hex = /^#([\da-f]{3,8})$/i.exec(c);
    if (hex) {
      let h = hex[1];
      if (h.length <= 4) h = [...h].map((x) => x + x).join('');
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    }
    const nums = c.match(/[\d.]+%?/g);
    if (nums && nums.length >= 3) {
      return nums.slice(0, 3).map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n) / 255));
    }
    return [0.5, 0.5, 0.5];
  }

  /**
   * Start a dot field on a canvas. The canvas is sized to its CSS box; style it (e.g.
   * position: fixed; inset: 0; z-index: 0) and the field follows. Returns a controller, or null
   * when WebGL isn't available (leave a CSS background as the fallback).
   * @param {HTMLCanvasElement} canvas
   * @param {Partial<typeof DEFAULTS>} [options]
   */
  function dotField(canvas, options = {}) {
    const o = { ...DEFAULTS, ...options };
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false });
    if (!gl) return null;

    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('dot-field: shader failed', gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);

    // One triangle that covers the whole screen.
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = {};
    for (const name of ['uTime', 'uRes', 'uTop', 'uScale', 'uCell', 'uWarp', 'uSignal', 'uPeriod', 'uBg', 'uDot', 'uAccent']) {
      u[name] = gl.getUniformLocation(prog, name);
    }

    // Colours ease over 0.4 s when they change (e.g. a theme switch).
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const pickColors = () => (o.darkColors && dark.matches ? o.darkColors : o.colors);
    const toArr = (c) => [rgb(c.background), rgb(c.dots), rgb(c.accent)];
    let from = toArr(pickColors());
    let to = from;
    let mix = 1;
    const setColors = (c, instant = false) => {
      const now = current();
      from = instant ? toArr(c) : now;
      to = toArr(c);
      mix = instant ? 1 : 0;
    };
    const current = () => from.map((col, i) => col.map((v, j) => v + (to[i][j] - v) * ease(mix)));
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const onScheme = () => o.darkColors && setColors(pickColors());
    dark.addEventListener('change', onScheme);

    let width = 0;
    let height = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(r.width * o.dpr));
      height = Math.max(1, Math.round(r.height * o.dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    // Pause when off screen or the tab is hidden.
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) loop();
    });
    io.observe(canvas);
    const onVis = () => !document.hidden && loop();
    document.addEventListener('visibilitychange', onVis);

    let t = 0;
    let last = 0;
    let raf = 0;
    let stopped = false;
    function frame(now) {
      raf = 0;
      if (stopped || !visible || document.hidden) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      t += dt * o.speed;
      if (mix < 1) mix = Math.min(1, mix + dt / 0.4);
      const [bg, dot, accent] = current();
      gl.uniform1f(u.uTime, t);
      gl.uniform2f(u.uRes, width, height);
      gl.uniform1f(u.uTop, o.top * o.dpr);
      gl.uniform1f(u.uScale, o.dpr);
      gl.uniform1f(u.uCell, o.cell);
      gl.uniform1f(u.uWarp, o.warp);
      gl.uniform1f(u.uSignal, o.signal ? 1 : 0);
      gl.uniform1f(u.uPeriod, o.period);
      gl.uniform3fv(u.uBg, bg);
      gl.uniform3fv(u.uDot, dot);
      gl.uniform3fv(u.uAccent, accent);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    }
    // (Re)start the loop; the first frame after a pause has dt = 0, so nothing jumps.
    function loop() {
      if (!raf && !stopped) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }
    loop();

    return {
      /** Change colours; they ease over 0.4 s (or jump with instant = true). */
      setColors(colors, instant = false) {
        o.colors = { ...o.colors, ...colors };
        setColors(o.colors, instant);
      },
      /** Change any other option on the fly (cell, warp, period, signal, top, speed). */
      set(opts) {
        Object.assign(o, opts);
        if ('dpr' in opts) resize();
      },
      /** Stop and free the WebGL resources. */
      destroy() {
        stopped = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        dark.removeEventListener('change', onScheme);
        document.removeEventListener('visibilitychange', onVis);
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
      },
    };
  }


  window.DotField = { dotField };
})();
