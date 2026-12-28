/* ==========================================================================
   home-real.js: Home for a real account (deferred, last on hm-01 to hm-05
   and au-08).
   It replaces the designed sample figures with what the owner saved: bookings
   (BK), store orders and products (App.store) and, when js/money-data.js is on
   the page, invoice and manual payments. No score, forecast or AI claim: a card
   without records says so. In the sample this file does nothing.
     HomeReal.answer(question)   { text, sources, actions } from saved records, for the Ask AI panel
     HomeReal.steps()            the launch checklist, ticked from what is saved
   ========================================================================== */
(function () {
  "use strict";
  var ACC = window.AllinaxAccount || {}; if (!ACC.real) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var HR = (window.HomeReal = {}), S = App.store, BK = window.BK, W = App.site, esc = ACC.esc, me = ACC.me(), biz = me.business || "Your business";
  function plural(n, w, many) { return n + " " + (n === 1 ? w : many || w + "s"); }
  function usd(n) { return S.usd(n); }
  function link(href, text) { return '<a class="link t-body-m-medium" href="' + href + '">' + text + "</a>"; }
  function sum(l, f) { return Math.round(l.reduce(function (t, x) { return t + f(x); }, 0) * 100) / 100; }
  function safe(fn, other) { try { return fn(); } catch (e) { return other; } }
  function live(b) { return b.status !== "cancelled"; }

  /* ---- Money received: one entry per booking, order or other payment ------------- */
  function money() {
    var flows = safe(function () { return window.Money.flows(); });    // the same list Money adds up, refunds included
    if (flows) return flows.filter(function (f) { return !f.sym || f.sym === "$"; }).map(function (f) { return { at: f.day + "T" + (f.time || "12:00"), k: { book: 0, store: 1 }[f.from] == null ? 2 : { book: 0, store: 1 }[f.from], n: f.amt }; });
    var out = [];
    BK.all().forEach(function (b) { var n = BK.received(b); if (n > 0) out.push({ at: b.paidAt || b.date + "T" + b.start, k: 0, n: n }); });
    S.orders().forEach(function (o) { var n = S.received(o); if (n > 0) out.push({ at: o.paidAt || o.at, k: 1, n: n }); });
    return out;
  }
  function between(l, a, b) { return l.filter(function (x) { var d = x.at.slice(0, 10); return d >= a && d <= b; }); }
  function total(l, k) { return sum(l, function (x) { return k == null || x.k === k ? x.n : 0; }); }
  /* A trend only when both periods have money in them */
  function trend(now, was, vs) {
    if (!(now > 0 && was > 0)) return '<span class="t-body-s c-muted">' + (now > 0 ? "Nothing to compare with yet" : now < 0 ? "More refunded than received" : "Nothing received in this period") + "</span>";
    var p = Math.round((now - was) / was * 1000) / 10;
    return '<span class="t-body-m-medium ' + (p < 0 ? "c-red" : "c-green") + '">' + (p < 0 ? "−" : "+") + Math.abs(p) + '%</span><span class="t-body-s c-muted">' + vs + "</span>";
  }
  var today = ACC.today(), day = function (n) { return BK.addDays(today, n); };

  /* ---- Launch checklist -------------------------------------------------------------- */
  function hoursText() {
    var h = BK.availability().hours, order = [1, 2, 3, 4, 5, 6, 0], on = order.filter(function (d) { return h[d] && h[d][2]; });
    if (!on.length) return "Closed every day for now";
    var name = function (d) { return BK.LONGDAYS[d].slice(0, 3); }, run = on.every(function (d, i) { return !i || order.indexOf(d) === order.indexOf(on[i - 1]) + 1; });
    var same = on.every(function (d) { return h[d][0] === h[on[0]][0] && h[d][1] === h[on[0]][1]; });
    return (on.length > 2 && run ? name(on[0]) + " to " + name(on[on.length - 1]) : on.map(name).join(", ")) + (same ? ", " + h[on[0]][0] + " to " + h[on[0]][1] : "");
  }
  HR.steps = function () {
    var kit = safe(function () { return JSON.parse(localStorage.getItem("ax-brand")) || {}; }, {}), hasKit = Object.keys(kit).some(function (k) { return k !== "v" && kit[k] != null && (typeof kit[k] !== "object" || Object.keys(kit[k]).length); });
    var av = BK.read("ax-availability", null), sv = BK.services(), pr = S.products(), pub = W.data.live === true;
    return [
      { title: "Create your account", done: true, text: me.email ? "Signed in as " + me.email : "You are signed in" },
      { title: "Set up your brand kit", done: hasKit, text: hasKit ? "Your brand choices are saved" : "Add your logo, colours and fonts", label: "Set up", href: "br-01-brand.html" },
      { title: "Add your first service", done: sv.length > 0, text: sv.length ? sv[0].name + " · " + sv[0].mins + " min" : "What customers can book, with a time and price", label: "Add service", href: "bk-06-service.html?new=1" },
      { title: "Set your availability", done: !!(av && Object.keys(av).length), text: av && Object.keys(av).length ? hoursText() : "Choose the days and hours you work", label: "Set hours", href: "bk-07-availability.html" },
      { title: "Add your first product", done: pr.length > 0, text: pr.length ? pr[0].name + " · " + usd(+pr[0].price || 0) : "Sell online or in person", label: "Add product", href: "st-02-product.html?new=1" },
      { title: "Set up payments", done: false, wait: true, text: "Card payments are not connected yet. You can record payments by hand.", label: "Open", href: "se-04-payments.html" },
      { title: "Publish your business page", done: pub, text: pub ? "Published. The public address is not live yet." : "Your page is a draft until you publish it", label: "Publish", publish: true }
    ];
  };
  function next(steps) { return steps.filter(function (s) { return !s.done && !s.wait; })[0]; }
  function progress(n, of) { return '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + of + '" aria-valuenow="' + n + '" aria-label="Launch progress"><div class="progress__fill" style="width:' + n / of * 100 + '%"></div></div>'; }

  /* ---- HM-01: the cards ----------------------------------------------------------------- */
  function revenueToday(card) {
    var all = money(), l = between(all, today, today), y = between(all, day(-1), day(-1)), t = total(l), hours = [], i;
    for (i = 8; i <= 20; i++) hours.push([0, 0, 0]);
    l.forEach(function (x) { hours[Math.min(12, Math.max(0, (+x.at.slice(11, 13) || 8) - 8))][x.k] += x.n; });
    var sums = hours.map(function (h) { return Math.max(0, h[0] + h[1] + h[2]); }), top = Math.max.apply(null, sums) || 1;
    $(".card__header .badge", card).textContent = "Live · " + ACC.time(); $(".t-num-2xl", card).textContent = usd(t);
    $(".delta", card).innerHTML = l.length ? trend(t, total(y), "vs yesterday") : '<span class="t-body-s c-muted">Nothing recorded yet today</span>';
    $$(".legend-stat .t-title-m", card).forEach(function (el, k) { el.textContent = usd(total(l, k)); });
    var bars = $(".bars", card), axis = $(".axis", card);
    if (!l.length) { axis.remove(); bars.outerHTML = ACC.emptyCard({ text: "Paid bookings, orders and invoices show here by the hour.", actions: [{ label: "New booking", href: "bk-04-new.html" }] }); return; }
    bars.setAttribute("role", "img"); bars.setAttribute("aria-label", "Money received by the hour today. Total " + usd(t) + ".");
    bars.innerHTML = hours.map(function (h, n) { var k = h.indexOf(Math.max.apply(null, h)); return '<span class="bars__bar' + (sums[n] ? " bars__bar--" + ["yellow", "orange", "green"][k] : "") + '" style="height:' + (sums[n] ? Math.max(16, Math.round(sums[n] / top * 100)) : 12) + 'px"></span>'; }).join("");
  }

  function range(which) {
    if (which === "Today") return [today, today];
    if (which === "This month") return [today.slice(0, 8) + "01", BK.addDays(BK.addDays(today.slice(0, 8) + "01", 32).slice(0, 8) + "01", -1)];
    var m = BK.monday(today); return [m, BK.addDays(m, 6)];
  }
  function unpaid() {
    var b = BK.all().filter(function (x) { return live(x) && x.status !== "noshow" && (x.pay === "due" || x.pay === "part"); }), o = S.orders().filter(function (x) { return x.pay === "Unpaid" && x.ful !== "Cancelled"; });
    var inv = safe(function () { return window.Money.list("inv").filter(window.Money.open); }, []);
    return { bookings: b, orders: o, invoices: inv, n: sum(b, function (x) { return Math.max(0, (+x.amount || 0) - BK.received(x)); }) + sum(o, S.total) + sum(inv, function (x) { return window.Money.left(x); }) };
  }
  function glance(card, which) {
    var r = range(which), bk = BK.all().filter(function (b) { return live(b) && b.date >= r[0] && b.date <= r[1]; }), or = S.orders().filter(function (o) { var d = o.at.slice(0, 10); return d >= r[0] && d <= r[1]; });
    var rows = [["Revenue", usd(total(between(money(), r[0], r[1])))], ["Bookings", bk.length], ["Store orders", or.length], ["Customers in total", BK.customers().length], ["Unpaid in total", usd(unpaid().n)]];
    $("[data-hr-rows]", card).innerHTML = rows.map(function (x) { return '<div class="row justify-between"><span class="t-body-m c-muted">' + x[0] + '</span><span class="t-title-m">' + x[1] + "</span></div>"; }).join("");
  }

  var BANDS = [[0, 720], [720, 840], [840, 1440]];
  function counted(days) {
    var used = [0, 0, 0], room = [0, 0, 0], n = 0, all = [], over = function (a, b, c, d) { return Math.max(0, Math.min(b, d) - Math.max(a, c)); };
    days.forEach(function (iso) {
      var h = BK.hoursOn(iso), list = BK.onDay(iso).filter(live); n += list.length; all = all.concat(list);
      if (h) BK.staff().forEach(function (m) { if (m.status !== "active") return; var s = BK.staffHours(m, BK.dow(iso)); if (s[2]) BANDS.forEach(function (x, i) { room[i] += over(BK.mins(s[0] > h.open ? s[0] : h.open), BK.mins(s[1] < h.close ? s[1] : h.close), x[0], x[1]); }); });
      list.forEach(function (b) { var a = BK.mins(b.start); BANDS.forEach(function (x, i) { used[i] += over(a, a + +b.mins, x[0], x[1]); }); });
    });
    var add = function (a) { return a[0] + a[1] + a[2]; }, pc = function (u, r) { return r ? Math.min(100, Math.round(u / r * 100)) : 0; };
    return { n: n, first: all.map(function (b) { return b.start; }).sort()[0], total: pc(add(used), add(room)), band: used.map(function (u, i) { return pc(u, room[i]); }) };
  }
  function bookings(card, which) {
    var one = which === "This week" ? "" : which === "Tomorrow" ? day(1) : today, monday = BK.monday(today);
    var c = counted(one ? [one] : [0, 1, 2, 3, 4, 5, 6].map(function (i) { return BK.addDays(monday, i); })), h = one && BK.hoursOn(one), chips = $$(".time-chip", card), num = $(".t-num-2xl", card);
    $(".card__title", card).textContent = "Bookings " + which.charAt(0).toLowerCase() + which.slice(1); num.textContent = c.n; num.nextElementSibling.textContent = c.n === 1 ? "booking" : "bookings";
    num.closest(".row").nextElementSibling.textContent = one && !h && !c.n ? "Closed " + which.toLowerCase() : (one ? (c.n ? "First at " + c.first : "Nothing booked yet") : "Mon to Sun") + (c.n ? " · " + c.total + "% filled" : "");
    var meters = $$(".meter-row", card);
    meters.forEach(function (r, i) { var seg = $$(".meter__seg", r), on = Math.round(seg.length * c.band[i] / 100); seg.forEach(function (s, k) { s.className = "meter__seg" + (k < on ? " meter__seg--" + ["lilac", "orange", "green"][i] : ""); }); r.lastElementChild.textContent = c.band[i] + "%"; });
    meters[0].parentNode.setAttribute("aria-label", "Capacity filled: morning " + c.band[0] + "%, midday " + c.band[1] + "%, afternoon " + c.band[2] + "%");
    chips[0].parentNode.hidden = !h; if (h) { chips[0].firstChild.nodeValue = "Opens " + h.open; chips[1].firstChild.nodeValue = "Closes " + h.close; }
  }

  function revenue(card, which) {
    var all = money(), box = $("[data-hr-chart]", card), cols = [], from, len, i, D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    if (which === "Day") { len = 1; for (i = 8; i <= 20; i += 2) cols.push([(i > 12 ? i - 12 : i) + (i < 12 ? " am" : " pm"), 0, 0, 0]); }
    else if (which === "Week") { len = 7; for (i = 6; i >= 0; i--) cols.push([i ? D[BK.dow(day(-i))] : "Today", 0, 0, 0]); }
    else { len = 28; for (i = 3; i >= 0; i--) cols.push([BK.shortDate(day(-7 * i - 6)), 0, 0, 0]); }
    from = day(1 - len); var l = between(all, from, today), before = between(all, day(1 - 2 * len), day(-len)), t = total(l);
    l.forEach(function (x) { var ago = Math.round((new Date(today + "T12:00") - new Date(x.at.slice(0, 10) + "T12:00")) / 864e5), n = which === "Day" ? Math.min(6, Math.max(0, Math.floor(((+x.at.slice(11, 13) || 8) - 8) / 2))) : which === "Week" ? 6 - ago : 3 - Math.floor(ago / 7); cols[n][x.k + 1] += x.n; });
    $(".card__subtitle", card).textContent = { Day: "Today", Week: "Last 7 days", Month: "Last 4 weeks" }[which] + ", by source";
    $(".t-num-xl", card).textContent = usd(t); $(".delta", card).innerHTML = trend(t, total(before), { Day: "vs yesterday", Week: "vs previous 7 days", Month: "vs previous 4 weeks" }[which]);
    $$(".legend-stat .t-title-m", card).forEach(function (el, k) { el.textContent = usd(total(l, k)); });
    if (!l.length) { box.className = ""; box.removeAttribute("role"); box.removeAttribute("aria-label"); box.innerHTML = ACC.emptyCard({ title: "No money recorded in this period", text: "Mark a booking as paid or add a store order to see it here.", actions: [{ label: "Open bookings", href: "bk-02-bookings.html" }, { label: "Open orders", href: "st-03-orders.html" }] }); return; }
    var top = Math.max.apply(null, cols.map(function (c) { return Math.max(0, c[1]) + Math.max(0, c[2]) + Math.max(0, c[3]); })) || 1;
    var dots = function (n, k) { return '<span class="dot-chart__seg">' + new Array(n + 1).join('<img src="assets/img/chart-dot-row-' + k + '.svg" alt="">') + "</span>"; }, rows = function (v) { return v > 0 ? Math.max(1, Math.round(v / top * 15)) : 0; };
    box.className = "dot-chart"; box.setAttribute("role", "img"); box.setAttribute("aria-label", "Money received: " + cols.map(function (c) { return c[0] + " " + usd(c[1] + c[2] + c[3]); }).join(", ") + ".");
    box.innerHTML = cols.map(function (c) { return '<div class="dot-chart__day"><div class="dot-chart__stack">' + [3, 2, 1].map(function (k) { return c[k] > 0 ? dots(rows(c[k]), k) : ""; }).join("") + '</div><span class="dot-chart__label t-overline">' + c[0] + "</span></div>"; }).join("");
  }

  /* What is waiting on the owner, worked out from the records: it goes away once handled */
  function tasks() {
    var out = [], ship = S.toShip(), u = unpaid(), low = S.products().filter(function (p) { return p.status !== "Draft" && (+p.onhand || 0) - (+p.reserved || 0) <= (+p.reorder || 0); });
    var late = u.bookings.filter(function (b) { return b.status === "completed"; }), refund = BK.all().filter(function (b) { return b.pay === "refund"; }), over = u.invoices.filter(function (i) { return i.status === "overdue"; });
    if (ship.length) out.push({ n: ship.length, icon: "i-shopping-bag-20", title: plural(ship.length, "order") + " to ship", meta: "Oldest is from " + S.day(ship.map(function (o) { return o.at; }).sort()[0]), href: "st-03-orders.html" });
    if (low.length) out.push({ n: low.length, icon: "i-palette-20", title: low.length === 1 ? "Low stock: " + low[0].name : plural(low.length, "product") + " low on stock", meta: low.length === 1 ? Math.max(0, (+low[0].onhand || 0) - (+low[0].reserved || 0)) + " left to sell" : low.slice(0, 2).map(function (p) { return p.name; }).join(", "), href: "st-05-inventory.html" });
    if (over.length) out.push({ n: over.length, icon: "i-wallet-20", title: over.length === 1 ? "1 invoice is overdue" : over.length + " invoices are overdue", meta: usd(sum(over, function (i) { return window.Money.left(i); })) + " waiting for payment", href: "mn-04-invoices.html" });
    if (late.length) out.push({ n: late.length, icon: "i-wallet-20", title: plural(late.length, "finished booking") + " not paid", meta: usd(sum(late, function (b) { return Math.max(0, (+b.amount || 0) - BK.received(b)); })) + " to collect", href: late.length === 1 ? "bk-03-booking.html?id=" + encodeURIComponent(late[0].id) : "bk-02-bookings.html" });
    if (refund.length) out.push({ n: refund.length, icon: "i-wallet-20", title: plural(refund.length, "refund") + " due", meta: refund.slice(0, 2).map(function (b) { return b.name; }).join(", "), href: refund.length === 1 ? "bk-03-booking.html?id=" + encodeURIComponent(refund[0].id) : "bk-02-bookings.html" });
    return out;
  }
  function taskRow(t) { return '<a class="list-item" href="' + esc(t.href) + '"><span class="icon icon--20 ' + t.icon + ' list-item__icon" aria-hidden="true"></span><span class="list-item__text"><span class="list-item__title">' + esc(t.title) + '</span><span class="list-item__meta">' + esc(t.meta) + '</span></span><span class="icon i-arrow-right icon--arrow-r list-item__chevron" aria-hidden="true"></span></a>'; }
  function attention(card) {
    var l = tasks(), n = sum(l, function (t) { return t.n; }), b = $(".badge-count", card), all = $("[data-home-tasks]", card);
    b.textContent = n; b.setAttribute("aria-label", plural(n, "task")); b.hidden = !n;
    $(".list", card).innerHTML = l.slice(0, 4).map(taskRow).join("") || ACC.emptyCard({ title: "Nothing needs you right now", text: "Orders to ship, low stock and unpaid bookings show here." });
    all.removeAttribute("data-home-tasks"); all.setAttribute("data-hr-tasks", ""); all.hidden = l.length < 5;
  }

  function schedule(card) {
    var l = BK.onDay(today).filter(live), left = l.filter(function (b) { return b.start >= ACC.time(); }), box = $(".booking-row", card).parentNode, foot = $(".card__footer", card);
    $(".card__subtitle", card).textContent = l.length ? plural(l.length, "booking") + (left.length ? ", next at " + left[0].start : ", none left today") : "No bookings today";
    var show = l.length > 5 ? (left.length >= 5 ? left.slice(0, 5) : l.slice(-5)) : l;
    box.innerHTML = show.map(function (b) {
      var st = BK.STATUS[b.status] || ["", ""], tone = { completed: " booking-row__accent--muted", pending: " booking-row__accent--orange", upnext: "" }[b.status];
      return '<a class="booking-row" href="bk-03-booking.html?id=' + encodeURIComponent(b.id) + '"><span class="booking-row__accent' + (tone == null ? " booking-row__accent--green-dark" : tone) + '"></span><span class="booking-row__time"><span class="t-title-s">' + esc(b.start) + '</span><span class="booking-row__duration">' + (+b.mins) + " min</span></span>" + BK.avatar(safe(function () { return BK.customer(b.cu); }) || { name: b.name }) +
        '<span class="booking-row__client"><span class="t-body-m-medium">' + esc(b.name) + '</span><span class="t-body-s c-muted">' + esc(b.service) + '</span></span><span class="badge badge--' + (st[1] || "neutral") + '">' + esc(st[0]) + '</span><span class="booking-row__price t-title-s">' + (+b.amount ? BK.money(b.amount) : "Free") + "</span></a>";
    }).join("") || ACC.emptyCard({ title: "Your day is clear", text: "Bookings for today show here in order.", actions: [{ label: "New booking", href: "bk-04-new.html" }] });
    foot.hidden = !BK.all().length; $("p", foot).textContent = l.length > show.length ? plural(l.length - show.length, "more booking") + " today" : "";
  }

  function growth(card) {
    $(".hm-growth__body", card).innerHTML = ACC.emptyCard({ title: "No visibility data yet", text: "Search and AI visibility can be measured once your page is online.", actions: [{ label: "Check your search texts", href: "bp-05-seo.html" }] }) + link("gr-01-seo.html", "Open Growth");
  }
  function insight(card) {
    card.removeAttribute("data-dismissible");
    $(".t-title-l", card).textContent = "AI is not connected yet"; $(".t-title-l", card).nextElementSibling.textContent = "Suggestions from your own bookings and sales start once it is. You can still set up an offer yourself.";
    $(".row:last-child", card).innerHTML = '<button class="btn btn--primary btn--md" type="button" data-dialog-open="ai-offer">Create offer</button>';
  }
  function site(card) {
    var stats = $$(".metric", card); if (stats[0]) stats[0].parentNode.remove();
    if (W.paint) W.paint();
  }

  function home() {
    var c = { rev: $(".hm-revenue-today"), health: $('[data-home="health"]'), book: $('[data-home="bookings"]'), money: $('[data-home="revenue"]') }; if (!c.rev) return;
    ["health", "book", "money"].forEach(function (k) { c[k].removeAttribute("data-home"); c[k].setAttribute("data-hr", k); });
    $(".card__title", c.health).textContent = "At a glance"; $(".trend-pill", c.health).remove(); $(".hm-health__stats", c.health).remove(); $(".gauge", c.health).outerHTML = '<div class="stack gap-8 justify-center flex-1" style="width:100%" data-hr-rows></div>';
    var ch = $(".dot-chart", c.money); ch.setAttribute("data-hr-chart", "");
    $$(".legend-stat", c.rev).concat($$(".legend-stat", c.money)).forEach(function (el, i) { if (i % 3 === 2) $(".legend-stat__label", el).lastChild.nodeValue = "Other"; });
    var steps = HR.steps(), done = steps.filter(function (s) { return s.done; }).length, n = next(steps);
    if (done < steps.length) $(".content").insertAdjacentHTML("afterbegin", '<section class="card" aria-label="Launch checklist" data-hr-launch><div class="card__header"><div class="card__title-group"><h2 class="card__title">Launch checklist</h2><p class="card__subtitle">' + done + " of " + steps.length + " done" + (n ? " · Next: " + esc(n.title.charAt(0).toLowerCase() + n.title.slice(1)) : " · Payments are not connected yet") + '</p></div><a class="btn btn--dark btn--md" href="hm-02-launch.html">Open checklist</a></div>' + progress(done, steps.length) + "</section>");
    revenueToday(c.rev); glance(c.health, "This week"); bookings(c.book, "Today"); revenue(c.money, "Week");
    attention($(".hm-attention")); schedule($(".hm-schedule")); growth($(".hm-growth__body").closest(".card")); site($("[data-site-status]").closest(".card")); insight($(".hm-ai"));
  }
  document.addEventListener("app:select", function (e) { var c = e.target.closest("[data-hr]"), k = c && c.getAttribute("data-hr"); if (k === "health") glance(c, e.detail.value); if (k === "book") bookings(c, e.detail.value); });
  document.addEventListener("app:tabchange", function (e) { var c = e.target.closest('[data-hr="money"]'); if (c) revenue(c, e.detail.value); });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-hr-tasks]")) { e.preventDefault(); App.makeDialog({ id: "home-tasks", title: "All tasks", desc: "Each one goes away when you have handled it.", body: '<div class="list">' + tasks().map(taskRow).join("") + "</div>", actions: [["Close", "dark"]] }); }
    if (e.target.closest("[data-hr-publish]")) { W.publish(); App.closeDialog("publish-dialog"); launch(); App.toast("Page marked as published. " + W.LIVE_NOTE, { duration: 6000 }); }
  });

  /* ---- HM-02: the checklist page --------------------------------------------------------- */
  function launch() {
    var row = $(".hm2-row-top"); if (!row) return;
    var steps = HR.steps(), done = steps.filter(function (s) { return s.done; }).length, cards = $$(".card", row), n = next(steps), pub = W.data.live === true;
    $(".badge", cards[0]).textContent = done + " of " + steps.length + " done"; $(".progress", cards[0]).outerHTML = progress(done, steps.length);
    $("ol", cards[0]).innerHTML = steps.map(function (s) {
      return '<li class="step' + (s.done ? " step--done" : "") + '"><span class="step__dot"><span class="icon icon--14 i-check-14" aria-hidden="true"></span>' + (s.done ? '<span class="visually-hidden">Done:</span>' : "") + '</span><span class="step__text"><span class="t-body-m-medium">' + s.title + '</span><span class="t-body-s c-muted">' + esc(s.text) + "</span></span>" +
        (s.done ? "" : s.publish ? '<button class="btn btn--dark btn--md" type="button" data-dialog-open="publish-dialog">Publish</button>' : '<a class="btn btn--dark btn--md" href="' + s.href + '" aria-label="' + s.label + ": " + s.title + '">' + s.label + "</a>") + "</li>";
    }).join("");
    var pre = $(".hm2-preview", cards[1]), hero = W.sections("Home").filter(function (s) { return s.id === "Hero"; })[0], act = $(".btn", cards[1]), b = $(".badge", cards[1]);
    pre.innerHTML = '<p class="t-title-l">' + esc(hero.headline) + '</p><p class="t-body-m c-body">' + esc(hero.text) + '</p><p class="t-mono-s c-ink">' + (pub ? "Public address not live yet" : "Not published yet") + "</p>";
    b.textContent = pub ? "Published" : "Not published"; b.className = "badge badge--" + (pub ? "success" : "neutral");
    if (pub) act.outerHTML = '<a class="btn btn--dark btn--block" href="bp-01-overview.html">Open business page</a>';
    $(".card__heading", cards[2]).textContent = "Next step"; $(".card__subtitle", cards[2]).textContent = n ? n.title : "You are set up"; var nb = $(".badge", cards[2]); if (nb) nb.remove();
    $(".t-body-m", cards[2]).textContent = n ? n.text + "." : "Everything you can set up today is done.";
    $(".btn", cards[2]).outerHTML = !n ? '<a class="btn btn--secondary btn--block" href="hm-01-home.html">Go to Home</a>' : n.publish ? '<a class="btn btn--secondary btn--block" href="bp-preview.html">Preview your page</a>' : '<a class="btn btn--secondary btn--block" href="' + n.href + '">' + n.label + "</a>";
    var t = total(between(money(), today, today)), k = BK.onDay(today).filter(live).length, cu = BK.customers().length, any = BK.all().length;
    [["Revenue today", money().length ? usd(t) : "—", "Shows after your first payment"], ["Bookings today", any ? k : "—", "Shows after your first booking"], ["Customers", cu || "—", "Shows after your first customer"]].forEach(function (x, i) {
      var c = $$(".hm2-row-locked .card")[i]; c.setAttribute("aria-label", x[0]); $("h2", c).textContent = x[0]; $(".t-num-l", c).textContent = x[1]; $(".t-body-s", c).textContent = x[1] === "—" ? x[2] : "From your saved records"; c.classList.toggle("card--muted", x[1] === "—");
    });
    var go = $("[data-home-publish]"); if (go) { go.removeAttribute("data-home-publish"); go.setAttribute("data-hr-publish", ""); $("#publish-dialog .dialog__desc").textContent = "This saves your page as published. The public address is not live yet: it opens to visitors once hosting is connected. You can unpublish at any time."; }
  }

  /* ---- Ask AI panel: answers looked up in the records --------------------------------------- */
  HR.answer = function (q) {
    var from60 = day(-60), l, by;
    if (/booked today/i.test(q)) { l = BK.onDay(today).filter(live); return { text: l.length ? l.map(function (b) { return b.start + " " + b.name + ", " + b.service; }).join(". ") + "." : "Nothing is booked today.", sources: ["Bookings"], actions: [{ label: "Open calendar", href: "bk-01-calendar.html" }] }; }
    if (/60 days/i.test(q)) {
      l = BK.customers().filter(function (c) { return !BK.all().some(function (b) { return b.cu === c.id && live(b) && b.date >= from60; }); });
      return { text: !BK.customers().length ? "You have no customers saved yet." : l.length ? plural(l.length, "customer") + " without a booking in the last 60 days: " + l.slice(0, 5).map(function (c) { return c.name; }).join(", ") + (l.length > 5 ? " and " + (l.length - 5) + " more" : "") + "." : "Every customer has booked in the last 60 days.", sources: ["Customers", "Bookings"], actions: [{ label: "Open customers", href: "cu-01-customers.html" }] };
    }
    if (/sold best/i.test(q)) {
      by = {}; S.orders().forEach(function (o) { if (o.at.slice(0, 10) >= day(-29) && o.ful !== "Cancelled" && o.pay !== "Refunded") o.items.forEach(function (i) { by[i.name] = (by[i.name] || 0) + +i.qty; }); });
      l = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
      return { text: l.length ? l.slice(0, 3).map(function (n) { return n + ", " + by[n] + " sold"; }).join(". ") + "." : "No store orders in the last 30 days.", sources: ["Store"], actions: [{ label: "See orders", href: "st-03-orders.html" }] };
    }
    var u = unpaid(); return { text: u.n > 0 ? usd(u.n) + " is unpaid: " + [[u.bookings, "booking"], [u.orders, "order"], [u.invoices, "invoice"]].filter(function (x) { return x[0].length; }).map(function (x) { return plural(x[0].length, x[1]); }).join(", ") + "." : "Nothing is unpaid.", sources: ["Bookings", "Store"], actions: [{ label: "Open bookings", href: "bk-02-bookings.html" }] };
  };
  /* The offer dialog picks from the owner's own service categories */
  var ap = $("#ao-applies"); if (ap) BK.cats().filter(function (c) { return BK.services().some(function (s) { return s.cat === c.id; }); }).forEach(function (c) { ap.add(new Option(c.name || c.label, c.name || c.label)); });

  /* AU-08: the three figures behind the notifications panel */
  function day8() {
    var st = $$(".au8-stat .t-num-l"); if (!st.length) return; var h = new Date().getHours(), w = range("This week");
    $(".page-title h1").textContent = "Good " + (h < 12 ? "morning" : h < 18 ? "afternoon" : "evening") + ", " + me.first; $(".page-title p").textContent = "Here is your business today.";
    [BK.onDay(today).filter(live).length, S.toShip().length, usd(total(between(money(), w[0], w[1])))].forEach(function (v, i) { st[i].textContent = v; });
  }

  home(); launch(); day8();
})();
