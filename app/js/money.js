/* Money module behaviours (MN-01 .. MN-19). Loaded (defer) after js/app.js and js/money-data.js.
   js/money-data.js holds the sample records, the saved changes (localStorage "ax-money") and the row markup;
   this file draws lists and detail pages from it and handles every action. Actions that need email, a bank or a
   payment provider only change local records and say so.
   In a real account (M.REAL) the figures, charts and empty screens come from js/money-real.js.                 */

/* ---- 00-shared ---------------------------------------------------------------- */
/* Lists: tbody ids in LISTS are drawn from Money.list(kind) before DOMContentLoaded, then redrawn after each change.
   [data-mcount="tag|all"][data-of="#rows"] counts rows with that tag inside the chosen date range.
   Details: MoneyUI.detail({ kind, fallback, view }) draws [data-detail] for ?id=; without ?id and without saved
   changes the page keeps its Figma markup. Notes: textarea[data-note] is saved per record. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI = window.MoneyUI || {};
  var $ = UI.$ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = UI.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = M.esc;
  UI.params = new URLSearchParams(location.search);
  UI.EMAIL = "Emails start sending once email is connected.";
  UI.NOMONEY = "No money was moved: that starts once a payment provider is connected.";
  var REAL = M.REAL, ACC = window.AllinaxAccount;
  UI.FROM = REAL ? M.STUDIO : "AllinaX";                            // who invoices and emails come from
  UI.by = function () { return REAL ? "by " + ACC.me().full : "by Maya Chen"; };
  if (REAL) UI.NOMONEY = "Send the money back yourself until a payment provider is connected.";
  /* Real accounts: any day can be picked, so the short list of sample days becomes a date field */
  UI.dateInput = function (sel, value) {
    if (!sel || sel.tagName !== "SELECT") return sel;
    var i = document.createElement("input"); Array.prototype.forEach.call(sel.attributes, function (a) { i.setAttribute(a.name, a.value); });
    i.className = "input"; i.type = "date"; i.value = value || ""; sel.replaceWith(i); return i;
  };
  UI.node = function (html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  UI.setBadge = function (el, variant, text) { if (el) { el.className = "badge" + (variant ? " badge--" + variant : ""); el.textContent = text; } };
  UI.plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
  UI.go = function (url) { window.location.href = url; };

  UI.field = function (id, label, control) { return '<div class="field"><label class="field__label" for="' + id + '">' + label + "</label>" + control + "</div>"; };
  UI.select = function (id, options, value) { return '<select class="input select" id="' + id + '">' + options.map(function (o) { var v = o[0], t = o[1]; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? " selected" : "") + ">" + esc(t) + "</option>"; }).join("") + "</select>"; };

  /* ---- Lists ---- */
  var LISTS = { "tx-rows": "tx", "invoice-rows": "inv", "quote-rows": "quote", "expense-rows": "exp", "link-rows": "link", "payout-rows": "po" };
  var body = $(Object.keys(LISTS).map(function (k) { return "#" + k; }).join(",")), kind = body && LISTS[body.id];
  UI.body = body; UI.kind = kind;
  var SLUG = { nov: "nov-2026", oct: "oct-2026", dec: "dec-2026", novdec: "nov-dec-2026", "90d": "last-90-days", year: "2026" };
  function rangeSelect() { return body && $('[data-filter-attr="range"][data-target="#' + body.id + '"]'); }
  function counts() {
    if (REAL) $$("[data-export-name]").forEach(function (b) { var sel = rangeSelect(); b._base = b._base || b.getAttribute("data-export-name").replace(/(-nov-2026)?\.csv$/, ""); b.setAttribute("data-export-name", b._base + "-" + (!sel || sel.value === "all" ? "all-dates" : sel.value === "90d" ? "last-90-days" : sel.value) + ".csv"); });
    var sel = rangeSelect(), v = sel ? sel.value : "all", rows = $$("[data-row]", body).filter(function (r) { return !sel || v === "all" || (r.getAttribute("data-range") || "").split("|").indexOf(v) > -1; });
    $$("[data-mcount]").forEach(function (el) {
      var t = el.getAttribute("data-mcount");
      el.textContent = t === "all" ? rows.length : rows.filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(" " + t + " ") > -1; }).length;
    });
    if (!REAL) $$("[data-export-name]").forEach(function (b) { var n = b.getAttribute("data-export-name"); b.setAttribute("data-export-name", n.replace(/-(nov-2026|oct-2026|dec-2026|nov-dec-2026|last-90-days|2026)(?=\.csv)/, "-" + (SLUG[v] || "2026"))); });
  }
  /* Something saved with a December date: offer "1 Nov – 31 Dec 2026" and start on it, so new rows show */
  function december() {
    if (REAL) return UI.periods(rangeSelect(), kind);
    var sel = rangeSelect(); if (!sel) return;
    var need = !!$('[data-range*="novdec"][data-range^="dec"]', body), opt = $('option[value="novdec"]', sel);
    if (need && !opt) { opt = new Option("1 Nov – 31 Dec 2026", "novdec"); sel.insertBefore(opt, sel.firstChild); if (!sel._touched) sel.value = "novdec"; }
    if (!need && opt) { var on = sel.value === "novdec"; opt.remove(); if (on) sel.value = "nov"; }
  }
  UI.draw = function () {
    if (!body) return;
    var old = {}, tail = $("[data-filter-empty]", body), make = [], order = M.list(kind).map(function (r) { return { id: r.id, html: M.row[kind](r) }; });
    $$("[data-row]", body).forEach(function (n) { if (n._html) old[n.getAttribute("data-id")] = n; });
    order.forEach(function (o) { if (!old[o.id] || old[o.id]._html !== o.html) make.push(o); });
    if (make.length) { var t = document.createElement("template"); t.innerHTML = make.map(function (o) { return o.html; }).join(""); make.forEach(function (o, i) { o.node = t.content.children[i]; }); }
    order.forEach(function (o) { o.node = o.node || old[o.id]; o.node._html = o.html; });
    $$("[data-row]", body).forEach(function (n) { n._keep = false; });
    order.forEach(function (o) { o.node._keep = true; });
    $$("[data-row]", body).forEach(function (n) { if (!n._keep) n.remove(); });
    var at = body.firstElementChild;
    order.forEach(function (o) { if (o.node === at) at = at.nextElementSibling; else body.insertBefore(o.node, at); });
    if (tail) body.appendChild(tail);
    App.initDropdowns(body);
    var cust = $('[data-filter-attr="customer"]');
    if (cust) M.list(kind).forEach(function (r) { if (r.cust && !$$("option", cust).some(function (o) { return o.value === r.cust; })) cust.add(new Option(r.cust, r.cust)); });
    december(); counts(); App.refreshList(body); if (UI.drawn) UI.drawn();
  };
  UI.rec = function (el) { var row = el.closest("[data-row]"); return row && M.get(row.getAttribute("data-kind"), row.getAttribute("data-id")); };
  UI.picked = function (el) { return App.pickedRows(el.closest("[data-select-scope]")).map(function (r) { return M.get(r.getAttribute("data-kind"), r.getAttribute("data-id")); }).filter(Boolean); };
  UI.unpick = function () { $$("[data-select-row]").forEach(function (c) { c.checked = false; }); $$("[data-select-scope]").forEach(App.updateSelection); };
  /* Real accounts: the months that have records, newest first, then the longer periods */
  UI.periods = function (sel, k) {
    if (!sel) return; var was = sel._was || "all", months = {}, year = M.TODAY.slice(0, 4), names = "January February March April May June July August September October November December".split(" ");
    months[M.TODAY.slice(0, 7)] = 1; M.list(k).forEach(function (r) { months[(r.day || r.issued).slice(0, 7)] = 1; });
    var opts = [["all", "All dates"]].concat(Object.keys(months).sort().reverse().slice(0, 12).map(function (m) { return [m, names[+m.slice(5) - 1] + " " + m.slice(0, 4)]; }), [["90d", "Last 90 days"], [year, "This year"]]), sig = JSON.stringify(opts);
    if (sel._sig === sig) return; sel._sig = sig; was = sel._ready ? sel.value : was; sel.innerHTML = ""; opts.forEach(function (o) { sel.add(new Option(o[1], o[0])); });
    sel._ready = true; sel.value = opts.some(function (o) { return o[0] === was; }) ? was : "all";
  };
  if (REAL) $$('[data-filter-attr="customer"]').forEach(function (s) { $$("option", s).slice(1).forEach(function (o) { o.remove(); }); });
  if (body) {
    UI.draw(); M.onChange(UI.draw);
    var rs = rangeSelect(), po = UI.params.get("payout"), p = po && M.get("po", po);
    if (rs) rs.addEventListener("change", function () { rs._touched = true; counts(); });
    if (kind === "tx" && p) {
      rs.add(new Option(p.id + " · " + M.short(p.from) + " – " + M.short(p.to), p.id)); rs.value = p.id; rs._touched = true; counts();
      if (!$('[data-range$="|' + p.id + '"]', body)) $("[data-filter-empty] td", body).textContent = "The sample transactions start on 1 Oct 2026, so " + p.id + " has none to show.";
    }
  }
  function gone(k, r) {                                             // what pointed at a deleted record follows
    if (k === "tx" && r.inv) M.settle(r.inv);
    if (k === "inv") M.list("quote").forEach(function (q) { if (q.inv === r.id) M.put("quote", q.id, { inv: "", follow: "Ready to invoice" }); });
  }
  var DELETED = { inv: "id", quote: "id", exp: "vendor", link: "name", tx: "id" };
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-rec-delete]"), all = e.target.closest("[data-rec-bulk-delete]");
    if (d) { var r = UI.rec(d), k = d.closest("[data-row]").getAttribute("data-kind"); M.act(r[DELETED[k]] + " deleted", function () { M.del(k, r.id); if (REAL) gone(k, r); }); }
    if (all) { var rs = UI.picked(all); if (!rs.length) return; UI.unpick(); M.act(UI.plural(rs.length, { inv: "invoice", quote: "quote", exp: "expense", link: "link" }[kind]) + " deleted", function () { rs.forEach(function (r) { M.del(kind, r.id); if (REAL) gone(kind, r); }); }); }
    /* Row click opens the record unless a control inside was used */
    var tr = e.target.closest("tr[data-href]");
    if (tr && !e.target.closest("a, button, input, label, select, [data-dropdown]")) {
      if (tr.getAttribute("data-kind") === "po") UI.openPayout(tr.getAttribute("data-id")); else UI.go(tr.getAttribute("data-href"));
    }
  });

  /* ---- Detail pages ---- */
  UI.detail = function (o) {
    var box = $("[data-detail]"); if (!box) return null;
    var first = box.innerHTML, id = UI.params.get("id"), D = { box: box, id: id || o.fallback };
    if (REAL) { D.id = id || ""; first = ""; }
    D.get = function () { var r = o.find ? o.find(D) : M.get(o.kind, D.id); return r && !id && o.sample ? o.sample(r) : r; };
    D.draw = function () {
      var r = D.get();
      if (!r && REAL) { box.className = ""; UI.missing(box, o, D.id); return; }
      if (!r) {
        box.className = ""; box.innerHTML = '<section class="empty-state empty-state--page"><div class="empty-state__copy"><h2 class="t-title-l">We couldn’t find ' + esc(D.id) + '</h2><p class="empty-state__text">It may have been deleted.</p></div><div class="empty-state__actions"><a class="btn btn--primary" href="' + o.back + '">Back to the list</a></div></section>';
        $$(".page-header__actions .btn").forEach(function (b) { b.hidden = true; });
        $$("dialog[open]").forEach(function (d) { App.closeDialog(d); }); /* state pages open one on load */
        return;
      }
      if (box.className === "") { box.className = "split split--460"; $$(".page-header__actions .btn").forEach(function (b) { b.hidden = false; }); }
      box.innerHTML = !REAL && D.id === o.fallback && !UI.params.has("inv") && !M.changed(o.kind, D.id) && (!id || !o.sample) ? first : o.view(r);
      $$("[data-note]", box).forEach(function (t) { var v = M.cfg("note:" + r.id); if (v != null) t.value = v; });
      if (o.after) o.after(r);
    };
    D.draw(); M.onChange(D.draw);
    return D;
  };
  UI.detailId = null;
  document.addEventListener("change", function (e) {
    var t = e.target.closest && e.target.closest("textarea[data-note]"); if (!t || !UI.current) return;
    var id = UI.current.get().id, text = t.value;
    M.act("Note saved", function () { M.set("note:" + id, text); });
  });
  UI.note = function (r, id) {
    return '<section class="card card--p24 gap-9" aria-label="Internal note"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Internal note</h2><p class="card-head__sub">Only your team can see this</p></div></div><div class="field"><label class="field__label" for="' + id + '">Note</label><textarea class="input" id="' + id + '" rows="3" data-note>' + esc(r.note || "") + "</textarea></div></section>";
  };
  UI.line = function (k, v, cls, vcls) { return '<div class="line' + (cls ? " " + cls : "") + '"><span>' + k + '</span><span class="' + (vcls || "t-medium") + '">' + v + "</span></div>"; };
  /* step(state, title, sub, button html, extra attributes) */
  UI.step = function (state, title, sub, btn) {
    return '<div class="fulfil__step' + (state ? " is-" + state : "") + '"><span class="fulfil__dot"><span class="icon i-check" aria-hidden="true"></span></span><div class="fulfil__text"><span class="t-body-m-medium">' + title + '</span><span class="t-body-s c-muted">' + sub + "</span></div>" + (btn || "") + "</div>";
  };
  UI.customer = function (r, tag) {
    var p = M.people[r.cust] || [], phone = p[1];
    return '<section class="card card--p24 gap-9" aria-label="Customer"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Customer</h2></div>' + (tag ? '<span class="badge badge--info">' + tag + "</span>" : "") + '</div><div class="row row--top gap-6">' + M.avatar(r.cust || "?", "avatar--44") + '<div class="stack gap-1"><span class="t-body-m-medium">' + esc(r.cust || "No customer yet") + '</span><span class="t-body-s c-muted">' + esc(r.email) + "</span>" + (phone ? '<span class="t-body-s c-muted">' + esc(phone) + "</span>" : "") + '</div></div><div><a class="btn btn--ghost btn--md" href="cu-02-customer.html">View customer</a></div></section>';
  };
  UI.returning = function (kind, r, word) { var n = M.list(kind).filter(function (x) { return x.cust === r.cust; }).length; return n > 1 ? "Returning · " + UI.plural(n, word) : REAL && !r.cust ? "" : "New customer"; };

  /* ---- PDFs ---- */
  UI.linesPDF = function (r) { return r.lines.map(function (l) { return [l.d + (l.sub ? " (" + l.sub + ")" : ""), String(l.qty), M.fmt(l.rate, r.sym), M.fmt(l.qty * l.rate, r.sym)]; }); };
  UI.docPDF = function (r, isQuote) {
    var s = M.sums(r), totals = [["Subtotal", M.fmt(s.sub, r.sym)]];
    if (s.discount) totals.push(["Discount", M.fmt(-s.discount, r.sym)]);
    totals.push(["Tax " + s.rate + "%", M.fmt(s.tax, r.sym)]);
    if (!isQuote && r.paid) { totals.push(["Total", M.fmt(r.total, r.sym)], ["Paid", M.fmt(r.paid, r.sym)]); }
    totals.push([isQuote ? "Quote total" : "Amount due", M.fmt(isQuote ? r.total : M.left(r), r.sym)]);
    var st = (isQuote ? M.QUOTE : M.INV)[r.status][1], notes = [];
    if (r.message) notes.push(r.message);
    return { from: M.STUDIO, title: (isQuote ? "Quote " : "Invoice ") + r.id, subtitle: isQuote ? r.project : "", meta: [["Bill to", (r.cust || "No customer yet") + (r.email ? ", " + r.email : "")], ["Issued", M.day(r.issued, true)], [isQuote ? "Valid until" : "Due", M.dueDay(r, true)], ["Status", st]],
      columns: ["Item", "Qty", "Rate", "Amount"], rows: UI.linesPDF(r), totals: totals, notes: notes };
  };
  UI.saveDoc = function (r, isQuote) { App.downloadPDF(r.id + ".pdf", UI.docPDF(r, isQuote)); App.toast(r.id + ".pdf downloaded"); };

  /* ---- "Sent" toast after the editors ([data-sent-toast] on body) ---- */
  document.addEventListener("DOMContentLoaded", function () {
    if (UI.params.get("sent") !== "1") return;
    App.toast((document.body.getAttribute("data-sent-toast") || "{id} saved.").replace("{id}", UI.params.get("id") || "It") + " " + UI.EMAIL, { duration: 5000 });
    UI.params.delete("sent"); history.replaceState(null, "", location.pathname + (UI.params.toString() ? "?" + UI.params : "") + location.hash);
  });
  /* Stat figures that move with saved changes: UI.stat("[data-stat=x]", text) */
  UI.stat = function (key, text) { $$('[data-stat="' + key + '"]').forEach(function (el) { el.textContent = text; }); };
})();

/* ---- 10-overview ---------------------------------------------------------------- */
/* MN-01 overview: revenue range tabs ([data-revenue] > [data-range]) swap the headline and
   summary figures ([data-rev="key"]) and redraw the bars ([data-rev-plot]). 30 days is the
   Figma chart; 1 year (months), 3 year (quarters) and All time (years) are derived sample
   figures that add up with each other. An empty delta hides the badge (nothing to compare).
   [data-remind][data-invoice="INV-2041"] saves an invoice reminder (see the next block). */
