/* Money module behaviours (MN-01 .. MN-19). Loaded after js/app.js (deferred).
   Each section is its own IIFE; document-level delegation; init work runs on DOMContentLoaded (after App boot). */

/* ---- 00-shared ---------------------------------------------------------------- */
/* Shared Money glue. ?sent=1 (from the invoice / quote editors' send step) shows
   body[data-sent-toast] as a toast on arrival, then drops the param from the URL. */
(function () {
  document.addEventListener("DOMContentLoaded", function () {
    var params = new URLSearchParams(location.search);
    if (params.get("sent") !== "1") return;
    App.toast(document.body.getAttribute("data-sent-toast") || "Sent");
    params.delete("sent");
    history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : "") + location.hash);
  });
})();

/* ---- 10-overview ---------------------------------------------------------------- */
/* MN-01 overview: revenue range tabs ([data-revenue] > [data-range]) swap the headline and
   summary figures ([data-rev="key"]) and redraw the bars ([data-rev-plot]). 30 days is the
   Figma chart; 1 year (months), 3 year (quarters) and All time (years) are derived sample
   figures that add up with each other. An empty delta hides the badge (nothing to compare).
   [data-remind="Name"] sends an invoice reminder (toast, button -> "Reminded"). */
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
    var remind = e.target.closest("[data-remind]");
    if (remind && !remind.disabled) {
      remind.disabled = true; remind.textContent = "Reminded";
      App.toast("Reminder sent to " + remind.getAttribute("data-remind") + " for " + remind.getAttribute("data-invoice"), {
        action: "Undo", onAction: function () { remind.disabled = false; remind.textContent = "Remind"; }
      });
      return;
    }
  });
})();

/* ---- 20-transactions ---------------------------------------------------------------- */
/* Transactions (MN-02), transaction detail + refunds (MN-03, MN-10 / 10b / 10c) */
(function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(v) { return App.money ? App.money(v) : parseFloat(String(v).replace(/[^0-9.\-]/g, "")); }
  function fmt(n) { return App.fmtMoney ? App.fmtMoney(n) : "$" + n.toFixed(2); }

  /* Row click: tr[data-href] opens the detail unless a control inside was clicked */
  document.addEventListener("click", function (e) {
    var tr = e.target.closest && e.target.closest("tr[data-href]");
    if (!tr || e.target.closest("a, button, input, label, select, [data-dropdown]")) return;
    window.location.href = tr.getAttribute("data-href");
  });

  /* Bulk buttons: [data-tx-bulk-toast="{n} receipts downloaded"] uses the scope's selected rows */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-tx-bulk-toast]");
    if (!b) return;
    var scope = b.closest("[data-select-scope]");
    var n = scope ? $$("[data-select-row]:checked", scope).length : 0;
    App.toast(b.getAttribute("data-tx-bulk-toast").replace("{n}", n));
  });

  /* Date range select: no server data, so confirm the change */
  document.addEventListener("change", function (e) {
    if (e.target.matches && e.target.matches("[data-tx-range]")) App.toast("Showing " + e.target.value);
    if (e.target.matches && e.target.matches("[data-tx-note]")) App.toast("Note saved");
  });

  /* Amount inputs: clear error; label [data-tx-amount-label="Refund {amount}"] follows the value */
  document.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches("[data-tx-amount]")) return;
    App.fieldError(e.target, "");
    var d = e.target.closest("dialog"), lab = d && $("[data-tx-amount-label]", d);
    if (lab) { var n = money(e.target.value); lab.textContent = lab.getAttribute("data-tx-amount-label").replace("{amount}", fmt(isNaN(n) || n < 0 ? 0 : n)); }
  });

  function validAmount(inp) {
    var max = parseFloat(inp.getAttribute("data-max")), amt = money(inp.value);
    if (isNaN(amt) || amt <= 0) { App.fieldError(inp, "Enter an amount, like $20.00."); inp.focus(); return NaN; }
    if (amt > max + 0.001) { App.fieldError(inp, "You can refund up to " + fmt(max) + "."); inp.focus(); return NaN; }
    return Math.round(amt * 100) / 100;
  }

  var PAID = 82, NET = 79.35, refunded = 0;
  function applyRefund(amt) {
    refunded = Math.round((refunded + amt) * 100) / 100;
    var left = Math.round((PAID - refunded) * 100) / 100, full = left < 0.005;
    $$("[data-pay-status]").forEach(function (b) { b.className = "badge badge--" + (full ? "info" : "attention"); b.textContent = full ? "Refunded" : "Partially refunded"; });
    var line = $("[data-tx-refunded-line]"); if (line) line.hidden = false;
    var r = $("[data-tx-refunded]"); if (r) r.textContent = "−" + fmt(refunded);
    var net = $("[data-tx-net]"); if (net) net.textContent = (NET - refunded < 0 ? "−" : "") + fmt(Math.abs(NET - refunded));
    $$("[data-tx-amount]").forEach(function (i) {
      i.setAttribute("data-max", left.toFixed(2));
      i.value = fmt(left);
    });
    $$("[data-tx-amount-label]").forEach(function (l) { l.textContent = l.getAttribute("data-tx-amount-label").replace("{amount}", fmt(left)); });
    $$("[data-tx-refund-open]").forEach(function (b) { if (full) { b.disabled = true; b.textContent = "Refunded"; } });
    return full;
  }

  document.addEventListener("click", function (e) {
    /* Owner (MN-10) and AllinaX support (MN-10c) refunds */
    var c = e.target.closest && e.target.closest("[data-tx-refund-confirm]");
    if (c) {
      var d = c.closest("dialog"), inp = $("[data-tx-amount]", d), amt = validAmount(inp);
      if (isNaN(amt)) return;
      applyRefund(amt);
      var restock = $("[data-tx-restock]", d), notify = $("[data-tx-notify]", d);
      App.closeDialog(d);
      if (d.getAttribute("data-tx-refund") === "admin") {
        App.toast(fmt(amt) + " refunded by AllinaX support · logged in the audit log");
      } else {
        App.toast(fmt(amt) + " refunded to Visa ending 4242" + (restock && restock.checked ? " · 2 units back in stock" : "") + (notify && notify.checked ? " · Daniel notified" : ""));
      }
      return;
    }
    /* Customer refund request (MN-10b): validate, then show the sent step */
    var s = e.target.closest && e.target.closest("[data-tx-request-send]");
    if (s) {
      var dlg = s.closest("dialog"), ai = $("[data-tx-amount]", dlg), a = validAmount(ai);
      if (isNaN(a)) return;
      var reason = $("[data-tx-reason]", dlg).value, upd = $("[data-tx-updates]", dlg);
      $("[data-tx-sent-amount]", dlg).textContent = fmt(a);
      $("[data-tx-sent-reason]", dlg).textContent = reason;
      $("[data-tx-sent-text]", dlg).textContent = "Maya Chen’s business reviews it within 2 business days." + (upd && upd.checked ? " We’ll email daniel.okafor@mail.com when it’s approved." : "");
      $('[data-tx-step="form"]', dlg).hidden = true;
      $('[data-tx-step="sent"]', dlg).hidden = false;
      var badge = $("[data-tx-request-badge]"); if (badge) badge.hidden = false;
      var done = $('[data-tx-step="sent"] [data-dialog-close]', dlg); if (done) done.focus();
      App.toast("Refund request sent · " + fmt(a));
    }
  });

  /* Re-opening the request dialog starts at the form again */
  document.addEventListener("close", function (e) {
    var d = e.target; if (!d || !d.matches || !d.matches("[data-tx-request]")) return;
    var f = $('[data-tx-step="form"]', d), sent = $('[data-tx-step="sent"]', d);
    if (sent && !sent.hidden) { setTimeout(function () { f.hidden = false; sent.hidden = true; }, 200); }
  }, true);
})();

