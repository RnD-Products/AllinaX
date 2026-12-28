/* ==========================================================================
   growth-blog.js: blog posts (GR-08 calendar, GR-09 list, GR-10 editor). Load after js/growth.js.
   One record per post, kept in localStorage "ax-growth" under posts[id]; unsaved typing is kept under work[id].
   Record: {title, status: idea|draft|scheduled|published, date: "2026-12-09" or "", time: "09:00", len, author, kw, desc, body, image}
   The sample posts (SEED) are drawn by the HTML; a page only changes for posts that have a saved record.

   GR-08 ... [data-gr-cal] day / week / month, arrows, filters, [data-post] -> #schedule-dialog
   GR-09 ... #post-list rows, stats, [data-gr-import] (.csv, .xml from WordPress, .html, .md become drafts)
   GR-10 ... form[data-gr-post]: ?id= | ?post=Title | ?new=1 or ?new=Title, toolbar [data-cmd], autosave
   ========================================================================== */
(function () {
  "use strict";
  var G = window.Growth; if (!G) return;
  var $ = G.$, $$ = G.$$, S = G.S, toast = G.toast, esc = G.esc, params = G.params;
  var MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], REAL = G.REAL, ACC = window.AllinaxAccount, TODAY = REAL ? ACC.today() : "2026-12-12", OWNER = REAL ? ACC.me().full : "Maya Chen";
  var SEED = {
    routine: { title: "Gentle skincare routine guide", status: "published", date: "2026-12-03", time: "09:00", author: "Maya Chen", kw: "gentle skincare routine" },
    winter: { title: "Winter skin care checklist", status: "scheduled", date: "2026-12-08", time: "09:00", author: "Maya Chen", kw: "winter skin care" },
    faceoil: { title: "Face oil 101", status: "draft", date: "2026-12-10", time: "09:00", author: "Sofia Lindqvist", kw: "organic face oil" },
    peel: { title: "Peel FAQ", status: "scheduled", date: "2026-12-15", time: "09:00", author: "Maya Chen", kw: "chemical peel" },
    holiday: { title: "Holiday gift ideas", status: "scheduled", date: "2026-12-17", time: "09:00", author: "Sofia Lindqvist", kw: "skincare gift" },
    year: { title: "Year in review", status: "draft", date: "", time: "09:00", author: "Maya Chen", kw: "" },
    reset: { title: "New year skin reset", status: "draft", date: "2026-12-09", time: "12:30", author: "Maya Chen", kw: "" },
    spotlight: { title: "Ingredient spotlight", status: "idea", date: "2026-12-10", time: "11:00", len: 60, author: "Maya Chen", kw: "" }
  };
  if (REAL) SEED = {};   // a real account has only its own posts
  // Calendar button order in the HTML
  var CAL = ["holiday", "routine", "winter", "reset", "spotlight", "peel", "faceoil"];
  if (REAL) CAL = [];
  var BK = { published: ["success", "Published"], scheduled: ["info", "Scheduled"], draft: ["attention", "Draft"], idea: ["neutral", "Idea"] };
  S.posts = S.posts || {}; S.work = S.work || {};
  function post(id) { return Object.assign({ len: 90, status: "draft", date: "", time: "09:00", author: OWNER, kw: "", title: "Untitled post" }, SEED[id], S.posts[id]); }
  function put(id, patch) {
    var old = S.posts[id]; S.posts[id] = Object.assign({}, old, patch);
    if (G.keep()) return true;
    if (old) S.posts[id] = old; else delete S.posts[id]; return false;
  }
  function restore(id, old) { if (old) S.posts[id] = old; else delete S.posts[id]; G.keep(); }
  function byTitle(t) { return Object.keys(SEED).concat(Object.keys(S.posts)).filter(function (i) { return post(i).title === t; })[0] || Object.keys(SEED).filter(function (i) { return SEED[i].title === t; })[0]; }
  function newId() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  /* ---- Dates ------------------------------------------------------------- */
  function D(iso) { var a = iso.split("-"); return new Date(+a[0], a[1] - 1, +a[2]); }
  function two(n) { return ("0" + n).slice(-2); }
  function iso(d) { return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
  function plus(s, n) { var d = D(s); d.setDate(d.getDate() + n); return iso(d); }
  function monday(s) { return plus(s, -((D(s).getDay() + 6) % 7)); }
  function short(s) { var d = D(s); return d.getDate() + " " + MON[d.getMonth()].slice(0, 3); }
  function mins(t) { var a = t.split(":"); return +a[0] * 60 + +a[1]; }
  function hhmm(m) { return two(Math.floor(m / 60)) + ":" + two(m % 60); }
  // "8 Dec 2026, 9:00 AM" <-> ["2026-12-08", "09:00"]
  function long(s, t) { var h = +t.slice(0, 2); return short(s) + " " + s.slice(0, 4) + ", " + (h % 12 || 12) + t.slice(2) + (h < 12 ? " AM" : " PM"); }
  function read(v) {
    var m = v.trim().match(/^(\d{1,2}) ([A-Z][a-z]{2}) (20\d\d), (\d{1,2}):([0-5]\d) (AM|PM)$/); if (!m) return null;
    var mo = MON.map(function (x) { return x.slice(0, 3); }).indexOf(m[2]), h = +m[4], d = new Date(+m[3], mo, +m[1]);
    if (mo < 0 || h < 1 || h > 12 || d.getDate() !== +m[1]) return null;
    return [iso(d), two(h % 12 + (m[6] === "PM" ? 12 : 0)) + ":" + m[5]];
  }
  var LIVE = " It goes live once your site is connected.";

  /* ---- Safe HTML for post bodies -------------------------------------------- */
  var OK = { P: 1, H1: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, B: 1, STRONG: 1, I: 1, EM: 1, A: 1, IMG: 1, BR: 1, DIV: 1, BLOCKQUOTE: 1 }, DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, HEAD: 1, TITLE: 1, NAV: 1, TEMPLATE: 1, SVG: 1, MATH: 1, FORM: 1 };
  function safeUrl(u) { return /^(https?:|mailto:|tel:)/i.test(u) ? u : ""; }
  function clean(html) {
    var doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    (function walk(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return;
        if (c.nodeType !== 1 || DROP[c.tagName.toUpperCase()]) { c.remove(); return; }
        walk(c);
        if (!OK[c.tagName]) { while (c.firstChild) n.insertBefore(c.firstChild, c); c.remove(); return; }
        var href = c.tagName === "A" ? safeUrl(c.getAttribute("href") || "") : "", src = c.tagName === "IMG" ? c.getAttribute("src") || "" : "", alt = c.getAttribute("alt") || "";
        Array.prototype.slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
        if (href) { c.setAttribute("href", href); c.setAttribute("rel", "noopener"); }
        if (c.tagName === "IMG") { if (!/^(data:image\/(png|jpeg|gif|webp)|https:)/.test(src)) { c.remove(); return; } c.src = src; c.alt = alt; }
      });
    })(doc.body);
    return doc.body.innerHTML.trim();
  }

  /* ---- GR-08 Calendar ---------------------------------------------------------- */
  function initCalendar() {
    var cal = $("[data-gr-cal]"); if (!cal) return;
    if (REAL) {
      $$("[data-post]", cal).forEach(function (x) { x.remove(); });
      var off = -new Date().getTimezoneOffset(), gmt = Math.abs(off); $(".bc-head > div", cal).textContent = "GMT" + (off < 0 ? "−" : "+") + Math.floor(gmt / 60) + (gmt % 60 ? ":" + two(gmt % 60) : "");
      $$("[data-gr-cal-author] [data-value]").slice(1).forEach(function (x) { x.remove(); });
    }
    var view = "week", at = TODAY, filt = { status: "all", author: "all" };
    var grid = $(".bc-grid", cal), heads = $$("[data-head]", cal), cols = $$(".bc-col", cal), times = $(".bc-times", cal), body = $(".bc-body", cal);
    var month = document.createElement("div"); month.className = "bc-month"; month.hidden = true; grid.after(month);
    var items = $$("[data-post]", cal).map(function (el, i) {
      return { id: CAL[i], el: el, title: el.getAttribute("data-title"), date: plus("2026-12-07", +el.getAttribute("data-day")), start: el.getAttribute("data-start"), end: el.getAttribute("data-end"), status: el.getAttribute("data-status"), authors: el.getAttribute("data-authors"), top: parseFloat(el.style.top), cls: el.className, html: el.innerHTML };
    });
    function initials(n) { return n.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase(); }
    // What to show now: the drawn sample, or the saved record on top of it
    function model() {
      var out = items.map(function (it) {
        var s = S.posts[it.id]; if (!s) return Object.assign({ drawn: true }, it);
        var p = post(it.id), len = s.len || mins(it.end) - mins(it.start), date = s.date !== undefined ? s.date : it.date, time = s.time || it.start;
        return { id: it.id, el: it.el, title: s.title || it.title, date: date, start: time, end: hhmm(mins(time) + len), status: s.status || it.status, authors: s.author ? initials(p.author) : it.authors };
      });
      Object.keys(S.posts).forEach(function (id) {
        if (CAL.indexOf(id) > -1) return;
        var p = post(id), el = $('[data-post-id="' + id + '"]', cal) || $('[data-post="' + id + '"]', cal);
        if (!el) { el = document.createElement("button"); el.type = "button"; el.className = "bc-post"; el.setAttribute("data-post", id); el.innerHTML = '<span class="bc-post__time"></span><span class="bc-post__title"></span><span class="bc-post__authors"></span>'; }
        out.push({ id: id, el: el, title: p.title, date: p.date, start: p.time, end: hhmm(Math.min(1439, mins(p.time) + p.len)), status: p.status, authors: initials(p.author) });
      });
      return out.filter(function (x) { return x.date; });
    }
    function shown(x) { return (filt.status === "all" || x.status === filt.status) && (filt.author === "all" || (" " + x.authors + " ").indexOf(" " + filt.author + " ") > -1); }
    function renderGrid(list) {
      var first = view === "day" ? at : monday(at), days = view === "day" ? 1 : 7, last = plus(first, days - 1);
      var inside = list.filter(function (x) { return x.date >= first && x.date <= last; }), vis = inside.filter(shown);
      var h0 = Math.min.apply(null, [8].concat(vis.map(function (x) { return Math.floor(mins(x.start) / 60); }))), h1 = Math.max.apply(null, [14].concat(vis.map(function (x) { return x.drawn && view === "week" ? 14 : Math.ceil(mins(x.end) / 60); })));
      grid.classList.toggle("bc-grid--day", view === "day");
      times.innerHTML = ""; for (var h = h0; h < h1; h++) { var t = document.createElement("div"); t.textContent = two(h) + ":00"; times.appendChild(t); }
      body.style.height = h1 - h0 === 6 ? "" : (h1 - h0) * 88 + "px";
      heads.forEach(function (hd, i) {
        var d = plus(first, i), now = d === TODAY; $(".bc-head__num", hd).textContent = D(d).getDate(); $(".bc-head__name", hd).textContent = DAY[(D(d).getDay() + 6) % 7];
        hd.classList.toggle("is-today", now); cols[i].classList.toggle("is-today", now);
      });
      var byCol = {};
      vis.forEach(function (x) {
        var el = x.el, i = Math.round((D(x.date) - D(first)) / 864e5), len = mins(x.end) - mins(x.start), plain = x.drawn && view === "week" && h0 === 8;
        el.hidden = false; cols[i].appendChild(el); el.style.left = el.style.width = "";
        x.y = plain ? x.top : Math.round((mins(x.start) - h0 * 60) / 60 * 88 + 2); x.h = Math.max(40, len / 60 * 88 - 8);
        el.style.top = x.y + "px"; el.style.height = x.drawn ? "" : x.h + "px";
        (byCol[i] = byCol[i] || []).push(x);
        if (x.drawn) { if (el.innerHTML !== x.html) { el.innerHTML = x.html; el.className = x.cls; } return; }
        el.className = "bc-post" + (x.status === "scheduled" ? "" : " bc-post--" + x.status) + (x.h < 60 ? " bc-post--tiny" : "");
        $(".bc-post__time", el).textContent = x.start + " – " + x.end; $(".bc-post__title", el).textContent = x.title;
        var au = $(".bc-post__authors", el); if (au) au.innerHTML = x.authors.split(" ").filter(Boolean).map(function (a) { return "<span>" + esc(a) + "</span>"; }).join("");
      });
      // Posts at the same time share the column width
      Object.keys(byCol).forEach(function (i) {
        var l = byCol[i].sort(function (a, b) { return a.y - b.y; }), group = [], end = -1;
        function flush() {
          if (group.length > 1 && (view === "day" || group.some(function (x) { return !x.drawn; }))) {
            var lanes = []; group.forEach(function (x) { var k = 0; while (lanes[k] > x.y) k++; lanes[k] = x.y + x.h; x.k = k; });
            if (lanes.length > 1) group.forEach(function (x) { x.el.style.left = "calc(" + x.k * 100 / lanes.length + "% + 3px)"; x.el.style.width = "calc(" + 100 / lanes.length + "% - 6px)"; });
          }
          group = [];
        }
        l.forEach(function (x) { if (x.y >= end) flush(); group.push(x); end = Math.max(end, x.y + x.h); }); flush();
      });
      return [first, last, inside.length];
    }
    function renderMonth(list) {
      var d = D(at), first = iso(new Date(d.getFullYear(), d.getMonth(), 1)), last = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)), from = monday(first), weeks = Math.ceil((Math.round((D(last) - D(from)) / 864e5) + 1) / 7);
      var h = '<div class="cal-month__days">' + DAY.map(function (x) { return '<span class="t-mono-s">' + x.toUpperCase() + "</span>"; }).join("") + '</div><div class="cal-month">';
      for (var i = 0; i < weeks * 7; i++) {
        var c = plus(from, i), l = list.filter(function (x) { return x.date === c && shown(x); }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }), more = l.length > 2 ? l.length - 1 : 0;
        h += '<div class="cal-cell' + (c < first || c > last ? " cal-cell--muted" : "") + (c === TODAY ? " is-today" : "") + '"><button class="cal-cell__num" type="button" data-cal-day="' + c + '" aria-label="Open ' + D(c).getDate() + " " + MON[D(c).getMonth()] + '">' + D(c).getDate() + "</button>" +
          l.slice(0, more ? 1 : 2).map(function (x) { return '<button class="badge badge--button badge--' + BK[x.status][0] + '" type="button" data-cal-post="' + x.id + '" title="' + esc(x.start + " " + x.title + " · " + BK[x.status][1]) + '"><span>' + x.start + " " + esc(x.title) + "</span></button>"; }).join("") +
          (more ? '<button class="link-btn t-body-s" type="button" data-cal-day="' + c + '">+' + more + " more</button>" : "") + "</div>";
      }
      month.innerHTML = h + "</div>";
      return [first, last, list.filter(function (x) { return x.date >= first && x.date <= last; }).length];
    }
    function range(a, b) {
      var x = D(a), y = D(b), m = function (d) { return MON[d.getMonth()]; };
      if (view === "month") return m(x) + " " + x.getFullYear();
      if (view === "day") return DAY[(x.getDay() + 6) % 7] + " " + x.getDate() + " " + m(x) + " " + x.getFullYear();
      return x.getMonth() === y.getMonth() ? x.getDate() + " – " + y.getDate() + " " + m(x) + " " + x.getFullYear() : x.getDate() + " " + m(x).slice(0, 3) + " – " + y.getDate() + " " + m(y).slice(0, 3) + " " + y.getFullYear();
    }
    var mv = $("[data-cal-month-view]");
    function render() {
      items.forEach(function (x) { x.el.hidden = true; }); $$("[data-post]", cal).forEach(function (e) { e.hidden = true; });
      var list = model(), r = (view === "month" ? renderMonth : renderGrid)(list);
      grid.hidden = view === "month"; month.hidden = view !== "month";
      $("[data-cal-range]", cal).textContent = range(r[0], r[1]);
      var mid = D(view === "week" ? plus(r[0], 3) : at); $("[data-cal-month]", cal).textContent = MON[mid.getMonth()] + " " + mid.getFullYear();
      $("[data-cal-count]", cal).textContent = r[2] + (REAL && at !== TODAY ? (r[2] === 1 ? " post" : " posts") : " this " + view);
      if (REAL) { var any = Object.keys(S.posts).length > 0; $$("[data-gr-cal-status], [data-gr-cal-author]").forEach(function (x) { x.hidden = !any; }); $(".card-head__sub", cal).textContent = any ? "Plan, schedule and publish posts." : "Your posts show here on the day you plan them. Start with New post."; }
      $$("[data-cal-view]", cal).forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-cal-view") === view ? "true" : "false"); });
      $$("[data-cal-nav]", cal).forEach(function (b) { b.setAttribute("aria-label", (+b.getAttribute("data-cal-nav") < 0 ? "Previous " : "Next ") + view); });
      mv.lastChild.textContent = view === "month" ? "Week view" : "Month view";
    }
    function step(n) {
      if (view === "month") { var d = D(at); at = iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); } else at = plus(at, view === "day" ? n : 7 * n);
      render();
    }
    // The menu lists the sample authors; add the people who own saved posts
    var ad = $("[data-gr-cal-author]"), menu = $(".dropdown__menu", ad);
    Object.keys(S.posts).forEach(function (id) {
      if (!S.posts[id].author) return; var a = initials(S.posts[id].author);
      if ($('[data-value="' + a + '"]', menu)) return;
      var b = menu.lastElementChild.cloneNode(true); b.setAttribute("data-value", a); b.setAttribute("aria-checked", "false"); b.textContent = a; menu.appendChild(b);
    });
    cal.addEventListener("click", function (e) {
      var t = function (s) { return e.target.closest(s); }, nav = t("[data-cal-nav]"), v = t("[data-cal-view]"), day = t("[data-cal-day]"), p = t("[data-post]"), mp = t("[data-cal-post]");
      if (nav) step(+nav.getAttribute("data-cal-nav"));
      else if (t("[data-cal-today]")) { at = TODAY; render(); }
      else if (v) { view = v.getAttribute("data-cal-view"); render(); }
      else if (day) { at = day.getAttribute("data-cal-day"); view = "day"; render(); $('[data-cal-view="day"]', cal).focus(); }
      else if (mp) openSchedule(mp.getAttribute("data-cal-post"), mp);
      else if (p) openSchedule(CAL[+p.getAttribute("data-post")] || p.getAttribute("data-post"), p);
    });
    mv.addEventListener("click", function () { view = view === "month" ? "week" : "month"; render(); });
    var sd = $("[data-gr-cal-status]");
    if (sd) sd.addEventListener("app:select", function (e) { filt.status = e.detail.value; $("[data-dropdown-label]", sd).textContent = filt.status === "all" ? "Status" : e.detail.item.textContent; render(); });
    if (ad) ad.addEventListener("app:select", function (e) { filt.author = e.detail.value; render(); });

    // Move a post: date, start time and status. Length stays the same.
    var dlg = $("#schedule-dialog"), form = $("form[data-gr-schedule]"), cur = null;
    var ti = $("[data-sched-time]", form), di = $("[data-sched-day]", form), si = $("[data-sched-status]", form);
    ti.innerHTML = ""; for (var m = 360; m < 1320; m += 30) ti.add(new Option(hhmm(m)));
    function openSchedule(id, opener) {
      cur = model().filter(function (x) { return x.id === id; })[0]; if (!cur) return;
      $("[data-sched-title]", dlg).textContent = "Move “" + cur.title + "”";
      di.value = cur.date; if (!$$("option", ti).some(function (o) { return o.value === cur.start; })) ti.add(new Option(cur.start), 0);
      ti.value = cur.start; si.value = cur.status; App.fieldError(di, "");
      $("[data-sched-open]", dlg).href = "gr-10-blog.html?id=" + encodeURIComponent(id);
      App.openDialog("schedule-dialog", opener);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!cur) return;
      if (!di.value) { App.fieldError(di, "Pick a day."); di.focus(); return; }
      var id = cur.id, old = S.posts[id] && Object.assign({}, S.posts[id]), title = cur.title, was = cur.status, moved = di.value !== cur.date || ti.value !== cur.start;
      if (!moved && si.value === was) { App.closeDialog(dlg); return; }
      if (!put(id, { date: di.value, time: ti.value, status: si.value, len: mins(cur.end) - mins(cur.start) })) return;
      App.closeDialog(dlg); at = view === "month" || di.value >= monday(at) && di.value <= plus(monday(at), 6) && view === "week" ? at : di.value; if (view === "month") at = di.value; render();
      toast("“" + title + "” " + (moved ? "moved to " + DAY[(D(di.value).getDay() + 6) % 7] + " " + short(di.value) + ", " + ti.value : "is now " + BK[si.value][1].toLowerCase()) + "." + (si.value === "published" && was !== "published" ? LIVE : ""), { action: "Undo", onAction: function () { restore(id, old); render(); } });
    });
    render();
  }

  /* ---- GR-09 List ---------------------------------------------------------------- */
  function initPosts() {
    var list = $("#post-list"); if (!list) return;
    var stats = {}; $$(".stat-card").forEach(function (c) { stats[$(".stat-card__label", c).textContent.trim()] = c; });
    if (REAL) { realList(list); return; }
    var base = { Published: 18, Scheduled: 6, Drafts: 4 }; // sample totals; not read from the page, where they may still be counting up
    var cap0 = $(".stat-card__caption", stats.Scheduled).textContent;
    function row(id) { return $('[data-post-id="' + id + '"]', list); }
    $$("[data-post-title]", list).forEach(function (r) { var id = byTitle(r.getAttribute("data-post-title")) || Object.keys(SEED).filter(function (i) { return SEED[i].title === r.getAttribute("data-post-title"); })[0]; r.setAttribute("data-post-id", id); r._html = r.innerHTML; });
    // Titles can change, so match drawn rows by their sample title
    $$("[data-post-title]", list).forEach(function (r) { Object.keys(SEED).forEach(function (i) { if (SEED[i].title === r.getAttribute("data-post-title")) r.setAttribute("data-post-id", i); }); });
    function paint() {
      $$("[data-post-id]", list).forEach(function (r) { if (!r._html && !S.posts[r.getAttribute("data-post-id")]) r.remove(); else if (r._html && !S.posts[r.getAttribute("data-post-id")] && r._changed) { r.innerHTML = r._html; r.setAttribute("data-tags", SEED[r.getAttribute("data-post-id")].status); r._changed = 0; } });
      Object.keys(S.posts).forEach(function (id) {
        var p = post(id), r = row(id);
        if (!r) { r = document.createElement("div"); r.setAttribute("data-post-id", id); r.innerHTML = '<span class="row-table__stack"><span></span><span></span></span><span class="badge"></span><a class="btn btn--secondary btn--md">Edit</a>'; list.insertBefore(r, list.firstChild); }
        r._changed = 1; r.setAttribute("data-post-title", p.title); r.setAttribute("data-tags", p.status);
        var sp = $$(".row-table__stack span", r), b = $(".badge", r); sp[0].textContent = p.title; sp[1].textContent = p.author + " · " + (p.date ? short(p.date) : "Not scheduled");
        b.className = "badge badge--" + BK[p.status][0]; b.textContent = BK[p.status][1]; $("a", r).href = "gr-10-blog.html?id=" + encodeURIComponent(id); $("a", r).setAttribute("aria-label", "Edit " + p.title);
      });
      if (params.get("saved") && row(params.get("saved"))) row(params.get("saved")).classList.add("is-new");
      var ids = Object.keys(S.posts), n = function (st) { return ids.reduce(function (t, id) { return t + (post(id).status === st ? 1 : 0) - (SEED[id] && SEED[id].status === st ? 1 : 0); }, 0); };
      [["Published", "published"], ["Scheduled", "scheduled"], ["Drafts", "draft"]].forEach(function (x) { var v = base[x[0]] + n(x[1]), tip = $(".dot-cols__tip", stats[x[0]]); $(".t-num-l", stats[x[0]]).textContent = v; if (tip) tip.textContent = v; });
      var next = Object.keys(SEED).concat(ids).filter(function (i) { return post(i).status === "scheduled" && post(i).date >= TODAY; }).map(function (i) { return post(i).date; }).sort()[0];
      $(".stat-card__caption", stats.Scheduled).textContent = ids.length ? (next ? "Next one on " + short(next) : "Nothing coming up") : cap0;
      var on = $('[data-filter-group="#post-list"] [aria-pressed="true"]'); if (on && on.getAttribute("data-filter") !== "all") App.applyFilter(list, on.getAttribute("data-filter"));
    }
    if (Object.keys(S.posts).length) paint();
    var imp = $("[data-gr-import]"), inp = $("[data-gr-import-input]");
    imp.addEventListener("click", function () { inp.click(); });
    inp.addEventListener("change", function () {
      var f = inp.files[0]; inp.value = ""; if (!f) return;
      if (f.size > 3e6) { toast("That file is too large. Use one under 3 MB."); return; }
      f.text().then(function (t) {
        var l = []; try { l = parse(f.name, t); } catch (err) { l = []; }
        if (!l.length) { toast("No posts found in " + f.name + ". CSV files need a “title” column."); return; }
        var ids = [], before = Object.assign({}, S.posts);
        l.slice(0, 100).reverse().forEach(function (p) { var id = newId() + ids.length; ids.push(id); S.posts[id] = Object.assign({ status: "draft", date: "", time: "09:00", author: OWNER, kw: "", desc: "" }, p); });
        var undo = function () { ids.forEach(function (i) { delete S.posts[i]; }); };
        if (!G.keep()) { undo(); return; }
        paint(); ids.forEach(function (i) { row(i).classList.add("is-new"); });
        toast("Imported " + ids.length + (ids.length === 1 ? " post as a draft" : " posts as drafts"), { action: "Undo", onAction: function () { undo(); G.keep(); paint(); } });
      });
    });
  }
  /* A real account's list: only saved posts, or the empty screen until there is one */
  function realList(list) {
    var content = $(".content"), stat = $(".stat-row", content), card = list.closest(".card"), inp = $("[data-gr-import-input]"), empty = document.createElement("div"), chips = $("[data-filter-group]", card);
    $(".tip-card").remove(); $$(".stat-graphic", stat).forEach(function (x) { x.remove(); });
    $$(".stat-card__label", stat)[3].textContent = "Ideas"; $("[data-filter=draft]", chips).insertAdjacentHTML("afterend", '<button class="chip chip--no-count chip--tab" type="button" data-filter="idea" aria-pressed="false">Ideas</button>');
    empty.innerHTML = ACC.emptyPage({ icon: "i-pencil-edit", size: 24, title: "No posts yet", text: "Write your first post, save an idea for later, or import posts you already have.", actions: [{ label: "Import posts", attrs: "data-gl-import" }, { label: "New post", href: "gr-10-blog.html?new=1", primary: true }] });
    content.appendChild(empty); list.innerHTML = '<p class="row-table__empty t-body-s c-muted" data-none hidden>No posts here.</p>';
    function filter() { var on = $('[aria-pressed="true"]', chips), n = App.applyFilter(list, on ? on.getAttribute("data-filter") : "all"); $("[data-none]", list).hidden = n > 0; }
    function paint(fresh) {
      var ids = Object.keys(S.posts).reverse(), by = function (st) { return ids.filter(function (i) { return post(i).status === st; }); };
      $$("[data-post-id]", list).forEach(function (x) { x.remove(); });
      ids.forEach(function (id) {
        var p = post(id);
        $("[data-none]", list).insertAdjacentHTML("beforebegin", '<div data-post-id="' + esc(id) + '" data-tags="' + p.status + '"' + ((fresh || []).indexOf(id) > -1 ? ' class="is-new"' : "") + '><span class="row-table__stack"><span>' + esc(p.title) + "</span><span>" + esc(p.author) + " · " + (p.date ? short(p.date) + " " + p.date.slice(0, 4) : "No date yet") + '</span></span><span class="badge badge--' + BK[p.status][0] + '">' + BK[p.status][1] + '</span><span class="row-table__actions"><a class="btn btn--secondary btn--md" href="gr-10-blog.html?id=' + encodeURIComponent(id) + '" aria-label="Edit ' + esc(p.title) + '">Edit</a><button class="btn btn--white btn--md" type="button" data-gl-post-delete aria-label="Delete ' + esc(p.title) + '">Delete</button></span></div>');
      });
      var none = !ids.length; stat.hidden = card.hidden = none; empty.hidden = !none; $("[data-gr-import]").hidden = none;
      var month = by("published").filter(function (i) { return post(i).date.slice(0, 7) === TODAY.slice(0, 7); }).length, next = by("scheduled").map(function (i) { return post(i).date; }).filter(function (d) { return d >= TODAY; }).sort()[0], v = [["published", month + " this month"], ["scheduled", next ? "Next one on " + short(next) : "Nothing coming up"], ["draft", "Not finished yet"], ["idea", "Saved for later"]];
      $$(".stat-card", stat).forEach(function (c, i) { $(".t-num-l", c).textContent = by(v[i][0]).length; $(".stat-card__caption", c).textContent = v[i][1]; });
      filter();
    }
    chips.addEventListener("click", function (e) { var b = e.target.closest("[data-filter]"); if (!b) return; $$("[data-filter]", chips).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); setTimeout(filter, 0); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-gr-import], [data-gl-import]")) { inp.click(); return; }
      var d = e.target.closest("[data-gl-post-delete]"); if (!d) return;
      var id = d.closest("[data-post-id]").getAttribute("data-post-id"), before = Object.assign({}, S.posts), title = post(id).title;
      delete S.posts[id]; if (!G.keep()) { S.posts = before; return; }
      paint(); toast("“" + title + "” deleted", { action: "Undo", onAction: function () { S.posts = before; G.keep(); paint([id]); } });
    });
    inp.addEventListener("change", function () {
      var f = inp.files[0]; inp.value = ""; if (!f) return;
      if (f.size > 3e6) { toast("That file is too large. Use one under 3 MB."); return; }
      f.text().then(function (t) {
        var l = [], ids = [], before = Object.assign({}, S.posts); try { l = parse(f.name, t); } catch (err) { l = []; }
        if (!l.length) { toast("No posts found in " + f.name + ". CSV files need a “title” column."); return; }
        l.slice(0, 100).reverse().forEach(function (p) { var id = newId() + ids.length; ids.push(id); S.posts[id] = Object.assign({ status: "draft", date: "", time: "09:00", author: OWNER, kw: "", desc: "" }, p); });
        if (!G.keep()) { S.posts = before; return; }
        paint(ids); toast("Imported " + ids.length + (ids.length === 1 ? " post as a draft" : " posts as drafts"), { action: "Undo", onAction: function () { S.posts = before; G.keep(); paint(); } });
      });
    });
    paint([params.get("saved")]);
  }
  function csv(t) {
    var rows = [[]], cell = "", q = false; t = t.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ",") { rows[rows.length - 1].push(cell); cell = ""; } else if (c === "\n") { rows[rows.length - 1].push(cell); cell = ""; rows.push([]); } else cell += c;
    }
    rows[rows.length - 1].push(cell); return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  function paras(t) { return String(t).trim().split(/\n\s*\n/).filter(Boolean).map(function (p) { return "<p>" + esc(p.trim()).replace(/\n/g, "<br>") + "</p>"; }).join(""); }
  function markdown(t) {
    var inline = function (x) { return esc(x).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>'); };
    return t.split(/\n\s*\n/).map(function (b) {
      b = b.trim(); if (!b) return ""; var h = b.match(/^#{2,}\s+(.*)$/);
      if (h) return "<h2>" + inline(h[1]) + "</h2>";
      if (/^[-*]\s/.test(b)) return "<ul>" + b.split("\n").map(function (x) { return "<li>" + inline(x.replace(/^[-*]\s+/, "")) + "</li>"; }).join("") + "</ul>";
      return "<p>" + inline(b.replace(/\n/g, " ")) + "</p>";
    }).join("");
  }
  function parse(name, t) {
    var ext = name.split(".").pop().toLowerCase(), stem = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    var cut = function (x) { return String(x || "").trim().slice(0, 200); }, day = function (x) { var d = new Date(x); return x && !isNaN(d) ? iso(d) : ""; };
    if (ext === "csv") {
      var rows = csv(t), head = rows[0].map(function (x) { return x.trim().toLowerCase(); }), col = function (r, names) { for (var i = 0; i < names.length; i++) { var k = head.indexOf(names[i]); if (k > -1) return r[k] || ""; } return ""; };
      if (head.indexOf("title") < 0) return [];
      return rows.slice(1).map(function (r) { var b = col(r, ["body", "content", "text"]); return { title: cut(col(r, ["title"])), date: day(col(r, ["date", "publish date"])), author: cut(col(r, ["author"])) || OWNER, kw: cut(col(r, ["keyword", "focus keyword"])), desc: cut(col(r, ["description", "meta description", "excerpt"])), body: /<\w/.test(b) ? clean(b) : paras(b) }; }).filter(function (p) { return p.title; });
    }
    if (ext === "xml") {
      var x = new DOMParser().parseFromString(t, "text/xml"), g = function (n, tag) { var e = n.getElementsByTagName(tag)[0]; return e ? e.textContent : ""; };
      return Array.prototype.slice.call(x.getElementsByTagName("item")).filter(function (i) { var k = g(i, "wp:post_type"); return !k || k === "post"; }).map(function (i) { return { title: cut(g(i, "title")), date: day(g(i, "pubDate")), author: cut(g(i, "dc:creator")) || OWNER, body: clean(g(i, "content:encoded") || g(i, "description")) }; }).filter(function (p) { return p.title; });
    }
    if (ext === "html") {
      var d = new DOMParser().parseFromString(t, "text/html"), h = d.querySelector("h1"), ttl = cut(h ? h.textContent : d.title) || stem, md = d.querySelector('meta[name="description"]'); if (h) h.remove();
      return [{ title: ttl, desc: cut(md && md.getAttribute("content")), body: clean((d.querySelector("article, main") || d.body).innerHTML) }];
    }
    if (ext === "md") { var m = t.match(/^#\s+(.+)$/m); return t.trim() ? [{ title: cut(m ? m[1] : stem), body: clean(markdown(m ? t.replace(m[0], "") : t)) }] : []; }
    return [];
  }

  /* ---- GR-10 Editor ----------------------------------------------------------------- */
  function initEditor() {
    var form = $("form[data-gr-post]"); if (!form) return;
    if (REAL) {
      var want = params.get("id") || params.get("post"), known = want && (S.posts[want] || byTitle(want));
      if (want && !known) {
        form.outerHTML = ACC.emptyPage({ icon: "i-pencil-edit", size: 24, title: "We can’t find that post", text: "It may have been deleted. Pick one from your list, or start a new one.", actions: [{ label: "All posts", href: "gr-09-blog.html" }, { label: "New post", href: "gr-10-blog.html?new=1", primary: true }] });
        $(".page-header__actions").remove(); return;
      }
      $('[data-cmd="ai"]').remove(); $("#post-title").value = $("#post-kw").value = $("#post-desc").value = ""; $("[data-post-body]").innerHTML = "";
      $("#post-date").placeholder = long(plus(TODAY, 7), "09:00"); $("[data-post-status]").insertAdjacentHTML("afterbegin", '<option value="idea">Idea</option>');
      var team = (G.settings().team || []).map(function (m) { return m.name; }), staff = {}; try { staff = JSON.parse(localStorage.getItem("ax-staff")).d || {}; } catch (e) { staff = {}; }
      $("#post-author").innerHTML = ""; [OWNER].concat(team, Object.keys(staff).map(function (k) { return staff[k].removed ? "" : staff[k].name; })).filter(function (n, i, all) { return n && all.indexOf(n) === i; }).forEach(function (n) { $("#post-author").add(new Option(n)); });
      $(".card-head__sub", $("[data-post-score]").closest(".card")).textContent = "Checks on what you typed.";
    }
    var f = { title: $("#post-title"), status: $("[data-post-status]"), date: $("#post-date"), author: $("#post-author"), kw: $("#post-kw"), desc: $("#post-desc") }, body = $("[data-post-body]"), img = $("[data-post-image]");
    var meta = $("[data-post-meta]"), badge = $("[data-post-badge]"), score = $("[data-post-score]"), publish = $("[data-post-publish]"), EMPTY = "<p>Start writing your post here.</p>";
    var fresh = params.get("new") || (REAL && !params.get("id") && !params.get("post") ? "1" : null), named = params.get("id") || (params.get("post") ? byTitle(params.get("post")) : null);
    var id = fresh ? null : named && (SEED[named] || S.posts[named]) ? named : "winter", saved = id && S.posts[id], plain = id === "winter" && !saved, image = null, img0 = { src: img.src, alt: img.alt };
    if (REAL) { img.removeAttribute("src"); img.alt = ""; img0 = { src: "", alt: "" }; $(".featured-img").hidden = true; $(".featured-img").insertAdjacentHTML("beforebegin", '<p class="t-body-s c-muted" data-no-image>No image yet.</p>'); }
    function author(n) { if (!$$("option", f.author).some(function (o) { return o.value === n; })) f.author.add(new Option(n)); f.author.value = n; }
    function picture(src, alt) { image = src || null; img.src = src || img0.src; img.className = src ? "is-user" : ""; img.alt = src ? "Featured image: " + (alt || "your photo") : img0.alt; if (REAL) { $(".featured-img").hidden = !src; $("[data-no-image]").hidden = !!src; if (!src) img.removeAttribute("src"); } }
    function fill(p) {
      f.title.value = p.title; f.status.value = p.status === "idea" && !REAL ? "draft" : p.status; f.date.value = p.dateText !== undefined ? p.dateText : p.date ? long(p.date, p.time || "09:00") : ""; author(p.author); f.kw.value = p.kw || ""; f.desc.value = p.desc || "";
      body.innerHTML = clean(p.body) || EMPTY; if (p.image) picture(p.image);
    }
    if (!plain) {
      if (id) {
        var p = post(id); if (id === "winter") { if (p.body === undefined) p.body = body.innerHTML; if (p.desc === undefined) p.desc = f.desc.value; }
        fill(p);
        meta.textContent = p.status === "published" ? "Published · " + (p.date ? short(p.date) + " " + p.date.slice(0, 4) : "no date") : p.status === "scheduled" && p.date ? "Scheduled for " + long(p.date, p.time) : p.status === "idea" && REAL ? "Idea · saved" : saved ? "Draft · saved" : "Draft";
      } else {
        fill({ title: fresh === "1" ? "" : fresh, status: "draft", date: "", author: OWNER, kw: params.get("keyword") || "" });
        meta.textContent = "New draft · not saved yet";
      }
    }
    if (params.get("keyword") && !fresh) f.kw.value = params.get("keyword");
    function setBadge(el, k, t) { el.className = "badge badge--" + k; el.textContent = t; }
    function upd() {
      $("[data-post-heading]").textContent = f.title.value.trim() || "Untitled post";
      var st = f.status.value, sch = st === "scheduled" && !plain;
      if (REAL && st === "idea") { setBadge(badge, "neutral", "Idea"); publish.textContent = "Save idea"; } else
      setBadge(badge, st === "published" ? "success" : sch ? "info" : "attention", st === "published" ? "Published" : sch ? "Scheduled" : "Draft");
      if (st !== "idea") publish.textContent = sch ? "Schedule" : st === "published" ? "Update" : "Publish";
      var k = f.kw.value.trim().toLowerCase(), t = f.title.value.toLowerCase(), b = body.textContent.toLowerCase(), dl = f.desc.value.trim().length, tl = f.title.value.trim().length;
      if (REAL) {
        var ok = [tl >= 20 && tl <= 60, !!k && t.indexOf(k) > -1, !!k && b.indexOf(k) > -1, dl >= 50 && dl <= 160].filter(Boolean).length;
        setBadge(score, ok === 4 ? "success" : ok > 1 ? "attention" : "neutral", ok + " of 4 checks"); score.title = "Title of 20 to 60 characters, keyword in the title, keyword in the text, description of 50 to 160 characters"; return;
      }
      var s = 46 + (k ? 10 : 0) + (k && t.indexOf(k) > -1 ? 15 : 0) + (k && b.indexOf(k.split(" ")[0]) > -1 ? 6 : 0) + (dl >= 50 && dl <= 160 ? 10 : dl ? 4 : 0) + (tl >= 20 && tl <= 60 ? 0 : -6);
      s = Math.max(0, Math.min(100, s)); setBadge(score, s >= 70 ? "success" : s >= 50 ? "attention" : "danger", s + " / 100");
    }
    // Unsaved typing is kept for each post until it is saved or discarded
    var wid = id || "new", timer = null;
    function now() { return { title: f.title.value, status: f.status.value, dateText: f.date.value, author: f.author.value, kw: f.kw.value, desc: f.desc.value, body: clean(body.innerHTML), image: image }; }
    function autosave() { timer = null; S.work[wid] = now(); if (G.keep()) meta.textContent = "Autosaved just now · not in your list yet"; }
    function changed() { if (plain) plain = false; upd(); clearTimeout(timer); timer = setTimeout(autosave, 800); }
    var work = S.work[wid];
    if (work && !(fresh && fresh !== "1") && !params.get("ai")) {
      plain = false; fill(work); meta.textContent = "Unsaved changes restored";
      setTimeout(function () { toast("Your unsaved changes were restored", { action: "Discard", duration: 9000, onAction: function () { delete S.work[wid]; G.keep(); window.location.reload(); } }); }, 200);
    }
    form.addEventListener("input", changed); form.addEventListener("change", function (e) { if (e.target.type !== "file") changed(); });
    window.addEventListener("pagehide", function () { if (timer) { clearTimeout(timer); autosave(); } });

    // Toolbar
    var tools = $(".editor-tools"), imgIn = $("[data-gr-inline-image]");
    body.addEventListener("focus", function () { if (body.innerHTML === EMPTY) { var r = document.createRange(); r.selectNodeContents(body.firstChild); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } });
    body.addEventListener("paste", function (e) { var h = e.clipboardData && e.clipboardData.getData("text/html"); if (!h) return; e.preventDefault(); document.execCommand("insertHTML", false, clean(h)); });
    tools.addEventListener("mousedown", function (e) { if (e.target.closest("[data-cmd]")) e.preventDefault(); });
    tools.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cmd]"); if (!b) return;
      var c = b.getAttribute("data-cmd"), sel = window.getSelection();
      if (c === "image") { imgIn.click(); return; }
      if (c === "ai") {
        var p = document.createElement("p"), topic = (f.kw.value.trim() || f.title.value.trim() || "your routine").toLowerCase(), start = body.innerHTML === EMPTY;
        p.textContent = "Finish with a richer moisturiser at night. Look for ceramides and squalane, and keep " + topic + " simple: cleanse, hydrate, protect.";
        if (start) body.innerHTML = ""; body.appendChild(p); changed();
        toast("Sample paragraph added. AI writing starts once the AI service is connected.", { action: "Undo", onAction: function () { p.remove(); if (start) body.innerHTML = EMPTY; changed(); } });
        return;
      }
      if (!body.contains(sel.anchorNode)) body.focus();
      if (c === "link") { link(b, sel); return; }
      if (c === "bold") document.execCommand("bold"); else if (c === "italic") document.execCommand("italic"); else if (c === "list") document.execCommand("insertUnorderedList");
      else if (c === "h2") document.execCommand("formatBlock", false, /^h2$/i.test(document.queryCommandValue("formatBlock")) ? "p" : "h2");
      changed();
    });
    function link(opener, sel) {
      var range = sel.rangeCount && body.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null, node = range && (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentNode), old = node && node.closest("a");
      if (old && !body.contains(old)) old = null;
      if (old) { range = document.createRange(); range.selectNodeContents(old); }
      var d = G.dialog("link-dialog", old ? "Edit link" : "Add a link", '<form class="col gap-9" id="link-form" novalidate><div class="field"><label class="field__label" for="link-text">Text</label><input class="input" id="link-text" data-label="Text"></div><div class="field"><label class="field__label" for="link-url">Link address</label><input class="input" id="link-url" inputmode="url" placeholder="' + (REAL ? "https://yourname.com/services" : "https://allinax.studio/services") + '" data-label="Link address"></div></form>',
        (old ? '<button class="btn btn--white" type="button" data-gr-unlink>Remove link</button>' : "") + '<button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--dark" type="submit" form="link-form">' + (old ? "Save link" : "Add link") + "</button>", opener);
      var tx = $("#link-text", d), ur = $("#link-url", d); tx.value = range ? range.toString() : ""; ur.value = old ? old.getAttribute("href") : ""; (tx.value ? ur : tx).focus();
      $("form", d).addEventListener("submit", function (e) {
        e.preventDefault(); var t = tx.value.trim(), u = ur.value.trim(); if (u && !/^[a-z]+:/i.test(u)) u = /@/.test(u) && !/\//.test(u) ? "mailto:" + u : "https://" + u;
        App.fieldError(tx, t ? "" : "Add the text people click."); App.fieldError(ur, !u ? "Add a link address." : safeUrl(u) && /\w\.\w|:\+?\d/.test(u) ? "" : (REAL ? "Use an address like https://yourname.com." : "Use an address like https://allinax.studio."));
        var bad = $(".field--error input", d); if (bad) { bad.focus(); return; }
        var a = old || document.createElement("a"); a.href = u; a.rel = "noopener"; a.textContent = t;
        if (!old) { if (range) { range.deleteContents(); range.insertNode(a); } else (body.lastElementChild || body).appendChild(a); }
        App.closeDialog(d); changed();
      });
      var un = $("[data-gr-unlink]", d); if (un) un.addEventListener("click", function () { old.replaceWith(document.createTextNode(old.textContent)); App.closeDialog(d); changed(); });
    }
    function pick(input, max, use) { input.addEventListener("change", function () { var x = input.files[0]; input.value = ""; if (x) G.shrink(x, max).then(function (src) { use(src, x.name); }, function () { toast("That file is not an image we can read."); }); }); }
    pick(imgIn, 1000, function (src, name) {
      var fig = document.createElement("p"), im = document.createElement("img"); im.src = src; im.alt = name.replace(/\.[^.]+$/, ""); fig.appendChild(im); body.appendChild(fig); changed();
      toast("Image added to the post", { action: "Undo", onAction: function () { fig.remove(); changed(); } });
    });
    $("[data-post-choose]").addEventListener("click", function () { $("[data-post-file]").click(); });
    pick($("[data-post-file]"), 1000, function (src, name) { var was = image; picture(src, name); changed(); toast("Featured image updated", { action: "Undo", onAction: function () { picture(was); changed(); } }); });

    function save(st, date) {
      clearTimeout(timer); timer = null;
      var key = id || newId(), n = now(), w = S.work[wid]; delete S.work[wid];
      var rec = { title: n.title.trim(), status: st, date: date ? date[0] : "", time: date ? date[1] : "09:00", author: n.author, kw: n.kw.trim(), desc: n.desc.trim(), body: n.body === EMPTY ? "" : n.body };
      if (image) rec.image = image;
      if (put(key, rec)) return key;
      if (w) S.work[wid] = w; return null;
    }
    function valid(needDate) {
      var t = f.title.value.trim() ? "" : "Add a title before saving.", v = f.date.value.trim(), d = v ? read(v) : null;
      var m = v && !d ? "Use a date like " + (REAL ? long(plus(TODAY, 7), "09:00") : "8 Dec 2026, 9:00 AM") + "." : needDate && !v ? "Pick a publish date to schedule this post." : "";
      App.fieldError(f.title, t); App.fieldError(f.date, m); if (t) f.title.focus(); else if (m) f.date.focus();
      return t || m ? null : { date: d };
    }
    $("[data-post-save]").addEventListener("click", function () {
      var v = valid(false), k = v && save("draft", v.date); if (k) G.go("gr-09-blog.html?saved=" + k, "Draft saved: " + f.title.value.trim());
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var st = f.status.value === "draft" ? "published" : f.status.value, v = valid(st === "scheduled"); if (!v) return;
      var k = save(st, v.date || (REAL && st === "idea" ? null : [TODAY, "09:00"])), t = "“" + f.title.value.trim() + "” "; if (!k) return;
      G.go("gr-09-blog.html?saved=" + k, st === "idea" ? t + "saved as an idea." : st === "scheduled" ? t + "scheduled for " + f.date.value.trim() + "." + LIVE : t + "marked as published." + LIVE);
    });
    // Posts made or imported here can be removed again
    if (id && !SEED[id]) {
      var del = document.createElement("div"); del.innerHTML = '<button class="btn btn--white" type="button">Delete post</button>'; $("[data-post-date-field]").parentNode.appendChild(del);
      del.firstChild.addEventListener("click", function () { G.ask("Delete this post?", "“" + post(id).title + "” is removed from your list and calendar. This can’t be undone.", "Delete post", function () { clearTimeout(timer); timer = null; delete S.posts[id]; delete S.work[id]; if (G.keep()) G.go("gr-09-blog.html", "Post deleted"); }, del.firstChild); });
    }
    if (params.get("ai") && !REAL) setTimeout(function () { $('[data-cmd="ai"]').click(); }, 300);
    upd();
  }

  initCalendar(); initPosts(); initEditor();
})();