(function () {
  var RANGES = {
    "30": { total: "$12,480", delta: "+8.2%", period: "1 – 30 Nov", "avg-label": "Average per day", avg: "$416", "avg-sub": "Up from $384", "best-label": "Best day", best: "$614", "best-sub": "10 Nov", count: "214", "count-sub": "Avg $58 each" },
    "1y": { total: "$110,885", delta: "+41.3%", period: "Dec 2025 – Nov 2026", "avg-label": "Average per month", avg: "$9,240", "avg-sub": "Up from $6,542", "best-label": "Best month", best: "$12,480", "best-sub": "Nov 2026", count: "1,912", "count-sub": "Avg $58 each",
      chart: { name: "Monthly revenue", max: 16000, bars: [8120, 6980, 7240, 7860, 8210, 8640, 9050, 9660, 10230, 10880, 11535, 12480], labels: ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"] } },
    "3y": { total: "$240,385", delta: "", period: "Dec 2023 – Nov 2026", "avg-label": "Average per quarter", avg: "$20,032", "avg-sub": "12 quarters", "best-label": "Best quarter", best: "$34,895", "best-sub": "Sep – Nov 2026", count: "4,145", "count-sub": "Avg $58 each",
      chart: { name: "Quarterly revenue", max: 40000, bars: [9800, 11600, 13900, 15700, 17200, 18950, 20480, 21870, 22340, 24710, 28940, 34895], labels: ["Feb 24", "", "Aug 24", "", "Feb 25", "", "Aug 25", "", "Feb 26", "", "Aug 26", ""], peak: "Sep – Nov" } },
    "all": { total: "$280,485", delta: "", period: "Jan 2022 – Nov 2026", "avg-label": "Average per year", avg: "$56,097", "avg-sub": "5 years", "best-label": "Best year", best: "$102,765", "best-sub": "2026 so far", count: "4,836", "count-sub": "Avg $58 each",
      chart: { name: "Yearly revenue", max: 120000, bars: [14200, 29400, 53600, 80520, 102765], labels: ["2022", "2023", "2024", "2025", "2026"] } }
  };
  /* Plot geometry, as in the Figma chart: bars sit in x 48-788, y 11-213, on 4px line steps */
  var LEFT = 48, WIDTH = 740, TOP = 12, BASE = 212, first = {};
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function linesImg(kind, x, y, count, colour) {
    var w = (count - 1) * 4 + 2, h = BASE - y + 2, d = "";
    for (var i = 0; i < count; i++) d += "M" + (i * 4 + 1) + " " + (h - 1) + "V1";
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" fill="none"><path d="' + d + '" stroke="' + colour + '" stroke-width="2" stroke-linecap="round"/></svg>';
    // The #name tells js/motion.js how to animate the image (rev-lines- grows, rev-track is still)
    return '<img src="data:image/svg+xml,' + encodeURIComponent(svg) + "#rev-" + kind + '" alt="" style="left:' + x + "px;top:" + (y - 1) + "px;width:" + w + "px;height:" + h + 'px">';
  }
  window.MoneyUI.linesImg = linesImg;
  if (window.Money.REAL) return;                                    // js/money-real.js draws the saved figures
  function short(n) { return n >= 1000 ? "$" + (n / 1000) + "k" : "$" + n; }
  function drawChart(plot, d) {
    var c = d.chart;
    if (!c) { plot.innerHTML = first.html; plot.setAttribute("aria-label", first.label); return; }
    var slot = WIDTH / c.bars.length, count = Math.floor((slot - 10) / 4), w = (count - 1) * 4 + 2;
    var gap = (WIDTH - w) / (c.bars.length - 1), best = Math.max.apply(null, c.bars), avg = c.bars.reduce(function (a, b) { return a + b; }, 0) / c.bars.length;
    var axis = "", track = "", bars = "", tip = "";
    for (var i = 0; i <= 4; i++) axis += '<span class="rev-plot__y" style="top:' + (205 - i * 50) + 'px">' + short(c.max / 4 * i) + "</span>";
    c.bars.forEach(function (v, i) {
      var x = Math.round(LEFT + i * gap), y = Math.round((BASE - v / c.max * (BASE - TOP)) * 10) / 10, mid = x + w / 2;
      if (c.labels[i]) axis += '<span class="rev-plot__x rev-plot__x--mid" style="left:' + mid + 'px">' + c.labels[i] + "</span>";
      track += linesImg("track", x, TOP, count, token("--color-inset"));
      bars += linesImg("lines-" + i, x, y, count, token(v === best ? "--color-ink" : v > avg ? "--color-orange" : "--color-yellow"));
      if (v === best) {
        tip = '<span class="rev-plot__tip rev-plot__tip--end" style="top:' + (y - 38) + 'px">' + App.fmtMoney(v).replace(/\.00$/, "") + " · " + (c.peak || c.labels[i]) + "</span>" +
          '<img src="assets/img/money/rev-peak-dot.svg" alt="" style="left:' + (mid - 6) + "px;top:" + (y - 6) + 'px;width:12px;height:12px">';
      }
    });
    plot.innerHTML = axis + track + bars + tip;
    plot.setAttribute("aria-label", c.name + ", " + d.period + ". " + d["best-label"] + " " + d["best-sub"] + ", " + d.best + ".");
  }
  var plot0 = document.querySelector("[data-rev-plot]");
  if (plot0) first = { html: plot0.innerHTML, label: plot0.getAttribute("aria-label") };
  document.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-revenue] [data-range]");
    if (tab) {
      if (tab.getAttribute("aria-selected") === "true") return;
      var card = tab.closest("[data-revenue]"), d = RANGES[tab.getAttribute("data-range")];
      card.querySelectorAll("[data-range]").forEach(function (t) { t.setAttribute("aria-selected", t === tab ? "true" : "false"); });
      Object.keys(d).forEach(function (k) { var el = card.querySelector('[data-rev="' + k + '"]'); if (el) { if (d[k]) el.textContent = d[k]; el.hidden = !d[k]; } });
      var plot = card.querySelector("[data-rev-plot]");
      if (plot) drawChart(plot, d);
      return;
    }
  });
})();
/* MN-01 lists: once something is saved, "Recent transactions" and "Outstanding invoices" are drawn from Money records.
   [data-money-export] writes the page figures and both lists to a CSV; [data-ledger-export] the offline payments. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, esc = M.esc, fmt = M.fmt;
  var RECENT = ["TX-5412", "TX-5411", "TX-5410", "TX-5409", "TX-5408", "TX-5404", "TX-5407"], OPEN = ["INV-2041", "INV-2038", "INV-2044", "INV-2046"];
  function first(kind, ids, ok) {
    var mine = M.list(kind).filter(function (r) { return r.at && ok(r) && ids.indexOf(r.id) < 0; });
    return mine.concat(ids.map(function (id) { return M.get(kind, id); }).filter(function (r) { return r && ok(r); }));
  }
  function recent() { if (M.REAL) return M.list("tx").slice(0, 7); return first("tx", RECENT, function () { return true; }).slice(0, 7); }
  function owed() {
    if (M.REAL) return M.list("inv").filter(M.open).sort(function (a, b) { return a.due.localeCompare(b.due); }).slice(0, 4);
    var l = first("inv", OPEN, M.open); if (l.length < 4) M.list("inv").forEach(function (r) { if (l.length < 4 && M.open(r) && l.indexOf(r) < 0) l.push(r); });
    return l.slice(0, 4);
  }
  var txn = $("[data-recent-tx]"), out = $("[data-outstanding]"), html = txn && txn.innerHTML, rows = out && $$(".mini-table__row", out), on = false;
  function draw() {
    if (!txn || (!M.REAL && !on && !M.dirty("tx") && !M.dirty("inv"))) return; on = true;
    txn.innerHTML = M.REAL || M.dirty("tx") ? recent().map(function (t) {
      var s = M.source(t), meta = t.type === "invoice" ? s.text : t.type === "booking" ? "Booking" + (t.service ? " · " + t.service : "") : s.text + " · Store";
      return '<a class="txn-row" href="mn-03-transaction.html?id=' + encodeURIComponent(t.id) + '">' + M.avatar(t.cust) + '<span class="txn-row__text"><span class="txn-row__name">' + esc(t.cust) + '</span><span class="txn-row__meta">' + esc(meta) + '</span></span><span class="txn-row__amount">' + fmt(t.amt, t.sym) + "</span></a>";
    }).join("") : html;
    $$(".mini-table__row, .mini-table__none", out).forEach(function (r) { r.remove(); });
    if (!M.REAL && !M.dirty("inv")) return rows.forEach(function (r) { out.appendChild(r); });
    var list = owed();
    if (!list.length && !M.REAL) out.appendChild(UI.node('<p class="mini-table__none t-body-m c-muted">Every invoice is paid.</p>'));
    list.forEach(function (r) {
      var due = r.status === "overdue" ? M.diff(r.due, M.TODAY) + " days ago" : M.dueDay(r), wait = r.reminder;
      out.appendChild(UI.node('<div class="mini-table__row"><a class="mini-table__main" href="mn-06-invoice.html?id=' + encodeURIComponent(r.id) + '"><span class="t-body-m-medium">' + esc(r.id) + '</span><span class="t-body-s c-muted">' + esc(r.cust || "No customer") + '</span></a><span class="mini-table__due">' + due + '</span><span class="mini-table__amount">' + fmt(M.left(r), r.sym) + '</span><span class="mini-table__status">' + M.badge(M.INV[r.status]) + '</span><span class="mini-table__action"><button class="btn btn--secondary btn--md" type="button" data-remind data-invoice="' + esc(r.id) + '"' + (wait ? " disabled>Saved" : ">Remind") + "</button></span></div>"));
    });
  }
  draw(); M.onChange(function () { draw(); if (UI.overview) UI.overview(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-remind]");
    if (b) return UI.remindInvoice(M.get("inv", b.getAttribute("data-invoice")));
    if (e.target.closest("[data-ledger-export]")) {
      var l = M.list("tx").filter(function (t) { return t.offline || t.method === "cash"; });
      App.downloadCSV("offline-payments.csv", [["Reference", "Date", "Time", "Customer", "For", "Method", "Amount", "Refunded"]].concat(l.map(function (t) { var s = M.source(t); return [t.id, t.day, t.time, t.cust, s.text + (s.sub && s.sub !== "Store" ? ", " + s.sub : ""), M.methodLabel(t), fmt(t.amt, t.sym), fmt(t.refunded || 0, t.sym)]; })));
      App.toast(UI.plural(l.length, "offline payment") + " exported to offline-payments.csv");
    }
    if (e.target.closest("[data-money-export]")) {
      var csv = [["Figure", "Value", "Note"]];
      $$(".stat-card__text").forEach(function (c) { var s = c.children; csv.push([s[0].textContent, s[1].textContent, s[2].textContent]); });
      csv.push(["Revenue", $('[data-rev="total"]').textContent, $('[data-rev="period"]').textContent]);
      [["avg-label", "avg", "avg-sub"], ["best-label", "best", "best-sub"]].forEach(function (k) { csv.push(k.map(function (x) { return $('[data-rev="' + x + '"]').textContent; })); });
      csv.push([], ["Recent transactions", "Amount", "Customer", "Date"]); recent().forEach(function (t) { csv.push([t.id, fmt(t.amt, t.sym), t.cust, M.day(t.day, true)]); });
      csv.push([], ["Outstanding invoices", "Amount due", "Customer", "Due"]); owed().forEach(function (r) { csv.push([r.id, fmt(M.left(r), r.sym), r.cust, M.dueDay(r, true)]); });
      var file = M.REAL ? "money-" + M.TODAY + ".csv" : "money-november.csv"; App.downloadCSV(file, csv); App.toast("Overview exported to " + file);
    }
  });

  /* "Notify me when available" (MN-01b, 09b, 18): the wish is saved, the email needs a mail service */
  function bell() { $$("[data-notify-region]").forEach(function (b) { var v = !!M.cfg("notify"); b.setAttribute("aria-pressed", v ? "true" : "false"); b.textContent = v ? "Saved: we’ll notify you" : "Notify me when available"; }); }
  bell(); M.onChange(bell);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-notify-region]"); if (!b) return;
    var v = !M.cfg("notify");
    M.act(v ? "Saved. The email about " + b.getAttribute("data-notify-region") + " goes out once email is connected." : "Notification turned off", function () { M.set("notify", v || null); });
  });
})();

