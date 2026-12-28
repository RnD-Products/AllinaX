/* ==========================================================================
   Bookings calendar (BK-01 week, BK-14 month, BK-15 day). Loads after bookings-data.js.
   - The week, month and day drawn in Figma (around Wed 25 Nov 2026) stay as they are in the
     HTML; only saved changes (new, moved, cancelled bookings and blocked time) are added.
   - Every other date is drawn here from BK.onDay(date).
   - In a real account (BK.REAL) every date is drawn from saved bookings, on the real day.
   - The date is kept in the address as ?date=YYYY-MM-DD.
   [data-cal-move="-1|1"] [data-cal-today] toolbar · [data-cal-month="-1|1"] small month
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, $ = BK.$, $$ = BK.$$, esc = BK.esc;
  var card = $(".cal-card"); if (!card) return;
  var view = $(".cal-month", card) ? "month" : card.getAttribute("aria-label") === "Day calendar" ? "day" : "week";
  var PX = view === "day" ? 64 : 60, title = $(".cal-toolbar__title", card), filter = $(".cal-toolbar .select", card);
  var head = $(".cal-head", card), grid = $(".cal-grid", card), month = $(".cal-month", card), mini = $(".mini-month"), miniTitle = mini && $(".card__title", mini.closest(".card"));
  var date = BK.isDate(BK.param("date")) ? BK.param("date") : BK.TODAY, shown = date.slice(0, 7);
  title.setAttribute("aria-live", "polite");

  /* ---- The designed view, with the booking each block stands for ---- */
  function link(a, iso, first, start) {
    var l = BK.seedDay(iso).filter(function (b) { return first ? BK.first(b.name) === first : false; });
    var b = l.filter(function (x) { return x.start === start; })[0] || l[0];
    if (!b) { a.href = "bk-15-day.html?date=" + iso; return; }
    a.setAttribute("data-bk", b.id); a.href = "bk-03-booking.html?id=" + b.id;
  }
  function hm(t) { return BK.clock(BK.mins(t)); }
  var REAL = BK.REAL, FIRST = view === "month" ? "2026-10-26" : view === "week" ? "2026-11-23" : BK.TODAY;
  if (REAL) { if (month) month.innerHTML = ""; else grid.innerHTML = ""; }
  else if (view === "month") $$(".cal-cell", month).forEach(function (c, i) {
    var iso = BK.addDays(FIRST, i);
    $(".cal-cell__num", c).href = "bk-15-day.html?date=" + iso;
    $$(".badge", c).forEach(function (a) { var p = a.textContent.trim().split(" "); link(a, iso, p[1], hm(p[0])); });
  });
  else $$(".cal-col", grid).forEach(function (c, i) {
    var iso = view === "week" ? BK.addDays(FIRST, i) : BK.TODAY;
    $$(".cal-event", c).forEach(function (a) {
      var t = parseFloat(a.style.top) - 1, time = $(".cal-event__time", a), p = time && time.textContent.split(" - ");
      a.setAttribute("data-start", 480 + Math.round(t / PX * 60)); a.setAttribute("data-mins", p ? BK.mins(p[1]) - BK.mins(p[0]) : 30);
      if (a.tagName === "A") link(a, iso, BK.first($(".cal-event__name", a).textContent), BK.clock(480 + Math.round(t / PX * 60)));
    });
  });
  var drawn = { title: title.textContent, head: head && head.innerHTML, body: (month || grid).innerHTML, cols: head && head.getAttribute("style") };

  /* ---- Drawing ---- */
  function catOk(service) { return !filter.selectedIndex || (BK.cat(BK.info(service).cat) || {}).name === filter.value; }
  function live(b) { return b.status !== "cancelled"; }
  function tone(b) { return { upnext: " cal-event--yellow", checkedin: " cal-event--yellow", pending: " cal-event--orange", confirmed: " cal-event--green" }[b.status] || ""; }
  function short(t) { return t.replace(/^0/, ""); }
  function node(html) { var t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild; }
  function event(b) {
    var time = short(b.start) + " - " + short(BK.end(b));
    return node('<a class="cal-event' + tone(b) + '" data-bk="' + esc(b.id) + '" data-start="' + BK.mins(b.start) + '" data-mins="' + b.mins + '" href="bk-03-booking.html?id=' + esc(b.id) + '" aria-label="' + esc(b.name + ", " + time + ", " + b.service) + '">' +
      (b.mins > 30 ? '<span class="cal-event__time">' + time + "</span>" : "") + '<span class="cal-event__name">' + esc(b.name) + "</span>" + (b.mins > 45 || view === "day" && b.mins > 30 ? '<span class="cal-event__service">' + esc(b.service) + "</span>" : "") + "</a>");
  }
  function block(k, iso) {
    var m = BK.mins(k.end) - BK.mins(k.start), inner = (m > 30 ? '<span class="cal-event__time">' + short(k.start) + " - " + short(k.end) + "</span>" : "") + '<span class="cal-event__name">Blocked · ' + esc(k.reason) + "</span>" + (m > 45 ? '<span class="cal-event__service">' + (view === "week" ? esc(BK.first(k.staff)) + " · not bookable" : "Not bookable") + "</span>" : "");
    var at = ' data-start="' + BK.mins(k.start) + '" data-mins="' + m + '"', cls = "cal-event" + (view === "day" ? " cal-event--lilac" : "");
    if (k.drawn) return node('<div class="' + cls + '"' + at + ">" + inner + "</div>");
    if (k.off) return node('<a class="' + cls + '"' + at + ' href="bk-11-staff-editor.html?id=' + esc(k.off) + '">' + inner + "</a>");
    return node('<button type="button" style="text-align:left" class="' + cls + '"' + at + ' data-cal-block="' + esc(k.id) + '" data-cal-date="' + iso + '" aria-label="Blocked, ' + esc(k.reason + ", " + k.staff + ", " + k.start + " to " + k.end) + '">' + inner + "</button>");
  }
  /* Events at the same time share the column side by side */
  function place(col, from) {
    var ev = $$(".cal-event", col).sort(function (a, b) { return a.getAttribute("data-start") - b.getAttribute("data-start") || b.getAttribute("data-mins") - a.getAttribute("data-mins"); }), group = [], ends = 0;
    function flush() {
      var lanes = [];
      group.forEach(function (e) { var s = +e.getAttribute("data-start"), k = 0; while (lanes[k] > s) k++; lanes[k] = s + +e.getAttribute("data-mins"); e._lane = k; });
      group.forEach(function (e) {
        if (lanes.length > 1) { e.style.left = "calc(" + e._lane * 100 / lanes.length + "% + 2px)"; e.style.right = "calc(" + (lanes.length - 1 - e._lane) * 100 / lanes.length + "% + 1px)"; e.style.paddingLeft = "9px"; e.style.paddingRight = "4px"; }
      });
      group = [];
    }
    ev.forEach(function (e, i) {
      var s = +e.getAttribute("data-start"), m = +e.getAttribute("data-mins"), next = ev[i + 1];
      if (s >= ends) flush();
      group.push(e); ends = Math.max(ends, s + m);
      e.style.top = (s - from) * PX / 60 + 1 + "px";
      if (!e.style.height) {
        var h = m * PX / 60 - 2, room = !next || +next.getAttribute("data-start") - s >= m + 10;
        if (view === "week" && m === 60 && room) h = 66;
        if (view === "week") h = { 30: 26, 45: 48, 90: 82 }[m] || h;
        if (h < 60) e.classList.toggle("cal-event--compact", h < 45 || h > 50);
        e.style.height = Math.max(h, 24) + "px";
      }
      col.appendChild(e);
    });
    flush();
    var now = $(".cal-now", col); if (now && (BK.mins(BK.NOW) < from || BK.mins(BK.NOW) > from + grid.offsetHeight / PX * 60)) now.remove(); else if (now) { now.style.top = (BK.mins(BK.NOW) - from) * PX / 60 - 1 + "px"; col.appendChild(now); }
  }
  var low = 480;
  if (REAL) setInterval(function () { $$(".cal-now", card).forEach(function (n) { n.style.top = (BK.mins(BK.NOW) - low) * PX / 60 - 1 + "px"; }); }, 30000);
  /* The hours shown are 8 AM to 6 PM, and longer when something falls outside */
  function hours() {
    var s = 480, e = 1080;
    $$(".cal-event", grid).forEach(function (x) { var a = +x.getAttribute("data-start"), b = a + +x.getAttribute("data-mins"); s = Math.min(s, Math.floor(a / 60) * 60); e = Math.max(e, Math.ceil(b / 60) * 60); });
    var g = $(".cal-grid__gutter", grid), h = "";
    if (s === 480 && e === 1080) { grid.style.height = ""; if ($$(".cal-grid__label", g).length === 10) return s; }
    for (var m = s; m < e; m += 60) h += '<span class="cal-grid__label t-mono-s" style="top:' + (m - s) * PX / 60 + 'px">' + ((m / 60) % 12 || 12) + (m < 720 ? " AM" : " PM") + "</span>";
    g.innerHTML = h; grid.style.height = s === 480 && e === 1080 ? "" : "calc(var(--hour) * " + (e - s) / 60 + ")";
    return s;
  }
  /* Adds the saved changes for a day to a column that already holds the designed events */
  function patch(iso, holder, make, same) {
    var s = BK.store(), have = {}, touched = false;
    $$("[data-bk]", holder).forEach(function (a) {
      var id = a.getAttribute("data-bk"); have[id] = 1;
      var b = BK.get(id); if (!s.changed[id] && !b.renamed) return;
      var old = BK.seedDay(iso).filter(function (x) { return x.id === id; })[0];
      if (!b.renamed && b.date === iso && b.status === old.status && b.start === old.start && b.staff === old.staff && b.mins === old.mins) return;
      a.remove(); touched = true;
      if (b.date === iso && live(b) && same(b)) make(b, holder);
    });
    BK.onDay(iso).forEach(function (b) { if (!have[b.id] && live(b) && same(b) && (b.created || b.moved && !BK.seedDay(iso).some(function (x) { return x.id === b.id; }) || b.moved && view === "day")) { make(b, holder); touched = true; } });
    return touched;
  }
  function isDrawn() { return !REAL && (view === "month" ? date.slice(0, 7) === "2026-11" : view === "week" ? BK.monday(date) === FIRST : date === BK.TODAY); }
  function column(iso, col, staff) {
    var same = function (b) { return !staff || b.staff === staff; };
    if (isDrawn()) {
      patch(iso, col, function (b) { col.appendChild(event(b)); }, same);
    } else {
      if (!BK.hoursOn(iso)) { col.classList.add("cal-col--closed"); col.innerHTML = '<span class="cal-col__closed">Closed</span>'; }
      BK.onDay(iso).forEach(function (b) { if (live(b) && same(b)) col.appendChild(event(b)); });
    }
    BK.blocksOn(iso).forEach(function (k) { if (same(k) && !(k.drawn && isDrawn())) col.appendChild(block(k, iso)); });
    $$("[data-bk]", col).forEach(function (a) { var b = BK.get(a.getAttribute("data-bk")); if (b && !catOk(b.service)) a.remove(); });
    if (REAL && iso === BK.TODAY) { var l = document.createElement("div"); l.className = "cal-now"; l.setAttribute("aria-hidden", "true"); col.appendChild(l); }
    if ($(".cal-event", col)) { var c = $(".cal-col__closed", col); if (c) c.remove(); }
  }
  function drawWeek() {
    var mon = BK.monday(date), sun = BK.addDays(mon, 6), a = BK.date(mon), b = BK.date(sun), M = BK.MONTHS, i, iso;
    if (isDrawn()) { title.textContent = drawn.title; head.innerHTML = drawn.head; grid.innerHTML = drawn.body; }
    else {
      title.textContent = a.getUTCMonth() === b.getUTCMonth() ? a.getUTCDate() + " – " + b.getUTCDate() + " " + M[b.getUTCMonth()] + " " + b.getUTCFullYear()
        : BK.shortDate(mon) + (mon.slice(0, 4) !== sun.slice(0, 4) ? " " + mon.slice(0, 4) : "") + " – " + BK.shortDate(sun) + " " + sun.slice(0, 4);
      var h = '<div aria-hidden="true"></div>', g = "";
      for (i = 0; i < 7; i++) {
        iso = BK.addDays(mon, i); var d = BK.date(iso);
        h += '<div class="cal-head__day' + (iso === BK.TODAY ? " is-today" : "") + '"><span class="t-overline">' + BK.DAYS[d.getUTCDay()] + '</span><span class="cal-head__date t-title-s">' + d.getUTCDate() + "</span></div>";
        g += '<div class="cal-col" aria-label="' + BK.DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + M[d.getUTCMonth()] + '"></div>';
      }
      head.innerHTML = h; grid.innerHTML = '<div class="cal-grid__gutter" aria-hidden="true"></div>' + g;
    }
    finish(function (n) { return [BK.addDays(mon, n)]; });
  }
  function drawDay() {
    var d = BK.date(date), names = BK.CREW.filter(function (n) { var m = BK.member(n); return m && !m.removed; });
    BK.onDay(date).filter(live).concat(BK.blocksOn(date)).forEach(function (b) { if (b.staff && names.indexOf(b.staff) < 0) names.push(b.staff); });
    title.textContent = d.getUTCDate() + " " + BK.MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCFullYear();
    if (isDrawn() && names.join() === BK.CREW.join()) { head.innerHTML = drawn.head; grid.innerHTML = drawn.body; head.setAttribute("style", drawn.cols); grid.setAttribute("style", drawn.cols); }
    else {
      head.style.setProperty("--cols", names.length); grid.style.setProperty("--cols", names.length);
      var old = document.createElement("div"); old.innerHTML = isDrawn() ? drawn.body : "";
      head.innerHTML = '<div aria-hidden="true"></div>' + names.map(function (n) { var m = BK.member(n) || { name: n, color: "green" }; return '<div class="cal-head__day"><div class="cal-head__staff"><span class="avatar avatar--36 avatar--initials avatar--' + m.color + '">' + esc(BK.initials(n)) + '</span><div><span class="t-body-m-medium c-ink">' + esc(n) + '</span><span class="t-body-s c-muted"></span></div></div></div>'; }).join("");
      grid.innerHTML = '<div class="cal-grid__gutter" aria-hidden="true"></div>' + names.map(function (n) { var c = $('.cal-col[aria-label="' + n + '"]', old); return '<div class="cal-col" aria-label="' + esc(n) + '">' + (c ? c.innerHTML : "") + "</div>"; }).join("");
    }
    finish(function (n) { return [date, $$(".cal-col", grid)[n].getAttribute("aria-label")]; });
    var edited = !isDrawn() || BK.read("ax-bookings", null);
    if (edited) $$(".cal-col", grid).forEach(function (c, i) { $$(".cal-head__staff .t-body-s", head)[i].textContent = BK.plural($$("[data-bk]", c).length, "booking"); });
  }
  function finish(which) {
    var before = grid.innerHTML;
    $$(".cal-col", grid).forEach(function (c, i) { var w = which(i); c._n = $$(".cal-event", c).length; column(w[0], c, w[1]); });
    if (isDrawn() && grid.innerHTML === before) { grid.style.height = ""; return; }      // nothing saved: exactly the design
    var from = hours(); low = from;
    $$(".cal-col", grid).forEach(function (c) { if (from !== 480 || !isDrawn() || $$(".cal-event", c).some(function (e) { return !e.style.height; }) || $$(".cal-event", c).length !== c._n) place(c, from); });
  }
  function badge(b) {
    var t = { upnext: "attention", checkedin: "attention", pending: "warning", noshow: "danger" }[b.status] || "success";
    return node('<a class="badge badge--' + t + '" data-bk="' + esc(b.id) + '" href="bk-03-booking.html?id=' + esc(b.id) + '" aria-label="' + esc(b.start + " " + b.name + ", " + b.service) + '">' + esc(short(b.start) + " " + BK.first(b.name)) + "</a>");
  }
  function drawMonth() {
    var first = date.slice(0, 7) + "-01", start = BK.monday(first), d = BK.date(first), i, iso, cells;
    title.textContent = BK.MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
    if (isDrawn()) month.innerHTML = drawn.body;
    else {
      var last = BK.date(BK.addDays(first, 32).slice(0, 7) + "-01"); last = BK.addDays(BK.iso(last), -1);
      var n = Math.ceil((BK.gap(start, last) + 1) / 7) * 7, h = "";
      for (i = 0; i < n; i++) { iso = BK.addDays(start, i); d = BK.date(iso); h += '<div class="cal-cell' + (iso.slice(0, 7) !== date.slice(0, 7) ? " cal-cell--muted" : "") + (iso === BK.TODAY ? " is-today" : "") + '" aria-label="' + d.getUTCDate() + " " + BK.MONTHS[d.getUTCMonth()] + '"><a class="cal-cell__num" href="bk-15-day.html?date=' + iso + '">' + d.getUTCDate() + "</a></div>"; }
      month.innerHTML = h;
    }
    cells = $$(".cal-cell", month);
    cells.forEach(function (c, i) {
      var iso = BK.addDays(start, i), any = !isDrawn();
      if (isDrawn()) any = patch(iso, c, function (b) { c.appendChild(badge(b)); }, function () { return true; });
      else if (iso.slice(0, 7) === date.slice(0, 7)) BK.onDay(iso).filter(live).forEach(function (b) { c.appendChild(badge(b)); });
      $$("[data-bk]", c).forEach(function (a) { var b = BK.get(a.getAttribute("data-bk")); if (b && !catOk(b.service)) a.remove(); });
      var l = $$("[data-bk]", c);
      if (any && l.length > 2) {
        l.sort(function (a, b) { return BK.get(a.getAttribute("data-bk")).start.localeCompare(BK.get(b.getAttribute("data-bk")).start); }).forEach(function (a, n) { if (n > 0) a.remove(); else c.appendChild(a); });
        c.appendChild(node('<a class="badge" href="bk-15-day.html?date=' + iso + '">' + (l.length - 1) + " more</a>"));
      }
    });
  }
  function drawMini() {
    if (!mini) return;
    var first = shown + "-01", start = BK.monday(first), d = BK.date(first), rows = "", cur = BK.monday(date);
    var name = BK.MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
    miniTitle.textContent = name; mini.closest(".card").setAttribute("aria-label", name);
    for (var w = 0; w < 6; w++) {
      var mon = BK.addDays(start, w * 7), r = "";
      if (w > 3 && mon.slice(0, 7) !== shown) break;
      for (var i = 0; i < 7; i++) {
        var iso = BK.addDays(mon, i), n = +iso.slice(8);
        r += '<button class="mini-month__day' + (iso.slice(0, 7) !== shown ? " is-muted" : "") + (iso === BK.TODAY ? " is-today" : iso === date ? " is-picked" : "") + '" type="button" data-cal-day="' + iso + '" aria-label="' + BK.dayText(iso, 1) + '"' + (iso === BK.TODAY ? ' aria-current="date"' : "") + (iso === date ? ' aria-pressed="true"' : "") + ">" + n + "</button>";
      }
      rows += '<div class="mini-month__row' + (mon === cur ? " is-current" : "") + '">' + r + "</div>";
    }
    mini.innerHTML = mini.firstElementChild.outerHTML + rows;
  }
  function drawNext() {   // "Up next": the designed three, minus the ones that are done or moved, plus new ones today
    var box = $('.card[aria-label="Up next"]'); if (!box) return;
    var s = BK.store(), list = $(".stack", box), today = BK.onDay(BK.TODAY), ids = [];
    if (REAL) {
      var l = today.filter(function (b) { return /upcoming/.test(BK.STATUS[b.status][2]); });
      $(".badge", box).textContent = l.length + " left today"; $(".badge", box).hidden = !l.length;
      list.innerHTML = l.slice(0, 4).map(function (b, i) { return '<a class="person-row' + (i ? "" : " is-active") + '" href="bk-03-booking.html?id=' + esc(b.id) + '">' + BK.avatar(BK.customer(b.cu) || { name: b.name }, "avatar--36") + '<span class="person-row__text"><span class="t-body-m-medium">' + esc(b.name) + '</span><span class="t-body-s c-muted">' + esc(b.service) + '</span></span><span class="t-body-m-medium">' + b.start + "</span></a>"; }).join("") ||
        AllinaxAccount.emptyCard({ text: today.length ? "No more bookings today." : "Nothing booked for today.", actions: [{ label: "New booking", href: "bk-04-new.html" }] });
      return;
    }
    $$(".person-row", list).forEach(function (a) {
      var name = $(".t-body-m-medium", a).textContent, seed = BK.seedDay(BK.TODAY).filter(function (b) { return b.name === name; })[0];
      if (seed) { a.href = "bk-03-booking.html?id=" + seed.id; ids.push(seed.id); }
    });
    if (!s.added.length && !Object.keys(s.changed).length) return;
    var left = today.filter(function (b) { return (b.created || b.moved || ids.indexOf(b.id) > -1) && /upcoming/.test(BK.STATUS[b.status][2]); });
    $(".badge", box).textContent = left.length + " left today";
    list.innerHTML = left.slice(0, 4).map(function (b, i) { return '<a class="person-row' + (i ? "" : " is-active") + '" href="bk-03-booking.html?id=' + esc(b.id) + '">' + BK.avatar(BK.customerByName(b.name) || { name: b.name }, "avatar--36") + '<span class="person-row__text"><span class="t-body-m-medium">' + esc(b.name) + '</span><span class="t-body-s c-muted">' + esc(b.service) + '</span></span><span class="t-body-m-medium">' + b.start + "</span></a>"; }).join("") || '<p class="t-body-m c-muted">No more bookings today.</p>';
  }
  function draw() {
    if (view === "week") drawWeek(); else if (view === "day") drawDay(); else drawMonth();
    drawMini();
    var q = date === BK.TODAY ? "" : "?date=" + date, p = new URLSearchParams(window.location.search);
    if (q) p.set("date", date); else p.delete("date");
    history.replaceState(null, "", window.location.pathname + (p.toString() ? "?" + p : "") + window.location.hash);
    $$(".cal-toolbar .tabs__tab", card).forEach(function (a) { a.href = a.getAttribute("href").split("?")[0] + q; });
    var from = date > BK.TODAY ? "?date=" + date : "";
    $$('.page-header__actions a[href^="bk-04-new.html"]').forEach(function (a) { a.href = "bk-04-new.html" + from + (a.href.indexOf("#block") > -1 ? "#block" : ""); });
  }
  function go(iso) { date = iso; shown = iso.slice(0, 7); draw(); }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cal-move], [data-cal-today], [data-cal-month], [data-cal-day], [data-cal-block]"); if (!b) return;
    if (b.hasAttribute("data-cal-today")) { var was = date; go(BK.TODAY); if (was === date) App.toast("You are looking at today, " + BK.dayText(date)); return; }
    if (b.hasAttribute("data-cal-move")) {
      var n = +b.getAttribute("data-cal-move");
      if (view === "month") { var d = BK.date(date.slice(0, 7) + "-01"); d.setUTCMonth(d.getUTCMonth() + n); var m = BK.iso(d); go(m.slice(0, 7) === BK.TODAY.slice(0, 7) ? BK.TODAY : m); }
      else go(BK.addDays(date, n * (view === "week" ? 7 : 1)));
      return;
    }
    if (b.hasAttribute("data-cal-month")) { var x = BK.date(shown + "-01"); x.setUTCMonth(x.getUTCMonth() + +b.getAttribute("data-cal-month")); shown = BK.iso(x).slice(0, 7); drawMini(); return; }
    if (b.hasAttribute("data-cal-day")) {
      var iso = b.getAttribute("data-cal-day");
      if (view === "month") { window.location.href = "bk-15-day.html?date=" + iso; return; }
      go(iso); var f = $('[data-cal-day="' + iso + '"]'); if (f) f.focus(); return;
    }
    if (b.getAttribute("data-cal-block") === "off") {
      var who = BK.blocksOn(b.getAttribute("data-cal-date")).filter(function (q) { return q.off && b.getAttribute("aria-label").indexOf(q.staff) > -1; })[0];
      if (who) window.location.href = "bk-11-staff-editor.html?id=" + who.off;
      return;
    }
    var id = b.getAttribute("data-cal-block"), k = BK.store().blocks.filter(function (q) { return q.id === id; })[0]; if (!k) return;
    BK.dialog({ title: "Blocked time", desc: k.reason + " · " + k.staff + " · " + (k.repeat ? "every weekday from " : "") + BK.dayText(k.date) + ", " + k.start + " – " + k.end + (k.repeat ? ". Removing it clears every weekday." : ""), cancel: "Close", submit: "Remove block",
      onSubmit: function () {
        var before = BK.read("ax-bookings", null), s = BK.store(); s.blocks = s.blocks.filter(function (q) { return q.id !== id; });
        if (!BK.write("ax-bookings", s)) return;
        draw(); var back = BK.putBack("ax-bookings", before); App.toast("Block removed. Those times are bookable again.", { action: "Undo", onAction: function () { back(); draw(); } });
      } }, b);
  });
  if (REAL || BK.read("ax-service-categories", null)) { filter.innerHTML = "<option>All services</option>" + BK.cats().map(function (c) { return "<option>" + esc(c.name) + "</option>"; }).join(""); }
  filter.addEventListener("change", draw);
  drawNext(); draw();
})();
