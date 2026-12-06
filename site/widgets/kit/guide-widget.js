/* Guide widget kit.
   One small, dependency-free runtime for interactive lesson widgets.
   A widget is one HTML file that loads this script and calls GuideWidget.mount(spec).
   See references/widgets.md in the build-along-guide skill for the full spec.

   Design rules built into the kit:
   - Fixed time step with an accumulator, like the engine, so results are deterministic
     and can be compared number for number with the C++ attempt programs.
   - World coordinates in metres, y up. All drawing goes through world-space helpers.
   - Colours come from CSS tokens (guide-widget.css), resolved at draw time, so canvas
     drawing follows light and dark mode (canvas cannot read CSS variables directly).
   - Switching attempt or resetting keeps the previous run as a dashed "ghost" trace,
     so the reader can compare two attempts on the same plot. */
(function () {
  'use strict';

  // ---------- small utilities ----------
  function h(tag, attrs, kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(c => c && e.appendChild(c));
    return e;
  }
  function niceStep(range, target) {
    if (!(range > 0)) return 1;
    const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const n of [1, 2, 2.5, 5, 10]) if (n * p >= raw - 1e-12) return n * p;
    return 10 * p;
  }
  function fmt(v, digits) {
    if (typeof v !== 'number') return String(v);
    if (!isFinite(v)) return v > 0 ? '∞' : (v < 0 ? '−∞' : 'NaN');
    const s = v.toFixed(digits == null ? 3 : digits);
    return s.replace('-', '−');
  }

  // ---------- theme ----------
  function parentScheme() {
    try {
      if (window.parent && window.parent !== window) {
        const b = window.parent.document.body;
        const s = b && b.getAttribute('data-md-color-scheme');
        if (s) return s === 'slate' ? 'dark' : 'light';
      }
    } catch (e) { /* cross-origin parent: fall back to the media query */ }
    return null;
  }
  function wantDark() {
    const p = parentScheme();
    if (p) return p === 'dark';
    const q = new URLSearchParams(location.search).get('theme');
    if (q) return q === 'dark';
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  // ---------- the widget ----------
  function mount(spec) {
    const root = spec.root || document.body;
    const views = [];
    let colors = {};
    function readColors() {
      const cs = getComputedStyle(document.documentElement);
      const names = ['page', 'panel', 'ink', 'muted', 'grid', 'axis', 'ground', 'accent', 'good', 'bad', 'ghost',
        'c1', 'c2', 'c3', 'c4', 'x', 'y', 'z', 'force', 'normal', 'velocity'];
      colors = {};
      names.forEach(n => { colors[n] = cs.getPropertyValue('--gw-' + n).trim() || '#888'; });
    }
    function col(c) { return colors[c] || c || colors.ink; }
    function applyTheme() {
      document.documentElement.setAttribute('data-gw-theme', wantDark() ? 'dark' : 'light');
      // Inside a lesson page, take the page's real background so the widget blends in
      // with whatever theme the site uses (Zensical's dark mode is darker than Material's).
      document.documentElement.style.removeProperty('--gw-page');
      try {
        if (window.parent !== window) {
          const pd = window.parent.document;
          for (const node of [pd.body, pd.documentElement]) {
            const bg = node && window.parent.getComputedStyle(node).backgroundColor;
            if (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg)) { document.documentElement.style.setProperty('--gw-page', bg); break; }
          }
        }
      } catch (e) { /* cross-origin: keep the token colours */ }
      readColors();
    }

    // ----- state -----
    const params = {};
    (spec.params || []).forEach(p => { params[p.id] = p.value; });
    let attemptIndex = spec.initialAttempt || 0;
    let state = null, steps = 0, running = false, slow = false, acc = 0, lastTs = null, finished = false;
    let run = null, ghost = null;   // run = {label, t:[], series:[[...]...]}
    const plotSpecs = spec.plots || [];

    function dt() { return params.dt != null ? params.dt : (spec.dt || 1 / 120); }
    function time() { return steps * dt(); }
    function attempt() { return spec.attempts[attemptIndex]; }
    function newRun() {
      return { label: attempt().label, t: [], series: plotSpecs.map(p => p.series.map(() => [])) };
    }
    function sample() {
      if (!plotSpecs.length || run.t.length > 40000) return;
      run.t.push(time());
      plotSpecs.forEach((p, i) => p.series.forEach((s, j) => run.series[i][j].push(s.value(state, params, time()))));
    }
    function reset(keepGhost) {
      if (keepGhost !== false && run && run.t.length > 1) ghost = run;
      steps = 0; acc = 0; finished = false;
      state = attempt().init(params);
      run = newRun();
      sample();
      render();
    }
    function stepOnce() {
      if (finished) return;
      const r = attempt().step(state, dt(), params, time());
      if (r !== undefined) state = r;
      steps++;
      sample();
      if ((spec.duration && time() >= spec.duration - 1e-9) ||
          (spec.stopWhen && spec.stopWhen(state, params, time()))) { finished = true; pause(); }
    }

    // ----- DOM -----
    const wrap = h('div', { class: 'gw' });
    if (spec.title) wrap.appendChild(h('div', { class: 'gw-title', text: spec.title }));
    const scene = h('canvas', { class: 'gw-scene', role: 'img', 'aria-label': spec.alt || spec.title || 'simulation' });
    wrap.appendChild(scene);

    const playBtn = h('button', { class: 'gw-btn gw-primary', type: 'button', text: 'Play', onclick: () => running ? pause() : play() });
    const stepBtn = h('button', { class: 'gw-btn', type: 'button', text: 'Step', title: 'Advance one physics step (N)', onclick: () => { pause(); if (finished) return; stepOnce(); render(); } });
    const resetBtn = h('button', { class: 'gw-btn', type: 'button', text: 'Reset', title: 'Restart; the current run becomes the dashed trace (R)', onclick: () => { pause(); reset(); } });
    const slowBox = h('input', { type: 'checkbox', onchange: e => { slow = e.target.checked; } });
    const timeOut = h('span', { class: 'gw-time', 'aria-live': 'off' });
    const controls = h('div', { class: 'gw-controls' }, [playBtn, stepBtn, resetBtn,
      h('label', { class: 'gw-check' }, [slowBox, document.createTextNode('slow motion')]), timeOut]);
    wrap.appendChild(controls);

    let segButtons = [];
    if (spec.attempts.length > 1) {
      const seg = h('div', { class: 'gw-seg', role: 'group', 'aria-label': spec.attemptsLabel || 'Attempt' });
      segButtons = spec.attempts.map((a, i) => h('button', {
        type: 'button', text: a.label, 'aria-pressed': String(i === attemptIndex),
        onclick: () => select(i)
      }));
      segButtons.forEach(b => seg.appendChild(b));
      wrap.appendChild(h('div', { class: 'gw-controls' }, [h('span', { class: 'gw-seg-label', text: (spec.attemptsLabel || 'Attempt') + ':' }), seg]));
    }

    const paramOutputs = {};
    if ((spec.params || []).length) {
      const box = h('div', { class: 'gw-params' });
      spec.params.forEach(p => {
        const out = h('output', { text: fmt(p.value, p.digits) + (p.unit ? ' ' + p.unit : '') });
        const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: p.value, 'aria-label': p.label });
        input.addEventListener('input', () => {
          params[p.id] = parseFloat(input.value);
          out.textContent = fmt(params[p.id], p.digits) + (p.unit ? ' ' + p.unit : '');
          pause(); reset();
        });
        paramOutputs[p.id] = out;
        box.appendChild(h('label', { class: 'gw-param' }, [h('span', { text: p.label }), input, out]));
      });
      wrap.appendChild(box);
    }

    let readoutCells = [];
    if ((spec.readouts || []).length) {
      const hasExp = spec.readouts.some(r => r.expected);
      const head = h('tr', null, [h('th', { text: '' }), h('th', { class: 'num', text: 'measured' })]
        .concat(hasExp ? [h('th', { class: 'num', text: spec.expectedLabel || 'expected' }), h('th', { class: 'num', text: 'difference' })] : []));
      const tbody = h('tbody');
      readoutCells = spec.readouts.map(r => {
        const m = h('td', { class: 'num' }), e = h('td', { class: 'num' }), d = h('td', { class: 'num' });
        tbody.appendChild(h('tr', null, [h('td', { text: r.label + (r.unit ? ' (' + r.unit + ')' : '') }), m].concat(hasExp ? [e, d] : [])));
        return { r, m, e, d };
      });
      wrap.appendChild(h('table', { class: 'gw-readouts' }, [h('thead', null, [head]), tbody]));
    }

    const plotCanvases = plotSpecs.map(p => {
      const legend = h('div', { class: 'gw-legend' });
      const c = h('canvas', { role: 'img', 'aria-label': 'plot of ' + p.label });
      wrap.appendChild(h('div', { class: 'gw-plot' }, [legend, c]));
      return { c, legend, spec: p };
    });

    const foot = h('div', { class: 'gw-foot' }, [
      h('span', { text: spec.note || '' }),
      plotSpecs.length ? h('button', { type: 'button', text: 'Download data (CSV)', onclick: downloadCsv }) : null
    ]);
    wrap.appendChild(foot);
    root.appendChild(wrap);

    // ----- drawing helpers in world coordinates -----
    const view = spec.view || { x: [-1, 1], y: [-1, 1] };
    let W = 0, H = 0, scale = 1, dpr = 1;
    function layoutScene() {
      dpr = window.devicePixelRatio || 1;
      W = Math.max(200, wrap.clientWidth);
      scale = W / (view.x[1] - view.x[0]);
      const maxH = view.maxHeight || 420, yr = view.y[1] - view.y[0];
      if (yr * scale > maxH) scale = maxH / yr;   // tall views shrink to fit; the scene is then centred horizontally
      H = Math.round(yr * scale);
      scene.width = Math.round(W * dpr); scene.height = Math.round(H * dpr);
      scene.style.height = H + 'px';
    }
    const ctx = scene.getContext('2d');
    const ox = () => (W - (view.x[1] - view.x[0]) * scale) / 2;
    function px(x) { return ox() + (x - view.x[0]) * scale; }
    function py(y) { return H - (y - view.y[0]) * scale; }
    const g = {
      ctx, colors: () => colors, color: col, px, py, scale: () => scale,
      clear() { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = col('panel'); ctx.fillRect(0, 0, W, H); },
      grid(step) {
        step = step || niceStep(view.x[1] - view.x[0], 8);
        ctx.strokeStyle = col('grid'); ctx.lineWidth = 1; ctx.beginPath();
        for (let x = Math.ceil(view.x[0] / step) * step; x <= view.x[1] + 1e-9; x += step) { ctx.moveTo(px(x) + .5, 0); ctx.lineTo(px(x) + .5, H); }
        for (let y = Math.ceil(view.y[0] / step) * step; y <= view.y[1] + 1e-9; y += step) { ctx.moveTo(0, py(y) + .5); ctx.lineTo(W, py(y) + .5); }
        ctx.stroke();
      },
      ground(y, opts) {
        y = y || 0; opts = opts || {};
        ctx.strokeStyle = col(opts.color || 'ground'); ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(0, py(y)); ctx.lineTo(W, py(y)); ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath();
        for (let x = -H; x < W; x += 10) { ctx.moveTo(x, py(y) + 10); ctx.lineTo(x + 10, py(y)); }
        ctx.stroke();
      },
      line(x1, y1, x2, y2, c, w, dash) {
        ctx.strokeStyle = col(c); ctx.lineWidth = w || 1.5; ctx.setLineDash(dash || []);
        ctx.beginPath(); ctx.moveTo(px(x1), py(y1)); ctx.lineTo(px(x2), py(y2)); ctx.stroke(); ctx.setLineDash([]);
      },
      polyline(pts, c, w, close) {
        ctx.strokeStyle = col(c); ctx.lineWidth = w || 1.5; ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(px(p[0]), py(p[1])) : ctx.moveTo(px(p[0]), py(p[1])));
        if (close) ctx.closePath(); ctx.stroke();
      },
      circle(x, y, r, c, opts) {
        opts = opts || {};
        ctx.beginPath(); ctx.arc(px(x), py(y), Math.max(1, r * scale), 0, Math.PI * 2);
        if (opts.fill !== false) { ctx.fillStyle = col(c); ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha; ctx.fill(); ctx.globalAlpha = 1; }
        if (opts.stroke) { ctx.strokeStyle = col(opts.stroke); ctx.lineWidth = opts.width || 1.5; ctx.stroke(); }
      },
      rect(x, y, w, hgt, c, opts) {   // centred at (x, y), optional angle in radians, counter-clockwise
        opts = opts || {};
        ctx.save(); ctx.translate(px(x), py(y)); ctx.rotate(-(opts.angle || 0));
        if (opts.fill !== false) { ctx.fillStyle = col(c); ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha; ctx.fillRect(-w * scale / 2, -hgt * scale / 2, w * scale, hgt * scale); ctx.globalAlpha = 1; }
        if (opts.stroke) { ctx.strokeStyle = col(opts.stroke); ctx.lineWidth = opts.width || 1.5; ctx.strokeRect(-w * scale / 2, -hgt * scale / 2, w * scale, hgt * scale); }
        ctx.restore();
      },
      arrow(x, y, dx, dy, c, label, opts) {    // a vector drawn from (x, y); dx, dy in world units
        opts = opts || {};
        const x2 = px(x + dx), y2 = py(y + dy), x1 = px(x), y1 = py(y);
        const len = Math.hypot(x2 - x1, y2 - y1); if (len < 1) return;
        const ux = (x2 - x1) / len, uy = (y2 - y1) / len, head = Math.min(10, len * 0.4);
        ctx.strokeStyle = col(c); ctx.fillStyle = col(c); ctx.lineWidth = opts.width || 2; ctx.setLineDash(opts.dash || []);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * head * 0.8, y2 - uy * head * 0.8); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - ux * head - uy * head * 0.45, y2 - uy * head + ux * head * 0.45);
        ctx.lineTo(x2 - ux * head + uy * head * 0.45, y2 - uy * head - ux * head * 0.45);
        ctx.closePath(); ctx.fill();
        if (label) {   // placed just beyond the tip, on the side the arrow points to, so it never sits on the shaft
          ctx.font = 'italic 13px system-ui, sans-serif';
          ctx.textAlign = ux > 0.3 ? 'left' : (ux < -0.3 ? 'right' : 'center');
          ctx.textBaseline = uy > 0.3 ? 'top' : (uy < -0.3 ? 'bottom' : 'middle');
          ctx.fillText(label, x2 + ux * 6, y2 + uy * 6);
        }
      },
      text(x, y, s, c, opts) {
        opts = opts || {};
        ctx.fillStyle = col(c || 'ink'); ctx.font = (opts.italic ? 'italic ' : '') + (opts.size || 12) + 'px system-ui, sans-serif';
        ctx.textAlign = opts.align || 'left'; ctx.textBaseline = opts.baseline || 'middle'; ctx.fillText(s, px(x) + (opts.dx || 0), py(y) + (opts.dy || 0));
      },
      label(s, c, corner) {   // fixed text in a screen corner, e.g. a status line
        ctx.fillStyle = col(c || 'muted'); ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'top';
        if (corner === 'right') { ctx.textAlign = 'right'; ctx.fillText(s, W - 8, 6); } else { ctx.textAlign = 'left'; ctx.fillText(s, 8, 6); }
      }
    };

    // ----- plots -----
    function drawPlot(pc, pi) {
      const p = pc.spec, c = pc.c, ph = p.height || 120;
      const cw = Math.max(200, wrap.clientWidth);
      c.width = Math.round(cw * dpr); c.height = Math.round(ph * dpr); c.style.height = ph + 'px';
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = col('page'); x.fillRect(0, 0, cw, ph);
      const L = 46, R = 8, T = 6, B = 20, pw = cw - L - R, phh = ph - T - B;
      // time window
      const tNow = time();
      let t0 = 0, t1 = spec.duration || p.seconds || 5;
      if (!spec.duration && tNow > t1) { t0 = tNow - (p.seconds || 5); t1 = tNow; }
      // y range over visible data, current and ghost
      let lo = Infinity, hi = -Infinity;
      const scan = (r) => { if (!r) return; r.series[pi].forEach(arr => arr.forEach((v, k) => { const t = r.t[k]; if (t >= t0 && t <= t1 && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } })); };
      scan(run); scan(ghost);
      if (p.y) { lo = p.y[0]; hi = p.y[1]; }
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (p.includeZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      if (hi - lo < 1e-9) { const m = Math.abs(hi) || 1; lo -= m * 0.1; hi += m * 0.1; }
      const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      const X = t => L + (t - t0) / (t1 - t0) * pw, Y = v => T + (hi - v) / (hi - lo) * phh;
      // grid and ticks
      x.strokeStyle = col('grid'); x.lineWidth = 1; x.fillStyle = col('muted'); x.font = '11px system-ui, sans-serif';
      const ys = niceStep(hi - lo, 4); x.textAlign = 'right'; x.textBaseline = 'middle';
      for (let v = Math.ceil(lo / ys) * ys; v <= hi; v += ys) { const yy = Math.round(Y(v)) + .5; x.beginPath(); x.moveTo(L, yy); x.lineTo(L + pw, yy); x.stroke(); x.fillText(fmt(v, ys < 1 ? Math.min(3, Math.ceil(-Math.log10(ys))) : 0), L - 5, yy); }
      const ts = niceStep(t1 - t0, 6); x.textAlign = 'center'; x.textBaseline = 'top';
      for (let t = Math.ceil(t0 / ts) * ts; t <= t1 + 1e-9; t += ts) { const xx = Math.round(X(t)) + .5; x.beginPath(); x.moveTo(xx, T); x.lineTo(xx, T + phh); x.stroke(); x.fillText(fmt(t, ts < 1 ? 1 : 0) + ' s', xx, T + phh + 4); }
      x.strokeStyle = col('axis'); x.strokeRect(L + .5, T + .5, pw, phh);
      // reference line (e.g. expected value)
      if (p.reference) {
        const rv = p.reference(params); x.strokeStyle = col('muted'); x.setLineDash([2, 3]); x.beginPath(); x.moveTo(L, Y(rv)); x.lineTo(L + pw, Y(rv)); x.stroke(); x.setLineDash([]);
      }
      // series
      x.save(); x.beginPath(); x.rect(L, T, pw, phh); x.clip();
      const drawRun = (r, dash, colorOf) => {
        if (!r) return;
        r.series[pi].forEach((arr, j) => {
          x.strokeStyle = colorOf(j); x.lineWidth = dash ? 1.5 : 2; x.setLineDash(dash ? [5, 4] : []); x.beginPath();
          let started = false;
          for (let k = 0; k < arr.length; k++) { const t = r.t[k]; if (t < t0 || t > t1 || !isFinite(arr[k])) continue; const xx = X(t), yy = Y(arr[k]); if (!started) { x.moveTo(xx, yy); started = true; } else x.lineTo(xx, yy); }
          x.stroke(); x.setLineDash([]);
        });
      };
      drawRun(ghost, true, () => col('ghost'));
      drawRun(run, false, j => col(p.series[j].color || ('c' + (j + 1))));
      x.restore();
      // legend
      pc.legend.textContent = '';
      pc.legend.appendChild(h('span', { text: p.label + ':' }));
      p.series.forEach((s, j) => { const sp = h('span', { style: 'color:' + col(s.color || ('c' + (j + 1))) }, [h('i'), document.createTextNode(s.label)]); pc.legend.appendChild(sp); });
      if (ghost) pc.legend.appendChild(h('span', { style: 'color:' + col('ghost') }, [h('i', { class: 'dash' }), document.createTextNode('previous run: ' + ghost.label)]));
      if (p.reference) pc.legend.appendChild(h('span', { text: '··· ' + (p.referenceLabel || 'reference') }));
    }

    // ----- render -----
    function render() {
      if (!W) return;
      g.clear();
      spec.draw(g, state, params, time());
      timeOut.textContent = 't = ' + fmt(time(), 3) + ' s   step ' + steps + (finished ? '   (end)' : '');
      readoutCells.forEach(({ r, m, e, d }) => {
        const mv = r.value(state, params, time());
        m.textContent = fmt(mv, r.digits);
        if (r.expected) {
          const ev = r.expected(state, params, time());
          e.textContent = fmt(ev, r.digits);
          if (typeof mv === 'number' && typeof ev === 'number' && Math.abs(ev) > 1e-12) {
            const rel = (mv - ev) / Math.abs(ev);
            d.textContent = (rel >= 0 ? '+' : '−') + Math.abs(rel * 100).toFixed(r.diffDigits == null ? 1 : r.diffDigits) + ' %';
            d.className = 'num ' + (r.tolerance != null ? (Math.abs(rel) <= r.tolerance ? 'gw-ok' : 'gw-off') : '');
          } else d.textContent = '';
        }
      });
      plotCanvases.forEach(drawPlot);
      postHeight();
    }

    // ----- loop -----
    function frame(ts) {
      if (!running) { lastTs = null; return; }
      if (lastTs == null) lastTs = ts;
      const elapsed = Math.min((ts - lastTs) / 1000, 0.25);
      lastTs = ts;
      acc += elapsed * (slow ? 0.2 : 1);
      let n = 0;
      while (acc >= dt() && n < 5000 && !finished) { stepOnce(); acc -= dt(); n++; }
      render();
      if (running) requestAnimationFrame(frame);
    }
    function play() { if (finished) reset(); running = true; playBtn.textContent = 'Pause'; requestAnimationFrame(frame); }
    function pause() { running = false; playBtn.textContent = 'Play'; }
    function select(i) {
      if (i === attemptIndex) return;
      pause(); attemptIndex = i;
      segButtons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      reset();
    }

    function downloadCsv() {
      const cols = ['t'];
      plotSpecs.forEach(p => p.series.forEach(s => cols.push((p.label + ' ' + s.label).replace(/,/g, ' '))));
      const lines = [cols.join(',')];
      for (let k = 0; k < run.t.length; k++) {
        const row = [run.t[k].toFixed(6)];
        plotSpecs.forEach((p, i) => p.series.forEach((s, j) => row.push(run.series[i][j][k])));
        lines.push(row.join(','));
      }
      const a = h('a', { href: URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })), download: (spec.id || 'widget') + '-' + attempt().label.replace(/\W+/g, '_') + '.csv' });
      document.body.appendChild(a); a.click(); a.remove();
    }

    // ----- sizing inside the lesson page -----
    let lastPosted = 0;
    function postHeight() {
      const hgt = Math.ceil(document.documentElement.scrollHeight);
      if (Math.abs(hgt - lastPosted) < 2) return;
      lastPosted = hgt;
      try { if (window.frameElement) window.frameElement.style.height = hgt + 'px'; } catch (e) { }
      try { if (window.parent !== window) window.parent.postMessage({ guideWidgetHeight: hgt }, '*'); } catch (e) { }
    }

    // ----- keyboard (when focus is inside the widget) -----
    wrap.addEventListener('keydown', ev => {
      if (ev.target.tagName === 'INPUT' && ev.target.type === 'range') return;
      if (ev.key === ' ') { ev.preventDefault(); running ? pause() : play(); }
      else if (ev.key === 'n' || ev.key === 'N') { pause(); if (!finished) { stepOnce(); render(); } }
      else if (ev.key === 'r' || ev.key === 'R') { pause(); reset(); }
    });
    scene.tabIndex = 0;

    // ----- start -----
    applyTheme();
    const relayout = () => { layoutScene(); render(); };
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(wrap); else window.addEventListener('resize', relayout);
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); });
    try {
      if (window.parent !== window && window.parent.document.body && window.MutationObserver) {
        new MutationObserver(() => { applyTheme(); render(); }).observe(window.parent.document.body, { attributes: true, attributeFilter: ['data-md-color-scheme'] });
      }
    } catch (e) { }
    layoutScene();
    reset(false);
    if (spec.autoplay) play();

    // ----- test and authoring API -----
    const api = {
      reset: () => { pause(); reset(); },
      step: (n) => { pause(); for (let k = 0; k < (n || 1) && !finished; k++) stepOnce(); render(); return api; },
      runUntil: (t) => { pause(); while (time() < t - 1e-9 && !finished) stepOnce(); render(); return api; },
      select: (i) => { select(i); return api; },
      setParam: (id, v) => { params[id] = v; if (paramOutputs[id]) paramOutputs[id].textContent = String(v); pause(); reset(); return api; },
      get state() { return state; }, get time() { return time(); }, get steps() { return steps; },
      readouts: () => (spec.readouts || []).map(r => ({ label: r.label, measured: r.value(state, params, time()), expected: r.expected ? r.expected(state, params, time()) : null })),
      play, pause
    };
    window.guideWidget = api;
    return api;
  }

  window.GuideWidget = { mount };
})();