/* ---- 20-transactions ---------------------------------------------------------------- */
/* Transactions (MN-02), transaction detail + refunds (MN-03, MN-10 / 10b / 10c).
   Row menus: [data-tx-act="receipt|send|remind|retry|link"]. Refunds change the record only; no money moves. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, esc = M.esc, fmt = M.fmt;

  /* ---- Receipts ---- */
  function itemsOf(t) {
    if (M.REAL && t.type === "order") return t.items.map(function (i) { return { name: i.name, sub: i.pack || "", price: M.r2(i.qty * i.price), qty: i.qty, img: i.img && esc(i.img) }; });
    if (t.type === "order") return t.items.map(function (k) { var p = M.PRODUCTS[k]; return { name: p[0], sub: p[1], price: p[2], img: p[3] }; });
    if (t.type === "booking") return [{ name: t.service, sub: "Booking · " + M.day(t.day), price: t.amt }];
    return [{ name: t.inv ? t.sub || "Invoice payment" : "Payment on account", sub: t.inv ? "Invoice " + t.inv : "Recorded by hand", price: t.amt }];
  }
  function receipt(t) {
    var s = M.source(t), totals = [["Total paid", fmt(t.amt, t.sym)]];
    if (M.REAL && t.tax) totals.unshift([t.type === "order" && !t.taxIncl ? "Tax" : "Tax included", fmt(t.tax, t.sym)]);
    if (t.ship) totals.unshift(["Shipping", fmt(t.ship)]);
    if (t.refunded) totals.push(["Refunded", fmt(-t.refunded, t.sym)], ["Kept", fmt(t.amt - t.refunded, t.sym)]);
    return { from: M.STUDIO, title: (t.status === "refunded" ? "Refund receipt " : "Receipt ") + t.id, meta: [["Customer", t.cust + (t.email ? ", " + t.email : "")], ["Date", M.when(t, true)], ["For", s.text + (s.sub && t.type !== "order" ? ", " + s.sub : "")], ["Paid with", UI.methodLong(t)], ["Status", M.TX[t.status][1]]],
      columns: ["Item", "Amount"], rows: itemsOf(t).map(function (i) { return [i.name, fmt(i.price, t.sym)]; }), totals: totals };
  }
  UI.methodLong = function (t) { return M.REAL ? M.methodLabel(t) : t.methodText || { card: (t.brand || "Card") + " ending " + t.last4, bank: "Bank transfer", cash: "Cash, offline", wallet: "Wallet" }[t.method]; };
  function saveReceipt(t) { var n = (t.status === "refunded" ? "Refund-receipt-" : "Receipt-") + t.id + ".pdf"; App.downloadPDF(n, receipt(t)); App.toast(n + " downloaded"); }
  function queueReceipt(t) { M.act("Receipt for " + t.id + " is ready for " + (t.email || t.cust) + ". " + UI.EMAIL, function () { M.put("tx", t.id, { mail: "Receipt" }); }); }
  UI.payLink = function (inv) { return "https://allinax.app/pay/" + inv.toLowerCase(); };
  function noCharge() { App.toast("Nothing was charged. Cards can be retried once a payment provider is connected.", { duration: 4500 }); }
  function remind(t) { M.act("Reminder for " + M.first(t) + " saved. " + UI.EMAIL, function () { M.put("tx", t.id, { mail: "Reminder" }); if (t.inv && M.get("inv", t.inv)) M.put("inv", t.inv, { delivery: "Reminder waiting", reminder: true }); }); }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-tx-act]"), bulk = e.target.closest("[data-tx-bulk-receipts]");
    if (a) {
      var t = UI.rec(a) || (UI.current && UI.current.get()); if (!t) return;
      switch (a.getAttribute("data-tx-act")) {
        case "receipt": saveReceipt(t); break;
        case "send": queueReceipt(t); break;
        case "remind": remind(t); break;
        case "retry": noCharge(); break;
        case "link":
          var url = t.inv ? UI.payLink(t.inv) : UI.payLink(t.id), done = function () { App.toast("Payment link copied. It opens once a payment provider is connected."); };
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, done); else done();
      }
    }
    if (bulk) {
      var rows = UI.picked(bulk); if (!rows.length) return;
      if (rows.length === 1) saveReceipt(rows[0]);
      else { App.downloadPDF("receipts-" + rows.length + ".pdf", rows.map(receipt)); App.toast(rows.length + " receipts saved in one PDF, one per page"); }
      UI.unpick();
    }
  });

  /* ---- Stats ---- */
  function stats() {
    if (M.REAL) return;
    if (!M.dirty("tx")) return stats._on && reset();
    stats._on = true;
    var n = M.delta("tx", function (t) { return t.refunded ? 1 : 0; }), amt = M.delta("tx", function (t) { return t.refunded || 0; });
    UI.stat("refunds", 3 + n); UI.stat("refund-sum", "This month · " + M.whole(186 + amt));
    UI.stat("settled", M.whole(12480 + M.delta("tx", function (t) { return t.status === "paid" || t.status === "partial" ? t.amt - (t.refunded || 0) : 0; })));
  }
  function reset() { stats._on = false; UI.stat("refunds", "3"); UI.stat("refund-sum", "This month · $186"); UI.stat("settled", "$12,480"); }
  stats(); M.onChange(stats);

  /* ================================================================== Detail */
  /* A paid invoice whose payment is not in the ledger yet (?inv=): its payment, saved once it changes */
  function forInvoice(id) {
    var r = M.get("inv", id), t = M.txFor(id); if (t || !r || M.REAL) return t;
    var card = r.delivery === "Payment link";
    return { id: "PAY-" + id.replace(/\D/g, ""), type: "invoice", inv: id, sub: r.lines[0] ? r.lines[0].d : "", cust: r.cust, email: r.email, day: r.paidOn || r.issued, time: "10:00", status: r.paid ? "paid" : "pending", method: card ? "wallet" : "bank", methodText: card ? "Payment link" : "Bank transfer", amt: r.paid || r.total, refunded: 0, sym: r.sym, po: "", period: "" };
  }
  var PAYOUT = { scheduled: ["attention", "Payout scheduled"], requested: ["attention", "Payout requested"], transit: ["info", "Payout in transit"], paid: ["success", "Paid out"], failed: ["danger", "Payout failed"] };
  var LONG = { partial: "Partially refunded", requested: "Refund requested" };
  function stBadge(t) { var s = M.TX[t.status]; return '<span class="badge badge--' + s[0] + '" data-pay-status>' + (LONG[t.status] || s[1]) + "</span>"; }
  function view(t) {
    var s = M.source(t), items = itemsOf(t), sub = items.reduce(function (x, i) { return x + i.price; }, 0), po = t.po && M.get("po", t.po), fee = M.fee(t), paid = t.status !== "pending" && t.status !== "failed", net = M.r2(t.amt - fee - (t.refunded || 0)), p = M.people[t.cust] || [], src = s.text + (t.type === "order" ? " · " : ", ") + s.sub;
    var srcLink = s.href ? '<a class="tx-ref" href="' + s.href + '">' + esc(s.text) + "</a>" : esc(s.text);
    var steps = "", next = t.status === "pending" ? "Next: payment" : t.status === "failed" ? "Next: retry" : t.status === "requested" ? "Next: refund" : po && po.status !== "paid" ? "Next: payout" : "";
    var dark = function (act, text) { return '<button class="btn btn--dark btn--md" type="button" ' + act + ">" + text + "</button>"; };
    if (t.offline) steps += UI.step("done", "Payment recorded", M.when(t) + " · " + esc(UI.methodLong(t))) + UI.step("done", "In your ledger", fmt(t.amt, t.sym) + " · recorded by hand, so there is no payout") + (M.REAL && t.status === "requested" ? UI.step("next", "Refund to give back", t.request ? fmt(t.request.amt) + " · " + esc(t.request.reason) : "Waiting for your decision", dark('data-dialog-open="refund-dialog"', "Record refund")) : "");
    else if (t.status === "pending") steps += UI.step("done", "Payment started", M.when(t) + " · " + esc(UI.methodLong(t))) + UI.step("next", "Waiting for the payment", "Bank transfers take 1 – 3 days", dark('data-tx-act="remind"', "Send reminder")) + UI.step("goal", "Payment captured", fmt(t.amt, t.sym));
    else if (t.status === "failed") steps += UI.step("done", "Payment attempted", M.when(t) + " · " + esc(UI.methodLong(t))) + UI.step("next", "Payment failed", "The card was declined, nothing was collected", dark('data-tx-act="retry"', "Retry payment")) + UI.step("goal", "Payment captured", fmt(t.amt, t.sym));
    else {
      steps += UI.step("done", "Payment authorised", M.when(t) + " · " + esc(UI.methodLong(t))) + UI.step("done", "Payment captured", fmt(t.amt, t.sym) + " · fee " + fmt(fee) + " · net " + fmt(t.amt - fee, t.sym));
      if (t.status === "requested") steps += UI.step("next", "Refund requested", t.request ? fmt(t.request.amt) + " · " + esc(t.request.reason) : "Waiting for your decision", dark('data-dialog-open="refund-dialog"', "Refund"));
      if (po) {
        var st = po.status, day = M.day(M.poDay(po)), wait = st === "scheduled" || st === "requested";
        steps += UI.step(wait ? "next" : "done", "Payout scheduled", po.id + " · " + day, wait ? '<a class="btn btn--dark btn--md" href="mn-09-payouts.html?id=' + po.id + '">View payout</a>' : "") +
          UI.step(st === "paid" || st === "transit" ? "done" : "due", st === "failed" ? "Payout failed" : "Payout sent", st === "failed" ? "Your bank returned it" : "Funds leave your balance", st === "paid" ? "" : '<button class="btn btn--ghost btn--md btn--icon-left" type="button" data-payout-settings><span class="icon i-plus" aria-hidden="true"></span>Payout settings</button>') +
          UI.step(st === "paid" ? "done" : "goal", "Arrives in bank", (st === "paid" ? "Arrived " : "Estimated ") + day);
      }
    }
    (t.refunds || []).forEach(function (r) { steps += UI.step("done", "Refund recorded", fmt(r.amt, t.sym) + " · " + esc(r.reason) + " · " + (M.REAL ? M.day(r.day) : r.by || "by Maya Chen") + (r.restock ? " · " + r.restock + " to put back in stock" : "") + (M.REAL ? "" : ". No money moved yet")); });
    if (!t.refunds && t.status === "refunded") steps += UI.step("done", "Refunded", fmt(t.refunded) + " back to the customer");
    if (t.mail) steps += UI.step("due", t.mail + " waiting to send", "To " + esc(t.email || t.cust) + " · needs email to be connected");
    var tax = M.REAL ? (t.ship ? UI.line("Shipping", fmt(t.ship)) : "") + UI.line(t.tax && (t.type !== "order" || t.taxIncl) ? "Tax included" : "Tax", fmt(t.tax || 0, t.sym)) : t.type === "order" ? UI.line("Shipping · Standard", fmt(t.ship || 0)) + UI.line("Tax · 8.5% (included)", fmt(t.amt - t.amt / 1.085)) : UI.line("Tax · 0%", "$0.00");
    if (M.REAL && t.addr && t.addr.filter(Boolean).length) p = ["", "", "", t.addr.filter(Boolean)];
    return '<div class="col"><section class="card card--p24 gap-9" aria-label="Transaction ' + esc(t.id) + '"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">' + esc(t.id) + '</h2><p class="card-head__sub">' + M.when(t, true) + " · " + srcLink + " · " + esc(s.channel) + '</p></div><div class="row gap-5">' + stBadge(t) + (paid && po ? M.badge(PAYOUT[po.status]) : t.offline ? M.badge(["neutral", "Recorded by hand"]) : "") + "</div></div>" +
      items.map(function (i, n) {
        var pic = i.img ? '<img class="thumb thumb--52" src="' + i.img + '" alt="">' : '<span class="thumb-tile thumb-tile--' + (n % 2 ? "orange" : "yellow") + '"><span class="icon i-package-20 icon--20 icon--flip-y" aria-hidden="true"></span></span>';
        return '<div class="order-item order-item--plain">' + pic + '<div class="order-item__text"><span class="t-body-m-medium">' + esc(i.name) + '</span><span class="t-body-s c-muted">' + esc(i.sub) + '</span></div><span class="order-item__qty">× ' + (i.qty || 1) + '</span><span class="order-item__price">' + fmt(i.price, t.sym) + '</span></div><div class="divider divider--inset"></div>';
      }).join("") + '<div class="stack gap-5">' + UI.line("Subtotal", fmt(sub, t.sym)) + tax + UI.line(paid ? "Total paid" : t.status === "failed" ? "Not collected" : "Total due", fmt(t.amt, t.sym), "line--total line--center", "t-num-l") + "</div></section>" +
      '<section class="card card--p24 gap-9" aria-label="Payment timeline"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Payment timeline</h2><p class="card-head__sub">' + (M.REAL ? "Every step of this payment." : "Every step from checkout to payout.") + '</p></div>' + (next ? '<span class="badge badge--attention">' + next + "</span>" : "") + '</div><div class="fulfil fulfil--timeline">' + steps + "</div></section></div>" +
      '<div class="col">' + UI.customer(t, t.id === "TX-5412" ? "Returning · 3 orders" : UI.returning("tx", t, "payment")) +
      '<section class="card card--p24 gap-9" aria-label="Billing address"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Billing address</h2></div></div>' + (p[3] ? '<address class="address address--20"><span>' + esc(t.cust) + "</span>" + p[3].map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + "</address>" : '<p class="t-body-m c-muted">No address saved</p>') + '<div class="divider"></div><div class="line"><span>Source</span>' + (s.href ? '<a class="t-medium tx-ref" href="' + s.href + '">' + esc(src) + "</a>" : '<span class="t-medium">' + esc(s.text) + "</span>") + "</div>" + UI.line("Channel", s.channel) + "</section>" +
      '<section class="card card--p24 gap-9" aria-label="Payment"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Payment</h2></div>' + stBadge(t) + "</div>" + UI.line("Method", esc(UI.methodLong(t))) + UI.line("Processing fee", fmt(paid ? fee : 0)) + (t.refunded ? UI.line("Refunded", fmt(-t.refunded, t.sym)) : "") + UI.line(M.REAL ? "You keep" : "Net to balance", fmt(paid ? net : 0, t.sym), "line--ink") + "</section>" + UI.note(t, "tx-note") + "</div>";
  }

  if (!$("[data-tx-page]")) return;
  var D = UI.current = UI.detail({ kind: "tx", fallback: "TX-5412", back: "mn-02-transactions.html", view: view,
    find: function (d) { var inv = UI.params.get("inv"); if (inv) { var t = forInvoice(inv); d.id = t ? t.id : inv; return t; } return M.get("tx", d.id); },
    after: function (t) {
      var left = M.r2(t.amt - (t.refunded || 0)), can = t.status === "paid" || t.status === "partial" || t.status === "requested", n = t.type === "order" ? M.REAL ? t.items.reduce(function (x, i) { return x + i.qty; }, 0) : t.items.length : 0;
      $$("[data-tx-refund-open]").forEach(function (b) { b.disabled = !can; b.textContent = t.status === "refunded" ? "Refunded" : "Refund"; });
      $$("[data-tx-paid-only]").forEach(function (b) { b.disabled = t.status === "pending" || t.status === "failed"; });
      $$("[data-tx-id]").forEach(function (el) { el.textContent = t.id; }); $$("[data-tx-first]").forEach(function (el) { el.textContent = M.first(t); });
      $$("[data-tx-amount]").forEach(function (i) { i.setAttribute("data-max", left.toFixed(2)); i.value = fmt(left) + (!t.refunded && i.hasAttribute("data-full-label") ? " (full " + (t.type === "order" ? "order" : "amount") + ")" : ""); });
      $$("[data-tx-amount-label]").forEach(function (l) { l.textContent = "Refund " + fmt(left); });
      $$("[data-tx-restock-row]").forEach(function (l) { l.hidden = !n || t.ful === "Not shipped"; var s = $("[data-tx-units]", l); if (s) s.textContent = UI.plural(n, "unit"); });
    } });

  document.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches("[data-tx-amount]")) return;
    App.fieldError(e.target, "");
    var lab = $("[data-tx-amount-label]", e.target.closest("dialog")), n = App.money(e.target.value);
    if (lab) lab.textContent = "Refund " + fmt(isNaN(n) || n < 0 ? 0 : n);
  });
  function valid(inp) {
    var max = parseFloat(inp.getAttribute("data-max")), amt = App.money(inp.value);
    if (isNaN(amt) || amt <= 0) { App.fieldError(inp, "Enter an amount, like $20.00."); inp.focus(); return NaN; }
    if (amt > max + 0.001) { App.fieldError(inp, "You can refund up to " + fmt(max) + "."); inp.focus(); return NaN; }
    return M.r2(amt);
  }
  document.addEventListener("click", function (e) {
    /* Owner (MN-10) and AllinaX support (MN-10c) refunds */
    var c = e.target.closest("[data-tx-refund-confirm]");
    if (!D.get()) return;
    if (c) {
      var d = c.closest("dialog"), t = D.get(), amt = valid($("[data-tx-amount]", d)); if (isNaN(amt)) return;
      var restock = $("[data-tx-restock]", d), admin = d.getAttribute("data-tx-refund") === "admin", notify = $("[data-tx-notify]", d), done = M.r2((t.refunded || 0) + amt), full = done > t.amt - 0.005;
      var entry = { amt: amt, reason: $("select", d).value, day: M.TODAY, by: admin ? "by AllinaX support" : "by Maya Chen", restock: restock && restock.checked && t.type === "order" ? UI.plural(t.items.length, "unit") : "" };
      App.closeDialog(d);
      if (M.REAL) return UI.refund(t, amt, entry.reason, !!(restock && restock.checked));
      M.act("Refund of " + fmt(amt) + " recorded. " + UI.NOMONEY, function () {
        var patch = {}; for (var k in t) patch[k] = t[k];
        patch.refunded = done; patch.status = full ? "refunded" : "partial"; patch.refunds = (t.refunds || []).concat(entry); if (notify && notify.checked) patch.mail = "Refund confirmation";
        M.put("tx", t.id, patch);
        var inv = t.inv && M.get("inv", t.inv);
        if (inv && full && inv.cust === t.cust && inv.status === "paid") M.put("inv", inv.id, { status: "refunded", refundedOn: M.TODAY, refunded: done });
      }, { duration: 6500 });
    }
    /* Customer refund request (MN-10b): validate, save on the transaction, then show the sent step */
    var s = e.target.closest("[data-tx-request-send]");
    if (s) {
      var dlg = s.closest("dialog"), tr = D.get(), a = valid($("[data-tx-amount]", dlg)); if (isNaN(a)) return;
      var reason = $("[data-tx-reason]", dlg).value;
      M.act("", function () { M.put("tx", tr.id, { status: "requested", request: { amt: a, reason: reason, back: $("[data-tx-return]", dlg).checked } }); });
      $("[data-tx-sent-amount]", dlg).textContent = fmt(a); $("[data-tx-sent-reason]", dlg).textContent = reason;
      $("[data-tx-sent-text]", dlg).textContent = "Maya Chen’s business can now review it. Email updates start once email is connected.";
      $('[data-tx-step="form"]', dlg).hidden = true; $('[data-tx-step="sent"]', dlg).hidden = false;
      $('[data-tx-step="sent"] [data-dialog-close]', dlg).focus();
    }
  });
  /* Re-opening the request dialog starts at the form again */
  document.addEventListener("close", function (e) {
    var d = e.target; if (!d.matches || !d.matches("[data-tx-request]")) return;
    var f = $('[data-tx-step="form"]', d), sent = $('[data-tx-step="sent"]', d);
    if (!sent.hidden) setTimeout(function () { f.hidden = false; sent.hidden = true; }, 200);
  }, true);
})();