/* ---- 30-invoices ---------------------------------------------------------------- */
/* Invoices (MN-04 list, MN-06 detail, MN-07 send dialog, MN-18 record dialog, MN-06b pay page).
   Hooks:
   - Row menu: [data-invoice-duplicate] clones the row as a new draft (Undo); [data-invoice-remind] toasts.
   - dialog[data-send-dialog]: input[data-send-to] (validated email), [data-send-reminders]; button[data-send-confirm].
     Opened from a row (data-row-dialog="send-dialog") it updates that row: Draft -> Sent, delivery -> "Email · unopened".
     On a detail page ([data-invoice-detail]) it updates [data-inv-status] (Draft -> Sent), [data-delivery-status],
     the "sent" timeline step and [data-reminders-line].
   - dialog[data-record-dialog]: [data-record-amount|method|date|apply|customer|mark|email], button[data-record-confirm].
     On a detail page whose data-invoice matches "Apply to" it updates totals, badges and the timeline.
   - Pay page: button[data-pay-now] -> processing -> paid state ([data-pay-badge], [data-pay-label], [data-pay-text]). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function setBadge(el, variant, text) { if (!el) return; el.className = "badge" + (variant ? " badge--" + variant : ""); el.textContent = text; }
  function swapTag(row, from, to) {
    var tags = (row.getAttribute("data-tags") || "").split(/\s+/).filter(function (t) { return t && from.indexOf(t) === -1; });
    tags.push(to); row.setAttribute("data-tags", tags.join(" "));
  }
  function refresh(row) { var p = row && row.parentNode; if (p && p.id) App.refreshList(p); App.recount(); }

  /* ---- List: duplicate + remind -------------------------------------------------- */
  document.addEventListener("click", function (e) {
    var dup = e.target.closest("[data-invoice-duplicate]");
    var rem = e.target.closest("[data-invoice-remind]");
    if (!dup && !rem) return;
    var row = e.target.closest("[data-row]");
    if (!row) return;
    var dd = e.target.closest("[data-dropdown]");
    if (dd) { dd.classList.remove("is-open"); var tr = $("[data-dropdown-trigger]", dd); if (tr) tr.setAttribute("aria-expanded", "false"); }
    if (rem) { App.toast("Reminder for " + row.getAttribute("data-invoice") + " sent to " + row.getAttribute("data-email")); return; }
    var list = row.parentNode, max = 0;
    $$("[data-invoice]", list).forEach(function (r) { var n = parseInt((r.getAttribute("data-invoice") || "").replace(/\D/g, ""), 10); if (n > max) max = n; });
    var num = "INV-" + (max + 1), copy = row.cloneNode(true);
    copy.id = "row-" + num.toLowerCase();
    ["name", "invoice"].forEach(function (k) { copy.setAttribute("data-" + k, num); });
    copy.setAttribute("data-subject", "Invoice " + num + " from AllinaX · " + copy.getAttribute("data-amount"));
    swapTag(copy, ["draft", "sent", "paid", "overdue"], "draft");
    var link = $(".tx-ref", copy); if (link) link.textContent = num;
    var iss = $("[data-issued]", copy); if (iss) iss.textContent = "Created just now";
    var due = $("[data-due]", copy); if (due) due.textContent = "—";
    var dueSub = $("[data-due-sub]", copy); if (dueSub) dueSub.textContent = "Not sent yet";
    setBadge($("[data-status]", copy), "neutral", "Draft");
    setBadge($("[data-delivery]", copy), "", "Not sent");
    var cb = $("[data-select-row]", copy); if (cb) { cb.checked = false; cb.setAttribute("aria-label", "Select " + num); }
    $$('[aria-label^="Actions for"]', copy).forEach(function (b) { b.setAttribute("aria-label", "Actions for " + num); });
    copy.classList.remove("is-selected");
    list.insertBefore(copy, list.firstElementChild);
    refresh(copy);
    App.toast(row.getAttribute("data-invoice") + " duplicated as draft " + num, { action: "Undo", onAction: function () { copy.remove(); refresh(row); } });
  });

  /* ---- Send dialog (MN-07) ------------------------------------------------------ */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  document.addEventListener("app:rowdialog", function (e) {
    var dlg = e.target;
    if (!dlg.matches || !dlg.matches("[data-send-dialog]")) return;
    var row = e.detail.row, to = $("[data-send-to]", dlg);
    dlg._row = row;
    if (to) { to.value = row.getAttribute("data-email") || ""; App.fieldError(to, ""); }
  }, true); // app:rowdialog does not bubble
  document.addEventListener("click", function (e) {
    var op = e.target.closest('[data-dialog-open]');
    if (op) { var d = document.getElementById(op.getAttribute("data-dialog-open")); if (d && d.matches("[data-send-dialog]")) { d._row = null; var t = $("[data-send-to]", d); if (t) App.fieldError(t, ""); } }
    var btn = e.target.closest("[data-send-confirm]");
    if (!btn) return;
    var dlg = btn.closest("dialog"), to = $("[data-send-to]", dlg), email = to.value.trim();
    if (!email) { App.fieldError(to, "Enter the customer's email address"); to.focus(); return; }
    if (!EMAIL.test(email)) { App.fieldError(to, "Enter a valid email, like name@example.com"); to.focus(); return; }
    App.fieldError(to, "");
    var inv = ($('[data-fill="invoice"]', dlg) || {}).textContent || "Invoice";
    var reminders = ($("[data-send-reminders]", dlg) || {}).checked;
    var row = dlg._row && document.contains(dlg._row) ? dlg._row : null;
    if (!row && dlg.getAttribute("data-default-row") && document.body.getAttribute("data-state") === "send") row = $(dlg.getAttribute("data-default-row"));
    if (row) {
      var st = $("[data-status]", row);
      if (st && /draft/i.test(st.textContent)) {
        setBadge(st, "neutral", "Sent"); swapTag(row, ["draft"], "sent");
        var due = $("[data-due]", row), sub = $("[data-due-sub]", row), iss = $("[data-issued]", row);
        if (due && due.textContent === "—") { due.textContent = "Thu 24 Dec"; if (sub) sub.textContent = "In 14 days"; }
        if (iss) iss.textContent = iss.textContent.replace("Created", "Issued");
      }
      setBadge($("[data-delivery]", row), "", "Email · unopened");
      row.setAttribute("data-email", email);
      refresh(row);
    }
    var detail = $("[data-invoice-detail]");
    if (detail && !row) {
      var s = $("[data-inv-status]"); if (s && /draft/i.test(s.textContent)) setBadge(s, "neutral", "Sent");
      setBadge($("[data-delivery-status]"), "neutral", "Email · unopened");
      var stepSub = $('[data-step="sent"] [data-step-sub]'); if (stepSub) stepSub.textContent = "Email to " + email + " · just now";
      var rl = $("[data-reminders-line]"); if (rl) rl.textContent = reminders ? "Auto · 3 days before due" : "Off";
    }
    dlg.close();
    App.toast(inv + " sent to " + email);
  });
  document.addEventListener("input", function (e) {
    if (e.target.matches && e.target.matches("[data-send-to], [data-record-amount]")) App.fieldError(e.target, "");
  });

  /* ---- Record offline payment (MN-18) ------------------------------------------- */
  document.addEventListener("change", function (e) {
    var dlg = e.target.closest && e.target.closest("[data-record-dialog]");
    if (!dlg) return;
    if (e.target.matches("[data-record-customer]")) $$("[data-record-first]", dlg).forEach(function (el) { el.textContent = e.target.value.split(" ")[0]; });
    if (e.target.matches("[data-record-apply]")) {
      var o = e.target.options[e.target.selectedIndex], amt = $("[data-record-amount]", dlg);
      $$("[data-record-inv]", dlg).forEach(function (el) { el.textContent = o.value || "the invoice"; });
      if (o.getAttribute("data-balance") && amt) { amt.value = App.fmtMoney(parseFloat(o.getAttribute("data-balance"))); App.fieldError(amt, ""); }
    }
    if (e.target.matches("[data-record-method], [data-record-date]")) App.fieldError(e.target, "");
  });
  /* Opening the dialog on a detail page pre-fills what is still owed on that invoice */
  document.addEventListener("click", function (e) {
    var op = e.target.closest("[data-dialog-open]"), detail = $("[data-invoice-detail]");
    var dlg = op && document.getElementById(op.getAttribute("data-dialog-open"));
    if (!dlg || !detail || !dlg.matches("[data-record-dialog]")) return;
    var apply = $("[data-record-apply]", dlg), amt = $("[data-record-amount]", dlg);
    if (apply.value !== detail.getAttribute("data-invoice")) return;
    var left = parseFloat(detail.getAttribute("data-total")) - parseFloat(detail.getAttribute("data-paid"));
    amt.value = App.fmtMoney(Math.max(0, left)); App.fieldError(amt, "");
  });
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-record-confirm]");
    if (!btn) return;
    var dlg = btn.closest("dialog");
    var amtEl = $("[data-record-amount]", dlg), method = $("[data-record-method]", dlg), date = $("[data-record-date]", dlg), apply = $("[data-record-apply]", dlg);
    var opt = apply.options[apply.selectedIndex], balance = parseFloat(opt.getAttribute("data-balance"));
    var detail = $("[data-invoice-detail]");
    if (detail && detail.getAttribute("data-invoice") === opt.value) balance = parseFloat(detail.getAttribute("data-total")) - parseFloat(detail.getAttribute("data-paid"));
    var amt = App.money(amtEl.value), ok = true;
    if (isNaN(amt) || amt <= 0) { App.fieldError(amtEl, "Enter an amount above $0.00"); ok = false; }
    else if (!isNaN(balance) && amt > balance + 0.001) { App.fieldError(amtEl, "That's more than the " + App.fmtMoney(balance) + " left on " + opt.value); ok = false; }
    else { App.fieldError(amtEl, ""); amtEl.value = App.fmtMoney(amt); }
    if (!method.value) { App.fieldError(method, "Choose how you were paid"); ok = false; } else App.fieldError(method, "");
    if (!date.value) { App.fieldError(date, "Pick the payment date"); ok = false; } else App.fieldError(date, "");
    if (!ok) { var bad = $(".field--error input, .field--error select", dlg); if (bad) bad.focus(); return; }
    var mark = $("[data-record-mark]", dlg).checked, mail = $("[data-record-email]", dlg).checked;
    var first = ($("[data-record-first]", dlg) || {}).textContent || "The customer";
    if (detail && detail.getAttribute("data-invoice") === opt.value) applyPayment(detail, amt, method.value, date.value, mark);
    dlg.close();
    App.toast(App.fmtMoney(amt) + " recorded" + (opt.value ? " on " + opt.value : "") + (mail ? " · receipt sent to " + first : ""));
  });
  function applyPayment(detail, amt, method, date, mark) {
    var total = parseFloat(detail.getAttribute("data-total")), paid = parseFloat(detail.getAttribute("data-paid")) + amt;
    var left = Math.max(0, total - paid), full = left < 0.005;
    detail.setAttribute("data-paid", paid.toFixed(2));
    var t = function (sel, v) { var el = $(sel); if (el) el.textContent = v; };
    t("[data-paid-line]", App.fmtMoney(paid));
    t("[data-balance-line]", App.fmtMoney(left));
    t("[data-amount-due]", App.fmtMoney(left));
    var shortDate = date.replace(/ \d{4}$/, "");
    var step = $('[data-step="payment"]');
    if (step) { step.className = "fulfil__step is-done"; t('[data-step="payment"] [data-step-sub]', method + " · " + App.fmtMoney(amt) + " · " + shortDate); }
    var viewed = $('[data-step="viewed"]'); if (viewed) { viewed.classList.remove("is-next"); viewed.classList.add("is-done"); var vb = $(".btn", viewed); if (vb) vb.hidden = true; }
    if (full && mark) {
      setBadge($("[data-pay-status]"), "success", "Paid");
      setBadge($("[data-inv-status]"), "success", "Paid");
      setBadge($("[data-next-badge]"), "success", "Paid in full");
      var ps = $('[data-step="paid"]'); if (ps) { ps.className = "fulfil__step is-done"; t('[data-step="paid"] [data-step-sub]', "Closed " + shortDate); }
      t("[data-link-state]", "Closed · paid " + shortDate);
      $$("[data-unpaid-only]").forEach(function (b) { b.hidden = true; });
      $$("[data-paid-only]").forEach(function (b) { b.hidden = false; });
    } else {
      setBadge($("[data-pay-status]"), "attention", full ? "Payment recorded" : "Partially paid");
      setBadge($("[data-inv-status]"), "attention", full ? "Payment recorded" : "Partially paid");
      setBadge($("[data-next-badge]"), "attention", full ? "Next: mark as paid" : "Next: " + App.fmtMoney(left) + " left");
    }
  }

  /* ---- Customer pay page (MN-06b): no card form is designed, so Pay goes straight to the paid state */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pay-now]");
    if (!b || b.disabled) return;
    var txt = $("[data-pay-text]", b);
    b.disabled = true; b.setAttribute("aria-busy", "true"); txt.textContent = "Processing…";
    setTimeout(function () {
      b.removeAttribute("aria-busy");
      txt.textContent = "Paid · thank you";
      setBadge($("[data-pay-badge]"), "success", "Paid");
      var l = $("[data-pay-label]"); if (l) l.textContent = "Amount paid";
      App.toast("Payment received. A receipt is on its way to your email.");
    }, 900);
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
     actions ....... [data-doc-save] (draft toast), [data-doc-send] (validate, then dialog or href)
     discount/tax .. form[data-doc-adjust] inside a dialog: [data-adjust-discount] [data-adjust-type] [data-adjust-tax] */
