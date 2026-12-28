/* Money in a real account (Money.REAL). Loaded (defer) after js/money-data.js and before js/money.js; the sample never uses it.
   Everything here is worked out from saved records: Money.flows() (each payment and refund once) and the expenses.
   Revenue = payments received less refunds. Net profit = revenue less the sales tax inside it, less expenses.
   js/money.js calls: MoneyUI.start (page load), .drawn (a list was drawn), .overview, .missing, .offline, .refund,
   .recordForm, .prepEditor, .pickCustomer, .follow, .prepExpense, .payPreview, .rules (answers), .answered.        */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI = window.MoneyUI || {}; if (!M || !M.REAL) return;
  var A = window.AllinaxAccount, esc = M.esc, fmt = M.fmt, r2 = M.r2, NOPAY = "until a payment provider is connected";
  var MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), LONG = "January February March April May June July August September October November December".split(" "), DAY = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function text(sel, v, root) { $$(sel, root).forEach(function (e) { e.textContent = v; }); }
  function sum(l, f) { return r2(l.reduce(function (n, x) { return n + (f ? f(x) : x); }, 0)); }
  function token(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function ymAdd(ym, n) { var d = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + n; return Math.floor(d / 12) + "-" + ("0" + (d % 12 + 1)).slice(-2); }
  function ymName(ym) { return LONG[+ym.slice(5) - 1] + " " + ym.slice(0, 4); }
  function ymShort(ym) { return MON[+ym.slice(5) - 1] + " " + ym.slice(0, 4); }
  function dow(iso) { return new Date(iso + "T12:00").getDay(); }
  function change(a, b) { return b > 0 ? (a - b) / b * 100 : null; }
  function signed(p) { var v = Math.abs(p).toFixed(1); return (v === "0.0" ? "" : p > 0 ? "+" : "−") + v + "%"; }
  function upDown(p, than) { var v = Math.abs(p).toFixed(1); return v === "0.0" ? "Same as " + than : (p > 0 ? "Up " : "Down ") + v + "% vs " + than; }

  /* ---- Figures ---- */
  function flows() { return M.flows().filter(function (f) { return !f.sym; }); }                     // other currencies are listed, never added up
  function between(l, from, to) { return l.filter(function (f) { return f.day >= from && f.day <= to; }); }
  function net(l) { return sum(l, function (f) { return f.amt; }); }
  function ins(l) { return l.filter(function (f) { return !f.back; }); }
  function backs(l) { return l.filter(function (f) { return f.back; }); }
  function month(l, ym) { return l.filter(function (f) { return f.day.slice(0, 7) === ym; }); }
  function monday() { return M.add(M.TODAY, -((dow(M.TODAY) + 6) % 7)); }
  function foreign() { return M.list("tx").concat(M.list("inv").filter(M.open)).some(function (t) { return t.sym && t.sym !== "$"; }); }
  var CATS = ["Marketing", "Software", "Supplies", "Travel", "Rent", "Equipment", "Other"];
  function monthly(ym) {                                           // one month of the profit and loss
    var f = month(flows(), ym), x = M.list("exp").filter(function (e) { return e.day.slice(0, 7) === ym; }), o = { ym: ym, cats: {}, n: f.length + x.length, nRev: f.length, nExp: x.length };
    ["book", "store", "inv"].forEach(function (k) { o[k] = net(f.filter(function (y) { return y.from === k; })); });
    CATS.forEach(function (c) { o.cats[c] = sum(x.filter(function (e) { return e.cat === c || c === "Other" && CATS.indexOf(e.cat) < 0; }), function (e) { return e.amt; }); });
    o.rev = net(f); o.tax = sum(f, function (y) { return y.tax; }); o.exp = sum(x, function (e) { return e.amt; }); o.net = r2(o.rev - o.tax - o.exp); o.margin = o.rev > 0 ? o.net / o.rev * 100 : null;
    return o;
  }
  UI.monthly = monthly;

  /* ---- Empty screens ---- */
  var hid = [];
  function whole(o, keep) {                                        // o: fills the page with one empty screen; null: shows the page again
    var c = $(".content"), old = $("[data-real-empty]", c); if (old) old.remove();
    hid.forEach(function (e) { e.hidden = false; }); hid = []; if (!o) return;
    var list = $$(".page-header__actions > *").filter(function (e) { return !keep || !e.matches(keep); }).concat(Array.prototype.filter.call(c.children, function (e) { return !e.matches("nav.tabs"); }));
    list.forEach(function (e) { if (!e.hidden) { e.hidden = true; hid.push(e); } });
    c.insertAdjacentHTML("beforeend", '<div data-real-empty>' + A.emptyPage(o) + "</div>");
    if (o.wide) $(".empty-state", c).classList.add("empty-state--text-m");
  }
  UI.missing = function (box, o, id) {
    var w = { tx: ["transaction", "Transactions"], inv: ["invoice", "Invoices"], quote: ["quote", "Quotes"] }[o.kind];
    document.body.removeAttribute("data-state"); $$("dialog[data-state-open]").forEach(function (d) { d.removeAttribute("data-state-open"); if (d.open) d.close(); });
    $$(".page-header__actions .btn").forEach(function (b) { b.hidden = true; });
    scrub(); box.innerHTML = A.emptyPage({ icon: "i-wallet-32", size: 32, title: id ? "We couldn’t find " + id : "Pick " + (o.kind === "inv" ? "an " : "a ") + w[0], text: id ? "It may have been deleted, or the link is out of date." : "Open one from the list to see its details here.", actions: [{ label: "Go to " + w[1].toLowerCase(), href: o.back, primary: true }] });
  };
  function scrub() { text("dialog [data-fill], dialog [data-tx-id], dialog [data-tx-first], dialog [data-tx-amount-label], dialog [data-tx-units]", ""); $$("dialog [data-tx-amount], dialog [data-send-to]").forEach(function (i) { i.value = ""; }); }   // dialogs are filled when they open
  UI.offline = function (title, badge, note) { return '<section class="card card--p24 gap-9" aria-label="' + title + '"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">' + title + '</h2></div><span class="badge">' + badge + '</span></div><p class="t-body-m c-body">' + note + "</p></section>"; };
  function cards(rows) {
    $$(".stat-row .stat-card__text").forEach(function (c, i) { if (rows[i]) rows[i].forEach(function (v, n) { c.children[n].textContent = v; }); });
    var row = $(".stat-row"), old = $("[data-other-money]"); if (old) old.remove();
    if (row && foreign()) row.insertAdjacentHTML("afterend", '<p class="t-body-s c-muted" data-other-money>Payments and invoices in other currencies are in your lists but not in these totals.</p>');
  }

  /* ---- Lists (UI.draw calls this after every change) ---- */
  var EMPTY = {
    tx: { icon: "i-wallet-32", size: 32, wide: true, title: "No transactions yet", text: "Payments from bookings, store orders and invoices show up here as soon as they are marked paid.", actions: [{ label: "Create an invoice", href: "mn-05-invoice.html", primary: true, icon: "i-plus" }, { label: "Record a payment", href: "mn-18-record.html?state=record" }] },
    inv: { icon: "i-wallet-32", size: 32, lilac: true, title: "Send your first invoice", text: "Bill a customer, save it as a PDF and record the payment when it arrives.", actions: [{ label: "Create an invoice", href: "mn-05-invoice.html", primary: true, icon: "i-plus" }] },
    quote: { icon: "i-wallet-32", size: 32, lilac: true, title: "Send your first quote", text: "Price a job for a customer. Once they accept, turn it into an invoice in one step.", actions: [{ label: "Create a quote", href: "mn-12-quote.html", primary: true, icon: "i-plus" }] },
    exp: { icon: "i-wallet-32", size: 32, lilac: true, title: "Add your first expense", text: "Note what you spend and keep the receipt name with it. Your profit figures use these costs.", actions: [{ label: "Add an expense", href: "mn-14-add.html", primary: true, icon: "i-plus" }] },
    link: { icon: "i-link-26", size: 26, title: "Payment links aren’t connected yet", text: "Links open once a payment provider is connected. Until then, send an invoice and record the payment by hand.", actions: [{ label: "Create an invoice", href: "mn-05-invoice.html", primary: true }, { label: "Record a payment", href: "mn-18-record.html?state=record" }] },
    po: { icon: "i-wallet-32", size: 32, title: "Payouts aren’t connected yet", text: "Payouts to your bank start once a payment provider is connected. Until then customers pay you directly and you record it here.", actions: [{ label: "Record a payment", href: "mn-18-record.html?state=record", primary: true }, { label: "See transactions", href: "mn-02-transactions.html" }] }
  };
  UI.drawn = function () {
    var k = UI.kind, l = M.list(k), now = M.TODAY, ym = now.slice(0, 7), P = UI.plural;
    if (k === "link" || k === "po") { whole(EMPTY[k]); text(".stat-row .stat-card__text > *", ""); $$(".content select").forEach(function (s) { s.innerHTML = ""; }); return; }
    whole(l.length ? null : EMPTY[k], ".btn--primary"); if (!l.length) return text(".stat-row .stat-card__text > *", "");
    if (k === "tx") {
      var f = flows(), today = between(f, now, now), m = month(f, ym), wait = l.filter(function (t) { return t.status === "requested"; });
      cards([["Collected today", fmt(net(today)), P(ins(today).length, "payment")], ["Refunds to give back", wait.length, wait.length ? fmt(sum(wait, function (t) { return t.request ? t.request.amt : t.amt; })) + " waiting" : "None waiting"], ["Collected this month", fmt(net(m)), P(ins(m).length, "payment")], ["Refunds", backs(m).length, "This month · " + fmt(-net(backs(m)))]]);
    } else if (k === "inv") {
      l = l.filter(function (r) { return !r.sym; }); var billed = l.filter(function (r) { return r.issued.slice(0, 7) === ym && !/^(draft|cancelled|scheduled)$/.test(r.status); }), open = l.filter(M.open), late = open.filter(overdue), paid = l.filter(function (r) { return r.paidOn; });
      cards([["Billed this month", fmt(sum(billed, function (r) { return r.total; })), P(billed.length, "invoice")], ["Outstanding", fmt(sum(open, M.left)), P(open.length, "unpaid invoice")], ["Overdue", late.length, late.length ? "of " + open.length + " open · " + fmt(sum(late, M.left)) : "Nothing is late"], ["Days to get paid", paid.length ? Math.round(paid.reduce(function (n, r) { return n + Math.max(0, M.diff(r.issued, r.paidOn)); }, 0) / paid.length) : "–", paid.length ? "Average of " + P(paid.length, "paid invoice") : "No paid invoices yet"]]);
    } else if (k === "quote") {
      l = l.filter(function (q) { return !q.sym; }); var out = l.filter(function (q) { return q.status !== "draft"; }), won = l.filter(function (q) { return q.status === "accepted"; }), op = l.filter(waiting), soon = op.filter(function (q) { return M.diff(now, q.due) <= 7; }), done = l.filter(function (q) { return q.doneOn && q.status !== "draft"; });
      cards([["Win rate", out.length ? Math.round(won.length / out.length * 100) + "%" : "–", out.length ? won.length + " of " + out.length + " sent" : "None sent yet"], ["Open quotes", op.length, fmt(sum(op, function (q) { return q.total; })) + " awaiting reply"], ["Expiring soon", soon.length, "Within 7 days"], ["Avg. reply time", done.length ? (done.reduce(function (n, q) { return n + Math.max(0, M.diff(q.issued, q.doneOn)); }, 0) / done.length).toFixed(1).replace(".0", "") + "d" : "–", done.length ? "Over " + P(done.length, "answer") : "No answers yet"]]);
    } else if (k === "exp") {
      var mo = l.filter(function (x) { return x.day.slice(0, 7) === ym; }), wk = l.filter(function (x) { return x.day >= monday() && x.day <= now; }), has = l.filter(function (x) { return x.receipt; }).length;
      cards([["Spent this month", fmt(sum(mo, amt)), P(mo.length, "expense")], ["Spent this week", fmt(sum(wk, amt)), P(wk.length, "expense")], ["Receipts attached", has + " / " + l.length, Math.round(has / l.length * 100) + "% attached"], ["Missing receipts", l.length - has, l.length - has ? "Add them when you can" : "Nothing missing"]]);
    }
  };
  function amt(x) { return x.amt; }
  function overdue(r) { return M.open(r) && r.due < M.TODAY; }
  function waiting(q) { return ["sent", "issued", "viewed"].indexOf(q.status) > -1; }

  /* ---- Charts: the Figma line bars, sized from the figures ---- */
  function svg(w, h, body) { return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" fill="none">' + body + "</svg>"); }
  function lines(x, top, base, count, colour) {
    var w = (count - 1) * 4 + 2, h = base - top; if (h < 2) h = 2; var d = ""; for (var i = 0; i < count; i++) d += "M" + (i * 4 + 1) + " " + (h - 1) + "V1";
    return '<img src="' + svg(w, h, '<path d="' + d + '" stroke="' + token(colour) + '" stroke-width="2" stroke-linecap="round"/>') + '" alt="" style="left:' + x + "px;top:" + (base - h) + "px;width:" + w + "px;height:" + h + 'px">';
  }
  function scale(hi, lo, n) {
    if (hi <= 0 && lo >= 0) return { step: 25, lo: 0, hi: 25 * n };
    for (var p = Math.pow(10, Math.floor(Math.log10((hi - lo) / n)) - 1), i = 0, S = [1, 2, 2.5, 5]; ; i++) { var s = S[i % 4] * p * Math.pow(10, Math.floor(i / 4)), up = Math.ceil(hi / s - 1e-9), dn = Math.ceil(-lo / s - 1e-9); if (up + dn <= n) return { step: s, lo: -dn * s, hi: (n - dn) * s }; }
  }
  function short(n) { var a = Math.abs(r2(n)); return (n < 0 ? "−$" : "$") + (a >= 1000 ? r2(a / 1000) + "k" : a); }

  function newest(plot) { for (var e = plot; e && !e.matches(".card"); e = e.parentElement) if (e.scrollWidth > e.clientWidth + 8 && /auto|scroll/.test(getComputedStyle(e).overflowX)) { e.scrollLeft = e.scrollWidth; return; } }   // on a phone the chart scrolls: start at today

  /* ---- MN-01 overview ---- */
  function range(key, all) {
    var T = M.TODAY, first = all.reduce(function (m, f) { return f.day < m ? f.day : m; }, T), keys = [], labels = [], of, unit, i, prev = [], ym = T.slice(0, 7), period;
    if (key === "30") { for (i = 29; i >= 0; i--) keys.push(M.add(T, -i)); of = function (d) { return d; }; unit = "day"; labels = keys.map(function (d, i) { return i % 7 === 0 && i < 28 || i === 29 ? M.short(d) : ""; }); prev = between(all, M.add(T, -59), M.add(T, -30)); period = M.short(keys[0]) + " – " + M.short(T); }
    else if (key === "1y") { for (i = 11; i >= 0; i--) keys.push(ymAdd(ym, -i)); of = function (d) { return d.slice(0, 7); }; unit = "month"; labels = keys.map(function (k) { return MON[+k.slice(5) - 1]; }); prev = all.filter(function (f) { var k = f.day.slice(0, 7); return k < keys[0] && k >= ymAdd(ym, -23); }); period = ymShort(keys[0]) + " – " + ymShort(ym); }
    else if (key === "3y") { of = function (d) { return d.slice(0, 4) + "-Q" + Math.ceil(+d.slice(5, 7) / 3); }; for (i = 11; i >= 0; i--) keys.push(of(ymAdd(ym, -i * 3) + "-01")); unit = "quarter"; labels = keys.map(function (k) { return k.slice(5) + " " + k.slice(2, 4); }); period = labels[0] + " – " + labels[11]; }
    else { for (i = +first.slice(0, 4); i <= +T.slice(0, 4); i++) keys.push(String(i)); of = function (d) { return d.slice(0, 4); }; unit = "year"; labels = keys; period = all.length ? "Since " + M.day(first, true) : "No payments yet"; }
    var l = all.filter(function (f) { return keys.indexOf(of(f.day)) > -1; }), bars = keys.map(function (k) { return net(l.filter(function (f) { return of(f.day) === k; })); });
    var since = Math.max(0, keys.indexOf(of(first))), n = l.length ? keys.length - since : 0, best = bars.indexOf(Math.max.apply(null, bars)), paid = ins(l), total = net(l), d = l.length && ins(prev).length ? change(total, net(prev)) : null;
    var full = key === "30" ? M.day(keys[best]) : key === "1y" ? ymShort(keys[best]) : labels[best];
    return { unit: unit, bars: bars, labels: labels, best: bars[best] > 0 ? best : -1, bestName: full, total: total, out: { total: fmt(total), delta: d == null ? "" : signed(d), period: period, "avg-label": "Average per " + unit, avg: fmt(n ? total / n : 0), "avg-sub": n ? "Over " + UI.plural(n, unit) : "No payments yet",
      "best-label": "Best " + unit, best: bars[best] > 0 ? fmt(bars[best]) : "–", "best-sub": bars[best] > 0 ? full : "No payments yet", count: String(paid.length), "count-sub": paid.length ? "Avg " + fmt(sum(paid, amt) / paid.length) + " each" : "None yet" } };
  }
  function revenue(card, key) {
    var d = range(key, flows()), plot = $("[data-rev-plot]", card), n = d.bars.length, slot = 740 / n, count = Math.max(1, Math.min(18, Math.floor((slot - 10) / 4) + (n > 20 ? 1 : 0))), w = (count - 1) * 4 + 2, s = scale(Math.max.apply(null, d.bars.concat(0)), 0, 4), avg = d.total / n, html = "", tip = "", i;
    Object.keys(d.out).forEach(function (k) { var e = $('[data-rev="' + k + '"]', card); e.textContent = d.out[k]; e.hidden = !d.out[k]; if (k === "delta") e.className = "badge badge--" + (d.out[k][0] === "−" ? "danger" : "success"); });
    for (i = 0; i <= 4; i++) html += '<span class="rev-plot__y" style="top:' + (205 - i * 50) + 'px">' + short(s.step * i) + "</span>";
    d.bars.forEach(function (v, i) {
      var x = Math.round(48 + (n > 1 ? i * (740 - w) / (n - 1) : (740 - w) / 2)), y = r2(212 - Math.max(0, v) / s.hi * 200), mid = x + w / 2;
      if (d.labels[i]) html += '<span class="rev-plot__x rev-plot__x--mid" style="left:' + Math.min(768, Math.max(66, mid)) + 'px">' + d.labels[i] + "</span>";
      html += UI.linesImg("track", x, 12, count, token("--color-inset")); if (v > 0) html += UI.linesImg("lines-" + i, x, y, count, token(i === d.best ? "--color-ink" : v > avg ? "--color-orange" : "--color-yellow"));
      if (i === d.best) tip = '<span class="rev-plot__tip rev-plot__x--mid" style="left:' + Math.min(716, Math.max(120, mid)) + "px;top:" + Math.max(0, y - 38) + 'px">' + fmt(v) + " · " + d.bestName + '</span><img src="assets/img/money/rev-peak-dot.svg" alt="" style="left:' + (mid - 6) + "px;top:" + (y - 6) + 'px;width:12px;height:12px">';
    });
    plot.innerHTML = html + tip; newest(plot);
    plot.setAttribute("aria-label", "Revenue per " + d.unit + ", " + d.out.period + ". " + (d.best < 0 ? "No payments in this period." : "Best " + d.unit + " " + d.bestName + ", " + d.out.best + "."));
  }
  var rangeKey = "30";
  UI.overview = function () {
    var card = $("[data-revenue]"); if (!card) return;
    var f = flows(), now = M.TODAY, y = M.add(now, -1), t = between(f, now, now), w = between(f, monday(), now), m = month(f, now.slice(0, 7)), open = M.list("inv").filter(function (r) { return M.open(r) && !r.sym; });
    cards([["Revenue today", fmt(net(t)), fmt(net(between(f, y, y))) + " yesterday"], ["Paid this week", fmt(net(w)), UI.plural(ins(w).length, "payment")], ["Available to pay out", fmt(0), "Payouts not connected yet"], ["Refunds", backs(m).length, "This month · " + fmt(-net(backs(m)))]]);
    revenue(card, rangeKey);
    var tx = $("[data-recent-tx]"), out = $("[data-outstanding]"), head = $(".mini-table__head", out), none = $(".empty-card", out);
    if (!M.list("tx").length) tx.innerHTML = A.emptyCard({ title: "No payments yet", text: "They show up here once a booking, order or invoice is paid.", actions: [{ label: "Record a payment", href: "mn-18-record.html?state=record" }] });
    var any = M.list("inv").some(M.open); head.hidden = !any; if (none) none.remove();
    if (!any) out.insertAdjacentHTML("beforeend", A.emptyCard({ title: "Nothing outstanding", text: M.list("inv").length ? "Every invoice you sent is paid." : "Invoices waiting for payment show up here.", actions: [{ label: "Create an invoice", href: "mn-05-invoice.html" }] }));
    text('[data-stat="outstanding-line"]', open.length ? open.length + " unpaid · " + fmt(sum(open, M.left)) : "", out);
  };
  function overviewStart() {
    var card = $("[data-revenue]"); if (!card) return;
    var po = $('[aria-label="Next payout"]'); po.innerHTML = '<div class="stack gap-9"><div class="card-head"><h2 class="t-card-title">Payouts</h2><span class="badge">Not connected</span></div>' + A.emptyCard({ title: "Payouts aren’t connected yet", text: "Customers pay you directly " + NOPAY + "." }) + '</div><a class="btn btn--dark btn--block" href="mn-09-payouts.html">View payouts</a>';
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-revenue] [data-range]"); if (!t) return; rangeKey = t.getAttribute("data-range");
      $$("[data-range]", card).forEach(function (b) { b.setAttribute("aria-selected", b === t ? "true" : "false"); }); revenue(card, rangeKey);
    });
    UI.overview();
  }

  /* ---- MN-15 profit and loss ---- */
  var plMonth = null;
  function firstMonth() { return M.flows().map(function (f) { return f.day; }).concat(M.list("exp").map(function (x) { return x.day; })).reduce(function (m, d) { return d < m ? d : m; }, M.TODAY).slice(0, 7); }
  function delta(a, b, ok) { return ok ? change(a, b) : null; }
  function profit() {
    var root = $("[data-pl]"); if (!root) return;
    drawProfit(); whole(M.list("tx").length || M.list("exp").length ? null : { icon: "i-wallet-32", size: 32, title: "No profit and loss yet", text: "Record a payment or an expense and this page works out your revenue, costs and profit.", actions: [{ label: "Record a payment", href: "mn-18-record.html?state=record", primary: true }, { label: "Add an expense", href: "mn-14-add.html" }] });
  }
  function drawProfit() {
    var now = M.TODAY.slice(0, 7), c = monthly(plMonth = plMonth || now), pm = ymAdd(c.ym, -1), p = monthly(pm), prev = LONG[+pm.slice(5) - 1], first = firstMonth(), menu = $("[data-pl-period] .dropdown__menu"), items = "";
    for (var k = now, i = 0; i < 12 && (k >= first || !i); k = ymAdd(k, -1), i++) items += '<button class="dropdown__item" role="menuitemradio" type="button" data-value="' + k + '" aria-checked="' + (k === c.ym) + '">' + ymName(k) + " vs " + ymName(ymAdd(k, -1)) + "</button>";
    if (menu._was !== items) { menu.innerHTML = items; menu._was = items; }
    function cap(a, b, ok, other) { var d = delta(a, b, ok); return d == null ? other : upDown(d, prev); }
    cards([["Revenue", fmt(c.rev), cap(c.rev, p.rev, c.nRev && p.nRev, c.nRev ? UI.plural(ins(month(flows(), c.ym)).length, "payment") : "No payments in " + LONG[+c.ym.slice(5) - 1])], ["Expenses", fmt(c.exp), cap(c.exp, p.exp, c.nExp && p.nExp, UI.plural(c.nExp, "expense"))], ["Net profit", fmt(c.net), cap(c.net, p.net, c.n && p.n, c.tax ? "After " + fmt(c.tax) + " sales tax" : "Revenue less expenses")], ["Profit margin", c.margin == null ? "–" : Math.round(c.margin) + "%", c.margin == null ? "Needs revenue first" : p.margin != null ? Math.abs(c.margin - p.margin) < 0.05 ? "Same as " + prev : (c.margin >= p.margin ? "Up " : "Down ") + Math.abs(c.margin - p.margin).toFixed(1) + " pts" : "Share of revenue you keep"]]);
    trend(c, now);
    text('.card [data-pl-out="exp"]', fmt(c.exp)); text('[data-pl-out="range"]', ymName(c.ym) + " vs " + ymName(pm)); text('[data-pl-out="curHead"]', ymShort(c.ym)); text('[data-pl-out="prevHead"]', ymShort(pm));
    var FILL = ["orange", "lilac", "yellow", "green", "muted", "orange", "lilac"], top = Math.max.apply(null, CATS.map(function (n) { return c.cats[n]; }));
    $(".cat-bars").innerHTML = CATS.filter(function (n) { return c.cats[n] > 0; }).sort(function (a, b) { return c.cats[b] - c.cats[a]; }).map(function (n) { return '<div class="cat-bar"><div class="cat-bar__top"><span class="cat-bar__name">' + n + '</span><span class="cat-bar__value">' + fmt(c.cats[n]) + " · " + Math.round(c.cats[n] / c.exp * 100) + '%</span></div><span class="cat-bar__fill cat-bar__fill--' + FILL[CATS.indexOf(n)] + '" style="--w:' + r2(c.cats[n] / top * 379.04) + 'px"></span></div>'; }).join("") || A.emptyCard({ title: "No expenses in " + LONG[+c.ym.slice(5) - 1], text: "Costs you add show up here by category.", actions: [{ label: "Add an expense", href: "mn-14-add.html" }] });
    statement(c, p);
  }
  function rowsOf(c, p) {                                          // [name, this month, month before, cost?, section?]
    var rev = [["Revenue", c.rev, p.rev, 0, 1], ["Bookings", c.book, p.book], ["Store orders", c.store, p.store], ["Invoices", c.inv, p.inv]], exp = [["Expenses", c.exp, p.exp, 1, 1]];
    if (c.tax || p.tax) rev.push(["Sales tax collected", -c.tax || 0, -p.tax || 0, 2]);
    CATS.forEach(function (n) { if (c.cats[n] || p.cats[n]) exp.push([n, c.cats[n], p.cats[n], 1]); });
    return { net: [["Net profit", c.net, p.net, 0, 1]], rev: rev, exp: exp };
  }
  function chg(r) { var d = r[3] === 2 ? null : change(r[1], r[2]); return r[1] === 0 && !(d < 0) || d == null ? ["–", "flat"] : [signed(d), Math.abs(d) < 0.05 ? "flat" : (d > 0) === (r[3] !== 1) ? "good" : "bad"]; }
  function statement(c, p) {
    var all = rowsOf(c, p);
    function row(r, total) { var g = chg(r); return '<div class="statement__row ' + (r[4] ? "statement__row--section" : "statement__row--sub") + (total ? " statement__row--total" : "") + '" role="row"><span role="cell">' + r[0] + '</span><span role="cell">' + fmt(r[1]) + '</span><span role="cell">' + fmt(r[2]) + '</span><span role="cell" class="change--' + g[1] + '">' + g[0] + "</span></div>"; }
    var head = $(".statement__head"), old = head.nextElementSibling; old.outerHTML = row(all.net[0], true);
    $("#pl-panel-rev .statement__group").innerHTML = all.rev.map(function (r) { return row(r); }).join(""); $("#pl-panel-exp .statement__group").innerHTML = all.exp.map(function (r) { return row(r); }).join("");
  }
  function trend(c, now) {                                         // six months; the picked month carries the tip
    var ms = [], i; for (i = 5; i >= 0; i--) ms.push(monthly(ymAdd(now, -i)));
    if (!ms.some(function (m) { return m.ym === c.ym; })) { ms = []; for (i = 5; i >= 0; i--) ms.push(monthly(ymAdd(c.ym, -i))); }
    var plot = $('[aria-labelledby="pl-trend-title"] .plot'), s = scale(Math.max.apply(null, ms.map(function (m) { return Math.max(m.rev, m.exp, m.net); })), Math.min.apply(null, ms.map(function (m) { return Math.min(0, m.rev, m.net); })), 4);
    function y(v) { return r2(248 - (v - s.lo) / (s.hi - s.lo) * 236); }
    var html = "", pts = [], marks = "", zero = y(0);
    for (i = 0; i <= 4; i++) html += '<span class="plot__label" style="left:0;top:' + (241 - i * 59) + 'px">' + short(s.lo + s.step * i) + "</span>";
    html += lines(81, 12, 249, 169, "--color-inset");
    ms.forEach(function (m, i) {
      var x = 81 + i * 123.33, mid = r2(x + 28), ny = y(m.net); x = Math.round(x);
      html += '<span class="plot__label" style="left:' + mid + 'px;top:262px;transform:translateX(-50%)">' + MON[+m.ym.slice(5) - 1] + "</span>";
      if (m.rev > 0) html += lines(x, y(m.rev), zero, 7, "--color-yellow"); if (m.exp > 0) html += lines(x + 32, y(m.exp), zero, 7, "--color-lilac");
      pts.push((mid - 81) + "," + ny); marks += '<img class="plot__marker" src="assets/img/money/pl-marker.svg" alt="" data-month-marker="' + m.ym + '" style="left:' + (mid - 4.5) + "px;top:" + (ny - 4.5) + 'px;width:9px;height:9px">';
      if (m.ym === c.ym) marks += '<span class="chart-tip" style="left:' + Math.min(735, mid) + "px;top:" + Math.max(0, ny - 34) + 'px;transform:translateX(-50%)">' + fmt(m.net) + " net</span>";
    });
    plot.innerHTML = html + '<img src="' + svg(674, 249, '<polyline points="' + pts.join(" ") + '" stroke="' + token("--color-ink") + '" stroke-width="2" stroke-linejoin="round"/>') + '" alt="" style="left:81px;top:0;width:674px;height:249px">' + marks; newest(plot);
    plot.setAttribute("aria-label", "Revenue, expenses and net profit. " + ms.map(function (m) { return ymName(m.ym) + ": " + fmt(m.rev) + ", " + fmt(m.exp) + ", " + fmt(m.net); }).join(". ") + ".");
  }
  function profitStart() {
    if (!$("[data-pl]")) return;
    document.addEventListener("app:select", function (e) { if (e.target.closest && e.target.closest("[data-pl-period]")) { plMonth = e.detail.value; profit(); } });
    document.addEventListener("click", function (e) {
      var k = e.target.closest("[data-month-marker]"); if (k) { plMonth = k.getAttribute("data-month-marker"); profit(); }
      if (!e.target.closest("[data-pl-export]")) return;
      var c = monthly(plMonth), pm = ymAdd(plMonth, -1), p = monthly(pm), all = rowsOf(c, p), file = "Profit-and-loss-" + ymShort(c.ym).replace(" ", "-") + ".pdf";
      App.downloadPDF(file, { from: M.STUDIO, title: "Profit and loss", subtitle: ymName(c.ym) + " compared with " + ymName(pm), columns: ["", ymShort(c.ym), ymShort(pm), "Change"], rows: all.rev.concat(all.exp).map(function (r) { return [(r[4] ? "" : "  ") + r[0], fmt(r[1]), fmt(r[2]), chg(r)[0]]; }), totals: [["Margin", c.margin == null ? "–" : Math.round(c.margin) + "%"], ["Net profit", fmt(c.net)]] });
      App.toast(file + " downloaded");
    });
    profit(); M.onChange(profit);
  }

  /* ---- MN-16 sales report: the 7, 30 and 90 day tabs change the whole page ---- */
  var days = 30, METHOD = { card: "Card", bank: "Bank transfer", wallet: "Wallet", cash: "Cash · offline", other: "Other" }, TONE = { card: "yellow", bank: "lilac", wallet: "orange", cash: "green", other: "ink" };
  function people(paid) { var by = {}; paid.forEach(function (f) { var c = f.tx.cust; if (!c || c === "Walk-in customer") return; var k = f.tx.cu || c; var w = by[k] = by[k] || { name: c, n: 0, amt: 0, seen: {} }, one = f.tx.inv || f.tx.id; if (!w.seen[one]) { w.seen[one] = 1; w.n++; } }); return by; }   // part payments of one invoice are one purchase
  function sales() {
    var f = flows(), now = M.TODAY, l = between(f, M.add(now, 1 - days), now), was = between(f, M.add(now, 1 - days * 2), M.add(now, -days)), paid = ins(l), back = backs(l), total = net(l), d = paid.length && ins(was).length ? change(total, net(was)) : null, by = people(paid), who = Object.keys(by).map(function (k) { return by[k]; });
    l.forEach(function (x) { var w = by[x.tx.cu || x.tx.cust]; if (w) w.amt = r2(w.amt + x.amt); });
    var parts = { book: 0, store: 0, inv: 0 }; l.forEach(function (x) { parts[x.from] = r2(parts[x.from] + x.amt); });
    var ways = {}, gross = sum(paid, amt); paid.forEach(function (x) { var m = METHOD[x.tx.method] ? x.tx.method : "other"; ways[m] = r2((ways[m] || 0) + x.amt); });
    var week = [1, 2, 3, 4, 5, 6, 0].map(function (n) { return { name: DAY[n], amt: net(l.filter(function (x) { return dow(x.day) === n; })) }; });
    return { label: "Last " + days + " days", paid: paid, back: back, gross: gross, total: total, change: d, before: ins(was), parts: parts, ways: Object.keys(METHOD).filter(function (m) { return ways[m]; }).map(function (m) { return [m, ways[m], Math.round(ways[m] / gross * 100)]; }), who: who.sort(function (a, b) { return b.amt - a.amt; }), again: who.filter(function (w) { return w.n > 1; }).length, week: week, peak: week.slice().sort(function (a, b) { return b.amt - a.amt; })[0] };
  }
  function share(n, all) { return all > 0 ? Math.round(n / all * 100) : 0; }
  function report() {
    var src = $("[data-report-source]"); if (!src) return;
    drawReport(); whole(M.list("tx").length ? null : { icon: "i-wallet-32", size: 32, title: "No sales to report yet", text: "Once a booking, order or invoice is paid, this page shows where your money comes from.", actions: [{ label: "Record a payment", href: "mn-18-record.html?state=record", primary: true }, { label: "Create an invoice", href: "mn-05-invoice.html" }] });
  }
  function drawReport() {
    var r = sales(), n = r.paid.length, avg = n ? r.gross / n : 0, before = r.before.length ? sum(r.before, amt) / r.before.length : 0;
    cards([["Total sales", fmt(r.total), UI.plural(n, "payment")], ["Average sale", fmt(avg), n && before ? (Math.abs(avg - before) < 0.005 ? "Same as before" : (avg > before ? "Up from " : "Down from ") + fmt(before)) : r.label], ["Repeat customers", share(r.again, r.who.length) + "%", r.who.length ? r.again + " of " + UI.plural(r.who.length, "customer") : "No customers yet"], ["Refund rate", (n ? r2(r.back.length / n * 100) : 0) + "%", UI.plural(r.back.length, "refund") + " · " + UI.plural(n, "payment")]]);
    text("[data-src-total]", fmt(r.total)); var b = $("[data-src-change]"); b.hidden = r.change == null; if (r.change != null) { b.textContent = signed(r.change); b.className = "badge badge--" + (r.change < 0 ? "danger" : "success"); }
    ["book", "store", "inv"].forEach(function (k) { text('[data-src-value="' + k + '"]', fmt(r.parts[k])); text('[data-src-share="' + k + '"]', share(r.parts[k], r.total) + "% of sales"); });
    var way = $('[aria-labelledby="rp-methods-title"]'), wk = $('[aria-labelledby="rp-weekday-title"]'), cu = $('[aria-labelledby="rp-cust-title"]');
    way.innerHTML = '<div class="card-head"><h2 class="t-card-title" id="rp-methods-title">Payment methods</h2><span class="badge">' + UI.plural(n, "payment") + "</span></div>" + (n ? '<div class="donut-row"><div class="donut-chart" role="img" aria-label="' + r.ways.map(function (w) { return METHOD[w[0]] + " " + w[2] + "%"; }).join(", ") + '">' + donut(r.ways, r.gross) + '<div class="donut-chart__center"><span class="t-title-s">' + fmt(r.gross) + '</span><span class="t-body-s c-muted">Collected</span></div></div><div class="method-legend">' + r.ways.map(function (w) { return '<div class="method-legend__item"><img src="assets/img/money/dot10-' + TONE[w[0]] + '.svg" alt=""><span>' + METHOD[w[0]] + "</span><span>" + w[2] + "%</span></div>"; }).join("") + "</div></div>" : A.emptyCard({ title: "No payments in the " + r.label.toLowerCase(), text: "Pick a longer period to see older ones." }));
    $(".badge", wk).textContent = r.peak.amt > 0 ? "Peak " + r.peak.name : "No sales yet"; weekday($(".plot", wk), r);
    cu.innerHTML = '<div class="card-head"><h2 class="t-card-title" id="rp-cust-title">Top customers</h2><span class="badge">' + r.label + "</span></div>" + (r.who.slice(0, 5).map(function (w) { return '<div class="rank-row">' + M.avatar(w.name) + '<div class="rank-row__text"><span class="rank-row__name">' + esc(w.name) + '</span><span class="t-body-s c-muted">' + UI.plural(w.n, "purchase") + '</span></div><span class="rank-row__amount">' + fmt(w.amt) + "</span></div>"; }).join("") || A.emptyCard({ title: "No customers yet", text: "People who pay you are ranked here." }));
  }
  function donut(ways, all) {
    var r = 73.5, round = 2 * Math.PI * r, at = 0, gap = ways.length > 1 ? 3 : 0;
    return '<img src="' + svg(168, 168, ways.map(function (w) { var len = w[1] / all * round, c = '<circle cx="84" cy="84" r="' + r + '" stroke="' + token("--color-" + TONE[w[0]]) + '" stroke-width="21" stroke-dasharray="' + Math.max(1, len - gap) + " " + round + '" stroke-dashoffset="' + -at + '" transform="rotate(-90 84 84)"/>'; at += len; return c; }).join("")) + '" alt="" style="left:0;top:0;width:168px;height:168px">';
  }
  function weekday(plot, r) {
    var s = scale(Math.max(0, r.peak.amt), 0, 3), html = "", tip = "", hi = r.peak.amt, second = r.week.map(function (d) { return d.amt; }).sort(function (a, b) { return b - a; })[1], i;
    for (i = 0; i <= 3; i++) html += '<span class="plot__label" style="left:0;top:' + r2(303 - i * 99.33) + 'px">' + short(s.step * i) + "</span>";
    html += lines(79, 12, 311, 170, "--color-inset");
    r.week.forEach(function (d, i) {
      var x = Math.round(79 + i * 105.71), top = r2(310 - Math.max(0, d.amt) / s.hi * 298); html += '<span class="plot__label" style="left:' + (x + 21) + 'px;top:324px;transform:translateX(-50%)">' + d.name.slice(0, 3) + "</span>";
      if (d.amt > 0) html += lines(x, top, 311, 11, d === r.peak ? "--color-ink" : d.amt === second ? "--color-orange" : "--color-yellow");
      if (d === r.peak && hi > 0) tip = '<span class="chart-tip" style="left:' + Math.min(725, x + 21) + "px;top:" + Math.max(0, top - 28) + 'px;transform:translateX(-50%)">' + fmt(hi) + " · " + share(hi, r.total) + "%</span>";
    });
    plot.innerHTML = html + tip; plot.setAttribute("aria-label", "Sales by weekday. " + r.week.map(function (d) { return d.name + " " + fmt(d.amt); }).join(", ") + ".");
  }
  function reportStart() {
    if (!$("[data-report-source]")) return;
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-report-range]");
      if (t) { days = +t.getAttribute("data-report-range"); $$("[data-report-range]").forEach(function (x) { x.classList.toggle("is-active", x === t); x.setAttribute("aria-pressed", x === t ? "true" : "false"); }); report(); }
      if (!e.target.closest("[data-report-export]")) return;
      var r = sales(), file = "sales-report-" + M.TODAY + "-" + days + "-days.csv", csv = [["Sales report", r.label], [], ["Source", "Sales", "Share"]];
      [["Bookings", "book"], ["Store orders", "store"], ["Invoices", "inv"]].forEach(function (k) { csv.push([k[0], fmt(r.parts[k[1]]), share(r.parts[k[1]], r.total) + "%"]); }); csv.push(["Total", fmt(r.total), ""], []);
      $$(".stat-card__text").forEach(function (c) { csv.push([c.children[0].textContent, c.children[1].textContent, c.children[2].textContent]); });
      csv.push([], ["Payment method", "Collected", "Share"]); r.ways.forEach(function (w) { csv.push([METHOD[w[0]], fmt(w[1]), w[2] + "%"]); }); csv.push([], ["Top customer", "Spent", "Purchases"]); r.who.slice(0, 5).forEach(function (w) { csv.push([w.name, fmt(w.amt), w.n]); });
      App.downloadCSV(file, csv); App.toast("Sales report exported to " + file);
    });
    report(); M.onChange(report);
  }

  /* ---- MN-17: facts from the records. Nothing here is a forecast or a guess ---- */
  function facts() {
    var out = [], now = M.TODAY.slice(0, 7), c = monthly(now), p = monthly(ymAdd(now, -1)), was = LONG[+p.ym.slice(5) - 1], late = M.list("inv").filter(overdue).sort(function (a, b) { return a.due.localeCompare(b.due); });
    late.slice(0, 3).forEach(function (r) { out.push(["red", (r.cust || "An") + (r.cust ? "’s" : "") + " invoice is " + UI.plural(M.diff(r.due, M.TODAY), "day") + " overdue", ["danger", "Overdue"], r.id + " · " + fmt(M.left(r), r.sym) + " still to pay.", '<button class="btn btn--secondary btn--md" type="button" data-insight-remind="' + esc(r.id) + '">Send reminder</button>']); });
    M.list("tx").filter(function (t) { return t.status === "requested"; }).slice(0, 2).forEach(function (t) { out.push(["yellow", "A refund is waiting for " + t.cust, ["attention", "Refund"], M.source(t).text + " · " + fmt(t.request.amt, t.sym) + " to give back.", go("mn-10-refund.html?id=" + encodeURIComponent(t.id), "Record refund")]); });
    M.list("quote").filter(function (q) { return q.status === "accepted" && !q.inv; }).slice(0, 2).forEach(function (q) { out.push(["lilac", q.id + " is accepted but not invoiced", ["info", "To bill"], (q.cust || "No customer") + " · " + fmt(q.total, q.sym) + ".", go("mn-19-quote.html?id=" + encodeURIComponent(q.id), "Open quote")]); });
    var d = c.nRev && p.nRev ? change(c.rev, p.rev) : null; if (d != null && Math.abs(d) >= 0.05) out.push([d > 0 ? "green" : "yellow", "Revenue is " + (d > 0 ? "up " : "down ") + Math.abs(d).toFixed(1) + "% on " + was, d > 0 ? ["success", "Good news"] : ["attention", "Lower"], fmt(c.rev) + " so far this month, " + fmt(p.rev) + " in all of " + was + ".", go("mn-15-profit.html", "View report")]);
    if (c.exp) { var top = CATS.slice().sort(function (a, b) { return c.cats[b] - c.cats[a]; })[0]; out.push(["yellow", top + " is your biggest cost this month", ["", share(c.cats[top], c.exp) + "% of spend"], fmt(c.cats[top]) + " of the " + fmt(c.exp) + " you spent.", go("mn-13-expenses.html", "Review expenses")]); }
    var bare = M.list("exp").filter(function (x) { return !x.receipt; }).length; if (bare) out.push(["lilac", UI.plural(bare, "expense") + (bare === 1 ? " has" : " have") + " no receipt", ["info", "Records"], "Attach them while you still have them.", go("mn-13-expenses.html", "Add receipts")]);
    return out;
  }
  function go(href, label) { return '<a class="btn btn--secondary btn--md" href="' + href + '">' + label + "</a>"; }
  function insights() {
    var card = $('[aria-labelledby="ai-insights-title"]'); if (!card) return; var l = facts();
    card.innerHTML = '<div class="card-head"><h2 class="t-card-title" id="ai-insights-title">What your records show</h2>' + (l.length ? '<span class="badge">' + l.length + "</span>" : "") + "</div>" + (l.map(function (x) { return '<div class="insight" data-insight><span class="insight__icon insight__icon--' + x[0] + '"><span class="icon i-wallet-26 icon--26" aria-hidden="true"></span></span><div class="insight__text"><div class="insight__title-row"><span class="insight__title">' + esc(x[1]) + "</span>" + M.badge(x[2]) + '</div><p class="insight__body">' + esc(x[3]) + "</p></div>" + x[4] + "</div>"; }).join("") || A.emptyCard({ title: "Nothing to point out yet", text: "Late invoices, refunds to give back and changes in revenue or costs show up here." }));
  }
  function insightStart() {
    var ask = $("[data-ask-card]"); if (!ask) return;
    $('[aria-labelledby="ai-forecast-title"]').innerHTML = '<div class="card-head"><h2 class="t-card-title" id="ai-forecast-title">Cash forecast</h2><span class="badge">Not connected</span></div>' + A.emptyCard({ title: "No forecast yet", text: "Forecasts need AI, which isn’t connected yet. Your real figures are in Reports.", actions: [{ label: "Open profit and loss", href: "mn-15-profit.html" }] });
    $("[data-ask-question]", ask).hidden = $("[data-ask-answer]", ask).hidden = true; text("[data-ask-question], [data-ask-text], [data-ask-sources]", "", ask);
    var last = $('[data-ask^="Forecast"]', ask); last.setAttribute("data-ask", "What is my profit this month?"); last.textContent = "What is my profit this month?";
    $(".toggle-row__sub", $("[data-digest-toggle]").closest(".toggle-row")).textContent = "Starts once email is connected";
    insights(); M.onChange(function () { insights(); buttons(); });
    document.addEventListener("click", function (e) { if (!e.target.closest("[data-insight-export]")) return; var l = facts(); if (!l.length) return App.toast("Nothing to export yet"); App.downloadPDF("money-insights-" + M.TODAY + ".pdf", { from: M.STUDIO, title: "Money insights", subtitle: M.day(M.TODAY, true), columns: ["Insight"], rows: l.map(function (x) { return [x[1] + ". " + x[3]]; }) }); App.toast("money-insights-" + M.TODAY + ".pdf downloaded"); });
  }
  function buttons() { $$("[data-insight-remind]").forEach(function (b) { var r = M.get("inv", b.getAttribute("data-insight-remind")); b.textContent = r && r.reminder ? "Reminder saved" : "Send reminder"; b.disabled = !r || !!r.reminder; }); }
  UI.answered = function (card) { $("[data-ask-question]", card).hidden = $("[data-ask-answer]", card).hidden = false; };
  UI.rules = [
    [/quote/i, function () { var l = M.list("quote").filter(waiting); return l.length ? UI.plural(l.length, "quote") + " waiting for a reply, " + fmt(sum(l, function (q) { return q.total; })) + " in total." : "No quotes are waiting for a reply."; }, [["Quotes", "mn-11-quotes.html"]]],
    [/refund/i, function () { var b = backs(month(flows(), M.TODAY.slice(0, 7))), w = M.list("tx").filter(function (t) { return t.status === "requested"; }).length; return "You refunded " + fmt(-net(b)) + " this month (" + UI.plural(b.length, "refund") + "). " + (w ? UI.plural(w, "refund") + " still to give back." : "None are waiting."); }, [["Transactions", "mn-02-transactions.html"]]],
    [/forecast|next month|payout|balance/i, function () { return "Forecasts and payouts aren’t connected yet. I can tell you what your saved records show: revenue, expenses, profit, unpaid invoices and quotes."; }, [["Profit and loss", "mn-15-profit.html"]]],
    [/owe|unpaid|overdue|outstanding|invoice/i, function () { var l = M.list("inv").filter(M.open).sort(function (a, b) { return a.due.localeCompare(b.due); }), mine = l.filter(function (r) { return !r.sym; }); return l.length ? UI.plural(l.length, "invoice") + (l.length === 1 ? " is" : " are") + " still open, " + fmt(sum(mine, M.left)) + " in total: " + l.slice(0, 3).map(function (r) { return (r.cust || "No customer") + ", " + r.id + " (" + fmt(M.left(r), r.sym) + ", " + (overdue(r) ? UI.plural(M.diff(r.due, M.TODAY), "day") + " overdue" : "due " + M.short(r.due)) + ")"; }).join("; ") + (l.length > 3 ? " and " + (l.length - 3) + " more." : ".") : "Nobody owes you money on an invoice."; }, [["Invoices", "mn-04-invoices.html"]]],
    [/profit|margin|revenue|sales|earn/i, function () { var c = monthly(M.TODAY.slice(0, 7)); return "Net profit this month is " + fmt(c.net) + ": " + fmt(c.rev) + " revenue" + (c.tax ? ", less " + fmt(c.tax) + " sales tax" : "") + ", less " + fmt(c.exp) + " expenses."; }, [["Profit and loss", "mn-15-profit.html"]]],
    [/expense|spend|spent|cost|biggest/i, function () { var ym = M.TODAY.slice(0, 7), c = monthly(ym), top = CATS.slice().sort(function (a, b) { return c.cats[b] - c.cats[a]; })[0], one = M.list("exp").filter(function (x) { return x.day.slice(0, 7) === ym; }).sort(function (a, b) { return b.amt - a.amt; })[0]; return one ? top + " is your biggest cost this month at " + fmt(c.cats[top]) + ", " + share(c.cats[top], c.exp) + "% of the " + fmt(c.exp) + " you spent. The largest single expense is " + one.vendor + " at " + fmt(one.amt) + "." : "No expenses recorded this month."; }, [["Expenses", "mn-13-expenses.html"]]]
  ];

  /* ---- Refunds: a booking or order keeps its own refund, so every page shows the same figure ---- */
  UI.refund = function (t, n, why, restock) {
    var done = r2((t.refunded || 0) + n), full = done > t.amt - 0.005, list = (t.refunds || []).concat({ amt: n, reason: why, day: M.TODAY }), back = null, B = window.BK, S = window.App && App.store;
    M.act("Refund of " + fmt(n, t.sym) + " recorded. " + UI.NOMONEY, function () {
      if (t.type === "booking") { var u = B.change(t.src, { pay: "refunded", paid: t.amt, refunded: done, refundDue: 0, refundedAt: B.now() }, "Refunded · " + fmt(n) + " · " + why); back = u && function () { B.write(u.key, u.data); }; }
      if (t.type === "order") {
        var o = S.order(t.src); back = S.change(function (d) {
          S.patchOrder(d, o.id, { refunded: done, pay: full ? "Refunded" : "Partially refunded", refundWhy: why, refundedAt: M.TODAY });
          if (restock && o.ful !== "Not shipped") o.items.forEach(function (i) { var p = S.product(i.sku); if (p) S.move(d, p.id, i.qty, "Order #" + o.id + " refunded"); });
        });
      }
      M.put("tx", t.id, { refunds: list, refunded: done, request: null, status: full ? "refunded" : "partial" }); if (t.inv) M.settle(t.inv);
    }, { duration: 6500, onUndo: function () { if (back) { back(); M.commit(); } } });
  };

  /* ---- Forms ---- */
  UI.recordForm = function (d) {
    var c = $("[data-record-customer]", d), m = $("[data-record-method]", d), a = $("[data-record-apply]", d), mail = $("[data-record-email]", d);
    c.innerHTML = ""; c.add(new Option("Walk-in customer")); Object.keys(M.people).forEach(function (n) { c.add(new Option(n)); });
    m.innerHTML = ""; m.add(new Option("Choose a method", "")); ["Bank transfer", "Cash", "Card", "Mobile wallet", "Cheque"].forEach(function (x) { m.add(new Option(x)); });
    $$("option", a).forEach(function (o) { if (o.value) o.remove(); }); $("[data-record-amount]", d).value = ""; $("[data-record-amount]", d).placeholder = "$0.00";
    UI.dateInput($("[data-record-date]", d), M.TODAY).max = M.TODAY; mail.checked = false; mail.closest(".toggle-row").hidden = true;
    $(".dialog__desc", d).textContent = "Log a payment you received by bank transfer, cash or card. It counts towards your revenue.";
  };
  UI.prepEditor = function (ed, kind) {
    var c = $("[data-doc-customer]", ed), P = UI.params, want = P.get("customer") || P.get("cu"), list = window.BK ? BK.customers() : [], tax = M.taxRate(), adj = $("[data-doc-adjust]");
    $$("option", c).slice(1).forEach(function (o) { o.remove(); }); c.value = "";
    list.forEach(function (x) { var o = new Option(x.name + (x.email ? " · " + x.email : ""), x.id); o.setAttribute("data-name", x.name); o.setAttribute("data-email", x.email || ""); o.setAttribute("data-cu", x.id); c.add(o); if (want === x.id || want === x.name) c.value = x.id; });
    if (!list.length) c.closest(".field").insertAdjacentHTML("afterend", '<div class="row"><a class="btn btn--white btn--md btn--icon-left" href="cu-03-add.html?state=add"><span class="icon i-plus" aria-hidden="true"></span>Add a customer</a></div>');
    UI.dateInput($("[data-doc-issue]", ed), M.TODAY); $("[data-doc-number]", ed).value = M.next(kind);
    var rows = $("[data-line-list]", ed); rows.innerHTML = ""; rows.appendChild($("template[data-line-template]", ed).content.cloneNode(true));
    $("textarea", ed).textContent = ""; $("textarea", ed).value = kind === "inv" ? "Thank you for your business." : ""; ed.setAttribute("data-tax", tax); $("[data-adjust-tax]", adj).value = tax;
    ["pay", "late"].forEach(function (k) { var t = $('[data-doc-toggle="' + k + '"]', ed); if (t) { t.checked = false; t.closest(".toggle-row").hidden = true; } });
    var rem = $('[data-doc-toggle="reminders"]', ed); rem.checked = false; $(".toggle-row__sub", rem.closest(".toggle-row")).textContent = "Starts once email is connected";
    var head = rem.closest("section"); $(".t-title-s", head).textContent = kind === "inv" ? "Reminders" : "After the quote"; $(".card-head__sub", head).textContent = kind === "inv" ? "Customers pay you directly, then you record it" : "What happens next";
    $(".doc-paper__brand").textContent = M.STUDIO; $$(".doc-paper__owner .kv").forEach(function (k) { var s = k.children; if (/Accept/.test(s[0].textContent)) s[1].textContent = "Marked by you"; if (/Remind|Follow/.test(s[0].textContent)) s[1].textContent = "Not connected yet"; });
    if (kind === "quote") text(".doc-total .t-body-m-medium", "Quote total");
  };
  UI.pickCustomer = function (sel, r) {
    var hit = $$("option", sel).filter(function (o) { return o.value && (r.cu ? o.value === r.cu : o.getAttribute("data-name") === r.cust); })[0];
    if (!hit && r.cust) { hit = new Option(r.cust + (r.email ? " · " + r.email : ""), r.cu || r.cust); hit.setAttribute("data-name", r.cust); hit.setAttribute("data-email", r.email || ""); hit.setAttribute("data-cu", r.cu || ""); sel.add(hit); }
    sel.value = hit ? hit.value : "";
  };
  UI.follow = function (kind, was, id) {                           // a new number or total carries over to the records that point here
    if (kind === "inv") { if (was && was !== id) { M.list("tx").forEach(function (t) { if (t.inv === was) M.put("tx", t.id, { inv: id }); }); M.list("quote").forEach(function (q) { if (q.inv === was) M.put("quote", q.id, { inv: id, follow: "Invoice " + id }); }); } if (M.txFor(id)) M.settle(id); }
    else if (was && was !== id) M.list("inv").forEach(function (r) { if (r.from === was) M.put("inv", r.id, { from: id }); });
  };
  UI.prepExpense = function (f, fresh) {
    UI.dateInput(f.elements.date, fresh ? M.TODAY : ""); var p = f.elements.payment; p.innerHTML = ""; ["Card", "Bank transfer", "Cash", "Mobile wallet"].forEach(function (x) { p.add(new Option(x)); });
    if (fresh) { f.elements.vendor.value = f.elements.amount.value = f.elements.notes.value = f.elements.category.value = ""; f.elements.tax.value = "$0.00"; f.elements.repeat.checked = false; }
    f.elements.vendor.placeholder = "Who you paid"; f.elements.amount.placeholder = "$0.00";
    $("[data-receipt-paper]").innerHTML = ""; $('[aria-label="Scan results"]').hidden = true; text("[data-scan-value]", ""); text('[aria-label="Receipt"] .card-head__sub', "Optional. Keep the file name with this expense");
    [["billable", "Marks this cost so you remember to bill it"], ["repeat", "Marks it as a monthly cost. Add it again each month"], ["tax-report", "Marks it as a deductible cost"]].forEach(function (x) { $(".toggle-row__sub", f.elements[x[0]].closest(".toggle-row")).textContent = x[1]; });
  };
  /* The customer's view of an invoice: a preview, as nothing can be paid online yet */
  UI.payPreview = function (page) {
    var r = M.get("inv", UI.params.get("id") || ""), foot = $("main > p, .pay-page__inner > p"), from = $(".pay-page__top .c-muted", page); document.title = "Invoice preview · AllinaX";
    if (!r) { page.innerHTML = A.emptyPage({ icon: "i-wallet-32", size: 32, title: "This invoice isn’t available", text: "The link may be out of date. Ask the business that sent it for a new one.", actions: [{ label: "Go to invoices", href: "mn-04-invoices.html", primary: true }] }); return false; }
    from.textContent = "Invoice from " + M.STUDIO; $(".pay-card", page).setAttribute("aria-label", "Invoice " + r.id); if (foot) foot.textContent = "This is a preview. Online payment isn’t connected yet."; $("[data-pay-ask]", page).remove(); return true;
  };

  /* ---- Page load, once js/money.js has run ---- */
  UI.start = function () {
    var P = UI.params, twin = { "mn-02b-transactions": "mn-02-transactions", "mn-04b-invoices": "mn-04-invoices", "mn-11b-quotes": "mn-11-quotes", "mn-13b-expenses": "mn-13-expenses", "mn-09b-payouts": "mn-09-payouts" }, here = location.pathname.split("/").pop().replace(".html", "");
    if (twin[here]) { document.querySelector(".content").innerHTML = ""; return location.replace(twin[here] + ".html"); }     // the list page shows its own empty screen
    var id = P.get("id") || P.get("inv") || ""; document.title = document.title.replace(/(Quote )?(TX-5412|INV-2041|Q-0311)( · )/, function (a, b, c, d) { return id ? id + d : ""; }).replace(/^(Refund|Send) (TX-5412|INV-2041)/, "$1" + (id ? " " + id : "")).replace(/^Request a refund|^Admin refund/, "Refund");
    $$(".stat-graphic").forEach(function (g) { g.remove(); }); if (UI.kind === "inv") scrub();
    if ($("#link-dialog")) $("#link-dialog").remove();
    if (here === "mn-10b-refund" || here === "mn-10c-refund") { if (document.body.hasAttribute("data-state")) document.body.setAttribute("data-state", "refund"); }
    ["refund-request-dialog", "admin-refund-dialog"].forEach(function (d) { d = document.getElementById(d); if (d) d.remove(); });
    var rf = $("#refund-dialog"); if (rf) { $(".dialog__desc", rf).textContent = "This records the refund. Send the money back yourself " + NOPAY + "."; var no = $("[data-tx-notify]", rf); no.checked = false; no.closest(".toggle-row").hidden = true; var ru = $("[data-tx-restock-row] .toggle-row__sub", rf); if (ru) { ru.firstChild.textContent = "Puts "; ru.lastChild.textContent = " back in your store stock"; } }
    $$("#send-dialog").forEach(function (d) {
      $(".dialog__desc", d).textContent = "Marks the invoice as issued. The email goes out once email is connected; you can share the PDF now."; $$(".toggle-row", d).forEach(function (t) { $("input", t).checked = false; t.hidden = true; });
      var to = $("[type=email], [data-send-to]", d); to.removeAttribute("required"); to.placeholder = "Email address, if you have one"; var go = $("[type=submit], [data-send-confirm]", d); if (go) go.textContent = "Issue invoice";
    });
    $$(".region-notice").forEach(function (n) {
      $("h2", n).textContent = "Online payments aren’t connected yet"; $(".badge", n).textContent = "Not connected"; $("p", n).textContent = "Card payments and payouts start once a payment provider is connected. You can record bank transfer, cash and card payments by hand, and share invoices as PDFs. Everything counts in the same reports."; $("[data-notify-region]", n).remove();
      $$(".option-card").forEach(function (c) { var p = $("p", c), b = $(".badge", c); p.textContent = p.textContent.replace("bKash payments against an invoice or booking", "card payments, on their own or against an invoice").replace("Create, send and track", "Create and track"); if (b.textContent === "Not available") b.textContent = "Not connected"; });
    });
    if (UI.kind) UI.drawn();
    var pay = $("[data-pay-now]"); if (pay && $("[data-pay-page] .pay-card")) { pay.disabled = true; pay.textContent = "Online payment isn’t connected yet"; }
    overviewStart(); profitStart(); reportStart(); insightStart();
  };
})();