/* ---- 30-invoices ---------------------------------------------------------------- */
/* Invoices (MN-04 list, MN-06 / 07 detail + send dialog, MN-18 record dialog, MN-06b demo pay page).
   Rows and the detail read Money records, so one change shows on every Money page. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, esc = M.esc, fmt = M.fmt;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---- Shared record actions ---- */
  UI.newDraft = function (from, extra) {
    var id = M.next("inv"), o = { cust: from.cust, email: from.email, issued: M.TODAY, terms: 14, due: M.add(M.TODAY, 14), status: "draft", lines: from.lines, total: from.total, paid: 0, delivery: "Not sent", views: 0, tax: from.tax || 0, discount: from.discount || 0, discountType: from.discountType || "amount", sym: from.sym || "" };
    if (M.REAL) { o.cu = from.cu || ""; o.message = from.message || ""; o.online = false; o.late = false; }
    for (var k in extra) o[k] = extra[k];
    M.put("inv", id, o); return id;
  };
  UI.remindInvoice = function (r, done) {
    M.act("Reminder for " + r.id + " saved. " + UI.EMAIL, function () { M.put("inv", r.id, { delivery: "Reminder waiting", reminder: true }); }, { onUndo: done });
  };
  /* A payment made outside the app: adds it to the ledger and updates the invoice */
  UI.pay = function (r, amt, how, day, close) {
    var paid = M.r2((r ? r.paid || 0 : 0) + amt), full = r && paid > r.total - 0.005;
    var time = new Date().toTimeString().slice(0, 5);
    M.put("tx", M.next("tx"), { cu: how.cu || r && r.cu || "", tax: r && r.total ? M.r2(amt * M.sums(r).tax / r.total) : 0, type: "invoice", inv: r && r.id || "", sub: r && r.lines[0] ? r.lines[0].d.replace(/ — .*/, "") : "", cust: how.cust || r.cust, email: how.email || r && r.email || "", day: day, time: time, status: "paid", method: { Cash: "cash", bKash: "wallet", "Mobile wallet": "wallet", Card: "card", Cheque: M.REAL ? "other" : "bank", Offline: M.REAL ? "other" : "bank" }[how.method] || "bank", methodText: how.method, offline: true, last4: "", amt: amt, refunded: 0, sym: r && r.sym || "", po: "", period: "", mail: how.mail ? "Receipt" : "" });
    if (!r) return;
    if (M.REAL && !(full && !close)) { M.put("inv", r.id, { paidBy: how.method, status: "partial" }); return M.settle(r.id); }
    M.put("inv", r.id, { paid: paid, status: full && close ? "paid" : "partial", paidOn: full && close ? day : "", paidBy: how.method, paidDay: day });
    /* the payment that was still pending for this invoice is replaced by the recorded one */
    if (full) M.list("tx").forEach(function (t) { if (t.inv === r.id && t.status === "pending") M.del("tx", t.id); });
  };

  function target(e) { return UI.rec(e) || (UI.current && $("[data-invoice-page]") ? UI.current.get() : null); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-invoice-duplicate], [data-invoice-remind], [data-inv-receipt], [data-inv-pdf], [data-inv-bulk]"); if (!t) return;
    if (t.hasAttribute("data-inv-bulk")) return bulk(t);
    var r = target(t); if (!r) return;
    if (t.hasAttribute("data-invoice-remind")) UI.remindInvoice(r);
    else if (t.hasAttribute("data-inv-pdf")) UI.saveDoc(r);
    else if (t.hasAttribute("data-inv-receipt")) M.act("Receipt for " + r.id + " is ready for " + (r.email || r.cust) + ". " + UI.EMAIL, function () { M.put("inv", r.id, { delivery: "Receipt waiting" }); });
    else M.act(function (id) { return r.id + " duplicated as draft " + id; }, function () { return UI.newDraft(r); });
  });
  function bulk(b) {
    var rows = UI.picked(b), act = b.getAttribute("data-inv-bulk"), open = rows.filter(M.open), skipped = rows.length - open.length, tail = skipped ? " " + skipped + " skipped (not open)." : "";
    if (!rows.length) return;
    UI.unpick();
    if (act === "pdf") {
      if (rows.length === 1) return UI.saveDoc(rows[0]);
      App.downloadPDF("invoices-" + rows.length + ".pdf", rows.map(function (r) { return UI.docPDF(r); }));
      return App.toast(rows.length + " invoices saved in one PDF, one per page");
    }
    if (!open.length) return App.toast("None of these invoices is waiting for a payment");
    if (act === "remind") M.act(UI.plural(open.length, "reminder") + " saved." + tail + " " + UI.EMAIL, function () { open.forEach(function (r) { M.put("inv", r.id, { delivery: "Reminder waiting", reminder: true }); }); });
    else M.act(UI.plural(open.length, "invoice") + " marked as paid and added to your ledger." + tail, function () { open.forEach(function (r) { UI.pay(r, M.left(r), { method: "Offline" }, M.TODAY, true); }); });
  }

  /* ---- Send dialog (MN-07) ---- */
  document.addEventListener("app:rowdialog", function (e) {
    var d = e.target; if (!d.matches("[data-send-dialog]")) return;
    var r = M.get("inv", e.detail.row.getAttribute("data-id")); if (r) fillSend(d, r);
  }, true); // app:rowdialog does not bubble
  function fillSend(d, r) {
    d._id = r.id;
    $$('[data-fill="invoice"]', d).forEach(function (el) { el.textContent = r.id; });
    $$('[data-fill="first"]', d).forEach(function (el) { el.textContent = M.first(r); });
    $('[data-fill="subject"]', d).textContent = "Invoice " + r.id + " from " + UI.FROM + " · " + fmt(M.left(r), r.sym) + (r.status === "draft" ? "" : " due " + M.short(r.due));
    var to = $("[data-send-to]", d); to.value = r.email; App.fieldError(to, "");
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-send-confirm]"); if (!btn) return;
    var d = btn.closest("dialog"), to = $("[data-send-to]", d), email = to.value.trim(), row = d.getAttribute("data-default-row");
    if (!(M.REAL && !email) && (!email || !EMAIL.test(email))) { App.fieldError(to, email ? "Enter a valid email, like name@example.com" : "Enter the customer's email address"); to.focus(); return; }
    var r = d._id ? M.get("inv", d._id) : row ? M.get("inv", $(row).getAttribute("data-id")) : UI.current && UI.current.get(); if (!r) return;
    var fresh = r.status === "draft" || r.status === "scheduled", p = { email: email, delivery: "Email waiting", remind: $("[data-send-reminders]", d).checked, subject: $("[data-send-subject]", d).value };
    if (fresh) { p.status = "issued"; p.issued = M.TODAY; p.due = M.add(M.TODAY, r.terms); p.dueText = ""; }
    App.closeDialog(d);
    M.act(r.id + (fresh ? " issued" : " is ready") + (email ? " for " + email : "") + ". " + UI.EMAIL, function () { M.put("inv", r.id, p); });
  });
  document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches("[data-send-to], [data-record-amount]")) App.fieldError(e.target, ""); });

  /* ---- Record offline payment (MN-18). "Apply to" lists every open invoice ---- */
  var rec = $("[data-record-dialog]");
  function pick(sel, ok) { return $$("option", sel).filter(ok)[0]; }
  function syncRecord() {
    if (!rec) return;
    var apply = $("[data-record-apply]", rec), cust = $("[data-record-customer]", rec), was = apply.value, open = M.list("inv").filter(M.open), none = pick(apply, function (o) { return !o.value; });
    $$("option", apply).forEach(function (o) { if (o.value && !open.some(function (r) { return r.id === o.value; })) o.remove(); });
    open.forEach(function (r) {
      var o = pick(apply, function (x) { return x.value === r.id; });
      if (!o) { o = new Option("", r.id); apply.insertBefore(o, none); }
      o.setAttribute("data-balance", M.left(r)); o.textContent = r.id + " · " + fmt(M.left(r), r.sym);
      if (!pick(cust, function (x) { return x.value === r.cust; }) && r.cust) cust.add(new Option(r.cust, r.cust));
    });
    var cur = UI.current && $("[data-invoice-page]") ? UI.current.get() : null;
    choose(cur && M.open(cur) ? cur.id : M.get("inv", was) && M.open(M.get("inv", was)) ? was : (open[0] || {}).id || "");
  }
  function choose(id) {
    var r = id && M.get("inv", id), amt = $("[data-record-amount]", rec), cust = $("[data-record-customer]", rec);
    $("[data-record-apply]", rec).value = id;
    if (r) { amt.value = fmt(M.left(r), r.sym); App.fieldError(amt, ""); if (r.cust) cust.value = r.cust; } else if (M.REAL) amt.value = "";
    if (M.REAL) $("[data-record-mark]", rec).closest(".toggle-row").hidden = !r;
    $$("[data-record-inv]", rec).forEach(function (el) { el.textContent = id || "the invoice"; });
    $$("[data-record-first]", rec).forEach(function (el) { el.textContent = cust.value.split(" ")[0]; });
  }
  if (rec) {
    var dates = $("[data-record-date]", rec);
    if (M.REAL) UI.recordForm(rec); else
    ["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02"].forEach(function (d, i) { dates.insertBefore(new Option(M.day(d, true)), dates.options[1 + i]); });
    rec.addEventListener("change", function (e) {
      if (e.target.matches("[data-record-customer]")) { var f = M.list("inv").filter(function (r) { return M.open(r) && r.cust === e.target.value; })[0], who = e.target.value; choose(f ? f.id : ""); e.target.value = who; }
      if (e.target.matches("[data-record-apply]")) choose(e.target.value);
      if (e.target.matches("[data-record-method], [data-record-date]")) App.fieldError(e.target, "");
    });
    rec.addEventListener("click", function (e) {
      if (!e.target.closest("[data-record-confirm]")) return;
      var ae = $("[data-record-amount]", rec), method = $("[data-record-method]", rec), date = $("[data-record-date]", rec), id = $("[data-record-apply]", rec).value, r = id && M.get("inv", id);
      var amt = App.money(ae.value.replace(/[€£]/g, "")), left = r ? M.left(r) : Infinity, msg = isNaN(amt) || amt <= 0 ? "Enter an amount above $0.00" : amt > left + 0.001 ? "That's more than the " + fmt(left, r.sym) + " left on " + id : "";
      App.fieldError(ae, msg); App.fieldError(method, method.value ? "" : "Choose how you were paid"); App.fieldError(date, date.value ? "" : "Pick the payment date");
      if (M.REAL && date.value > M.TODAY) { App.fieldError(date, "Pick today or an earlier day"); date.focus(); return; }
      if (msg || !method.value || !date.value) { (msg ? ae : !method.value ? method : date).focus(); return; }
      amt = M.r2(amt);
      var who = $("[data-record-customer]", rec).value, mail = $("[data-record-email]", rec).checked, mark = $("[data-record-mark]", rec).checked;
      App.closeDialog(rec);
      M.act(fmt(amt, r && r.sym) + " recorded" + (r ? " on " + id : " for " + who) + "." + (mail ? " The receipt goes out once email is connected." : ""), function () { UI.pay(r, amt, { method: method.value, cust: who, cu: M.people[who] && M.people[who].c ? M.people[who].c.id : "", email: r && r.cust === who ? r.email : M.email(who), mail: mail }, M.parseDay(date.value), mark); });
    });
  }

  /* ---- Stats ---- */
  function stats() {
    if (M.REAL) return;
    function open(r) { return M.open(r) ? 1 : 0; } function late(r) { return r.status === "overdue" ? 1 : 0; }
    if (!M.dirty("inv") && !stats.on) return; stats.on = true;
    var out = Math.max(0, 3940 + M.delta("inv", function (r) { return open(r) * M.left(r); })), n = Math.max(0, 4 + M.delta("inv", open));
    UI.stat("billed", M.whole(13360 + M.delta("inv", function (r) { return r.status === "draft" ? 0 : r.total; }))); UI.stat("billed-n", UI.plural(38 + M.delta("inv", function () { return 1; }), "invoice"));
    UI.stat("outstanding", M.whole(out)); UI.stat("outstanding-n", n + " unpaid invoice" + (n === 1 ? "" : "s")); UI.stat("outstanding-line", n + " unpaid · " + M.whole(out));
    UI.stat("overdue", 1 + M.delta("inv", late)); UI.stat("overdue-sub", "of " + (n + 1) + " open · " + M.whole(1250 + M.delta("inv", function (r) { return late(r) * M.left(r); })));
  }
  stats(); M.onChange(stats);

  /* ================================================================== Detail */
  function view(r) {
    var st = M.INV[r.status], s = M.sums(r), left = M.left(r), open = M.open(r), draft = r.status === "draft" || r.status === "scheduled", done = r.status === "paid" || r.status === "refunded", first = esc(M.first(r)), due = M.dueDay(r), slug = "allinax.app/pay/" + r.id.toLowerCase();
    var waiting = / waiting$/.test(r.delivery), next = draft ? "Next: send" : r.status === "partial" ? (left ? "Next: " + fmt(left, r.sym) + " left" : "Next: mark as paid") : open ? "Next: payment" : done ? "Paid in full" : "";
    if (r.status === "refunded") next = "Refunded";
    var steps = UI.step("done", "Invoice created", M.day(r.issued) + " · " + UI.by() + (r.from ? " · from " + esc(r.from) : ""));
    if (r.status === "cancelled") steps += UI.step("done", "Cancelled", M.day(r.cancelledOn) + " · nothing to pay");
    else {
      steps += draft ? UI.step("next", "Send to customer", r.status === "scheduled" ? "Planned for " + M.day(r.goesOut) : "Not sent yet", '<button class="btn btn--dark btn--md" type="button" data-dialog-open="send-dialog">Send invoice</button>')
        : UI.step(waiting && !r.views ? "due" : "done", waiting && !r.views ? "Ready to send" : M.REAL ? "Issued" : "Sent to customer", (M.REAL && !(waiting && r.email) ? "Shared by you" : "Email to " + esc(r.email)) + (waiting && !r.views ? " · goes out once email is connected" : " · " + M.day(r.issued)));
      if (!M.REAL) steps += UI.step(r.views || done ? (open ? "next" : "done") : "due", "Viewed by customer", r.views ? "Opened " + r.views + "×" : done ? "Paid without opening the email" : "Not opened yet", open && r.views ? '<button class="btn btn--dark btn--md" type="button" data-invoice-remind>Send reminder</button>' : "");
      if (r.reminder) steps += UI.step("due", "Reminder waiting to send", "Goes out once email is connected");
      steps += UI.step(r.paid ? "done" : "due", "Payment received", r.paid ? (r.paidBy ? esc(r.paidBy) + " · " : "") + fmt(r.paid, r.sym) + (r.paidDay || r.paidOn ? " · " + M.day(r.paidDay || r.paidOn) : "") : "Waiting for " + first + " to pay", open && left ? '<button class="btn btn--ghost btn--md btn--icon-left" type="button" data-step-action data-dialog-open="record-dialog"><span class="icon i-plus" aria-hidden="true"></span>Record payment</button>' : "");
      steps += UI.step(done ? "done" : "goal", "Paid in full", done ? "Closed " + M.day(r.paidOn || r.refundedOn || r.issued) : draft ? "After it is sent" : "Due " + due, r.status === "partial" && !left ? '<button class="btn btn--dark btn--md" type="button" data-inv-close>Mark as paid</button>' : "");
      if (r.status === "refunded") steps += UI.step("done", "Refunded", fmt(r.refunded || r.total, r.sym) + " · " + M.day(r.refundedOn));
    }
    return '<div class="col"><section class="card card--p24 gap-9" aria-label="Invoice ' + esc(r.id) + '"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">' + esc(r.id) + '</h2><p class="card-head__sub">' + (draft ? "Created " : "Issued ") + M.day(r.issued, true) + (draft ? " · Not sent yet" : " · Due " + M.dueDay(r, true)) + " · " + (r.termsText || (r.terms ? "Net " + r.terms : "Due on receipt")) + '</p></div><div class="row gap-5">' + M.badge(st) + M.badge(["info", r.views && !waiting ? "Viewed " + r.views + "×" : r.delivery]) + "</div></div>" +
      r.lines.map(function (l, n) { return '<div class="order-item order-item--plain"><span class="thumb-tile thumb-tile--' + (n % 2 ? "orange" : "yellow") + '"><span class="icon i-package-20 icon--20 icon--flip-y" aria-hidden="true"></span></span><div class="order-item__text"><span class="t-body-m-medium">' + esc(l.d) + "</span>" + (l.sub ? '<span class="t-body-s c-muted">' + esc(l.sub) + "</span>" : "") + '</div><span class="order-item__qty">× ' + l.qty + '</span><span class="order-item__price">' + fmt(l.qty * l.rate, r.sym) + '</span></div><div class="divider divider--inset"></div>'; }).join("") +
      '<div class="doc-totals doc-totals--muted">' + UI.line("Subtotal", fmt(s.sub, r.sym)) + UI.line("Discount", fmt(-s.discount, r.sym).replace("−$0.00", "$0.00")) + UI.line("Tax · " + s.rate + "%", fmt(s.tax, r.sym)) + (r.paid && !done ? UI.line("Paid so far", fmt(-r.paid, r.sym)) : "") + UI.line(done ? "Total paid" : "Amount due", fmt(done ? r.total : r.status === "cancelled" ? 0 : left, r.sym), "line--total line--center", "t-num-l") + "</div></section>" +
      '<section class="card card--p24 gap-9" aria-label="Activity"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Activity</h2><p class="card-head__sub">Everything that has happened to this invoice.</p></div>' + (next ? M.badge([done ? "success" : "attention", next]) : "") + '</div><div class="fulfil">' + steps + "</div></section></div>" +
      '<div class="col">' + UI.customer(r, UI.returning("inv", r, "invoice")) +
      (M.REAL ? UI.offline("Online payment", "Not connected yet", "Ask your customer to pay you directly, then record the payment here.") : '<section class="card card--p24 gap-9" aria-label="Payment link"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Payment link</h2></div></div><div class="text-lines"><button class="text-lines__copy" type="button" data-copy="https://' + esc(slug) + '" data-tooltip="Copy payment link">' + esc(slug) + "</button><span>" + (r.online === false ? "Online payments are off for this invoice" : "Card and bank transfer accepted") + "</span><span>" + (open ? "Active until " + due : draft ? "Opens when the invoice is sent" : "Closed") + '</span><span>Closes automatically once paid</span></div><div class="divider"></div>' + UI.line("Late fee", r.late === false ? "Off" : "1.5% per month after due date") + UI.line("Reminders", r.remind === false ? "Off" : "Auto · 3 days before due") + "</section>") +
      '<section class="card card--p24 gap-9" aria-label="Payment"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Payment</h2></div>' + M.badge(done ? st : r.status === "partial" ? ["attention", left ? "Partly paid" : "Payment recorded"] : r.status === "cancelled" ? st : ["attention", "Unpaid"]) + "</div>" + UI.line("Amount due", fmt(done || r.status === "cancelled" ? 0 : left, r.sym)) + UI.line("Paid so far", fmt(r.paid || 0, r.sym)) + UI.line("Due on", draft ? "Set when it is sent" : M.dueDay(r, true), "line--ink") + "</section>" + UI.note(r, "inv-note") + "</div>";
  }
  if ($("[data-invoice-page]")) {
    UI.current = UI.detail({ kind: "inv", fallback: "INV-2041", back: "mn-04-invoices.html", view: view, after: function (r) {
      var open = M.open(r), draft = r.status === "draft" || r.status === "scheduled";
      $$("[data-unpaid-only]").forEach(function (b) { b.hidden = !open; });
      $$("[data-paid-only]").forEach(function (b) { b.hidden = r.status !== "paid"; b.href = "mn-10-refund.html?inv=" + encodeURIComponent(r.id); });
      $$("[data-draft-only]").forEach(function (b) { b.hidden = !draft; b.href = "mn-05-invoice.html?id=" + encodeURIComponent(r.id); });
      $$("[data-inv-send]").forEach(function (b) { b.hidden = !open && !draft; b.lastChild.textContent = draft ? "Send invoice" : "Send reminder"; });
      fillSend($("[data-send-dialog]"), r);
    } });
    document.addEventListener("click", function (e) { if (e.target.closest("[data-inv-close]")) { var r = UI.current.get(); M.act(r.id + " marked as paid", function () { M.put("inv", r.id, { status: "paid", paidOn: r.paidDay || M.TODAY }); }); } });
  }
  syncRecord(); M.onChange(syncRecord);

  /* ================================================================== Customer pay page (MN-06b): a demo. No card fields, nothing is charged or stored. */
  var page = $("[data-pay-page]"); if (!page) return;
  if (M.REAL && !UI.payPreview(page)) return;
  var linkId = UI.params.get("link"), L = linkId && M.get("link", linkId), inv = M.get("inv", UI.params.get("id") || (L && /^INV/.test(L.ref) ? L.ref : "") || "INV-2041");
  function put(k, v) { $$('[data-pay="' + k + '"]', page).forEach(function (el) { el.textContent = v; }); }
  function plain(name, rows, amount) {
    $(".pay-lines", page).innerHTML = rows.map(function (l) { return '<div class="pay-lines__line"><div class="stack gap-1"><span class="t-body-m-medium">' + esc(l[0]) + "</span>" + (l[1] ? '<span class="t-body-s c-muted">' + esc(l[1]) + "</span>" : "") + '</div><span class="t-body-m-medium">' + amount(l[2]) + "</span></div>"; }).join("");
    put("title", name);
  }
  if (L && !/^INV/.test(L.ref)) {
    plain(L.name, [[L.name, L.usage, L.amt]], function (n) { return L.any ? "Any amount" : fmt(n); });
    var a = L.any ? "Any amount" : fmt(L.amt), off = L.status !== "active";
    put("amount", a); put("subtotal", a); put("tax", "$0.00"); put("cust", L.cust || "Anyone with the link"); put("issued", M.day(L.day, true)); put("due", "Any time"); put("button", off ? "This link is " + L.status : L.any ? "Choose an amount and pay" : "Pay " + a);
    UI.setBadge($("[data-pay-badge]"), M.LINK[L.status][0], M.LINK[L.status][1]); $("[data-pay-now]").disabled = off;
  } else if (inv && (linkId || UI.params.has("id") || M.changed("inv", inv.id))) {
    var s = M.sums(inv), left = M.left(inv), shut = !M.open(inv) || !left;
    plain("Invoice " + inv.id, inv.lines.map(function (l) { return [l.d + (l.qty === 1 ? "" : " × " + l.qty), l.sub, l.qty * l.rate]; }), function (n) { return fmt(n, inv.sym); });
    put("amount", fmt(shut ? inv.total : left, inv.sym)); put("subtotal", fmt(s.sub - s.discount, inv.sym)); put("tax", fmt(s.tax, inv.sym)); put("taxlabel", "Tax · " + s.rate + "%"); put("cust", inv.cust); put("issued", M.day(inv.issued, true)); put("due", M.dueDay(inv, true)); put("button", shut ? (inv.status === "paid" ? "Already paid" : "Not open for payment") : "Pay " + fmt(left, inv.sym));
    UI.setBadge($("[data-pay-badge]"), M.open(inv) && inv.status !== "overdue" ? "attention" : M.INV[inv.status][0], M.open(inv) && inv.status !== "overdue" ? "Due " + M.dueDay(inv) : M.INV[inv.status][1]);
    $("[data-pay-now]").disabled = shut; if (shut) $("[data-pay-label]").textContent = "Invoice total";
  }
  page.addEventListener("click", function (e) {
    if (e.target.closest("[data-pay-now]")) {
      put("button", "Demo · nothing was charged"); UI.setBadge($("[data-pay-badge]"), "info", "Demo page");
      App.toast("This is a demo. No card was charged and nothing was recorded. Paying starts once a payment provider is connected.", { duration: 6000 });
    } else if (e.target.closest("[data-pay-pdf]")) {
      if (L && !/^INV/.test(L.ref)) { App.downloadPDF("Payment-" + L.slug + ".pdf", { from: M.STUDIO, title: L.name, meta: [["Link", "allinax.app/pay/" + L.slug], ["Status", M.LINK[L.status][1]]], columns: ["Item", "Amount"], rows: [[L.name, L.any ? "Any amount" : fmt(L.amt)]] }); App.toast("Payment-" + L.slug + ".pdf downloaded"); }
      else if (inv) UI.saveDoc(inv);
    } else if (e.target.closest("[data-pay-ask]")) {
      var key = "question:" + (L ? L.id : inv.id);
      App.makeDialog({ id: "ask-dialog", title: "Ask a question", desc: "Maya Chen’s Studio can answer before you pay.", body: '<div class="field"><label class="field__label" for="ask-text">Your question</label><textarea class="input" id="ask-text" rows="4" maxlength="600" placeholder="What would you like to know?">' + esc(M.cfg(key, "")) + '</textarea><p class="field__hint" hidden></p></div>', actions: [["Cancel"], ["Save question", "dark", function (d) {
        var t = $("textarea", d), v = t.value.trim(); if (!v) { App.fieldError(t, "Write your question first."); t.focus(); return false; }
        M.act("Question saved on this device. It reaches the studio once email is connected.", function () { M.set(key, v); });
      }]] });
    }
  });
})();