(function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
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
    var n = $("[data-doc-number]", ed); if (n) out(ed, "number", n.value.trim() || "—");
    var issue = $("[data-doc-issue]", ed), terms = $("[data-doc-terms]", ed);
    if (issue && terms) {
      var start = parseDate(issue.value);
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
    if (o[0]) o[0].textContent = "Invoice " + num_ + " from AllinaX · " + tot + (due ? " due " + due : "");
    if (o[1]) o[1].textContent = "Your invoice " + num_ + " from AllinaX";
    if (o[2]) o[2].textContent = "AllinaX · invoice " + num_;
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
      var n = $("[data-doc-number]", ed);
      App.toast("Draft " + (n && n.value.trim() ? n.value.trim() + " " : "") + "saved");
      return;
    }
    if (e.target.closest("[data-doc-send]")) {
      e.preventDefault();
      if (!validate(ed)) { App.toast("Check the highlighted fields"); return; }
      var dlg = ed.getAttribute("data-send-dialog");
      if (dlg) App.openDialog(dlg, e.target.closest("[data-doc-send]"));
      else if (ed.getAttribute("data-send-href")) location.href = ed.getAttribute("data-send-href");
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
    if (tg) App.toast(e.target.getAttribute("aria-label") + (e.target.checked ? " on" : " off"));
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

  document.addEventListener("DOMContentLoaded", function () {
    $$("[data-doc-editor]").forEach(function (ed) { syncMeta(ed); recalc(ed); syncPay(); });
  });
})();

/* MN-08 payment links.
   [data-links] list scope (tbody id). Row: tr[data-row][data-link][data-tags="active|paid|expired|disabled"]
   with data-name, data-url; status badge [data-status].
   [data-link-toggle] (row menu) enables/disables a link; [data-link-delete] removes it with Undo;
   [data-link-bulk="disable|enable|delete"] acts on selected rows; chips carry [data-link-count="tag|all"].
   form[data-link-form] (create dialog): [data-link-name] (required) -> slug preview [data-link-slug],
   [data-link-kind] (fixed|any) shows [data-link-amount-wrap], [data-link-amount] (> 0), [data-link-usage],
   [data-link-target] (option data-person / data-avatar / data-sub). Adds a row at the top. */
