/* AllinaX dashboard: chart motion (loaded on every page by the loader at the end of js/app.js).

   Every graph, meter, gauge, ring and progress bar animates once into view and then hands
   back to its static Figma styles: the animations use the Web Animations API with a start
   keyframe that only exists while the animation runs ("fill: backwards"), so the end state
   is always the page's own CSS. No chart is hidden by CSS; if this file does not load, the
   charts simply show their final look.

   - Charts already on screen start shortly after load; the rest start when scrolled into
     view (IntersectionObserver). Charts in dialogs, panels and hidden tabs start when shown,
     and again each time they are shown.
   - Bars and columns rise (individual `scale` / clip-path), fills and lines draw from the
     left (clip-path), gauges, meters and tick rings fill one step at a time, donuts and
     radial charts sweep round (conic mask), markers and tips pop in last.
   - Count-up only for the headline number beside a chart; the exact original text is put
     back at the end. When page JS swaps chart figures (range tabs, period menus) the numbers
     tween to the new text and the chart replays.
   - prefers-reduced-motion: nothing animates. ?motion=off turns it off for one page load.

   Public: window.AppMotion.replay(el|selector), .scan(root), .enabled */
(function () {
  "use strict";
  if (window.AppMotion) return;
  var API = window.AppMotion = { enabled: false, replay: function () {}, scan: function () {} };
  var doc = document;
  // shell.js hides the charts for the first paint (html.mo-pending); show them once their start state is set.
  function unpend() { doc.documentElement.classList.remove("mo-pending"); }
  if (!("animate" in Element.prototype) || !("IntersectionObserver" in window) || !window.WeakMap) { unpend(); return; }
  if (/[?&]motion=off\b/.test(location.search)) { unpend(); return; }

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  function reduced() { return !!mq.matches; }

  var EASE = "cubic-bezier(0.2, 0, 0, 1)";        /* = --ease token: quick start, long soft landing */
  var EASE_POP = "cubic-bezier(0.34, 1.4, 0.64, 1)"; /* small overshoot for markers and dots */
  var EASE_FILL = "cubic-bezier(0.4, 0, 0.2, 1)";

  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function cs(el) { return window.getComputedStyle(el); }
  function token(name, fallback) { var v = cs(doc.documentElement).getPropertyValue(name).trim(); return v || fallback; }
  function px(v) { return parseFloat(v) || 0; }

  /* ------------------------------------------------------------------ animation builders */
  /* Each builder returns a "job": a list of Animation-like objects (pause/play/cancel/finish). */

  function anim(el, frames, opts) {
    var o = { duration: opts.duration || 700, delay: Math.max(0, Math.round(opts.delay || 0)), easing: opts.easing || EASE, fill: "backwards" };
    try { return el.animate(frames, o); } catch (e) { return null; }
  }
  // Rise/grow with the individual `scale` property (never clobbers a transform attribute or CSS transform).
  function grow(el, axis, origin, opts) {
    var from = axis === "x" ? "0 1" : "1 0";
    var f = { scale: from, transformOrigin: origin };
    var t = { scale: "1 1", transformOrigin: origin };
    if (el instanceof SVGElement) { f.transformBox = t.transformBox = "fill-box"; }
    return anim(el, [f, t], opts);
  }
  // Clip reveal. dir: "up" (bottom to top), "right" (left to right). ext: px the clip may spill out.
  function clip(el, dir, opts, radius, ext) {
    var r = radius ? " round " + radius : "", e = ext ? -ext + "px" : "0px";
    var start = dir === "up" ? "inset(100% " + e + " 0px " + e + r + ")" : "inset(" + e + " 100% " + e + " 0px" + r + ")";
    var end = dir === "up" ? "inset(" + e + " " + e + " 0px " + e + r + ")" : "inset(" + e + " " + e + " " + e + " 0px" + r + ")";
    return anim(el, [{ clipPath: start }, { clipPath: end }], opts);
  }
  function fade(el, opts, rise) {
    var f = { opacity: 0 }, t = { opacity: 1 };
    if (rise) { f.translate = "0 " + rise + "px"; t.translate = "0 0"; }
    return anim(el, [f, t], opts);
  }
  function pop(el, opts) {
    var f = { opacity: 0, scale: "0.4" }, t = { opacity: 1, scale: "1" };
    if (el instanceof SVGElement) { f.transformBox = t.transformBox = "fill-box"; f.transformOrigin = t.transformOrigin = "50% 50%"; }
    return anim(el, [f, t], Object.assign({ easing: EASE_POP, duration: 420 }, opts));
  }
  // Colour fill: start colour -> the element's own colour (implicit end keyframe).
  function tint(el, prop, from, opts) {
    var f = {}; f[prop] = from;
    var to = {}; to[prop] = cs(el)[prop];
    return anim(el, [f, to], Object.assign({ easing: EASE_FILL, duration: 260 }, opts));
  }
  // Stroke draw for inline SVG lines.
  function draw(el, opts) {
    var len = 0;
    try { len = el.getTotalLength(); } catch (e) { return null; }
    if (!len) return null;
    var d = len.toFixed(1);
    return anim(el, [{ strokeDasharray: d + " " + d, strokeDashoffset: d }, { strokeDasharray: d + " " + d, strokeDashoffset: "0" }], opts);
  }

  /* Conic sweep (donuts, rings, radial charts). Needs the registered --mo-a (css/motion.css). */
  var SWEEP_OK = null;
  function sweepSupported() {
    if (SWEEP_OK !== null) return SWEEP_OK;
    var t = doc.createElement("div"); doc.body.appendChild(t);
    SWEEP_OK = cs(t).getPropertyValue("--mo-a").trim() === "0deg"; // registered: has an initial value
    t.remove();
    return SWEEP_OK;
  }
  function sweep(el, cx, cy, opts) {
    if (!sweepSupported()) return fade(el, opts);
    var mask = "conic-gradient(from 0deg at " + cx.toFixed(2) + "px " + cy.toFixed(2) + "px, #000 var(--mo-a), transparent calc(var(--mo-a) + 0.5deg))";
    var a = anim(el, [{ "--mo-a": "0deg" }, { "--mo-a": "360deg" }], Object.assign({ duration: 900 }, opts));
    if (!a) return null;
    el.setAttribute("data-mo-sweep", "");
    el.style.webkitMaskImage = mask; el.style.maskImage = mask;
    var clear = function () { el.style.webkitMaskImage = ""; el.style.maskImage = ""; el.removeAttribute("data-mo-sweep"); if (el.getAttribute("style") === "") el.removeAttribute("style"); };
    a._mo_clear = clear;
    a.addEventListener("finish", clear); a.addEventListener("cancel", clear);
    return a;
  }

  /* Count-up for a headline number. Restores the exact original text when done. */
  var NUM = /^([^\d\-−]{0,2})(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(%|k|K|m|M| pts)?$/;
  function parseNum(text) {
    var m = NUM.exec(text.trim());
    if (!m) return null;
    return { pre: m[1], val: parseFloat((m[2] + (m[3] || "")).replace(/,/g, "")), dec: m[3] ? m[3].length - 1 : 0, comma: m[2].indexOf(",") > -1 || parseFloat(m[2].replace(/,/g, "")) >= 1000 && m[2].indexOf(",") > -1, suf: m[4] || "" };
  }
  function fmtNum(p, v) {
    var s = v.toFixed(p.dec);
    if (p.comma) { var parts = s.split("."); parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); s = parts.join("."); }
    return p.pre + s + p.suf;
  }
  function leafOf(el) {
    var n = el;
    while (n && n.children.length === 1 && n.childNodes.length === 1) n = n.children[0];
    return n && n.children.length === 0 ? n : null;
  }
  var writing = new WeakMap(); // el -> text we wrote last (so the mutation watcher ignores it)
  function tween(leaf, fromVal, toText, opts, restore) {
    var p = parseNum(toText);
    if (!p) return null;
    var box = leaf;
    while (box && cs(box).display === "inline" && box.parentElement) box = box.parentElement;
    var styleAttr = box.getAttribute("style");
    var dur = opts.duration || 900, delay = opts.delay || 0, raf = 0, t0 = 0, state = "idle", self;
    function set(text) { writing.set(leaf, text); leaf.textContent = text; }
    function lock() { if (!opts.noLock) { var w = box.getBoundingClientRect().width; if (w) box.style.width = w + "px"; } }
    function unlock() { if (opts.noLock) return; if (styleAttr === null) box.removeAttribute("style"); else box.setAttribute("style", styleAttr); }
    function end() { cancelAnimationFrame(raf); if (leaf.textContent === writing.get(leaf)) set(restore); unlock(); state = "finished"; }
    function frame(now) {
      if (leaf.textContent !== writing.get(leaf)) { unlock(); state = "finished"; return; } // page JS took over
      if (!t0) t0 = now;
      var k = Math.min(1, Math.max(0, now - t0 - delay) / dur), e = 1 - Math.pow(1 - k, 3);
      if (k >= 1) { end(); return; }
      set(fmtNum(p, fromVal + (p.val - fromVal) * e));
      raf = requestAnimationFrame(frame);
    }
    self = {
      pause: function () { if (state !== "idle") return; lock(); set(fmtNum(p, fromVal)); state = "paused"; },
      play: function () { if (state === "finished" || state === "running") return; if (state === "idle") self.pause(); state = "running"; t0 = 0; raf = requestAnimationFrame(frame); },
      cancel: function () { if (state === "idle" || state === "finished") return; end(); },
      finish: function () { if (state === "idle" || state === "finished") return; end(); }
    };
    return self;
  }
  function countUp(el, opts) {
    var leaf = el && leafOf(el);
    if (!leaf || leaf._moCounting) return null;
    for (var n = leaf; n && n !== el.parentElement; n = n.parentElement) {   // numbers page JS manages are left alone
      if (Array.prototype.some.call(n.attributes, function (a) { return a.name.indexOf("data-") === 0; })) return null;
    }
    var text = leaf.textContent, p = parseNum(text);
    if (!p || p.val === 0) return null;
    var t = tween(leaf, 0, text, opts, text);
    if (!t) return null;
    leaf._moCounting = true;
    var done = function () { leaf._moCounting = false; };
    var c = t.cancel, f = t.finish;
    t.cancel = function () { c(); done(); }; t.finish = function () { f(); done(); };
    return t;
  }

  /* ------------------------------------------------------------------ chart types */
  var INSET, BORDER;
  function colors() { INSET = token("--color-inset", "#e6e6e3"); BORDER = token("--color-border", "#d5d5d1"); }

  function radiusOf(el) { var r = cs(el).borderTopLeftRadius; return r && r !== "0px" ? r : ""; }
  function kpiFor(chart) {
    var card = chart.closest(".stat-card, .cp-stat");
    if (card) return card.querySelector(".t-num-l, .t-num-xl, .t-num-2xl");
    card = chart.closest(".card, article");
    return card ? card.querySelector(".t-num-2xl, .t-num-xl") : null;
  }
  var counted = new WeakMap(); // kpi element -> chart that owns its count-up
  function withKpi(chart, jobs, kpiEl, delay) {
    var k = kpiEl === undefined ? kpiFor(chart) : kpiEl;
    if (!k) return jobs;
    var owner = counted.get(k);
    if (owner && owner !== chart && doc.contains(owner)) return jobs;
    counted.set(k, chart);
    jobs.push(countUp(k, { delay: delay || 0, duration: 900 }));
    return jobs;
  }
  function order(list, key) { return list.slice().sort(function (a, b) { return key(a) - key(b); }); }
  function leftOf(el) { return px(el.style.left) || el.offsetLeft || 0; }

  // Positioned image charts (.rev-plot, .plot, .stat-graphic, .line-chart__art): classify by file name.
  var IMG = [
    [/track|grey|hatch|legend|grid|-rest|dot10/, "static"],
    [/marker|peak-dot|knob/, "marker"],
    [/net-line|step-line|step-trend|chart-line|wave-filled|stat-stripes-|cf-stripes|dot-matrix/, "line"],
    [/step-area|chart-stripes|chart-band/, "area"],
    [/lines-|strong-lines|peak-lines|pl-stripes|wd-stripes|stat-bars-|bars-peak|stat-spike\.svg|step-segments/, "bars"]
  ];
  function kindOf(img) {
    if (img.classList.contains("plot__marker") || img.classList.contains("line-chart__dot")) return "marker";
    if (img.classList.contains("line-chart__marker")) return "tip";
    var s = img.getAttribute("src") || "";
    for (var i = 0; i < IMG.length; i++) if (IMG[i][0].test(s)) return IMG[i][1];
    return "fade";
  }
  var TIPS = ".chart-tip, .rev-plot__tip, .stat-spike__pill, .stat-step__tip, .stat-graphic__ink, .dot-cols__tip, .lollipop__pill, .line-chart__tip, .tooltip";
  function imageChart(el, base) {
    var jobs = [], W = el.offsetWidth || el.getBoundingClientRect().width || 1, lineEnd = 0;
    base = base || 0;
    $$(":scope > img, :scope > .line-chart__art > img, :scope > .line-chart__plot > img", el).forEach(function (img) {
      var k = kindOf(img), x = Math.min(1, leftOf(img) / W);
      if (k === "static") return;
      if (k === "bars") jobs.push(grow(img, "y", "50% 100%", { delay: base + 60 + x * 360, duration: 750 }));
      else if (k === "line") { jobs.push(clip(img, "right", { delay: base + x * 700, duration: 900, easing: EASE_FILL })); lineEnd = Math.max(lineEnd, base + x * 700 + 900); }
      else if (k === "area") jobs.push(clip(img, "right", { delay: base + 200 + x * 700, duration: 950, easing: EASE_FILL }));
      else if (k === "marker") jobs.push(pop(img, { delay: base + 260 + x * 700 }));
      else if (k === "tip") jobs.push(fade(img, { delay: base + 750, duration: 300 }));
      else jobs.push(fade(img, { delay: base + 100, duration: 500 }));
    });
    $$(":scope > .stat-cols__cap", el).forEach(function (cap, i) {
      var drop = Math.max(0, (el.offsetHeight || 76) - 6 - cap.offsetTop);
      jobs.push(anim(cap, [{ translate: "0 " + drop + "px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { delay: base + 80 + i * 60, duration: 650 }));
    });
    $$(":scope > .stat-stripes__bar", el).forEach(function (bar) { jobs.push(clip(bar, "right", { delay: base + 40, duration: 900, easing: EASE_FILL })); });
    $$(TIPS, el).forEach(function (tip) {
      if (tip.parentElement !== el && !tip.parentElement.classList.contains("line-chart__plot")) return;
      jobs.push(fade(tip, { delay: base + Math.max(650, Math.min(lineEnd, 1000)), duration: 320 }, 4));
    });
    return jobs;
  }

  var CHARTS = [
    /* HM-01 hourly revenue bars */
    { sel: ".bars", build: function (el) {
      var jobs = $$(".bars__bar", el).map(function (b, i) { return grow(b, "y", "50% 100%", { delay: i * 35, duration: 650 }); });
      return withKpi(el, jobs);
    } },
    /* HM-01 dotted stacked chart: each day's segments stack up from the bottom */
    { sel: ".dot-chart", build: function (el) {
      var jobs = [];
      $$(".dot-chart__day", el).forEach(function (day, d) {
        var segs = $$(".dot-chart__seg", day).reverse();
        segs.forEach(function (s, i) { jobs.push(clip(s, "up", { delay: d * 55 + i * 110, duration: 420, easing: EASE_FILL })); });
        $$(".tooltip", day).forEach(function (t) { jobs.push(fade(t, { delay: d * 55 + segs.length * 110 + 200, duration: 320 }, 4)); });
      });
      return withKpi(el, jobs);
    } },
    /* Segmented meters: coloured segments fill one by one */
    { sel: ".meter", build: function (el) {
      var card = el.closest(".card, .stat-card") || el.parentElement, idx = Math.max(0, $$(".meter", card).indexOf(el));
      var jobs = $$(".meter__seg", el).filter(function (s) { return /meter__seg--(lilac|orange|green|yellow)/.test(s.className); })
        .map(function (s, i) { return tint(s, "backgroundColor", INSET, { delay: idx * 110 + i * 38 }); });
      return withKpi(el, jobs, undefined, idx * 110);
    } },
    /* HM-01 tick gauge */
    { sel: ".gauge", build: function (el) {
      var jobs = $$(".gauge__tick", el).filter(function (t) { return /gauge__tick--/.test(t.getAttribute("class")); })
        .map(function (t, i) { return tint(t, "fill", BORDER, { delay: 80 + i * 18, duration: 240 }); });
      return withKpi(el, jobs, el.querySelector(".gauge__value"), 80);
    } },
    /* CU stat graphics */
    { sel: ".stat-gauge", build: function (el) {
      var jobs = $$(".stat-gauge__tick.is-on", el).map(function (t, i) { return tint(t, "stroke", BORDER, { delay: 60 + i * 40 }); });
      return withKpi(el, jobs);
    } },
    { sel: ".stat-waffle", build: function (el) {
      var jobs = $$(".stat-waffle__cell.is-on", el).map(function (c, i) {
        return anim(c, [{ backgroundColor: INSET, scale: "0.6" }, { backgroundColor: cs(c).backgroundColor, scale: "1" }], { delay: 60 + i * 55, duration: 380, easing: EASE_POP });
      });
      return withKpi(el, jobs);
    } },
    /* Positioned image charts and stat graphics */
    { sel: ".rev-plot, .plot, .stat-graphic", build: function (el) { return withKpi(el, imageChart(el)); } },
    { sel: "img[src$='stat-dot-matrix.svg']", watchParent: true, build: function (el) { return withKpi(el, [clip(el, "right", { duration: 900, easing: EASE_FILL })]); } },
    /* BK-02 stat graphics */
    { sel: ".capsules", build: function (el) {
      return withKpi(el, $$(".capsule__fill", el).map(function (f, i) { return grow(f, "y", "50% 100%", { delay: i * 45, duration: 650 }); }));
    } },
    { sel: ".lollipop", build: function (el) {
      var stems = order($$(".lollipop__stem", el), leftOf);
      var jobs = stems.map(function (s, i) { return clip(s, "up", { delay: i * 28, duration: 600 }, "", 6); });
      $$(".lollipop__pill", el).forEach(function (p) { jobs.push(fade(p, { delay: stems.length * 28 + 300, duration: 320 }, 4)); });
      return withKpi(el, jobs);
    } },
    { sel: ".donut, .donut-chart", build: function (el) {
      var jobs = [], W = el.offsetWidth, H = el.offsetHeight;
      $$(":scope > img", el).forEach(function (img) {
        var s = img.getAttribute("src") || "";
        if (/track/.test(s)) return;
        if (/knob/.test(s)) { jobs.push(pop(img, { delay: 780 })); return; }
        jobs.push(sweep(img, W / 2 - img.offsetLeft, H / 2 - img.offsetTop, { duration: 950, easing: EASE }));
      });
      var center = el.querySelector(".donut__label, .donut-chart__center .t-title-s");
      return withKpi(el, jobs, center || null);
    } },
    /* Growth */
    { sel: ".dot-cols", build: function (el) {
      var cols = order($$(".dot-cols__col", el), leftOf);
      var jobs = cols.map(function (c, i) { return clip(c, "up", { delay: i * 32, duration: 620 }); });
      $$(".dot-cols__tip", el).forEach(function (t) { jobs.push(fade(t, { delay: cols.length * 32 + 300, duration: 320 }, 4)); });
      return withKpi(el, jobs);
    } },
    { sel: ".heat-grid", build: function (el) {
      var jobs = $$(".heat-grid__cell", el).map(function (c) {
        var d = (px(c.style.left) / 13.2 + (px(c.style.top) - 8) / 14) * 22;
        return anim(c, [{ opacity: 0, scale: "0.5" }, { opacity: 1, scale: "1" }], { delay: d, duration: 380 });
      });
      return withKpi(el, jobs);
    } },
    { sel: ".score-bar", build: function (el) {
      var list = el.parentElement ? $$(".score-bar", el.closest(".card") || el.parentElement) : [el], i = Math.max(0, list.indexOf(el));
      var jobs = [];
      $$(".score-bar__fill", el).forEach(function (f) {
        jobs.push(clip(f, "right", { delay: i * 70, duration: 850 }, radiusOf(f)));
        // the label inside the bar fades in once the bar has room for it
        jobs.push(anim(f, [{ color: "transparent", offset: 0 }, { color: "transparent", offset: 0.55 }, { color: cs(f).color, offset: 1 }], { delay: i * 70, duration: 850, easing: "linear" }));
      });
      return jobs;
    } },
    { sel: ".line-chart", build: function (el) {
      var jobs = [];
      if (el.getAttribute("data-period") === "28" || !el.querySelector(".line-chart__svg *")) {
        var plot = el.querySelector(".line-chart__plot");
        if (plot) jobs = imageChart(plot);
      } else {
        $$(".line-chart__svg polyline, .line-chart__svg path", el).forEach(function (l, i) { jobs.push(draw(l, { delay: i * 120, duration: 1000, easing: EASE_FILL })); });
        $$(".line-chart__svg polygon", el).forEach(function (p, i) { jobs.push(fade(p, { delay: 300 + i * 60, duration: 700 })); });
        $$(".line-chart__marker, .line-chart__dot, .line-chart__tip", el).forEach(function (m) { jobs.push(fade(m, { delay: 900, duration: 300 })); });
      }
      return jobs;
    } },
    /* Portal CP-02 generated graphics */
    { sel: ".cp-graphic", build: function (el) {
      var type = el.getAttribute("data-cp-graphic"), svg = el.querySelector("svg"), jobs = [];
      if (!svg) return jobs;
      if (type === "radial") jobs.push(sweep(svg, 60, 60, { duration: 1000 }));
      else if (type === "steps") $$(":scope > g", svg).forEach(function (g, i) { jobs.push(grow(g, "y", "50% 100%", { delay: i * 110, duration: 650 })); });
      else $$(":scope > rect", svg).forEach(function (r, i) { jobs.push(grow(r, "y", "50% 100%", { delay: i * 18, duration: 600 })); });
      return withKpi(el, jobs, type === "radial" ? el.querySelector(".cp-radial__value") : undefined);
    } },
    /* Step trackers: completed dots fill in order */
    { sel: ".cp-track, .fulfil", build: function (el) {
      return $$(".cp-track__step.is-done .cp-track__dot, .fulfil__step.is-done .fulfil__dot", el).map(function (d, i) {
        return anim(d, [{ backgroundColor: INSET, scale: "0.7" }, { backgroundColor: cs(d).backgroundColor, scale: "1" }], { delay: 80 + i * 120, duration: 420, easing: EASE_POP });
      });
    } },
    /* Password strength bars that are already filled when shown */
    { sel: ".strength__bars", build: function (el) {
      return $$(".strength__bar--ink, .strength__bar--yellow", el).map(function (b, i) { return tint(b, "backgroundColor", INSET, { delay: i * 70 }); });
    } },
    /* Fills: progress, usage, horizontal bars, levels, category bars, guide colour bars */
    { sel: ".progress__fill, .usage__fill, .hbar__fill, .bar__fill, .level__fill, .cat-bar__fill, .guide-page__bar", fill: true, watchParent: true, build: function (el, o) {
      return [clip(el, "right", { delay: (o && o.stagger) || 0, duration: 850 }, radiusOf(el))];
    } }
  ];
  var ALL = CHARTS.map(function (c) { return c.sel; }).join(", ");
  function typeOf(el) {
    for (var i = 0; i < CHARTS.length; i++) if (el.matches(CHARTS[i].sel)) return CHARTS[i];
    return null;
  }

  /* ------------------------------------------------------------------ lifecycle */
  var charts = new WeakMap(); // el -> { type, jobs, state: "armed" | "running" | "done" }
  var watched = new WeakMap(); // observed element -> charts it stands for
  var booted = false, bootTime = 0;

  function nested(el) {
    // An image chart inside another registered chart is driven by the outer one.
    var p = el.parentElement && el.parentElement.closest(".rev-plot, .plot, .stat-graphic, .line-chart, .donut, .donut-chart");
    return !!p && p !== el;
  }
  function build(el, rec, o) {
    rec.jobs = (rec.type.build(el, o) || []).filter(Boolean);
    rec.jobs.forEach(function (j) { try { j.pause(); } catch (e) { /* ignore */ } });
  }
  function cancel(rec) { (rec.jobs || []).forEach(function (j) { try { j.cancel(); } catch (e) { /* ignore */ } }); rec.jobs = []; }
  function arm(el, rec) { cancel(rec); if (reduced()) { rec.state = "done"; return; } build(el, rec); rec.state = "armed"; }
  function play(el, rec, o) {
    if (reduced()) { cancel(rec); rec.state = "done"; return; }
    if (o && o.rebuild) { cancel(rec); build(el, rec, o); }
    rec.state = "running";
    var jobs = rec.jobs, left = jobs.length;
    if (!left) { rec.state = "done"; return; }
    jobs.forEach(function (j) { try { j.play(); } catch (e) { /* ignore */ } });
    var real = jobs.filter(function (j) { return j.finished; });
    Promise.all(real.map(function (j) { return j.finished.catch(function () {}); })).then(function () {
      if (rec.jobs !== jobs) return;
      rec.state = "done";
      // Drop the finished animations so the browser releases their layers (pixel-exact end state).
      real.forEach(function (j) { if (j.playState === "finished") { try { j.cancel(); } catch (e) { /* ignore */ } } });
    });
  }

  var io = new IntersectionObserver(function (entries) {
    var batch = [];
    entries.forEach(function (en) {
      (watched.get(en.target) || []).forEach(function (el) {
        var rec = charts.get(el);
        if (!rec || !doc.contains(el)) return;
        if (en.isIntersecting) { if (rec.state === "armed") batch.push(el); }
        else if (rec.state !== "armed" && !el.getClientRects().length) arm(el, rec); // hidden (dialog closed, tab switched): replay next time
      });
    });
    if (!batch.length) return;
    // Fills that enter together stagger in document order (capped).
    var n = 0, wait = Math.max(0, 140 - (performance.now() - bootTime));
    batch.forEach(function (el) {
      var rec = charts.get(el), o = null;
      if (rec.type.fill) { o = { stagger: Math.min(n++ * 45, 450), rebuild: true }; }
      rec.state = "queued";
      setTimeout(function () { if (rec.state === "queued") play(el, rec, o); }, wait);
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.15 });

  function register(el) {
    if (charts.has(el) || nested(el)) return;
    var type = typeOf(el);
    if (!type) return;
    var rec = { type: type, jobs: [], state: "done" };
    charts.set(el, rec);
    arm(el, rec);
    // A chart that clips itself (fills) would read as 0% visible, so its track is observed instead.
    var target = type.watchParent && el.parentElement ? el.parentElement : el, list = watched.get(target);
    if (!list) { watched.set(target, list = []); io.observe(target); }
    list.push(el);
  }
  function scan(root) {
    root = root || doc;
    if (root.nodeType !== 1 && root !== doc) return;
    if (root !== doc && root.matches(ALL)) register(root);
    $$(ALL, root).forEach(register);
  }
  function replay(target) {
    var els = typeof target === "string" ? $$(target) : [target];
    els.forEach(function (root) {
      if (!root) return;
      var list = root.matches && root.matches(ALL) ? [root] : $$(ALL, root);
      list.forEach(function (el) {
        var rec = charts.get(el);
        if (!rec) { register(el); rec = charts.get(el); }
        if (!rec) return;
        if (rec.state === "armed" || rec.state === "queued" || !el.getClientRects().length) { if (rec.state !== "queued") arm(el, rec); return; }
        play(el, rec, { rebuild: true });
      });
    });
  }

  /* ------------------------------------------------------------------ data transitions */
  // Figures that page JS swaps (range tabs, period menus) tween from the old value to the new text.
  var TWEEN = "[data-rev], [data-src-total], [data-src-value], [data-src-share], [data-pl-out]";
  var lastText = new WeakMap();
  function remember(root) { $$(TWEEN, root).forEach(function (el) { lastText.set(el, el.textContent); }); }
  function onTextChange(el) {
    var now = el.textContent, before = lastText.get(el);
    if (now === writing.get(el)) return;       // our own frame
    lastText.set(el, now);
    if (before == null || before === now || reduced() || !el.getClientRects().length) return;
    var a = parseNum(before), b = parseNum(now);
    if (!a || !b || a.pre !== b.pre || a.suf !== b.suf || a.dec !== b.dec) return;
    var t = tween(el, a.val, now, { duration: 520, noLock: true }, now);
    if (t) t.play();
  }

  // Charts to replay when a control changes what they show.
  function cardOf(el) { return el.closest(".card, .stat-card, article"); }
  doc.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-revenue] [data-range], [data-report-range]");
    if (!t) return;
    var scope = t.closest("[data-revenue], [data-report-source]") || cardOf(t);
    requestAnimationFrame(function () { replay(scope); });
  });
  function fromHeader(el) { return el.closest(".card__header, .card-head, .card-header"); }
  doc.addEventListener("app:tabchange", function (e) {
    var src = e.target;
    if (!src || !src.closest || !fromHeader(src)) return;
    var card = cardOf(src);
    if (card) requestAnimationFrame(function () { replay(card); });
  });
  doc.addEventListener("app:select", function (e) {
    var src = e.target;
    if (!src || !src.closest) return;
    if (src.closest("[data-gr-period]")) { requestAnimationFrame(function () { replay(".line-chart"); }); return; }
    if (src.closest("[data-pl-period]")) return; // P&L bars and tip already transition between periods
    if (!src.closest("[data-dropdown-select]") || !fromHeader(src)) return;
    var card = cardOf(src);
    if (card) requestAnimationFrame(function () { replay(card); });
  });

  /* ------------------------------------------------------------------ boot */
  function boot() {
    if (booted) return;
    booted = true; bootTime = performance.now();
    colors();
    try { scan(doc); remember(doc); } finally { unpend(); }
    API.enabled = true;
    // Charts built or swapped in later (module JS, dialogs, generated graphics, period switches).
    var pending = new Set(), timer = 0;
    var mo = new MutationObserver(function (list) {
      list.forEach(function (m) {
        var t = m.target.nodeType === 3 ? m.target.parentElement : m.target;
        if (!t) return;
        if (t.closest && t.closest(TWEEN)) { var tw = t.matches(TWEEN) ? t : t.closest(TWEEN); onTextChange(tw); }
        if (m.type === "childList") {
          m.addedNodes.forEach(function (n) { if (n.nodeType === 1) pending.add(n); });
          // a chart whose own content was regenerated (e.g. the Growth line chart SVG)
          var host = t.closest && t.closest(".dot-cols, .heat-grid, .cp-graphic");
          if (host && charts.has(host) && Array.prototype.some.call(m.addedNodes, function (n) { return n.nodeType === 1; })) pending.add(host);
        }
      });
      if (pending.size && !timer) timer = requestAnimationFrame(flush);
    });
    function flush() {
      timer = 0;
      var nodes = Array.from(pending); pending.clear();
      nodes.forEach(function (n) {
        if (!doc.contains(n)) return;
        var rec = charts.get(n);
        if (rec) { if (rec.state === "done" && n.getClientRects().length) play(n, rec, { rebuild: true }); return; }
        if (n.closest && n.closest("[data-tooltip-host], .toast, .dropdown__menu")) return;
        scan(n); remember(n);
      });
    }
    mo.observe(doc.body, { childList: true, subtree: true, characterData: true });
    // Reduced motion switched on mid-way: jump everything to its end state.
    var onChange = function () { if (reduced()) doc.getAnimations && doc.getAnimations().forEach(function (a) { if (a.effect && a.effect.target && charts) { try { a.finish(); } catch (e) { /* ignore */ } } }); };
    if (mq.addEventListener) mq.addEventListener("change", onChange); else if (mq.addListener) mq.addListener(onChange);
    window.addEventListener("beforeprint", function () { doc.getAnimations && doc.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) { /* ignore */ } }); });
  }
  API.replay = replay;
  API.scan = function (root) { scan(root); remember(root || doc); };

  // Module scripts (growth.js, portal.js ...) build some charts on DOMContentLoaded; scan after them.
  function start() { requestAnimationFrame(boot); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
  else start();
})();