/* ---- 40-editors ---------------------------------------------------------------- */
/* MN-05 invoice editor / MN-12 quote editor: shared document editor with line items.
   form[data-doc-editor] (data-doc-noun="Invoice|Quote", data-send-dialog="id" or data-send-href="url")
     line items .... [data-line-items] > [data-line-list] > [data-line] rows with [data-line-desc]
                     [data-line-qty] [data-line-rate] [data-line-amount] (readonly) [data-line-remove];
                     [data-line-add] clones template[data-line-template]; [data-line-error] message
     header fields . select[data-doc-customer] (options carry data-name / data-email), input[data-doc-number],
                     select[data-doc-currency] (option data-sym), select[data-doc-issue] (ISO values),
                     select[data-doc-terms] (option value = days, data-label = "Net 14")
     outputs ....... [data-doc-out="subtotal|discount|tax|taxlabel|total|customer|first|email|number|due|dueshort"]
     preview ....... [data-doc-preview-lines], [data-doc-view="owner|customer"] tabs, [data-doc-view-only],
                     [data-doc-pay] (hidden when [data-doc-toggle="pay"] is off), [data-doc-toggle="brand"]
     actions ....... [data-doc-save] (saves the record), [data-doc-send] (validate, then dialog, or save and open the detail)
     records ....... ?id=INV-2041 / ?id=Q-0310 edits that record; ?template=1 starts a quote from the sample lines
     discount/tax .. form[data-doc-adjust] inside a dialog: [data-adjust-discount] [data-adjust-type] [data-adjust-tax] */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$;
  function num(v) { var n = window.App ? App.money(v) : parseFloat(v); return isNaN(n) ? 0 : n; }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function sym(ed) { var c = $("[data-doc-currency]", ed), o = c && c.options[c.selectedIndex]; return (o && o.getAttribute("data-sym")) || "$"; }
  function fmt(ed, n) { return App.fmtMoney(n).replace("$", sym(ed)); }
  function out(ed, key, text) { $$('[data-doc-out="' + key + '"]').forEach(function (el) { if (el.tagName === "INPUT") el.value = text; else el.textContent = text; }); }
  function parseDate(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayLabel(d, year) { return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + (year ? " " + d.getFullYear() : ""); }

  function previewLabel(desc, qty) {
    if (!qty || qty === 1) return desc;
    var q = String(+qty.toFixed(2));
    if (/\s*\(hours\)$/i.test(desc)) return desc.replace(/\s*\(hours\)$/i, "") + " × " + q + " hrs";
    return desc + " × " + q;
  }

  function recalc(ed) {
    var subtotal = 0, lines = [];
    $$("[data-line]", ed).forEach(function (row) {
      var desc = $("[data-line-desc]", row).value.trim();
      var qty = num($("[data-line-qty]", row).value), rate = num($("[data-line-rate]", row).value);
      var amt = Math.round(qty * rate * 100) / 100;
      $("[data-line-amount]", row).value = (desc || amt) ? fmt(ed, amt) : "";
      subtotal += amt;
      if (desc || amt) lines.push([previewLabel(desc || "Untitled item", qty), fmt(ed, amt)]);
    });
    var d = parseFloat(ed.getAttribute("data-discount")) || 0, type = ed.getAttribute("data-discount-type") || "amount";
    var tax = parseFloat(ed.getAttribute("data-tax")) || 0;
    var discount = Math.min(subtotal, type === "percent" ? subtotal * d / 100 : d);
    var taxAmt = Math.round((subtotal - discount) * tax) / 100;
    var total = subtotal - discount + taxAmt;
    out(ed, "subtotal", fmt(ed, subtotal));
    out(ed, "discount", discount ? "−" + fmt(ed, discount) : fmt(ed, 0));
    out(ed, "tax", fmt(ed, taxAmt));
    out(ed, "taxlabel", "Tax · " + (+tax.toFixed(2)) + "%");
    out(ed, "total", fmt(ed, total));
    syncSubject(ed);
    var list = $("[data-doc-preview-lines]");
    if (list) {
      list.innerHTML = "";
      if (!lines.length) lines.push(["No line items yet", fmt(ed, 0)]);
      lines.forEach(function (l) {
        var div = document.createElement("div"); div.className = "doc-paper__line";
        var a = document.createElement("span"), b = document.createElement("span");
        a.textContent = l[0]; b.textContent = l[1]; div.appendChild(a); div.appendChild(b); list.appendChild(div);
      });
    }
  }

  function syncMeta(ed) {
    var c = $("[data-doc-customer]", ed);
    if (c) {
      var o = c.options[c.selectedIndex], name = o && o.getAttribute("data-name");
      out(ed, "customer", name || "No customer yet");
      out(ed, "first", name ? name.split(" ")[0] : "The customer");
      out(ed, "email", (o && o.getAttribute("data-email")) || "");
    }
    var n = $("[data-doc-number]", ed); if (n) { out(ed, "number", n.value.trim() || "—"); out(ed, "paylink", M.REAL ? "Not connected yet" : "allinax.app/pay/" + n.value.trim().toLowerCase()); }
    var issue = $("[data-doc-issue]", ed), terms = $("[data-doc-terms]", ed);
    if (issue && terms) {
      var start = parseDate(issue.value || M.TODAY);
      $$("option", terms).forEach(function (op) {
        var due = new Date(start); due.setDate(due.getDate() + parseInt(op.value, 10));
        op.textContent = op.getAttribute("data-label") + " " + dayLabel(due);
        op._due = due;
      });
      var due = terms.options[terms.selectedIndex]._due;
      out(ed, "due", dayLabel(due, true));
      ed._dueShort = due.getDate() + " " + MONTHS[due.getMonth()];
      out(ed, "dueshort", ed._dueShort);
    }
    syncSubject(ed);
  }

  /* Send dialog subject options follow the number, total and due date */
  function syncSubject(ed) {
    var sel = $("[data-send-subject]"); if (!sel) return;
    var num_ = ($("[data-doc-number]", ed) || {}).value || "", tot = ($('[data-doc-out="total"]') || {}).textContent || "";
    var due = ed._dueShort || "";
    var o = sel.options;
    if (o[0]) o[0].textContent = "Invoice " + num_ + " from " + UI.FROM + " · " + tot + (due ? " due " + due : "");
    if (o[1]) o[1].textContent = "Your invoice " + num_ + " from " + UI.FROM;
    if (o[2]) o[2].textContent = UI.FROM + " · invoice " + num_;
  }

  function setLineError(ed, msg) {
    var el = $("[data-line-error]", ed);
    if (!el) return;
    el.textContent = msg || ""; el.hidden = !msg;
  }

  function validate(ed) {
    var ok = true, first = null;
    var c = $("[data-doc-customer]", ed);
    if (c && !c.value) { App.fieldError(c, c.getAttribute("data-msg-required") || "Choose a customer."); ok = false; first = c; }
    var valid = 0, partial = 0;
    $$("[data-line]", ed).forEach(function (row) {
      var d = $("[data-line-desc]", row), q = $("[data-line-qty]", row), r = $("[data-line-rate]", row);
      var desc = d.value.trim(), amt = num(q.value) * num(r.value);
      [d, q, r].forEach(function (i) { i.classList.remove("is-error"); i.removeAttribute("aria-invalid"); });
      if (desc && amt > 0) { valid++; return; }
      if (!desc && !q.value.trim() && !r.value.trim()) return; /* an untouched blank row is ignored */
      partial++;
      var bad = [];
      if (!desc) bad.push(d);
      if (!(num(q.value) > 0)) bad.push(q);
      if (!(num(r.value) > 0)) bad.push(r);
      bad.forEach(function (i) { i.classList.add("is-error"); i.setAttribute("aria-invalid", "true"); });
      if (!first) first = bad[0];
    });
    if (partial) { setLineError(ed, "Each line item needs a description and an amount above " + fmt(ed, 0) + "."); ok = false; }
    else if (!valid) {
      setLineError(ed, "Add at least one line item with a description and an amount."); ok = false;
      if (!first) first = $("[data-line-desc]", ed) || $("[data-line-add]", ed);
    } else setLineError(ed, "");
    if (first) { first.scrollIntoView({ block: "center", behavior: "smooth" }); first.focus({ preventScroll: true }); }
    return ok;
  }

  function addLine(ed) {
    var tpl = $("template[data-line-template]", ed), list = $("[data-line-list]", ed);
    if (!tpl || !list) return;
    var frag = tpl.content.cloneNode(true), row = frag.firstElementChild;
    list.appendChild(frag);
    $("[data-line-desc]", row).focus();
    recalc(ed);
  }

  function removeLine(ed, row) {
    var list = row.parentNode, next = row.nextSibling;
    var name = $("[data-line-desc]", row).value.trim();
    row.remove(); recalc(ed);
    App.toast(name ? "“" + name + "” removed" : "Line item removed", { action: "Undo", onAction: function () { list.insertBefore(row, next && next.parentNode === list ? next : null); recalc(ed); } });
  }

  document.addEventListener("click", function (e) {
    var ed = e.target.closest("[data-doc-editor]") || (e.target.closest("[form]") && document.getElementById(e.target.closest("[form]").getAttribute("form")));
    if (!ed || !ed.hasAttribute || !ed.hasAttribute("data-doc-editor")) {
      var v = e.target.closest("[data-doc-view]");
      if (v) setView(v);
      return;
    }
    if (e.target.closest("[data-line-add]")) { e.preventDefault(); addLine(ed); return; }
    var rm = e.target.closest("[data-line-remove]");
    if (rm) { e.preventDefault(); removeLine(ed, rm.closest("[data-line]")); return; }
    if (e.target.closest("[data-doc-save]")) {
      e.preventDefault();
      if (number(ed)) save(ed, false);
      return;
    }
    if (e.target.closest("[data-doc-send]")) {
      e.preventDefault();
      if (!validate(ed) || !number(ed)) { App.toast("Check the highlighted fields"); return; }
      var dlg = ed.getAttribute("data-send-dialog");
      if (dlg) App.openDialog(dlg, e.target.closest("[data-doc-send]"));
      else { var id = save(ed, true); UI.go("mn-19-quote.html?id=" + encodeURIComponent(id) + "&sent=1"); }
      return;
    }
    var view = e.target.closest("[data-doc-view]");
    if (view) setView(view);
  });

  function setView(btn) {
    var group = btn.parentNode, v = btn.getAttribute("data-doc-view");
    $$("[data-doc-view]", group).forEach(function (b) { var on = b === btn; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    $$("[data-doc-view-only]").forEach(function (el) { el.hidden = el.getAttribute("data-doc-view-only") !== v; });
    syncPay();
  }

  function syncPay() {
    var t = $('[data-doc-toggle="pay"]'), pay = $("[data-doc-pay]");
    if (t && pay) pay.hidden = !t.checked || (pay.closest("[data-doc-view-only]") && pay.closest("[data-doc-view-only]").hidden);
  }

  document.addEventListener("input", function (e) {
    var ed = e.target.closest && e.target.closest("[data-doc-editor]");
    if (!ed) return;
    if (e.target.closest("[data-line]")) { e.target.classList.remove("is-error"); e.target.removeAttribute("aria-invalid"); recalc(ed); }
    if (e.target.matches("[data-doc-number]")) syncMeta(ed);
  });
  document.addEventListener("change", function (e) {
    var ed = e.target.closest && e.target.closest("[data-doc-editor]");
    if (!ed) return;
    if (e.target.matches("[data-line-rate]") && e.target.value.trim()) e.target.value = fmt(ed, num(e.target.value));
    if (e.target.matches("[data-line-qty]") && e.target.value.trim()) e.target.value = String(+num(e.target.value).toFixed(2));
    if (e.target.matches("[data-doc-customer]") && e.target.value) App.fieldError(e.target, "");
    if (e.target.matches("[data-doc-customer], [data-doc-issue], [data-doc-terms]")) syncMeta(ed);
    if (e.target.matches("[data-doc-currency]")) { $$("[data-line-rate]", ed).forEach(function (r) { if (r.value.trim()) r.value = fmt(ed, num(r.value)); }); recalc(ed); }
    var tg = e.target.getAttribute("data-doc-toggle");
    if (tg === "pay") syncPay();
    if (tg === "brand") { var p = $(".doc-paper"); if (p) p.classList.toggle("is-unbranded", !e.target.checked); }
  });

  /* Enter in a field never submits the editor itself */
  document.addEventListener("submit", function (e) { if (e.target.matches("form[data-doc-editor]")) e.preventDefault(); });

  /* Discount and tax dialog */
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-doc-adjust]");
    if (!f) return;
    e.preventDefault();
    var ed = document.getElementById(f.getAttribute("data-doc-adjust"));
    var di = $("[data-adjust-discount]", f), ti = $("[data-adjust-tax]", f);
    var d = num(di.value), t = num(ti.value), type = $("[data-adjust-type]", f).value;
    if (d < 0 || (type === "percent" && d > 100)) { App.fieldError(di, "Enter 0 – 100%."); return; }
    if (t < 0 || t > 100) { App.fieldError(ti, "Enter a rate between 0 and 100%."); return; }
    App.fieldError(di, ""); App.fieldError(ti, "");
    ed.setAttribute("data-discount", d); ed.setAttribute("data-discount-type", type); ed.setAttribute("data-tax", t);
    recalc(ed);
    f.closest("dialog").close();
    App.toast("Discount and tax updated");
  });

  /* ---- Records ---- */
  function isQuote(ed) { return ed.getAttribute("data-doc-noun") === "Quote"; }
  function kindOf(ed) { return isQuote(ed) ? "quote" : "inv"; }
  function tog(name) { return $('[data-doc-toggle="' + name + '"]'); }
  function on(name) { var t = tog(name); return !!(t && t.checked); }
  function number(ed) {
    var n = $("[data-doc-number]", ed), v = n.value.trim(), msg = !v ? "Add a number." : !/^[\w-]{2,20}$/.test(v) ? "Use letters, numbers and dashes only." : v !== ed._id && M.get(kindOf(ed), v) ? v + " is already used. Try " + M.next(kindOf(ed)) + "." : "";
    App.fieldError(n, msg); if (msg) n.focus();
    return !msg;
  }
  function save(ed, send) {
    var kind = kindOf(ed), id = $("[data-doc-number]", ed).value.trim(), c = $("[data-doc-customer]", ed), o = c.options[c.selectedIndex], old = ed._id && M.get(kind, ed._id), draft = !old || old.status === "draft" || old.status === "scheduled";
    var lines = $$("[data-line]", ed).map(function (row) { var d = $("[data-line-desc]", row).value.trim(); return { d: d || "Untitled item", sub: row._sub && row._d === d ? row._sub : "", qty: num($("[data-line-qty]", row).value), rate: num($("[data-line-rate]", row).value), blank: !d && !num($("[data-line-rate]", row).value) }; }).filter(function (l) { return !l.blank; }).map(function (l) { delete l.blank; return l; });
    var r = { cust: c.value ? o.getAttribute("data-name") : "", email: ($("#send-to") && send && $("#send-to").value.trim()) || (c.value ? o.getAttribute("data-email") : ""), issued: $("[data-doc-issue]", ed).value || M.TODAY, terms: +$("[data-doc-terms]", ed).value, lines: lines, dueText: "", termsText: "",
      discount: parseFloat(ed.getAttribute("data-discount")) || 0, discountType: ed.getAttribute("data-discount-type") || "amount", tax: parseFloat(ed.getAttribute("data-tax")) || 0, sym: sym(ed) === "$" ? "" : sym(ed), message: $("textarea", ed).value.trim(), online: on("pay"), remind: on("reminders"), brand: on("brand") };
    if (M.REAL) r.cu = c.value && o.getAttribute("data-cu") || "";
    r.due = M.add(r.issued, r.terms); r.total = M.sums(r).total;
    if (kind === "quote") { r.convert = on("convert"); r.project = lines[0] ? lines[0].d.replace(/ — .*/, "") : "Untitled quote"; if (old && old.project && old.lines[0] && lines[0] && old.lines[0].d === lines[0].d) r.project = old.project; }
    else { r.late = on("late"); if (!old) r.paid = 0; }
    if (send) { r.status = "issued"; r[kind === "quote" ? "follow" : "delivery"] = "Email waiting"; r.views = 0; }
    else if (!old) { r.status = "draft"; r[kind === "quote" ? "follow" : "delivery"] = "Not sent"; r.views = 0; }
    var was = ed._id;
    M.act(send ? "" : draft ? "Draft " + id + " saved" : "Changes to " + id + " saved", function () { if (was && was !== id) { r.at = old.at || Date.now(); for (var k in old) if (!(k in r)) r[k] = old[k]; r.id = id; M.del(kind, was); } M.put(kind, id, r); if (M.REAL) UI.follow(kind, was, id); }, { onUndo: function () { ed._id = was; address(was); } });
    ed._id = id; address(id);
    return id;
  }
  function address(id) { history.replaceState(null, "", location.pathname + (id ? "?id=" + encodeURIComponent(id) : "")); }
  function option(sel, value, text, attrs) {
    if ($$("option", sel).some(function (o) { return o.value === String(value); })) return;
    var o = new Option(text, value); for (var k in attrs) o.setAttribute(k, attrs[k]); sel.add(o);
  }
  function open(ed) {
    var kind = kindOf(ed), id = UI.params.get("id"), r = id && M.get(kind, id), n = $("[data-doc-number]", ed), cust = $("[data-doc-customer]", ed);
    if (M.REAL) UI.prepEditor(ed, kind);
    if (!M.REAL) Object.keys(M.people).forEach(function (p) { option(cust, p, p + " · " + M.email(p), { "data-name": p, "data-email": M.email(p) }); });
    if (!r) { if (id) App.toast("We couldn’t find " + id + ", so this is a new one."); if (M.get(kind, n.value)) n.value = M.next(kind); return; }
    ed._id = r.id; n.value = r.id;
    if (M.REAL) UI.pickCustomer(cust, r); else { if (r.cust) option(cust, r.cust, r.cust + " · " + r.email, { "data-name": r.cust, "data-email": r.email }); cust.value = r.cust; }
    var issue = $("[data-doc-issue]", ed), terms = $("[data-doc-terms]", ed), cur = $("[data-doc-currency]", ed);
    if (M.REAL) issue = $("[data-doc-issue]", ed); else option(issue, r.issued, M.day(r.issued, true)); issue.value = r.issued;
    option(terms, r.terms, "", { "data-label": kind === "quote" ? r.terms + " days · until" : "Net " + r.terms + " · due" }); terms.value = r.terms;
    $$("option", cur).forEach(function (o) { if (o.getAttribute("data-sym") === (r.sym || "$")) o.selected = true; });
    ed.setAttribute("data-discount", r.discount || 0); ed.setAttribute("data-discount-type", r.discountType || "amount"); ed.setAttribute("data-tax", r.tax || 0);
    var f = $("[data-doc-adjust]"); $("[data-adjust-discount]", f).value = r.discount || 0; $("[data-adjust-type]", f).value = r.discountType || "amount"; $("[data-adjust-tax]", f).value = r.tax || 0;
    var list = $("[data-line-list]", ed); list.innerHTML = "";
    r.lines.forEach(function (l) {
      list.appendChild($("template[data-line-template]", ed).content.cloneNode(true)); var row = list.lastElementChild;
      $("[data-line-desc]", row).value = l.d; $("[data-line-qty]", row).value = l.qty; $("[data-line-rate]", row).value = fmt(ed, l.rate); row._sub = l.sub; row._d = l.d;
    });
    if (r.message != null) $("textarea", ed).value = r.message;
    [["pay", "online"], ["reminders", "remind"], ["late", "late"], ["convert", "convert"], ["brand", "brand"]].forEach(function (x) { if (r[x[1]] != null && tog(x[0])) tog(x[0]).checked = r[x[1]]; });
    var st = (kind === "quote" ? M.QUOTE : M.INV)[r.status]; UI.setBadge($("[data-doc-status]", ed), st[0] === "neutral" ? "" : st[0], st[1]);
    if (r.status !== "draft") $$("[data-doc-save]").forEach(function (b) { b.textContent = "Save changes"; });
  }
  /* "Send invoice" inside the send dialog: the record is saved, then its page opens */
  document.addEventListener("app:submit", function (e) {
    var ed = $("[data-doc-editor]"); if (!ed || !e.target.closest("#send-dialog")) return;
    e.preventDefault();
    UI.go("mn-06-invoice.html?id=" + encodeURIComponent(save(ed, true)) + "&sent=1");
  });
  document.addEventListener("DOMContentLoaded", function () {
    $$("[data-doc-editor]").forEach(function (ed) { open(ed); syncMeta(ed); recalc(ed); syncPay(); var p = $(".doc-paper"); if (p && tog("brand")) p.classList.toggle("is-unbranded", !on("brand")); });
  });
})();