(function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var LABEL = { active: ["Active", "badge--success"], paid: ["Paid", "badge--info"], expired: ["Expired", "badge--warning"], disabled: ["Disabled", "badge--neutral"] };
  var base = null;

  function list() { return $("[data-links]"); }
  function tally() {
    var t = { all: 0 }, l = list();
    if (!l) return t;
    $$("tr[data-link]", l).forEach(function (r) { t.all++; var k = r.getAttribute("data-tags"); t[k] = (t[k] || 0) + 1; });
    return t;
  }
  function refreshCounts() {
    if (!base) return;
    var now = tally();
    $$("[data-link-count]").forEach(function (el) {
      var k = el.getAttribute("data-link-count");
      el.textContent = Math.max(0, base.start[k] + (now[k] || 0) - (base.rows[k] || 0));
    });
    var act = $("[data-link-active-total]");
    if (act) act.textContent = Math.max(0, base.start.active + (now.active || 0) - (base.rows.active || 0));
    if (list() && list().id) App.refreshList(list());
  }
  function setStatus(row, tag) {
    row.setAttribute("data-tags", tag);
    var b = $("[data-status]", row), l = LABEL[tag];
    b.className = "badge " + l[1]; b.textContent = l[0];
    var t = $("[data-link-toggle]", row);
    if (t) t.textContent = tag === "disabled" ? "Enable link" : "Disable link";
  }
  function toggle(row, silent) {
    var tag = row.getAttribute("data-tags"), prev = tag;
    if (tag === "paid" || tag === "expired") { if (!silent) App.toast(row.getAttribute("data-name") + " is " + tag + " and can't be re-enabled"); return false; }
    setStatus(row, tag === "disabled" ? "active" : "disabled");
    refreshCounts();
    if (!silent) App.toast(row.getAttribute("data-name") + (prev === "disabled" ? " enabled" : " disabled"), { action: "Undo", onAction: function () { setStatus(row, prev); refreshCounts(); } });
    return true;
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-link-toggle]");
    if (t) { toggle(t.closest("tr")); return; }
    var d = e.target.closest("[data-link-delete]");
    if (d) {
      var row = d.closest("tr");
      var parent = row.parentNode, next = row.nextSibling;
      row.remove(); refreshCounts();
      App.toast(row.getAttribute("data-name") + " deleted", { action: "Undo", onAction: function () { parent.insertBefore(row, next); refreshCounts(); } });
      return;
    }
    var b = e.target.closest("[data-link-bulk]");
    if (b) {
      var scope = b.closest("[data-select-scope]"), act = b.getAttribute("data-link-bulk");
      var picked = $$("[data-select-row]:checked", scope).map(function (c) { return c.closest("tr"); });
      var n = 0, removed = [];
      picked.forEach(function (row) {
        var tag = row.getAttribute("data-tags");
        if (act === "delete") { removed.push([row, row.parentNode, row.nextSibling]); row.remove(); n++; }
        else if ((act === "disable" && tag === "active") || (act === "enable" && tag === "disabled")) { setStatus(row, act === "disable" ? "disabled" : "active"); n++; }
      });
      $$("[data-select-row]", scope).forEach(function (c) { c.checked = false; });
      if (App.updateSelection) App.updateSelection(scope);
      refreshCounts();
      var label = n + " link" + (n === 1 ? "" : "s");
      if (act === "delete") App.toast(label + " deleted", { action: "Undo", onAction: function () { removed.reverse().forEach(function (x) { x[1].insertBefore(x[0], x[2]); }); refreshCounts(); } });
      else App.toast(n ? label + " " + act + "d" : "No " + (act === "disable" ? "active" : "disabled") + " links selected");
    }
  });

  /* Create link dialog */
  function slugify(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "new-link"; }
  function syncForm(f) {
    var slug = "allinax.app/pay/" + slugify($("[data-link-name]", f).value);
    $$("[data-link-slug]", f).forEach(function (el) { if (el.tagName === "INPUT") el.value = slug; else el.textContent = slug; });
    var copy = $("[data-link-slug-copy]", f); if (copy) copy.setAttribute("data-copy", "https://" + slug);
    var fixed = $("[data-link-kind]", f).value === "fixed";
    $("[data-link-amount-wrap]", f).hidden = !fixed;
  }
  document.addEventListener("input", function (e) { var f = e.target.closest && e.target.closest("form[data-link-form]"); if (f) syncForm(f); });
  document.addEventListener("change", function (e) { var f = e.target.closest && e.target.closest("form[data-link-form]"); if (f) syncForm(f); });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-link-form]");
    if (!f) return;
    e.preventDefault();
    var nameI = $("[data-link-name]", f), amtI = $("[data-link-amount]", f), fixed = $("[data-link-kind]", f).value === "fixed";
    var name = nameI.value.trim(), amt = App.money(amtI.value), ok = true;
    if (!name) { App.fieldError(nameI, "Give the link a name."); ok = false; } else App.fieldError(nameI, "");
    if (fixed && !(amt > 0)) { App.fieldError(amtI, "Enter an amount above $0.00."); ok = false; } else App.fieldError(amtI, "");
    if (!ok) { (name ? amtI : nameI).focus(); return; }
    var slug = "allinax.app/pay/" + slugify(name);
    var tgt = $("[data-link-target]", f), o = tgt.options[tgt.selectedIndex];
    var person = o.getAttribute("data-person"), sub = o.getAttribute("data-sub") || "Open to anyone", av = o.getAttribute("data-avatar");
    var usage = $("[data-link-usage]", f).value;
    var tpl = $("#link-row-template");
    var row = tpl.content.firstElementChild.cloneNode(true);
    row.id = "row-link-" + Date.now();
    row.setAttribute("data-name", name); row.setAttribute("data-type", fixed ? "fixed" : "any");
    $("[data-cell=name]", row).textContent = name;
    $("[data-cell=url]", row).textContent = slug;
    $("[data-cell=person]", row).textContent = person || "Standalone";
    $("[data-cell=sub]", row).textContent = sub;
    var avEl = $("[data-cell=avatar]", row);
    if (av) { avEl.className = "avatar avatar--initials avatar--lilac"; avEl.textContent = av; }
    $("[data-cell=type]", row).textContent = fixed ? "Fixed amount" : "Customer chooses";
    $("[data-cell=usage]", row).textContent = usage;
    $("[data-cell=amount]", row).textContent = fixed ? App.fmtMoney(amt) : "Any amount";
    $$("[data-copy]", row).forEach(function (c) { c.setAttribute("data-copy", "https://" + slug); });
    $$("[aria-label]", row).forEach(function (c) { c.setAttribute("aria-label", c.getAttribute("aria-label").replace("{name}", name)); });
    list().insertBefore(row, list().firstChild);
    refreshCounts();
    f.closest("dialog").close();
    f.reset(); syncForm(f);
    App.toast("Payment link created", { action: "Copy link", onAction: function () { if (navigator.clipboard) navigator.clipboard.writeText("https://" + slug).catch(function () {}); } });
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (!list()) return;
    var start = {};
    $$("[data-link-count]").forEach(function (el) { start[el.getAttribute("data-link-count")] = parseInt(el.textContent, 10) || 0; });
    var act = $("[data-link-active-total]"); if (act && start.active == null) start.active = parseInt(act.textContent, 10) || 0;
    base = { start: start, rows: tally() };
    $$("form[data-link-form]").forEach(syncForm);
  });
})();

/* ---- 50-quotes-expenses ---------------------------------------------------------------- */
/* Quotes (MN-11, 19) and expenses (MN-13, 14). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STORE_KEY = "allinax.newExpenses";

  function closeMenu(el) {
    var dd = el.closest("[data-dropdown]");
    if (!dd) return;
    dd.classList.remove("is-open");
    var t = $("[data-dropdown-trigger]", dd); if (t) t.setAttribute("aria-expanded", "false");
  }
  function hasTag(row, tag) { return (" " + (row.getAttribute("data-tags") || "") + " ").indexOf(" " + tag + " ") > -1; }

  /* ---- Row menus: [data-show-for="draft sent"] items follow the row's state ----------
     State = row[data-status] (quotes) or row[data-receipt-state] (expenses).
     [data-show-invoiced] / [data-hide-invoiced] follow row[data-invoiced].            */
  document.addEventListener("click", function (e) {
    var trig = e.target.closest("[data-dropdown-trigger]");
    if (!trig) return;
    var row = trig.closest("[data-quote], [data-expense]");
    if (!row) return;
    var state = row.getAttribute("data-status") || row.getAttribute("data-receipt-state") || "";
    var inv = row.hasAttribute("data-invoiced");
    $$("[data-show-for]", trig.parentNode).forEach(function (it) {
      var ok = it.getAttribute("data-show-for").split(" ").indexOf(state) > -1;
      if (it.hasAttribute("data-show-invoiced")) ok = ok && inv;
      if (it.hasAttribute("data-hide-invoiced")) ok = ok && !inv;
      it.hidden = !ok;
    });
  }, true);

  /* ---- Chip totals: [data-chip-total="tag"] = Figma total + change in rows on this page.
     Also keeps [data-total-count] (pagination "of 21") in step. Re-runs on row add/remove. */
  function initCounts(list) {
    var card = list.closest("[data-select-scope]") || document;
    var chips = $$("[data-chip-total]", card), totals = $$("[data-total-count]", card);
    function count(tag) { return $$("[data-row]", list).filter(function (r) { return tag === "all" || hasTag(r, tag); }).length; }
    chips.concat(totals).forEach(function (el) {
      el._base = parseInt(el.textContent.replace(/[^0-9]/g, ""), 10) || 0;
      el._start = count(el.getAttribute("data-chip-total") || "all");
    });
    list._recount = function () {
      chips.concat(totals).forEach(function (el) {
        el.textContent = Math.max(0, el._base + count(el.getAttribute("data-chip-total") || "all") - el._start);
      });
      if (list._stats) list._stats();
    };
    new MutationObserver(function () { list._recount(); }).observe(list, { childList: true });
  }
  function refresh(list) { if (list._recount) list._recount(); if (window.App && App.refreshList) App.refreshList(list); }

  /* chips only re-filter; keep "Showing 1 – n" in step for our lists */
  document.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-filter-group] [data-filter]");
    if (!chip) return;
    var scope = chip.closest("[data-select-scope]"), list = scope && $("#quote-rows, #expense-rows", scope);
    if (list) setTimeout(function () { App.refreshList(list); }, 0);
  });

  document.addEventListener("change", function (e) {
    var s = e.target.closest && e.target.closest("[data-range-select]");
    if (s) App.toast("Showing " + s.value);
    var note = e.target.closest && e.target.closest("[data-note-save]");
    if (note) App.toast("Note saved");
  });

  /* ================================================================== Quotes list */
  var QS = {
    draft: { label: "Draft", cls: "badge", tag: "draft" },
    sent: { label: "Sent", cls: "badge badge--attention", tag: "sent" },
    viewed: { label: "Viewed", cls: "badge badge--info", tag: "sent" },
    accepted: { label: "Accepted", cls: "badge badge--success", tag: "accepted" },
    declined: { label: "Declined", cls: "badge badge--danger", tag: "declined" },
    expired: { label: "Expired", cls: "badge badge--warning", tag: "expired" }
  };
  var nextInvoice = 2047, nextQuote = 312;

  function snapshot(row) { return { st: row.getAttribute("data-status"), tags: row.getAttribute("data-tags"), inv: row.hasAttribute("data-invoiced"), follow: $("[data-follow]", row).textContent, sub: $("[data-quote-sub]", row).textContent }; }
  function restore(row, s) {
    setStatus(row, s.st, s.follow, s.sub);
    row.setAttribute("data-tags", s.tags);
    if (s.inv) row.setAttribute("data-invoiced", ""); else row.removeAttribute("data-invoiced");
    refresh(row.parentNode);
  }
  function setStatus(row, st, follow, sub) {
    var d = QS[st], b = $("[data-status]", row);
    row.setAttribute("data-status", st);
    row.setAttribute("data-tags", d.tag);
    b.className = d.cls; b.textContent = d.label;
    if (follow != null) $("[data-follow]", row).textContent = follow;
    if (sub != null) $("[data-quote-sub]", row).textContent = sub;
  }
  function change(row, st, follow, sub, msg) {
    var before = snapshot(row);
    setStatus(row, st, follow, sub);
    refresh(row.parentNode);
    App.toast(msg, { action: "Undo", onAction: function () { restore(row, before); } });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-quote-action]");
    if (!a) return;
    var row = a.closest("[data-quote]"), id = row.getAttribute("data-name"), email = row.getAttribute("data-email");
    closeMenu(a);
    switch (a.getAttribute("data-quote-action")) {
      case "send": change(row, "sent", "Opened 0×", "Valid until 24 Dec", id + " sent to " + email); break;
      case "resend":
        var prev = $("[data-follow]", row).textContent;
        $("[data-follow]", row).textContent = "Reminder sent";
        App.toast("Reminder sent to " + email, { action: "Undo", onAction: function () { $("[data-follow]", row).textContent = prev; } });
        break;
      case "accept": change(row, "accepted", "Ready to invoice", "Accepted today", id + " marked accepted"); break;
      case "decline": change(row, "declined", "Marked declined", "Declined today", id + " marked declined"); break;
      case "convert":
        var before = snapshot(row), inv = "INV-" + nextInvoice++;
        row.setAttribute("data-invoiced", "");
        $("[data-follow]", row).textContent = "Invoice " + inv;
        App.toast("Draft invoice " + inv + " created from " + id, { action: "Open invoice", onAction: function () { window.location.href = "mn-05-invoice.html"; } });
        row._undoConvert = before;
        break;
      case "duplicate":
        var copy = row.cloneNode(true), nid = "Q-0" + nextQuote++;
        copy.id = "row-" + nid.toLowerCase();
        copy.setAttribute("data-name", nid);
        copy.removeAttribute("data-invoiced");
        $(".cell-stack .t-body-m-medium", copy).textContent = nid;
        $("[data-quote-date]", copy).textContent = "Created today";
        var cb = $("[data-select-row]", copy); cb.checked = false; cb.setAttribute("aria-label", "Select " + nid);
        copy.classList.remove("is-selected");
        $("[data-dropdown-trigger]", copy).setAttribute("aria-label", "Actions for " + nid);
        setStatus(copy, "draft", "Not sent", "Not sent yet");
        row.parentNode.insertBefore(copy, row.parentNode.firstElementChild);
        if (App.initDropdowns) App.initDropdowns(copy);
        refresh(row.parentNode);
        App.toast(id + " duplicated as draft " + nid, { action: "Undo", onAction: function () { copy.remove(); refresh(row.parentNode); } });
        break;
      case "delete": App.removeRow(row, id + " deleted"); break;
    }
  });
  /* bulk "Send reminder" */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-quote-bulk]");
    if (!b) return;
    var scope = b.closest("[data-select-scope]"), rows = App.pickedRows(scope);
    if (!rows.length) return;
    var open = rows.filter(function (r) { return ["sent", "viewed", "expired", "draft"].indexOf(r.getAttribute("data-status")) > -1; });
    open.forEach(function (r) { if (r.getAttribute("data-status") === "draft") setStatus(r, "sent", "Opened 0×", "Valid until 24 Dec"); $("[data-follow]", r).textContent = "Reminder sent"; });
    rows.forEach(function (r) { $("[data-select-row]", r).checked = false; });
    App.updateSelection(scope);
    refresh($("#quote-rows"));
    var skipped = rows.length - open.length;
    App.toast(open.length + " reminder" + (open.length === 1 ? "" : "s") + " sent" + (skipped ? " · " + skipped + " already closed" : ""));
  });

  /* ================================================================== Quote detail */
  function qd() { return $("[data-quote-detail]"); }
  function badge(el, text, variant) { if (!el) return; el.className = "badge badge--" + variant; el.textContent = text; el.hidden = false; }
  function stepDone(name, sub) {
    var s = $('[data-quote-step="' + name + '"]');
    if (!s) return;
    s.classList.remove("is-due", "is-goal"); s.classList.add("is-done");
    if (sub) $("[data-step-sub]", s).textContent = sub;
  }
  var accepted = false, converted = false;
  function markAccepted(silent) {
    if (accepted) return;
    accepted = true;
    var s = $('[data-quote-step="accepted"]'), sub = $("[data-step-sub]", s).textContent;
    var st = $("[data-quote-status]"), hb = $("[data-quote-badge]"), nx = $("[data-quote-next]"), ls = $("[data-link-state]");
    var prev = { st: [st.className, st.textContent], hb: [hb.className, hb.textContent], nx: [nx.className, nx.textContent], ls: ls.textContent };
    stepDone("accepted", "Marked accepted by Maya Chen · just now");
    badge(st, "Accepted", "success"); badge(hb, "Accepted", "success"); badge(nx, "Next: convert to invoice", "attention");
    ls.textContent = "Accepted · link closed";
    if (silent) return;
    App.toast("Q-0311 marked accepted", { action: "Undo", onAction: function () {
      if (converted) return;
      accepted = false;
      s.classList.remove("is-done"); s.classList.add("is-due"); $("[data-step-sub]", s).textContent = sub;
      st.className = prev.st[0]; st.textContent = prev.st[1]; hb.className = prev.hb[0]; hb.textContent = prev.hb[1];
      nx.className = prev.nx[0]; nx.textContent = prev.nx[1]; ls.textContent = prev.ls;
    } });
  }
  document.addEventListener("click", function (e) {
    if (!qd()) return;
    var t;
    if ((t = e.target.closest("[data-quote-followup]"))) {
      $("[data-step-sub]", t.parentNode).textContent = "Follow-up sent just now · opened 2×";
      t.textContent = "Resend follow-up";
      if (!accepted) badge($("[data-quote-next]"), "Next: acceptance", "attention");
      App.toast("Follow-up sent to sofia.l@mail.com");
    } else if (e.target.closest("[data-quote-accept]")) {
      markAccepted(false);
    } else if (e.target.closest("[data-quote-convert]")) {
      if (converted) { window.location.href = "mn-05-invoice.html"; return; }
      converted = true;
      markAccepted(true);
      stepDone("converted", "Draft invoice INV-2047 created · just now");
      badge($("[data-quote-status]"), "Invoiced", "success");
      badge($("[data-quote-badge]"), "Converted", "success");
      badge($("[data-quote-next]"), "Done", "success");
      $("[data-convert-label]").textContent = "Open invoice";
      var go = setTimeout(function () { window.location.href = "mn-05-invoice.html"; }, 2600);
      App.toast("Draft invoice INV-2047 created · opening the editor", { action: "Stay here", duration: 2600, onAction: function () { clearTimeout(go); } });
    } else if (e.target.closest("[data-quote-duplicate]")) {
      App.toast("Q-0311 duplicated as draft Q-0312", { action: "Edit", onAction: function () { window.location.href = "mn-12-quote.html"; } });
    }
  });

  /* ================================================================== Expenses list */
  var nextExp = 219;
  function expenseStats(list) {
    var el = function (k) { return $('[data-expense-stat="' + k + '"]'); };
    var att = el("attached"), miss = el("missing");
    if (!att || !miss) return;
    var rows = function (state) { return $$("[data-expense]", list).filter(function (r) { return !state || r.getAttribute("data-receipt-state") === state; }).length; };
    var s0 = { all: rows(), added: rows("added"), missing: rows("missing") };
    var b = { attached: 8, total: 10, missing: 2, month: App.money(el("month").textContent) };
    var amt0 = $$("[data-expense]", list).reduce(function (t, r) { return t + App.money(r.getAttribute("data-amount")); }, 0);
    list._stats = function () {
      var a = Math.max(0, b.attached + rows("added") - s0.added), tot = Math.max(0, b.total + rows() - s0.all), m = Math.max(0, b.missing + rows("missing") - s0.missing);
      var pct = tot ? Math.round(a / tot * 100) : 0;
      att.textContent = a + " / " + tot;
      el("matched").textContent = pct + "% matched";
      el("pct").textContent = pct + "%";
      miss.textContent = m; el("missing-pill").textContent = m;
      var amt = $$("[data-expense]", list).reduce(function (t, r) { return t + App.money(r.getAttribute("data-amount")); }, 0);
      el("month").textContent = "$" + Math.round(b.month + amt - amt0).toLocaleString("en-US");
    };
  }
  function setReceipt(row, added) {
    var b = $("[data-receipt]", row);
    row.setAttribute("data-receipt-state", added ? "added" : "missing");
    b.className = "badge badge--" + (added ? "success" : "warning");
    b.textContent = added ? "Receipt added" : "Missing receipt";
    if (row.parentNode._stats) row.parentNode._stats();
  }
  var receiptRow = null;
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-expense-action]");
    if (!a) return;
    var row = a.closest("[data-expense]"), name = row.getAttribute("data-name"), id = row.id.replace("row-", "").toUpperCase();
    closeMenu(a);
    switch (a.getAttribute("data-expense-action")) {
      case "receipt": receiptRow = row; $("[data-expense-receipt-input]").click(); break;
      case "view": App.toast("Receipt for " + name + " (" + id + ") opened in a new tab"); break;
      case "duplicate":
        var copy = row.cloneNode(true), nid = "EXP-0" + nextExp++;
        copy.id = "row-" + nid.toLowerCase();
        $(".cell-stack .t-body-m-medium", copy).textContent = nid;
        $(".cell-stack .table__sub", copy).textContent = "Today";
        var cb = $("[data-select-row]", copy); cb.checked = false; cb.setAttribute("aria-label", "Select " + nid);
        copy.classList.remove("is-selected");
        row.parentNode.insertBefore(copy, row.parentNode.firstElementChild);
        if (App.initDropdowns) App.initDropdowns(copy);
        setReceipt(copy, false);
        refresh(row.parentNode);
        App.toast(name + " duplicated as " + nid, { action: "Undo", onAction: function () { copy.remove(); refresh(row.parentNode); } });
        break;
      case "delete": App.removeRow(row, name + " expense deleted"); break;
    }
  });
  document.addEventListener("change", function (e) {
    if (!e.target.matches || !e.target.matches("[data-expense-receipt-input]") || !receiptRow) return;
    var f = e.target.files[0], row = receiptRow;
    receiptRow = null; e.target.value = "";
    if (!f) return;
    setReceipt(row, true);
    App.toast(f.name + " attached to " + row.getAttribute("data-name"), { action: "Undo", onAction: function () { setReceipt(row, false); } });
  });

  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function shortDate(d) { return d.replace(/ \d{4}$/, ""); }
  function addSavedExpenses(list) {
    var saved;
    try { saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "[]"); } catch (err) { saved = []; }
    sessionStorage.removeItem(STORE_KEY);
    if (!saved.length) return;
    var tpl = $("[data-expense]", list), added = [];
    var tones = ["yellow", "lilac", "orange", "green", "neutral"];
    saved.forEach(function (x, i) {
      var r = tpl.cloneNode(true), nid = "EXP-0" + nextExp++;
      r.id = "row-" + nid.toLowerCase();
      r.setAttribute("data-tags", x.category.toLowerCase());
      r.setAttribute("data-category", x.category);
      r.setAttribute("data-name", x.vendor);
      r.setAttribute("data-amount", x.total);
      var cells = r.children;
      cells[1].innerHTML = '<div class="cell-stack"><span class="t-body-m-medium">' + nid + '</span><span class="table__sub">' + esc(shortDate(x.date)) + "</span></div>";
      cells[2].innerHTML = '<div class="cell-customer"><span class="avatar avatar--initials avatar--' + tones[(nextExp + i) % tones.length] + '">' + esc(x.vendor.slice(0, 2)) + '</span><div><span>' + esc(x.vendor) + '</span><span class="table__sub">Paid by Maya Chen</span></div></div>';
      cells[3].innerHTML = '<div class="cell-stack"><span class="t-body-m-medium">' + esc(x.category) + '</span><span class="table__sub">' + esc(x.notes ? x.notes.slice(0, 24) : (x.repeat ? "Monthly" : "One-off")) + "</span></div>";
      cells[5].innerHTML = '<span class="badge">' + esc(x.payment.replace("Card ending ", "Card ·")) + "</span>";
      cells[6].textContent = x.total;
      $("[data-select-row]", r).setAttribute("aria-label", "Select " + nid);
      $("[data-dropdown-trigger]", r).setAttribute("aria-label", "Actions for " + x.vendor);
      list.insertBefore(r, list.firstElementChild);
      if (App.initDropdowns) App.initDropdowns(r);
      setReceipt(r, !!x.receipt);
      added.push(r);
    });
    refresh(list);
    var last = saved[saved.length - 1];
    App.toast(saved.length === 1 ? "Expense saved: " + last.vendor + " " + last.total : saved.length + " expenses saved", {
      action: "Undo", onAction: function () { added.forEach(function (r) { r.remove(); }); refresh(list); }
    });
  }

  /* ================================================================== Add expense (MN-14) */
  function initAddExpense(form) {
    var input = $("[data-receipt-input]", form), drop = $("[data-receipt-drop]", form);
    var f = function (n) { return form.elements[n]; };
    var hasFile = true;
    function fmt(n) { return App.fmtMoney(isNaN(n) ? 0 : n); }
    function total() {
      var a = App.money(f("amount").value), t = App.money(f("tax").value);
      var sum = (isNaN(a) ? 0 : a) + (isNaN(t) ? 0 : t);
      $("[data-expense-total]").textContent = fmt(sum);
      return sum;
    }
    function setScan(on) {
      var vals = { vendor: f("vendor").value.trim() || "—", date: f("date").value ? f("date").value.replace(/^\w+ /, "") : "—", total: fmt(total()), category: f("category").value || "—" };
      Object.keys(vals).forEach(function (k) {
        $('[data-scan-value="' + k + '"]').textContent = on ? vals[k] : "—";
        var b = $('[data-scan-badge="' + k + '"]'); b.hidden = !on;
      });
      $("[data-scan-count]").textContent = on ? "4 fields read" : "No receipt";
    }
    function sizeLabel(bytes) { return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB"; }
    function useFile(file) {
      if (!file) return;
      if (!/^image\/|pdf$/.test(file.type) && !/\.(jpe?g|png|heic|pdf)$/i.test(file.name)) { App.toast("Use a JPG, PNG or PDF receipt"); return; }
      if (file.size > 10 * 1048576) { App.toast("That file is over 10 MB"); return; }
      hasFile = true;
      $("[data-receipt-name]").textContent = file.name;
      $("[data-receipt-meta]").textContent = sizeLabel(file.size) + " · uploaded just now";
      $("[data-receipt-badge]").hidden = false;
      $("[data-receipt-note]").textContent = "We read this receipt and checked it against the fields below. Check them before you save.";
      $("[data-receipt-paper]").hidden = false; $("[data-receipt-hint]").hidden = true;
      $("[data-receipt-pick-label]").textContent = "Replace file";
      $("[data-receipt-rescan]").hidden = false; $("[data-receipt-remove]").hidden = false;
      setScan(true);
      App.toast("Receipt scanned · 4 fields read");
    }
    function clearFile(silent) {
      hasFile = false;
      $("[data-receipt-name]").textContent = "No receipt yet";
      $("[data-receipt-meta]").textContent = "JPG, PNG or PDF up to 10 MB";
      $("[data-receipt-badge]").hidden = true;
      $("[data-receipt-note]").textContent = "Drop a receipt on the frame or choose a file. We read the vendor, date and total for you.";
      $("[data-receipt-paper]").hidden = true; $("[data-receipt-hint]").hidden = false;
      $("[data-receipt-pick-label]").textContent = "Choose file";
      $("[data-receipt-rescan]").hidden = true; $("[data-receipt-remove]").hidden = true;
      setScan(false);
      if (!silent) App.toast("Receipt removed");
    }
    form.addEventListener("click", function (e) {
      if (e.target.closest("[data-receipt-pick]") || e.target.closest("[data-receipt-drop]")) input.click();
      else if (e.target.closest("[data-receipt-rescan]")) { setScan(true); App.toast("Receipt scanned again · 4 fields read"); }
      else if (e.target.closest("[data-receipt-remove]")) clearFile();
    });
    drop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
    input.addEventListener("change", function () { useFile(input.files[0]); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("is-over"); }); });
    drop.addEventListener("drop", function (e) { useFile(e.dataTransfer && e.dataTransfer.files[0]); });

    function check(ctrl) {
      var v = ctrl.value.trim(), msg = "";
      if (ctrl.required && !v) msg = ctrl.getAttribute("data-msg-required") || "Required";
      else if (ctrl.hasAttribute("data-expense-money") && v) {
        var n = App.money(v);
        if (isNaN(n) || /[^0-9.,$\s]/.test(v)) msg = "Enter an amount like $59.99";
        else if (ctrl.name === "amount" && n <= 0) msg = "Amount must be more than $0.00";
        else if (ctrl.name === "tax" && n < 0) msg = "Tax can't be negative";
        else if (ctrl.name === "tax" && n >= App.money(f("amount").value)) msg = "Tax should be less than the amount";
      }
      App.fieldError(ctrl, msg);
      return !msg;
    }
    var tried = false;
    form.addEventListener("input", function (e) {
      if (e.target.name === "amount" || e.target.name === "tax") total();
      if (tried && e.target.closest(".field")) check(e.target);
      if (tried && e.target.name === "amount") check(f("tax"));
    });
    form.addEventListener("change", function (e) { if (tried && e.target.closest(".field")) check(e.target); });
    $$("[data-expense-money]", form).forEach(function (c) { c.addEventListener("blur", function () { var n = App.money(c.value); if (!isNaN(n) && n >= 0) c.value = App.fmtMoney(n); total(); }); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      tried = true;
      var bad = null;
      ["vendor", "date", "category", "amount", "tax"].forEach(function (n) { if (!check(f(n)) && !bad) bad = f(n); });
      if (bad) { bad.focus(); App.toast("Check the highlighted fields"); return; }
      var rec = { vendor: f("vendor").value.trim(), date: f("date").value, category: f("category").value, total: App.fmtMoney(total()),
                  payment: f("payment").value, notes: f("notes").value.trim(), repeat: f("repeat").checked, receipt: hasFile };
      var list; try { list = JSON.parse(sessionStorage.getItem(STORE_KEY) || "[]"); } catch (err) { list = []; }
      list.push(rec);
      sessionStorage.setItem(STORE_KEY, JSON.stringify(list));
      if (e.submitter && e.submitter.hasAttribute("data-save-another")) {
        App.toast("Expense saved: " + rec.vendor + " " + rec.total + " · add the next one");
        ["vendor", "notes"].forEach(function (n) { f(n).value = ""; });
        f("amount").value = ""; f("tax").value = "$0.00"; f("category").value = "";
        tried = false; total(); clearFile(true);
        f("vendor").focus();
        return;
      }
      window.location.href = "mn-13-expenses.html";
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var ql = $("#quote-rows");
    if (ql) initCounts(ql);
    var el = $("#expense-rows");
    if (el) { initCounts(el); expenseStats(el); addSavedExpenses(el); }
    var form = $("[data-expense-form]");
    if (form) initAddExpense(form);
  });
})();