/* ---- 45-links ---------------------------------------------------------------- */
/* MN-08 payment links. [data-link-toggle] row menu, [data-link-bulk="enable|disable"], form[data-link-form]. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, LIMIT = 10;
  function active() { return M.list("link").filter(function (l) { return l.status === "active"; }).length; }
  function sync() { if (!M.REAL) UI.stat("links-active", active()); }
  sync(); M.onChange(sync);
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-link-toggle]"), b = e.target.closest("[data-link-bulk]");
    if (t) {
      var r = UI.rec(t), on = r.status === "disabled";
      if (on && active() >= LIMIT) return App.toast("Your plan includes " + LIMIT + " active links. Disable one first.");
      M.act(r.name + (on ? " enabled" : " disabled"), function () { M.put("link", r.id, { status: on ? "active" : "disabled" }); });
    }
    if (b) {
      var want = b.getAttribute("data-link-bulk") === "enable" ? "active" : "disabled", from = want === "active" ? "disabled" : "active", rows = UI.picked(b).filter(function (l) { return l.status === from; });
      if (want === "active" && active() + rows.length > LIMIT) return App.toast("Your plan includes " + LIMIT + " active links. Disable some first.");
      UI.unpick();
      if (!rows.length) return App.toast("No " + from + " links selected");
      M.act(UI.plural(rows.length, "link") + (want === "active" ? " enabled" : " disabled"), function () { rows.forEach(function (l) { M.put("link", l.id, { status: want }); }); });
    }
  });

  var f = $("form[data-link-form]"); if (!f) return;
  function slug() {
    var s = $("[data-link-name]", f).value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "new-link", n = 2, out = s;
    while (M.get("link", out)) out = s + "-" + n++;
    return out;
  }
  function sync2() {
    var url = "allinax.app/pay/" + slug();
    $("[data-link-slug]", f).value = url; $("[data-link-slug-copy]", f).setAttribute("data-copy", "https://" + url);
    $("[data-link-amount-wrap]", f).hidden = $("[data-link-kind]", f).value !== "fixed";
  }
  function targets() {
    var sel = $("[data-link-target]", f), was = sel.value; sel.innerHTML = ""; sel.add(new Option("Standalone", ""));
    M.list("inv").filter(M.open).forEach(function (r) { sel.add(new Option(r.id + " · " + r.cust, r.id)); });
    M.list("quote").filter(function (r) { return ["sent", "issued", "viewed"].indexOf(r.status) > -1; }).forEach(function (r) { sel.add(new Option(r.id + " · " + r.cust, r.id)); });
    sel.value = was; if (sel.selectedIndex < 0) sel.selectedIndex = 0;
  }
  targets(); M.onChange(targets); sync2();
  f.addEventListener("input", sync2);
  f.addEventListener("change", function (e) {
    if (e.target.matches("[data-link-target]") && e.target.value) {
      var r = M.get(/^INV/.test(e.target.value) ? "inv" : "quote", e.target.value), a = $("[data-link-amount]", f), n = $("[data-link-name]", f);
      if (!a.value.trim()) a.value = M.fmt(M.left(r)); if (!n.value.trim()) n.value = r.lines[0].d.replace(/ — .*/, "");
    }
    sync2();
  });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var ni = $("[data-link-name]", f), ai = $("[data-link-amount]", f), fixed = $("[data-link-kind]", f).value === "fixed", name = ni.value.trim(), amt = App.money(ai.value), full = active() >= LIMIT;
    App.fieldError(ni, !name ? "Give the link a name." : full ? "Your plan includes " + LIMIT + " active links. Disable one first." : ""); App.fieldError(ai, fixed && !(amt > 0) ? "Enter an amount above $0.00." : "");
    if (!name || full || fixed && !(amt > 0)) { (!name || full ? ni : ai).focus(); return; }
    var id = slug(), ref = $("[data-link-target]", f).value, r = ref && M.get(/^INV/.test(ref) ? "inv" : "quote", ref);
    App.closeDialog(f.closest("dialog"));
    M.act("Payment link created. Customers can pay with it once a payment provider is connected.", function () { M.put("link", id, { name: name, slug: id, ref: ref, cust: r ? r.cust : "", status: "active", amt: fixed ? M.r2(amt) : null, any: !fixed, uses: 0, usage: $("[data-link-usage]", f).value, day: M.TODAY }); }, { duration: 6000 });
    f.reset(); sync2();
  });
})();

/* ---- 48-payouts ---------------------------------------------------------------- */
/* MN-09 payouts: details dialog (row click or ?id=PO-0112), statements, schedule. The bank account itself is
   only ever changed with the payment provider, so this page never asks for bank numbers. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, fmt = M.fmt;
  function period(p) { return M.short(p.from) + " – " + M.short(p.to) + " 2026"; }
  function bank(p) { return p.old ? "Old account ending 0932" : "Dutch-Bangla Bank ending 4417"; }
  function doc(p) {
    return { from: M.STUDIO, title: "Payout statement " + p.id, meta: [["Payout date", M.day(M.poDay(p), true)], ["Period", period(p)], ["Destination", bank(p)], ["Status", M.PO[p.status][1]]], columns: ["Item", "Amount"],
      rows: [["Payments collected (" + p.count + " transactions)", fmt(p.net + p.fees)], ["Processing fees", fmt(-p.fees)]], totals: [["Net payout", fmt(p.net)]] };
  }
  function statement(p) { App.downloadPDF("Statement-" + p.id + ".pdf", doc(p)); App.toast("Statement-" + p.id + ".pdf downloaded"); }
  UI.openPayout = function (id) {
    var p = M.get("po", id); if (!p) return App.toast("We couldn’t find payout " + id);
    var wait = p.status === "scheduled" || p.status === "requested";
    App.makeDialog({ id: "payout-dialog", title: "Payout " + p.id, desc: { scheduled: "Scheduled for ", requested: "Early payout requested, planned for ", transit: "On its way, arrives ", paid: "Arrived ", failed: "Returned by the bank on " }[p.status] + M.day(M.poDay(p), true) + ".",
      body: '<div class="inset-box inset-box--col">' + UI.line("Status", M.badge(M.PO[p.status])) + UI.line("Destination", bank(p)) + UI.line("Period", period(p)) + UI.line("Collected", fmt(p.net + p.fees) + " · " + p.count + " payments") + UI.line("Processing fees", fmt(-p.fees).replace("−$0.00", "$0.00")) + UI.line("Net payout", fmt(p.net), "line--ink") + "</div>" + (wait ? '<p class="t-body-s c-muted">Money moves once a payment provider is connected.</p>' : ""),
      actions: [["Download statement", "white", function () { statement(p); return false; }], ["View transactions", "dark", function () { UI.go("mn-02-transactions.html?payout=" + p.id); }]] });
  };
  UI.payoutSettings = function () {
    var s = M.schedule(), min = M.cfg("payoutMin", 0);
    var d = App.makeDialog({ id: "payout-settings", title: "Payout settings", desc: "Choose when your balance is paid out to Dutch-Bangla Bank ending 4417.",
      body: '<div class="form-row">' + UI.field("ps-every", "Schedule", UI.select("ps-every", [["daily", "Every business day"], ["weekly", "Weekly"], ["monthly", "Monthly, on the 1st"]], s.every)) + UI.field("ps-day", "Day", UI.select("ps-day", [1, 2, 3, 4, 5].map(function (n) { return [n, M.WEEKDAYS[n]]; }), s.day || 5)) + "</div>" +
        UI.field("ps-min", "Smallest payout", UI.select("ps-min", [[0, "No minimum"], [50, "$50"], [100, "$100"], [250, "$250"], [500, "$500"]], min)) +
        '<div class="inset-box inset-box--col"><span class="t-body-m-medium">Bank account</span><span class="t-body-s c-muted">Changing the bank account needs a connected payment provider. You enter bank details with them, never here.</span></div>',
      actions: [["Cancel"], ["Save schedule", "dark", function (d) {
        var v = { every: $("#ps-every", d).value, day: +$("#ps-day", d).value || 5 };
        M.act(function () { return "Payout schedule saved: " + M.scheduleText().replace(/^./, function (c) { return c.toLowerCase(); }) + ". It starts once a payment provider is connected."; }, function () { M.set("schedule", v); M.set("payoutMin", +$("#ps-min", d).value); }, { duration: 6000 });
      }]] });
    function day() { $("#ps-day", d).closest(".field").hidden = $("#ps-every", d).value !== "weekly"; }
    $("#ps-every", d).addEventListener("change", day); day();
  };
  function next() { var p = M.get("po", "PO-0112"); if (p) { UI.stat("next-payout", "Arrives " + M.day(M.poDay(p)) + " · bank ending 4417"); if (p.status === "requested") UI.stat("next-status", "Requested"); else UI.stat("next-status", "Scheduled"); } }
  next(); M.onChange(next);

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-payout-settings], [data-payout-open], [data-payout-statement], [data-payout-action], [data-payout-bulk]"); if (!t) return;
    if (t.hasAttribute("data-payout-settings")) return UI.payoutSettings();
    if (t.hasAttribute("data-payout-bulk")) {
      var ps = UI.picked(t); if (!ps.length) return; UI.unpick();
      if (ps.length === 1) return statement(ps[0]);
      App.downloadPDF("payout-statements-" + ps.length + ".pdf", ps.map(doc)); return App.toast(ps.length + " statements saved in one PDF, one per page");
    }
    var p = UI.rec(t);
    if (t.hasAttribute("data-payout-open")) return UI.openPayout(p.id);
    if (t.hasAttribute("data-payout-statement")) return statement(p);
    var act = t.getAttribute("data-payout-action");
    if (act === "now") M.act("Early payout of " + fmt(p.net) + " requested. " + UI.NOMONEY, function () { M.put("po", p.id, { status: "requested" }); }, { duration: 6000 });
    if (act === "cancel") M.act("Early payout request for " + p.id + " cancelled", function () { M.put("po", p.id, { status: "scheduled" }); });
    if (act === "retry") M.act(p.id + " planned again for Fri 11 Dec. " + UI.NOMONEY, function () { M.put("po", p.id, { status: "scheduled", retry: true, date: "2026-12-11" }); }, { duration: 6000 });
  });
  if (UI.kind === "po" && UI.params.get("id")) document.addEventListener("DOMContentLoaded", function () { UI.openPayout(UI.params.get("id")); });
})();

/* ---- 50-quotes-expenses ---------------------------------------------------------------- */
/* Quotes (MN-11, 19) and expenses (MN-13, 14). Row menus: [data-quote-action], [data-expense-action]. */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$, esc = M.esc, fmt = M.fmt;

  /* ---- Quote actions ---- */
  function convert(q) { /* makes the draft invoice and links both records */
    var id = UI.newDraft(q, { from: q.id }), p = { inv: id, follow: "Invoice " + id };
    if (q.status !== "accepted") { p.status = "accepted"; p.doneOn = M.TODAY; }
    keep(q, p); return id;
  }
  function keep(q, p) { if (q._sample) { p.lines = q.lines; p.total = q.total; p.project = q.project; p.issued = q.issued; p.due = q.due; } M.put("quote", q.id, p); }
  function toInvoice(q) { M.act(function (id) { return "Draft invoice " + id + " created from " + q.id; }, function () { return UI._made = convert(q); }, { action: "Open invoice", duration: 6000, onAction: function () { UI.go("mn-06-invoice.html?id=" + UI._made); } }); }
  function accept(q) {
    M.act(function (id) { return q.id + " marked accepted" + (id ? ". Draft invoice " + id + " created." : ""); }, function () {
      keep(q, { status: "accepted", doneOn: M.TODAY, follow: "Ready to invoice" });
      return q.convert ? convert(M.get("quote", q.id)) : "";
    });
  }
  function issue(q) { M.act(q.id + " issued for " + (q.email || M.first(q)) + ". " + UI.EMAIL, function () { keep(q, { status: "issued", issued: M.TODAY, due: M.add(M.TODAY, q.terms), follow: "Email waiting" }); }); }
  function remind(q) {
    if (q.status === "expired") return M.act(q.id + " is valid again until " + M.short(M.add(M.TODAY, 14)) + ". " + UI.EMAIL, function () { keep(q, { status: "issued", terms: M.diff(q.issued, M.add(M.TODAY, 14)), due: M.add(M.TODAY, 14), follow: "Email waiting" }); });
    M.act("Follow-up for " + q.id + " saved. " + UI.EMAIL, function () { keep(q, { follow: "Reminder waiting", reminder: true }); });
  }
  function duplicate(q) {
    M.act(function (id) { return q.id + " duplicated as draft " + id; }, function () {
      var id = M.next("quote"); UI._made = id;
      M.put("quote", id, { cust: q.cust, email: q.email, issued: M.TODAY, terms: 14, due: M.add(M.TODAY, 14), status: "draft", project: q.project, lines: q.lines, total: q.total, follow: "Not sent", views: 0, tax: q.tax || 0, discount: q.discount || 0, discountType: q.discountType || "amount", sym: q.sym || "", message: q.message, convert: q.convert });
      return id;
    }, UI.kind ? null : { action: "Edit", duration: 6000, onAction: function () { UI.go("mn-12-quote.html?id=" + UI._made); } });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-quote-action]"), b = e.target.closest("[data-quote-bulk]");
    if (a) {
      var q = UI.rec(a) || UI.current.get(); if (!q) return;
      switch (a.getAttribute("data-quote-action")) {
        case "send": issue(q); break;
        case "resend": remind(q); break;
        case "accept": accept(q); break;
        case "decline": M.act(q.id + " marked declined", function () { keep(q, { status: "declined", doneOn: M.TODAY, follow: "Marked declined" }); }); break;
        case "convert": if (q.inv) UI.go("mn-06-invoice.html?id=" + q.inv); else toInvoice(q); break;
        case "duplicate": duplicate(q); break;
        case "pdf": UI.saveDoc(q, true); break;
      }
    }
    if (b) {
      var rows = UI.picked(b), open = rows.filter(function (q) { return ["sent", "issued", "viewed"].indexOf(q.status) > -1; }), skip = rows.length - open.length;
      if (!rows.length) return; UI.unpick();
      if (!open.length) return App.toast("None of these quotes is waiting for a reply");
      M.act(UI.plural(open.length, "reminder") + " saved." + (skip ? " " + skip + " skipped (not open)." : "") + " " + UI.EMAIL, function () { open.forEach(function (q) { M.put("quote", q.id, { follow: "Reminder waiting", reminder: true }); }); });
    }
  });
  function quoteStats() {
    if (M.REAL || !M.dirty("quote") && !quoteStats.on) return; quoteStats.on = true;
    function open(q) { return ["sent", "issued", "viewed", "expired"].indexOf(q.status) > -1 ? 1 : 0; }
    function out(q) { return q.status === "draft" ? 0 : 1; } function won(q) { return q.status === "accepted" ? 1 : 0; }
    var w = 9 + M.delta("quote", won), s = Math.max(1, 14 + M.delta("quote", out));
    UI.stat("quote-open", 7 + M.delta("quote", open)); UI.stat("quote-sum", M.whole(5860 + M.delta("quote", function (q) { return open(q) * q.total; })) + " awaiting reply");
    UI.stat("quote-rate", Math.round(w / s * 100) + "%"); UI.stat("quote-won", w + " of " + s + " sent");
  }
  quoteStats(); M.onChange(quoteStats);

  /* ================================================================== Quote detail (MN-19) */
  function sample(q) { /* the Figma frame shows a smaller Q-0311 than the list does */
    var o = JSON.parse(JSON.stringify(q)); if (M.changed("quote", q.id)) return o;
    o._sample = true; o.project = "Consulting retainer"; o.total = 640; o.issued = "2026-11-20"; o.due = "2026-12-04";
    o.lines = [{ d: "Consulting retainer — November", sub: "Monthly strategy sessions · 4 hrs", qty: 1, rate: 480 }, { d: "Brand workshop (half-day)", sub: "On-site · 25 Nov", qty: 1, rate: 160 }];
    return o;
  }
  function view(q) {
    var s = M.sums(q), st = M.QUOTE[q.status], open = ["sent", "issued", "viewed"].indexOf(q.status) > -1, draft = q.status === "draft", acc = q.status === "accepted", due = M.day(q.due), slug = "allinax.app/quote/" + q.id.toLowerCase(), wait = / waiting$/.test(q.follow);
    var btn = function (act, text, cls) { return '<button class="btn btn--' + (cls || "dark") + ' btn--md" type="button" data-quote-action="' + act + '">' + text + "</button>"; };
    var steps = UI.step("done", "Quote created", M.day(q.issued) + " · " + UI.by()) +
      (draft ? UI.step("next", "Send to customer", "Not sent yet", btn("send", "Send quote")) : UI.step(q.status === "issued" && wait ? "due" : "done", q.status === "issued" && wait ? "Ready to send" : M.REAL ? "Issued" : "Sent to customer", (M.REAL && !(wait && q.email) ? "Shared by you" : "Email to " + esc(q.email)) + (q.status === "issued" && wait ? " · goes out once email is connected" : " · " + M.day(q.issued)))) +
      (M.REAL ? "" : UI.step(q.views ? (open ? "next" : "done") : "due", "Viewed by customer", q.views ? "Opened " + q.views + "×" : "Not opened yet", open ? btn("resend", "Send follow-up") : "")) +
      (q.reminder ? UI.step("due", "Follow-up waiting to send", "Goes out once email is connected") : "") +
      (q.status === "declined" ? UI.step("done", "Declined", (q.doneOn ? M.day(q.doneOn) + " · " : "") + esc(q.follow)) : q.status === "expired" ? UI.step("next", "Expired", due, btn("resend", "Renew for 14 days")) : UI.step(acc ? "done" : "due", "Customer accepts", acc ? "Accepted " + M.day(q.doneOn || q.issued) : "Waiting for " + esc(M.first(q)) + " to accept", open ? btn("accept", '<span class="icon i-plus" aria-hidden="true"></span>Mark accepted', "secondary btn--icon-left") : "")) +
      UI.step(q.inv ? "done" : "goal", "Converted to invoice", q.inv ? '<a class="tx-ref" href="mn-06-invoice.html?id=' + q.inv + '">' + q.inv + "</a>" : "Creates a draft invoice");
    return '<div class="col"><section class="card card--p24 gap-9" aria-label="Quote ' + esc(q.id) + '"><div class="card-head"><div class="card-head__text gap-2"><h2 class="t-title-s">' + esc(q.id) + '</h2><p class="card-head__sub">' + (draft ? "Created " : "Issued ") + M.day(q.issued, true) + (draft ? " · Not sent yet" : " · " + (q.status === "expired" ? "Expired " : "Expires ") + M.day(q.due, true)) + '</p></div><div class="row gap-5">' + M.badge(st) + M.badge(["info", q.views && !wait ? "Viewed " + q.views + "×" : q.follow]) + "</div></div>" +
      '<div class="stack quote-lines">' + q.lines.map(function (l, n) { return '<div class="order-item"><span class="icon-thumb icon-thumb--' + (n % 2 ? "orange" : "yellow") + '"><span class="icon i-package-20 icon--20 icon--flip-y" aria-hidden="true"></span></span><div class="order-item__text"><span class="t-body-m-medium">' + esc(l.d) + "</span>" + (l.sub ? '<span class="t-body-s c-muted">' + esc(l.sub) + "</span>" : "") + '</div><span class="order-item__qty">× ' + l.qty + '</span><span class="order-item__price">' + fmt(l.qty * l.rate, q.sym) + "</span></div>"; }).join("") + "</div>" +
      '<div class="stack gap-5">' + UI.line("Subtotal", fmt(s.sub, q.sym)) + UI.line("Discount", fmt(-s.discount, q.sym).replace("−$0.00", "$0.00")) + UI.line("Tax · " + s.rate + "%", fmt(s.tax, q.sym)) + UI.line("Quote total", fmt(q.total, q.sym), "line--total line--center", "t-num-l") + "</div></section>" +
      '<section class="card card--p24 gap-9" aria-label="Activity"><div class="card-head"><div class="card-head__text gap-2"><h2 class="t-title-s">Activity</h2><p class="card-head__sub">Everything that has happened to this quote.</p></div>' + (q.inv ? M.badge(["success", "Done"]) : acc ? M.badge(["attention", "Next: convert to invoice"]) : draft ? M.badge(["attention", "Next: send"]) : open ? M.badge(["attention", "Next: acceptance"]) : "") + '</div><div class="fulfil fulfil--timeline">' + steps + "</div></section></div>" +
      '<div class="col">' + UI.customer(q, UI.returning("quote", q, "quote")) +
      (M.REAL ? UI.offline("Online acceptance", "Not connected yet", "Mark the quote accepted here once your customer says yes.") : '<section class="card card--p24 gap-9" aria-label="Accept link"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Accept link</h2></div></div><div class="stack gap-1 t-body-m"><button class="quote-link" type="button" data-copy="https://' + esc(slug) + '" title="Copy link">' + esc(slug) + "</button><span>" + (q.online === false ? "Online acceptance is off for this quote" : "Customer can accept or decline online") + "</span><span>" + (open ? "Active until " + due : draft ? "Opens when the quote is sent" : acc ? "Accepted · link closed" : "Closed") + '</span><span>Closes automatically once accepted</span></div><div class="divider"></div>' + UI.line("Deposit", "25% on acceptance") + UI.line("Reminders", q.remind === false ? "Off" : "Auto · 2 days before expiry") + "</section>") +
      '<section class="card card--p24 gap-9" aria-label="Status"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Status</h2></div>' + M.badge(q.inv ? ["success", "Invoiced"] : open ? ["attention", "Awaiting reply"] : st) + "</div>" + UI.line("Quote total", fmt(q.total, q.sym)) + (M.REAL ? "" : UI.line("Deposit due", fmt(q.total * 0.25, q.sym))) + UI.line(q.status === "expired" ? "Expired on" : "Expires on", draft ? "Set when it is sent" : M.day(q.due, true), "line--ink") + "</section>" + UI.note(q, "q-note") + "</div>";
  }
  if ($("[data-quote-page]")) UI.current = UI.detail({ kind: "quote", fallback: "Q-0311", back: "mn-11-quotes.html", view: view, sample: sample, after: function (q) {
    $("[data-convert-label]").textContent = q.inv ? "Open invoice" : "Convert to invoice";
    $("[data-convert-label]").closest("button").disabled = q.status === "declined";
  } });

  /* ================================================================== Expenses list (MN-13) */
  function expStats() {
    if (M.REAL || !M.dirty("exp") && !expStats.on) return; expStats.on = true;
    var a = Math.max(0, 8 + M.delta("exp", function (x) { return x.receipt ? 1 : 0; })), m = Math.max(0, 2 + M.delta("exp", function (x) { return x.receipt ? 0 : 1; })), pct = a + m ? Math.round(a / (a + m) * 100) : 0;
    [["attached", a + " / " + (a + m)], ["matched", pct + "% matched"], ["pct", pct + "%"], ["missing", m], ["missing-pill", m], ["month", M.whole(4326 + M.delta("exp", function (x) { return x.amt; }))]].forEach(function (p) { $$('[data-expense-stat="' + p[0] + '"]').forEach(function (el) { el.textContent = p[1]; }); });
  }
  expStats(); M.onChange(expStats);
  /* Receipt images stay in this browser tab only (sessionStorage); the file name is saved with the expense */
  function keepFile(id, file) {
    if (!file || !/^image\//.test(file.type) || file.size > 1500000) return;
    var fr = new FileReader(); fr.onload = function () { try { sessionStorage.setItem("ax-receipt:" + id, fr.result); } catch (e) { /* too big for the tab */ } }; fr.readAsDataURL(file);
  }
  function badFile(f) { return !/^image\/|pdf$/.test(f.type) && !/\.(jpe?g|png|heic|pdf)$/i.test(f.name) ? "Use a JPG, PNG or PDF receipt" : f.size > 10 * 1048576 ? "That file is over 10 MB" : ""; }
  function showReceipt(x) {
    var img = null; try { img = sessionStorage.getItem("ax-receipt:" + x.id); } catch (e) { /* blocked */ }
    var body = img ? '<img class="receipt-view" src="' + esc(img) + '" alt="Receipt from ' + esc(x.vendor) + '">' :
      '<div class="inset-box inset-box--col">' + UI.line("Vendor", esc(x.vendor)) + UI.line("Date", M.day(x.day, true)) + UI.line("Category", esc(x.cat)) + UI.line("Paid with", esc(x.pay)) + (x.tax ? UI.line("Tax", fmt(x.tax)) : "") + UI.line("Total", fmt(x.amt), "line--ink") + "</div>";
    App.makeDialog({ id: "receipt-dialog", title: "Receipt · " + x.vendor, desc: img ? (x.file || x.id) : x.file ? x.file + ". The file itself is kept once file storage is connected; these are the saved details." : "The details saved with " + x.id + ".", body: body,
      actions: [["Save as PDF", "white", function () { App.downloadPDF(x.id + ".pdf", { from: M.STUDIO, title: "Expense " + x.id, meta: [["Vendor", x.vendor], ["Date", M.day(x.day, true)], ["Category", x.cat], ["Paid with", x.pay], ["Receipt", x.file || (x.receipt ? "Added" : "Missing")]], columns: ["Item", "Amount"], rows: [[x.vendor + " (" + x.sub + ")", fmt(x.amt - (x.tax || 0))], ["Tax", fmt(x.tax || 0)]], totals: [["Total", fmt(x.amt)]], notes: x.notes ? [x.notes] : [] }); App.toast(x.id + ".pdf downloaded"); return false; }], ["Close", "dark"]] });
  }
  var waiting = null;
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-expense-action]"); if (!a) return;
    var x = UI.rec(a), act = a.getAttribute("data-expense-action");
    if (act === "receipt") { waiting = x.id; $("[data-expense-receipt-input]").click(); }
    if (act === "view") showReceipt(x);
    if (act === "duplicate") M.act(function (id) { return x.vendor + " duplicated as " + id; }, function () { var id = M.next("exp"), o = JSON.parse(JSON.stringify(x)); delete o.id; delete o.file; o.day = M.TODAY; o.receipt = false; o.at = Date.now(); M.put("exp", id, o); return id; });
  });
  var pickFile = $("[data-expense-receipt-input]");
  if (pickFile) pickFile.addEventListener("change", function () {
    var f = pickFile.files[0], id = waiting; waiting = null; pickFile.value = ""; if (!f || !id) return;
    if (badFile(f)) return App.toast(badFile(f));
    keepFile(id, f); M.act(f.name + " attached to " + M.get("exp", id).vendor, function () { M.put("exp", id, { receipt: true, file: f.name }); });
  });

  /* ================================================================== Add or edit an expense (MN-14, ?id=EXP-0214) */
  var form = $("[data-expense-form]"); if (!form) return;
  var input = $("[data-receipt-input]", form), drop = $("[data-receipt-drop]", form), f = function (n) { return form.elements[n]; };
  var id = UI.params.get("id"), old = id && M.get("exp", id), has = true, file = null, name = "adobe-receipt-nov.jpg", isSample = true, tried = false;
  if (M.REAL) UI.prepExpense(form, !old);
  function val(n) { var v = App.money(f(n).value); return isNaN(v) ? 0 : v; }
  function sum() { var t = val("amount") + val("tax"); $("[data-expense-total]").textContent = fmt(t); return M.r2(t); }
  /* The scan card only shows the sample scan; other files wait for the scanning service */
  function scan(count, note) {
    ["vendor", "date", "total", "category"].forEach(function (k) { if (!isSample) $('[data-scan-value="' + k + '"]').textContent = "—"; $('[data-scan-badge="' + k + '"]').hidden = !isSample; });
    $("[data-scan-count]").textContent = count; if (note) $("[data-receipt-note]").textContent = note;
  }
  function frame(src) {
    var img = $(".scan-frame__img", drop); if (img) img.remove();
    $("[data-receipt-paper]").hidden = !isSample; $("[data-receipt-hint]").hidden = isSample || !!src;
    if (src) { img = document.createElement("img"); img.className = "scan-frame__img"; img.alt = "Your receipt"; img.src = src; drop.appendChild(img); }
    $("[data-receipt-badge]").hidden = !isSample; $("[data-receipt-rescan]").hidden = !isSample; $("[data-receipt-remove]").hidden = !has;
    $("[data-receipt-pick-label]").textContent = has ? "Replace file" : "Choose file";
  }
  function use(x) {
    if (!x) return; if (badFile(x)) return App.toast(badFile(x));
    has = true; file = x; name = x.name; isSample = false;
    $("[data-receipt-name]").textContent = x.name; $("[data-receipt-meta]").textContent = (x.size > 1048576 ? (x.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(x.size / 1024)) + " KB") + " · added just now";
    scan("Not scanned", "Receipt scanning isn’t connected yet. Type the vendor, date and total below and we’ll save them with this file’s name.");
    frame(/^image\//.test(x.type) ? URL.createObjectURL(x) : ""); App.toast(x.name + " added");
  }
  function clear() {
    has = false; file = null; name = ""; isSample = false;
    $("[data-receipt-name]").textContent = "No receipt yet"; $("[data-receipt-meta]").textContent = "JPG, PNG or PDF up to 10 MB";
    scan("No receipt", "Drop a receipt on the frame or choose a file, then fill in the details below."); frame("");
  }
  function fill(x) {
    f("vendor").value = x.vendor; var label = M.REAL ? x.day : M.day(x.day, true);
    if (!M.REAL && !$$("option", f("date")).some(function (o) { return o.value === label; })) f("date").add(new Option(label)); f("date").value = label;
    f("category").value = x.cat; f("amount").value = fmt(M.r2(x.amt - (x.tax || 0))); f("tax").value = fmt(x.tax || 0); f("notes").value = x.notes || "";
    f("payment").value = M.REAL ? x.pay : /^Card/.test(x.pay) ? "Card ending 4417" : x.pay;
    f("billable").checked = !!x.billable; f("repeat").checked = x.repeat == null ? x.sub === "Subscription" : x.repeat; f("tax-report").checked = x.taxReport !== false;
  }
  if (old) {
    fill(old); clear(); has = old.receipt; name = old.file || "";
    if (has) { $("[data-receipt-name]").textContent = name || "Receipt added"; $("[data-receipt-meta]").textContent = "Saved with " + old.id; scan("Not scanned", "This receipt is saved with the expense. Replace it if you have a better copy."); }
    var kept = null; try { kept = sessionStorage.getItem("ax-receipt:" + old.id); } catch (err) { /* blocked */ } frame(kept || ""); sum();
    $("[data-save-another]").hidden = true;
  } else if (id) App.toast("We couldn’t find " + id + ", so this is a new expense.");
  if (M.REAL && !old) { clear(); sum(); }
  form.addEventListener("click", function (e) {
    if (e.target.closest("[data-receipt-pick], [data-receipt-drop]")) input.click();
    else if (e.target.closest("[data-receipt-rescan]")) { fill({ vendor: "Adobe", day: "2026-11-25", cat: "Software", amt: 59.99, pay: "Card", notes: f("notes").value, repeat: f("repeat").checked, billable: f("billable").checked, taxReport: f("tax-report").checked }); sum(); App.toast("Details filled in again from the sample receipt"); }
    else if (e.target.closest("[data-receipt-remove]")) { clear(); App.toast("Receipt removed"); }
  });
  drop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", function () { use(input.files[0]); input.value = ""; });
  ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("is-over"); }); });
  ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("is-over"); }); });
  drop.addEventListener("drop", function (e) { use(e.dataTransfer && e.dataTransfer.files[0]); });

  function check(c) {
    var v = c.value.trim(), msg = "";
    if (c.required && !v) msg = c.getAttribute("data-msg-required") || "Required";
    else if (c.hasAttribute("data-expense-money") && v) {
      var n = App.money(v);
      if (isNaN(n) || /[^0-9.,$\s]/.test(v)) msg = "Enter an amount like $59.99";
      else if (c.name === "amount" && n <= 0) msg = "Amount must be more than $0.00";
      else if (c.name === "tax" && n >= App.money(f("amount").value)) msg = "Tax should be less than the amount";
    }
    App.fieldError(c, msg); return !msg;
  }
  form.addEventListener("input", function (e) {
    if (e.target.name === "amount" || e.target.name === "tax") sum();
    if (tried && e.target.closest(".field")) check(e.target);
  });
  form.addEventListener("change", function (e) { if (tried && e.target.closest(".field")) check(e.target); });
  $$("[data-expense-money]", form).forEach(function (c) { c.addEventListener("blur", function () { var n = App.money(c.value); if (!isNaN(n) && n >= 0) c.value = fmt(n); sum(); }); });
  form.addEventListener("submit", function (e) {
    e.preventDefault(); tried = true;
    var bad = ["vendor", "date", "category", "amount", "tax"].filter(function (n) { return !check(f(n)); })[0];
    if (bad) { f(bad).focus(); App.toast("Check the highlighted fields"); return; }
    var nid = old ? old.id : M.next("exp"), vendor = f("vendor").value.trim(), cat = f("category").value, repeat = f("repeat").checked, tones = ["yellow", "lilac", "orange", "green", "neutral"], again = e.submitter && e.submitter.hasAttribute("data-save-another");
    var rec = { vendor: vendor, cat: cat, day: M.parseDay(f("date").value), amt: sum(), tax: val("tax"), pay: f("payment").value.replace("Card ending ", "Card ·"), receipt: has, file: name, notes: f("notes").value.trim(), repeat: repeat, billable: f("billable").checked, taxReport: f("tax-report").checked };
    if (!old || old.cat !== cat) rec.sub = repeat ? "Monthly" : "One-off";
    if (!old) { rec.by = "Paid " + UI.by(); rec.tone = tones[vendor.length % 5]; }
    function go() {
      M.act(again ? "Expense saved: " + vendor + " " + fmt(rec.amt) + ". Add the next one." : "", function () { M.put("exp", nid, rec); });
      if (!again) return UI.go("mn-13-expenses.html?saved=" + nid);
      f("vendor").value = f("notes").value = f("amount").value = ""; f("tax").value = "$0.00"; f("category").value = "";
      tried = false; sum(); clear(); f("vendor").focus();
    }
    /* keep the image for this tab before the page changes */
    if (file && /^image\//.test(file.type) && file.size <= 1500000) { var fr = new FileReader(); fr.onload = function () { try { sessionStorage.setItem("ax-receipt:" + nid, fr.result); } catch (x) { /* full */ } go(); }; fr.onerror = go; fr.readAsDataURL(file); } else go();
  });
})();
document.addEventListener("DOMContentLoaded", function () {
  var M = window.Money, id = window.MoneyUI.params.get("saved"), x = id && M.get("exp", id); if (!x || window.MoneyUI.kind !== "exp") return;
  App.toast("Expense saved: " + x.vendor + " " + M.fmt(x.amt)); history.replaceState(null, "", location.pathname);
});