/* ---- 60-insights ---------------------------------------------------------------- */
/* MN-09 payouts, MN-09b region, MN-15 profit and loss, MN-16 reports, MN-17 AI insights (part 60-insights) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function toast(msg, opts) { if (window.App && App.toast) App.toast(msg, opts); }
  function fmt(n) { return "$" + Math.round(n).toLocaleString("en-US"); }

  /* ---- MN-09 Payouts: row menu "Pay out now" / "Retry payout" ([data-payout-action]) ----
     Changes the row's status badge + data-tags (chip counts follow via data-tag-count),
     moves the amount between "Available to pay out" and "In transit", with Undo. */
  var BADGES = {
    scheduled: ["badge badge--attention", "Scheduled"],
    transit: ["badge badge--info", "In transit"],
    failed: ["badge badge--danger", "Failed"]
  };
  function setStatus(row, key) {
    var b = $("[data-status]", row);
    b.className = BADGES[key][0]; b.textContent = BADGES[key][1];
    row.setAttribute("data-tags", key);
    App.recount();
    App.refreshList(row.parentNode);
  }
  function addTo(sel, delta) {
    var el = $(sel); if (!el) return;
    el.textContent = App.fmtMoney(Math.max(0, App.money(el.textContent) + delta)).replace(/\.00$/, "");
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-payout-action]");
    if (!btn) return;
    var row = btn.closest("[data-row]"), id = row.getAttribute("data-id"), net = App.money(row.getAttribute("data-net"));
    var menu = btn.parentNode, next = btn.nextSibling, act = btn.getAttribute("data-payout-action");
    var before = row.getAttribute("data-tags");
    btn.remove();
    if (act === "now") {
      setStatus(row, "transit");
      addTo("[data-available-total]", -net); addTo("[data-transit-total]", net);
      toast(id + " paid out early · " + row.getAttribute("data-net") + " arrives in 1–2 days", { action: "Undo", onAction: function () {
        setStatus(row, before); addTo("[data-available-total]", net); addTo("[data-transit-total]", -net); menu.insertBefore(btn, next);
      } });
    } else if (act === "retry") {
      setStatus(row, "scheduled");
      toast(id + " scheduled again for Fri 11 Dec", { action: "Undo", onAction: function () { setStatus(row, before); menu.insertBefore(btn, next); } });
    }
  });

  /* ---- MN-09b: "Notify me when available" ([data-notify-region]) toggles with Undo ---- */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-notify-region]");
    if (!btn) return;
    var on = btn.getAttribute("aria-pressed") !== "true";
    function set(v) { btn.setAttribute("aria-pressed", v ? "true" : "false"); btn.textContent = v ? "We’ll notify you" : "Notify me when available"; }
    set(on);
    toast(on ? "We’ll email you when payouts launch in " + btn.getAttribute("data-notify-region") : "Notification turned off", { action: "Undo", onAction: function () { set(!on); } });
  });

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
  document.addEventListener("app:select", function (e) {
    if (e.target.closest && e.target.closest("[data-pl-period]")) updatePL(e.detail.value);
  });
  document.addEventListener("click", function (e) {
    var mk = e.target.closest("[data-month-marker]");
    if (mk && MARK[mk.getAttribute("data-month-marker")]) {
      var k = mk.getAttribute("data-month-marker");
      $$("[data-pl-period] .dropdown__item").forEach(function (x) { x.setAttribute("aria-checked", x.getAttribute("data-value") === k ? "true" : "false"); });
      updatePL(k);
    }
    if (e.target.closest("[data-pl-export]")) {
      var k2 = ($("[data-pl]") || document.body).getAttribute("data-period") || "nov";
      toast("Profit and loss · " + PL[k2].name + " exported as PDF");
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
    if (e.target.closest("[data-report-export]")) toast("Sales report (" + RANGE[currentRange].label + ") exported as CSV");
    if (e.target.closest("[data-report-schedule]")) toast("Sales report scheduled · every Monday at 8:00 by email", { action: "Undo", onAction: function () { toast("Schedule removed"); } });
  });

  /* ---- MN-17 AI insights ---- */
  // [data-insight-apply="toast"]: run the action once, button shows data-applied-label, Undo restores
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-insight-apply]");
    if (!b || b.disabled) return;
    var label = b.textContent;
    b.textContent = b.getAttribute("data-applied-label") || "Done"; b.disabled = true;
    toast(b.getAttribute("data-insight-apply"), { action: "Undo", onAction: function () { b.textContent = label; b.disabled = false; } });
  });
  // Ask about your money: suggestions ([data-ask]) and the input form ([data-ask-form]) answer in the card
  var ANSWERS = [
    { match: /owe|unpaid|overdue|invoice/i, text: "Two invoices are still open, $2,410.00 in total. Lucas Meyer’s INV-2038 ($1,250.00) is 5 days overdue, and Tomás Ruiz’s INV-2046 ($1,160.00) is due Sat 20 Dec.", src: [["Invoices", "mn-04-invoices.html"]] },
    { match: /expense|spend|cost|biggest/i, text: "Marketing is your biggest expense this month at $1,380, 32% of the $4,326 you spent. It’s up 14.0% on October; software is next at $1,142.", src: [["Profit and loss", "mn-15-profit.html"], ["Expenses", "mn-13-expenses.html"]] },
    { match: /forecast|december|next month|balance/i, text: "You’re on track for $11,020 by 25 Dec, $2,600 more than today. Your next payout of $2,310 is scheduled for Fri 4 Dec.", src: [["Cash forecast", "mn-17-ai.html"], ["Payouts", "mn-09-payouts.html"]] },
    { match: /profit|november|up/i, text: "Profit rose 9.5% to $8,154. Bookings added $430 and store orders $300, while expenses grew only 5.8%, mostly from marketing.", src: [["Profit and loss", "mn-15-profit.html"], ["Transactions", "mn-02-transactions.html"]] }
  ];
  function ask(q) {
    var card = $("[data-ask-card]"); if (!card || !q) return;
    var a = ANSWERS.filter(function (x) { return x.match.test(q); })[0] ||
      { text: "Here’s the short version for this month: $12,480 in revenue, $4,326 in expenses and $8,154 profit (65% margin). Try one of the suggestions for more detail.", src: [["Profit and loss", "mn-15-profit.html"]] };
    $("[data-ask-question]", card).textContent = q;
    var ans = $("[data-ask-answer]", card), txt = $("[data-ask-text]", card), srcs = $("[data-ask-sources]", card);
    ans.classList.add("is-thinking"); txt.textContent = "Looking at your money…";
    clearTimeout(ask._t);
    ask._t = setTimeout(function () {
      ans.classList.remove("is-thinking"); txt.textContent = a.text;
      srcs.innerHTML = "";
      a.src.forEach(function (s, i) { var l = document.createElement("a"); l.className = "badge"; l.href = s[1]; l.textContent = s[0]; if (i) srcs.appendChild(document.createTextNode(" ")); srcs.appendChild(l); });
    }, 600);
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
  document.addEventListener("change", function (e) {
    var t = e.target.closest && e.target.closest("[data-digest-toggle]");
    if (!t) return;
    var on = t.checked;
    toast(on ? "Monday summary turned on" : "Monday summary turned off", { action: "Undo", onAction: function () { t.checked = !on; } });
  });
})();