/* ---- 60-insights ---------------------------------------------------------------- */
/* MN-15 profit and loss, MN-16 reports, MN-17 AI insights (part 60-insights) */
(function () {
  "use strict";
  var M = window.Money, UI = window.MoneyUI, $ = UI.$, $$ = UI.$$;
  function fmt(n) { return "$" + Math.round(n).toLocaleString("en-US"); }

  /* ---- MN-15 Profit and loss: period switcher ([data-pl-period] dropdown, app:select) ----
     November and October figures are the Figma ones; September and August are derived
     (they match the chart's bar and net-line heights). */
  var PL = {
    nov: { name: "November 2026", short: "Nov 2026", rev: [5840, 4120, 2520], exp: [1380, 1142, 800, 524, 480] },
    oct: { name: "October 2026", short: "Oct 2026", rev: [5410, 3820, 2305], exp: [1210, 1098, 690, 612, 480] },
    sep: { name: "September 2026", short: "Sep 2026", rev: [5120, 3600, 2160], exp: [1150, 1098, 655, 626, 480] },
    aug: { name: "August 2026", short: "Aug 2026", rev: [4830, 3380, 2020], exp: [1060, 1054, 640, 645, 480] }
  };
  var PREV = { nov: "oct", oct: "sep", sep: "aug" };
  /* Net-profit marker positions in the trend plot (Figma), for the tooltip */
  var MARK = { sep: [475.17, 127.69], oct: [598.5, 118], nov: [721.83, 106.05] };
  var REV_KEYS = ["book", "store", "inv"], EXP_KEYS = ["mkt", "sw", "sup", "trv", "rent"];
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function pct(a, b) { return b ? (a - b) / b * 100 : 0; }
  function fmtPct(p) { var v = Math.abs(p).toFixed(1); return v === "0.0" ? "0.0%" : (p > 0 ? "+" : "−") + v + "%"; }
  function totals(p) { var r = sum(p.rev), x = sum(p.exp); return { rev: r, exp: x, net: r - x, margin: (r - x) / r * 100 }; }
  function updatePL(key) {
    var root = $("[data-pl]"); if (!root || !PL[key]) return;
    var cur = PL[key], prev = PL[PREV[key]], c = totals(cur), p = totals(prev);
    var monthWord = prev.name.split(" ")[0];
    function out(name, text) { $$('[data-pl-out="' + name + '"]').forEach(function (el) { el.textContent = text; }); }
    function upDown(v) { return (v >= 0 ? "Up " : "Down ") + Math.abs(v).toFixed(1); }
    out("rev", fmt(c.rev)); out("exp", fmt(c.exp)); out("net", fmt(c.net));
    out("revCap", upDown(pct(c.rev, p.rev)) + "% vs " + monthWord);
    out("expCap", upDown(pct(c.exp, p.exp)) + "% vs " + monthWord);
    out("netCap", upDown(pct(c.net, p.net)) + "% vs " + monthWord);
    var m = Math.round(c.margin);
    out("margin", m + "%"); out("margin2", m + "%"); out("marginTip", m);
    out("marginCap", upDown(c.margin - p.margin).replace(/\.0$/, ".0") + " pts");
    out("tcap", (c.rev / 1000).toFixed(1).replace(/\.0$/, "") + "k / 16k"); out("tpct", Math.round(c.rev / 16000 * 100) + "%");
    out("range", cur.name + " vs " + prev.name); out("curHead", cur.short); out("prevHead", prev.short);
    // statement rows
    function line(k, a, b, kind) {
      var row = $('[data-line="' + k + '"]'); if (!row) return;
      var ch = pct(a, b), cls = Math.abs(ch) < 0.05 ? "flat" : (kind === "cost" ? (ch > 0 ? "bad" : "good") : (ch >= 0 ? "good" : "bad"));
      $("[data-cur]", row).textContent = fmt(a); $("[data-prev]", row).textContent = fmt(b);
      var chg = $("[data-chg]", row); chg.textContent = fmtPct(ch); chg.className = "change--" + cls;
    }
    line("rev", c.rev, p.rev); line("exp", c.exp, p.exp); line("net", c.net, p.net);
    REV_KEYS.forEach(function (k, i) { line(k, cur.rev[i], prev.rev[i]); });
    EXP_KEYS.forEach(function (k, i) { line(k, cur.exp[i], prev.exp[i], "cost"); });
    // category bars: widest = 92% of the card (Figma: 379.04 of 412)
    var max = Math.max.apply(null, cur.exp);
    EXP_KEYS.forEach(function (k, i) {
      var el = $('[data-cat="' + k + '"]'); if (!el) return;
      $("[data-cat-value]", el).textContent = fmt(cur.exp[i]) + " · " + Math.round(cur.exp[i] / c.exp * 100) + "%";
      $("[data-cat-fill]", el).style.setProperty("--w", (cur.exp[i] / max * 379.04).toFixed(2) + "px");
    });
    // chart tooltip moves to the chosen month's net marker
    var tip = $("[data-pl-tip]");
    if (tip && MARK[key]) { tip.textContent = fmt(c.net) + " net"; tip.style.left = (MARK[key][0] + 4.5 - 41) + "px"; tip.style.top = (MARK[key][1] - 29.5) + "px"; }
    root.setAttribute("data-period", key);
  }
  function exportPL(key) {
    var cur = PL[key], prev = PL[PREV[key]], c = totals(cur), p = totals(prev), file = "Profit-and-loss-" + cur.short.replace(" ", "-") + ".pdf";
    function row(n, a, b) { return [n, fmt(a), fmt(b), fmtPct(pct(a, b))]; }
    var rows = [row("Revenue", c.rev, p.rev)].concat(["Bookings", "Store orders", "Invoices"].map(function (n, i) { return row("  " + n, cur.rev[i], prev.rev[i]); }), [row("Expenses", c.exp, p.exp)], ["Marketing", "Software", "Supplies", "Travel", "Rent"].map(function (n, i) { return row("  " + n, cur.exp[i], prev.exp[i]); }));
    App.downloadPDF(file, { from: M.STUDIO, title: "Profit and loss", subtitle: cur.name + " compared with " + prev.name, columns: ["", cur.short, prev.short, "Change"], rows: rows, totals: [["Margin", Math.round(c.margin) + "%"], ["Net profit", fmt(c.net)]] });
    App.toast(file + " downloaded");
  }
  if (!M.REAL) document.addEventListener("app:select", function (e) {
    if (e.target.closest && e.target.closest("[data-pl-period]")) updatePL(e.detail.value);
  });
  if (!M.REAL) document.addEventListener("click", function (e) {
    var mk = e.target.closest("[data-month-marker]");
    if (mk && MARK[mk.getAttribute("data-month-marker")]) {
      var k = mk.getAttribute("data-month-marker");
      $$("[data-pl-period] .dropdown__item").forEach(function (x) { x.setAttribute("aria-checked", x.getAttribute("data-value") === k ? "true" : "false"); });
      updatePL(k);
    }
    if (e.target.closest("[data-pl-export]")) {
      var k2 = ($("[data-pl]") || document.body).getAttribute("data-period") || "nov";
      exportPL(k2);
    }
  });

  /* ---- MN-16 Reports: 7 / 30 / 90 day range ([data-report-range]) swaps "Revenue by source" ----
     30 days = Figma; 7 and 90 days are derived figures. */
  var RANGE = {
    "7": { total: 2880, change: "+4.1%", parts: [1420, 920, 540], label: "last 7 days" },
    "30": { total: 12480, change: "+8.2%", parts: [5840, 4120, 2520], label: "last 30 days" },
    "90": { total: 35350, change: "+11.6%", parts: [16200, 11950, 7200], label: "last 90 days" }
  };
  var currentRange = "30";
  document.addEventListener("click", function (e) {
    if (M.REAL) { if (e.target.closest("[data-report-schedule]")) schedule(); return; }
    var t = e.target.closest("[data-report-range]");
    if (t) {
      var card = t.closest("[data-report-source]"), r = RANGE[t.getAttribute("data-report-range")];
      currentRange = t.getAttribute("data-report-range");
      $$("[data-report-range]", card).forEach(function (x) { var on = x === t; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      $("[data-src-total]", card).textContent = fmt(r.total);
      $("[data-src-change]", card).textContent = r.change;
      ["book", "store", "inv"].forEach(function (k, i) {
        $('[data-src-value="' + k + '"]', card).textContent = fmt(r.parts[i]);
        $('[data-src-share="' + k + '"]', card).textContent = Math.round(r.parts[i] / r.total * 100) + "% of sales";
      });
      return;
    }
    if (e.target.closest("[data-report-export]")) {
      var d = RANGE[currentRange], file = "sales-report-" + currentRange + "-days.csv", csv = [["Sales report", d.label], [], ["Source", "Sales", "Share"]];
      ["Bookings", "Store orders", "Invoices"].forEach(function (n, i) { csv.push([n, fmt(d.parts[i]), Math.round(d.parts[i] / d.total * 100) + "%"]); });
      csv.push(["Total", fmt(d.total), "100%"], ["Change on the period before", d.change], [], ["This month", "", ""]);
      $$(".stat-card__text").forEach(function (c) { csv.push([c.children[0].textContent, c.children[1].textContent, c.children[2].textContent]); });
      csv.push([], ["Payment method", "Share"]); $$(".method-legend__item").forEach(function (m) { var t = $$("span", m); csv.push([t[0].textContent, t[1].textContent]); });
      csv.push([], ["Top customer", "Spent", "Purchases"]); $$(".rank-row").forEach(function (r) { csv.push([$(".rank-row__name", r).textContent, $(".rank-row__amount", r).textContent, $(".c-muted", r).textContent]); });
      App.downloadCSV(file, csv); App.toast("Sales report exported to " + file);
    }
    if (e.target.closest("[data-report-schedule]")) schedule();
  });
  /* The schedule is saved here; sending the report needs a mail service */
  function schedule() {
    var s = M.cfg("reportSchedule"), v = s || { every: "Every Monday", time: "8:00", range: "7" };
    function opts(a) { return a.map(function (x) { return [x, x]; }); }
    var acts = [["Cancel"], [s ? "Update schedule" : "Save schedule", "dark", function (d) {
      var n = { every: $("#rs-every", d).value, time: $("#rs-time", d).value, range: $("#rs-range", d).value };
      M.act("Report schedule saved: " + n.every.toLowerCase().replace("monday", "Monday").replace("friday", "Friday") + " at " + n.time + ". " + UI.EMAIL, function () { M.set("reportSchedule", n); }, { duration: 6000 });
    }]];
    if (s) acts.splice(1, 0, ["Turn off", "ghost", function () { M.act("Report schedule turned off", function () { M.set("reportSchedule", null); }); }]);
    App.makeDialog({ id: "schedule-dialog", title: "Schedule report", desc: s ? "Saved: " + s.every.toLowerCase().replace("monday", "Monday").replace("friday", "Friday") + " at " + s.time + ". It starts once email is connected." : "Get the sales report by email. It starts once email is connected.",
      body: UI.field("rs-every", "How often", UI.select("rs-every", opts(["Every day", "Every Monday", "Every Friday", "First day of the month"]), v.every)) + '<div class="form-row">' + UI.field("rs-time", "Time", UI.select("rs-time", opts(["7:00", "8:00", "9:00", "12:00", "17:00"]), v.time)) + UI.field("rs-range", "Covers", UI.select("rs-range", [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]], v.range)) + "</div>", actions: acts });
  }

  /* ---- MN-17 AI insights ---- */
  /* [data-insight-remind="INV-2038"] saves a reminder; the button follows the invoice */
  function insight() { $$("[data-insight-remind]").forEach(function (b) { var r = M.get("inv", b.getAttribute("data-insight-remind")), open = r && M.open(r); b.textContent = !open ? "No longer open" : r.reminder ? "Reminder saved" : "Send reminder"; b.disabled = !open || !!r.reminder; }); }
  insight(); M.onChange(insight);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-insight-remind]"); if (b) UI.remindInvoice(M.get("inv", b.getAttribute("data-insight-remind")));
    if (!M.REAL && e.target.closest("[data-insight-export]")) {
      App.downloadPDF("money-insights.pdf", { from: M.STUDIO, title: "Money insights", subtitle: "Cash forecast and this week’s insights", meta: [["Balance today", "$8,420"], ["Expected on 25 Dec", $(".value-row .t-num-l").textContent + " (" + $(".value-row .badge").textContent + ")"]], columns: ["Insight"], rows: $$("[data-insight]").map(function (i) { return [$(".insight__title", i).textContent + ". " + $(".insight__body", i).textContent]; }) });
      App.toast("money-insights.pdf downloaded");
    }
  });

  /* Ask about your money: answers are worked out from the records on this device. Open questions wait for the AI service. */
  function names(l) { return l.slice(0, 3).map(function (r) { return r.cust + "’s " + r.id + " (" + M.fmt(M.left(r), r.sym) + ", " + (r.status === "overdue" ? M.diff(r.due, M.TODAY) + " days overdue" : "due " + M.dueDay(r)) + ")"; }).join(", "); }
  function nov(l) { return l.filter(function (r) { return M.month(r.day || r.issued) === "nov"; }); }
  function add(l, f) { return l.reduce(function (t, r) { return t + f(r); }, 0); }
  var RULES = [
    [/owe|unpaid|overdue|outstanding|invoice/i, function () {
      var l = nov(M.list("inv")).filter(M.open).sort(function (a, b) { return (b.status === "overdue") - (a.status === "overdue") || M.left(b) - M.left(a); });
      return l.length ? UI.plural(l.length, "invoice") + " from this month " + (l.length === 1 ? "is" : "are") + " still open, " + M.fmt(add(l, M.left)) + " in total: " + names(l) + (l.length > 3 ? " and " + (l.length - 3) + " more." : ".") : "Nobody owes you money this month. Every invoice is paid.";
    }, [["Invoices", "mn-04-invoices.html"]]],
    [/forecast|december|next month|balance|payout/i, function () { var p = M.get("po", "PO-0112"); return "The forecast on this page expects $11,020 by 25 Dec, $2,600 more than today. Your next payout of " + M.fmt(p.net) + " is planned for " + M.day(M.poDay(p)) + "."; }, [["Payouts", "mn-09-payouts.html"]]],
    [/refund/i, function () { var l = nov(M.list("tx")).filter(function (t) { return t.refunded; }), w = M.list("tx").filter(function (t) { return t.status === "requested"; }).length; return "You have refunded " + M.fmt(add(l, function (t) { return t.refunded; })) + " across " + UI.plural(l.length, "transaction") + " this month. " + (w === 1 ? "1 refund request is" : w + " refund requests are") + " waiting for you."; }, [["Transactions", "mn-02-transactions.html"]]],
    [/quote/i, function () { var l = M.list("quote").filter(function (q) { return ["sent", "issued", "viewed"].indexOf(q.status) > -1; }); return UI.plural(l.length, "quote") + " waiting for a reply, " + M.fmt(add(l, function (q) { return q.total; })) + " in total."; }, [["Quotes", "mn-11-quotes.html"]]],
    [/expense|spend|spent|cost|biggest/i, function () {
      var l = nov(M.list("exp")), by = {}, all = add(l, function (x) { return x.amt; }); l.forEach(function (x) { by[x.cat] = (by[x.cat] || 0) + x.amt; });
      var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), one = l.slice().sort(function (a, b) { return b.amt - a.amt; })[0];
      return top.length ? top[0] + " is your biggest expense this month at " + M.fmt(by[top[0]]) + ", " + Math.round(by[top[0]] / all * 100) + "% of the " + M.fmt(all) + " you spent. The largest single cost is " + one.vendor + " at " + M.fmt(one.amt) + "." : "No expenses recorded this month.";
    }, [["Expenses", "mn-13-expenses.html"]]],
    [/profit|margin|revenue|sales|earn/i, function () { var c = totals(PL.nov), p = totals(PL.oct); return "Profit is " + fmt(c.net) + " this month, " + fmtPct(pct(c.net, p.net)) + " on October. Revenue is " + fmt(c.rev) + " and expenses are " + fmt(c.exp) + "; bookings changed by " + fmt(PL.nov.rev[0] - PL.oct.rev[0]) + "."; }, [["Profit and loss", "mn-15-profit.html"]]]
  ];
  function ask(q) {
    var card = $("[data-ask-card]"); if (!card || !q) return;
    if (UI.answered) UI.answered(card);
    var r = (UI.rules || RULES).filter(function (x) { return x[0].test(q); })[0];
    $("[data-ask-question]", card).textContent = q;
    $("[data-ask-text]", card).textContent = r ? r[1]() : "I can’t answer that yet. For now I can look up who owes you, expenses, profit, refunds, quotes and payouts. Open questions start working once AI is connected.";
    $("[data-ask-sources]", card).innerHTML = (r ? r[2] : [["Transactions", "mn-02-transactions.html"]]).map(function (s) { return '<a class="badge" href="' + s[1] + '">' + s[0] + "</a>"; }).join(" ");
  }
  document.addEventListener("click", function (e) {
    var s = e.target.closest("[data-ask]");
    if (s) ask(s.getAttribute("data-ask"));
    if (e.target.closest("[data-ask-focus]")) { var inp = $("[data-ask-input]"); if (inp) { inp.scrollIntoView({ block: "center", behavior: "smooth" }); inp.focus(); } }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest && e.target.closest("[data-ask-form]");
    if (!f) return;
    e.preventDefault();
    var inp = $("[data-ask-input]", f), q = inp.value.trim();
    if (!q) { inp.focus(); return; }
    ask(q); inp.value = "";
  });
  var digest = $("[data-digest-toggle]");
  function digestOn() { if (digest) digest.checked = M.cfg("digest", !M.REAL); }
  digestOn(); M.onChange(digestOn);
  if (digest) digest.addEventListener("change", function () {
    var on = digest.checked;
    M.act(on ? "Monday summary turned on. " + UI.EMAIL : "Monday summary turned off", function () { M.set("digest", on); });
  });
})();

/* "View customer" links open THAT customer. The name comes from the row or the Customer card; the
   address is filled in as soon as the link is pointed at, focused or clicked, so it also works for
   "open in new tab". People who are not in the customer list go to the customer list. */
(function () {
  "use strict";
  function point(e) {
    var a = e.target.closest && e.target.closest('a[href^="cu-02-customer.html"], a[data-cu-link]'); if (!a || !window.BK) return;
    var row = a.closest("[data-customer]"), card = a.closest('[aria-label="Customer"]'), el = card && card.querySelector(".t-body-m-medium");
    var name = row ? row.getAttribute("data-customer") : el ? el.textContent.trim() : ""; if (!name) return;
    var c = window.BK.customerByName(name);
    a.setAttribute("data-cu-link", ""); a.href = c ? "cu-02-customer.html?id=" + encodeURIComponent(c.id) : "cu-01-customers.html";
  }
  ["pointerover", "focusin", "click"].forEach(function (t) { document.addEventListener(t, point, true); });
})();
if (window.MoneyUI.start) window.MoneyUI.start();                   // a real account: js/money-real.js
