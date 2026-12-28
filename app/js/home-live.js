/* ==========================================================================
   home-live.js: Home actions that change data (deferred, after app.js, store-data.js,
   business-data.js and bookings-data.js). js/home.js draws the Ask AI panel, the offer
   dialog and the drafts panel and calls window.HomeLive when the owner confirms.

   - All tasks dialog ........ [data-home-tasks]; tasks marked done stay done
   - Periods ................. [data-home="health"], [data-home="bookings"], [data-home="revenue"]
   - Offer ................... becomes a real discount (App.store)
   - Drafts .................. become products (App.store) and services (BK)
   - Publish (HM-02) ......... [data-home-publish], shares App.site with Business page
   Saved in localStorage "ax-home" { v: 1, done: {task: 1}, dismissed, offer }.
   Without saved changes the page looks exactly as designed.
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var H = (window.HomeLive = {}), S = App.store, BK = window.BK, W = App.site, KEY = "ax-home";
  var data = { v: 1, done: {} };
  try { var d0 = JSON.parse(localStorage.getItem(KEY)); if (d0 && d0.v === 1) { data = d0; data.done = data.done || {}; } } catch (e) { /* storage off */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }
  function esc(s) { return S.esc(s); }

  /* ---- Needs attention and all tasks ------------------------------------------ */
  var REAL = !!(window.AllinaxAccount && AllinaxAccount.real);        // js/home-real.js draws Home for a real account
  var TASKS = REAL ? [] : [
    { id: "ship", n: 3, icon: "i-shopping-bag-20", title: "3 orders to ship", meta: "Oldest was placed 2 days ago", href: "st-03-orders.html" },
    { id: "stock", n: 1, icon: "i-palette-20", title: "Low stock: Rose Facial Oil", meta: "4 left, reorder soon", href: "st-05-inventory.html" },
    { id: "invoices", n: 2, icon: "i-wallet-20", title: "2 invoices are overdue", meta: "$1,120 waiting for payment", href: "mn-04-invoices.html" },
    { id: "reviews", n: 2, icon: "i-sparkles-20 icon--flip-y", title: "2 new reviews", meta: "Reply to keep your rating high", href: "gr-06-reviews.html" },
    { id: "message", n: 1, icon: "i-message-20", title: "1 unread message", meta: "Sofia Lindqvist asks about order #1042", href: "ms-02-conversation.html?c=sofia" }
  ];
  function open() { return TASKS.filter(function (t) { return !data.done[t.id]; }); }
  function paintTasks() {
    var card = $(".hm-attention"); if (!card) return;
    var left = open(), n = left.reduce(function (a, t) { return a + t.n; }, 0), b = $(".badge-count", card);
    b.textContent = n; b.setAttribute("aria-label", n + (n === 1 ? " task" : " tasks"));
    $$(".list-item", card).forEach(function (a, i) { a.hidden = !!data.done[TASKS[i].id]; });
    var none = $("[data-tasks-none]", card);
    if (!$$(".list-item", card).some(function (a) { return !a.hidden; })) { if (!none) { none = document.createElement("p"); none.className = "t-body-s c-muted"; none.setAttribute("data-tasks-none", ""); $(".list", card).appendChild(none); } none.textContent = n ? "Nothing else here. See all tasks for the rest." : "All done. New tasks show up here."; }
    else if (none) none.remove();
  }
  function rowHTML(t) {
    var off = data.done[t.id];
    return '<li class="home-task' + (off ? " is-done" : "") + '"><input class="checkbox checkbox--ink" type="checkbox" data-home-done="' + t.id + '"' + (off ? " checked" : "") + ' aria-label="Mark done: ' + esc(t.title) + '">' +
      '<span class="icon icon--20 ' + t.icon + ' list-item__icon" aria-hidden="true"></span>' +
      '<span class="list-item__text"><span class="list-item__title">' + esc(t.title) + '</span><span class="list-item__meta">' + esc(t.meta) + "</span></span>" +
      '<a class="btn btn--surface btn--md" href="' + t.href + '" aria-label="Open: ' + esc(t.title) + '">Open</a></li>';
  }
  function tasksDesc() { var n = open().reduce(function (a, t) { return a + t.n; }, 0); return n ? n + (n === 1 ? " thing is" : " things are") + " waiting on you. Tick what you have handled." : "Everything is handled."; }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-home-tasks]")) return;
    e.preventDefault();
    App.makeDialog({ id: "home-tasks", title: "All tasks", desc: tasksDesc(), body: '<ul class="home-tasks">' + TASKS.map(rowHTML).join("") + "</ul>", actions: [["Close", "dark"]] });
  });
  document.addEventListener("change", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-home-done"); if (!id) return;
    if (e.target.checked) data.done[id] = 1; else delete data.done[id];
    save(); e.target.closest(".home-task").classList.toggle("is-done", e.target.checked);
    $("#home-tasks .dialog__desc").textContent = tasksDesc(); paintTasks();
  });

  /* ---- Periods ------------------------------------------------------------------- */
  function keep(el) { if (el._was == null) el._was = el.innerHTML; }
  function html(el, v) { keep(el); el.innerHTML = v == null ? el._was : v; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  /* Business health: sample scores per period; month figures match Money and Bookings */
  function health(card, which) {
    var P = { "Today": [81, "3% higher than yesterday", ["Revenue today", "$1,284"], ["Bookings", "8"]],
      "This week": null, "This month": [86, "5% higher than last month", ["Revenue", "$12,480"], ["Bookings", String(BK.inMonth(BK.TODAY.slice(0, 7)).filter(function (b) { return b.status !== "cancelled"; }).length)]] }[which];
    var score = P ? P[0] : 84, ticks = $$(".gauge__tick", card), on = Math.round(ticks.length * score / 100), pill = $(".trend-pill", card), stats = $$(".hm-health__stats .stat", card);
    ticks.forEach(function (t, i) { t.classList.toggle("gauge__tick--yellow", i < on && i < 19); t.classList.toggle("gauge__tick--orange", i < on && i >= 19); });
    $(".gauge__value", card).textContent = score; $(".gauge", card).setAttribute("aria-label", "Business health score " + score + " out of 100");
    html(pill, P && '<span class="icon i-arrow-up-right" aria-hidden="true"></span>' + P[1]);
    [0, 1].forEach(function (i) { html(stats[i], P && '<span class="stat__label t-overline">' + P[2 + i][0] + '</span><span class="t-title-m">' + P[2 + i][1] + "</span>"); });
  }

  /* Bookings: tomorrow and this week are counted from the calendar */
  var BANDS = [[0, 720], [720, 840], [840, 1440]];
  function counted(days) {
    var used = [0, 0, 0], room = [0, 0, 0], n = 0, all = [], over = function (a, b, c, d) { return Math.max(0, Math.min(b, d) - Math.max(a, c)); };
    days.forEach(function (iso) {
      var h = BK.hoursOn(iso), list = BK.onDay(iso).filter(function (b) { return b.status !== "cancelled"; }); n += list.length; all = all.concat(list);
      if (h) BK.staff().forEach(function (m) { var s = BK.staffHours(m, BK.dow(iso)); if (s[2]) BANDS.forEach(function (x, i) { room[i] += over(BK.mins(s[0] > h.open ? s[0] : h.open), BK.mins(s[1] < h.close ? s[1] : h.close), x[0], x[1]); }); });
      list.forEach(function (b) { var a = BK.mins(b.start); BANDS.forEach(function (x, i) { used[i] += over(a, a + +b.mins, x[0], x[1]); }); });
    });
    var sum = function (a) { return a[0] + a[1] + a[2]; }, pc = function (u, r) { return r ? Math.min(100, Math.round(u / r * 100)) : 0; };
    return { n: n, first: all.map(function (b) { return b.start; }).sort()[0], total: pc(sum(used), sum(room)), band: used.map(function (u, i) { return pc(u, room[i]); }) };
  }
  function bookings(card, which) {
    var c = which === "Today" ? null : counted(which === "Tomorrow" ? [BK.addDays(BK.TODAY, 1)] : [0, 1, 2, 3, 4, 5, 6].map(function (i) { return BK.addDays(BK.monday(BK.TODAY), i); }));
    var h = c && which === "Tomorrow" && BK.hoursOn(BK.addDays(BK.TODAY, 1)), closed = which === "Tomorrow" && !h, chips = $$(".time-chip", card), meters = $$(".meter-row", card);
    html($(".card__title", card), c && (which === "Tomorrow" ? "Bookings tomorrow" : "Bookings this week"));
    html($(".t-num-2xl", card), c && String(c.n));
    html($(".t-num-2xl", card).closest(".row").nextElementSibling, c && (closed ? "Closed tomorrow" : (which === "Tomorrow" ? (c.n ? "First at " + c.first : "Nothing booked yet") : "Mon to Sun") + " · " + c.total + "% filled"));
    meters.forEach(function (r, i) {
      html(r); if (!c) return;
      var seg = $$(".meter__seg", r), tint = ["lilac", "orange", "green"][i], on = Math.round(seg.length * c.band[i] / 100);
      seg.forEach(function (s, k) { s.className = "meter__seg" + (k < on ? " meter__seg--" + tint : ""); }); r.lastElementChild.textContent = c.band[i] + "%";
    });
    var box = meters[0].parentNode; if (!box._label) box._label = box.getAttribute("aria-label");
    box.setAttribute("aria-label", c ? "Capacity filled: morning " + c.band[0] + "%, midday " + c.band[1] + "%, afternoon " + c.band[2] + "%" : box._label);
    var clock = '<span class="icon i-clock" aria-hidden="true"></span>';
    html(chips[0], h ? "Opens " + h.open + clock : null); html(chips[1], h ? "Closes " + h.close + clock : null); chips[0].parentNode.hidden = closed;
  }

  /* Revenue: sample figures. Day matches "Revenue today"; Month matches Money > Reports */
  var REV = {
    Day: { sub: "Today, by source", total: "$1,284", up: "+18%", vs: "vs yesterday", split: ["$760", "$340", "$184"], unit: "hour",
      cols: [["8 am", 4, 0, 0], ["10 am", 9, 4, 0], ["12 pm", 0, 0, 0], ["2 pm", 0, 0, 0], ["4 pm", 0, 0, 0], ["6 pm", 0, 0, 0], ["8 pm", 0, 0, 0]] },
    Month: { sub: "Last 30 days, by source", total: "$12,480", up: "+8.2%", vs: "vs previous 30 days", split: ["$5,840", "$4,120", "$2,520"], unit: "week",
      cols: [["Week 1", 5, 4, 3], ["Week 2", 6, 4, 2], ["Week 3", 7, 5, 3], ["Week 4", 8, 6, 3]] }
  };
  function revenue(card, which) {
    var R = REV[which], chart = $(".dot-chart", card), dots = function (n, k) { return '<span class="dot-chart__seg">' + new Array(n + 1).join('<img src="assets/img/chart-dot-row-' + k + '.svg" alt="">') + "</span>"; };
    html($(".card__subtitle", card), R && R.sub); html($(".t-num-xl", card), R && R.total);
    html($(".delta", card), R && '<span class="t-body-m-medium c-green">' + R.up + '</span><span class="t-body-s c-muted">' + R.vs + "</span>");
    $$(".legend-stat .t-title-m", card).forEach(function (el, i) { html(el, R && R.split[i]); });
    html(chart, R && R.cols.map(function (c) { return '<div class="dot-chart__day"><div class="dot-chart__stack">' + dots(c[3], 3) + dots(c[2], 2) + dots(c[1], 1) + '</div><span class="dot-chart__label t-overline">' + c[0] + "</span></div>"; }).join(""));
    if (!chart._label) chart._label = chart.getAttribute("aria-label");
    chart.setAttribute("aria-label", R ? "Revenue per " + R.unit + ", stacked by bookings, store and invoices. Total " + R.total + "." : chart._label);
  }
  document.addEventListener("app:select", function (e) {
    var card = e.target.closest("[data-home]"), k = card && card.getAttribute("data-home");
    if (k === "health") health(card, e.detail.value); if (k === "bookings") bookings(card, e.detail.value);
  });
  document.addEventListener("app:tabchange", function (e) { var card = e.target.closest('[data-home="revenue"]'); if (card) revenue(card, e.detail.value); });

  /* ---- AI insight: dismissed or acted on ------------------------------------------ */
  function paintInsight() {
    var card = $(".hm-ai"), cta = $("[data-ai-insight-cta]"), code = data.offer; if (!card) return;
    if (data.dismissed) card.classList.add("is-dismissed");
    if (cta && code && S.discount(code)) { var a = document.createElement("a"); a.className = cta.className; a.href = "st-08-discount.html?id=" + encodeURIComponent(code); a.textContent = "View offer"; cta.replaceWith(a); }
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".hm-ai [data-dismiss]")) return;
    data.dismissed = true; save();
    var undo = $$(".toast__action").pop(); if (undo) undo.addEventListener("click", function () { data.dismissed = false; save(); });
  });

  /* ---- Offer (HM-04): a real discount ------------------------------------------------ */
  H.offer = function (o) {                                           // { name, pct, applies, days, time, email, ends }
    var base = (o.name.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean)[0] || "OFFER").slice(0, 12) + o.pct, code = base, i = 2;
    if (base.length < 3) base = code = "OFFER" + o.pct;
    while (S.discount(code)) code = base + "-" + i++;
    S.change(function (d) {
      delete d.removedDiscounts[code];
      d.newDiscounts.unshift({ code: code, name: o.name, type: "Percentage off", value: String(o.pct), used: 0, max: 0, start: S.TODAY, end: o.ends ? (REAL ? S.addDays(S.TODAY, 28) : "2027-01-21") : "", startTime: "", endTime: "", status: "Active", applies: o.applies + " · " + o.days + ", " + o.time.charAt(0).toLowerCase() + o.time.slice(1), customers: "Everyone", min: "", once: false, combine: false, edited: true });
    });
    data.offer = code; save(); paintInsight();
    App.toast(S.saved ? "“" + o.name + "” is active with code " + code + "." + (o.email ? " Emails send once email is connected." : "") : "This browser could not save the offer. Free some space and try again", { action: "View offer", onAction: function () { location.href = "st-08-discount.html?id=" + encodeURIComponent(code); }, duration: 7000 });
  };

  /* ---- Drafts (HM-05): real products and services -------------------------------------- */
  function same(a, b) { return a.trim().toLowerCase() === b.trim().toLowerCase(); }
  H.addDrafts = function (list) {
    var fresh = [], kept = 0;
    list.forEach(function (d) {
      var there = d.group === "Products" ? S.products().some(function (p) { return same(p.name, d.name); }) : BK.services().some(function (s) { return same(s.name, d.name); });
      if (there) { kept++; return; }
      if (d.group === "Products") {
        var bits = d.meta.split("·").map(function (x) { return x.trim(); }), qty = parseInt((d.meta.match(/(\d+) in stock/) || [])[1] || "0", 10), stem = d.name.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).map(function (w) { return w[0]; }).join("").slice(0, 4) || "NEW", size = (bits[0].match(/\d+/) || ["01"])[0], sku = stem + "-" + size, k = 2;
        while (S.product(sku)) sku = stem + "-" + size + "-" + k++;
        S.change(function (db) { delete db.removed[sku]; delete db.products[sku]; db.added.unshift({ id: sku, sku: sku, name: d.name, pack: bits[0], category: bits[1] && !/in stock/.test(bits[1]) ? bits[1] : "Skincare", price: d.price, onhand: qty, reserved: 0, incoming: 0, max: Math.max(20, qty), reorder: 10, img: d.img, status: "Active", location: S.shipping().location }); });
      } else {
        var id = BK.newServiceId(d.name), mins = parseInt((d.meta.match(/(\d+) min/) || [])[1] || "60", 10);
        BK.saveService(id, { id: id, name: d.name, cat: /brow|lash/i.test(d.name) ? "brows" : /massage/i.test(d.name) ? "massage" : "facials", mins: mins, buf: 10, price: d.price, depType: "No deposit", dep: 0, bal: "At the appointment", staff: ["Maya Chen"], notice: "4 hours", ahead: "60 days ahead", online: true, approval: false, addons: true, feature: false, month: 0, desc: d.meta.split("·").slice(1).join("·").trim(), questions: [], own: true });
      }
      fresh.push(d);
    });
    var msg = fresh.length ? plural(fresh.length, "item") + " added to your " + (fresh.every(function (d) { return d.group === "Products"; }) ? "store" : fresh.every(function (d) { return d.group === "Services"; }) ? "booking page" : "store and booking page") + (kept ? ". " + kept + (kept === 1 ? " was" : " were") + " already there" : "")
      : (kept === 1 ? "This item is" : "These items are") + " already in your store or booking page";
    App.toast(msg, { action: "View", onAction: function () { location.href = (fresh[0] || list[0]).group === "Products" ? "st-01-products.html" : "bk-05-services.html"; }, duration: 6000 });
    paintLaunch();
  };

  /* ---- Launch checklist and publish (HM-02) ----------------------------------------------- */
  function stepDone(li, text) {
    if (li.classList.contains("step--done")) return;
    li.classList.add("step--done"); $(".step__dot", li).insertAdjacentHTML("beforeend", '<span class="visually-hidden">Done:</span>');
    $(".step__text .c-muted", li).textContent = text; var b = $(".btn", li); if (b) b.remove();
  }
  function paintLaunch() {
    var steps = $$(".hm2-row-top .step"); if (!steps.length) return;
    var own = JSON.parse(localStorage.getItem("ax-store") || "{}").added || [];
    if (own.length) stepDone(steps[4], own[0].name + " · $" + own[0].price);
    if (W.data.live === true) {
      stepDone(steps[6], "Ready at allinax.studio");
      var card = $(".hm2-preview").closest(".card"), b = $(".badge", card), btn = $("[data-dialog-open='publish-dialog']", card);
      b.textContent = "Published"; b.className = "badge badge--success";
      if (btn) { var a = document.createElement("a"); a.className = btn.className; a.href = "bp-01-overview.html"; a.textContent = "Open business page"; btn.replaceWith(a); }
    }
    var n = $$(".hm2-row-top .step--done").length; if (n === 4) return;
    var bar = $(".hm2-row-top .progress"); bar.setAttribute("aria-valuenow", n); $(".progress__fill", bar).style.width = n / 7 * 100 + "%";
    $(".hm2-row-top .card__header .badge").textContent = n + " of 7 done";
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-home-publish]")) return;
    W.publish(); App.closeDialog("publish-dialog"); paintLaunch();
    App.toast("Business page published. " + W.LIVE_NOTE, { duration: 6000 });
  });

  if (REAL) return;
  // Remember the designed values now, before js/motion.js counts the numbers up
  $$('[data-home="health"] .trend-pill, [data-home="health"] .stat, [data-home="bookings"] .card__title, [data-home="bookings"] .t-num-2xl, [data-home="bookings"] .t-body-s, [data-home="bookings"] .meter-row, [data-home="bookings"] .time-chip, [data-home="revenue"] .card__subtitle, [data-home="revenue"] .t-num-xl, [data-home="revenue"] .delta, [data-home="revenue"] .t-title-m, [data-home="revenue"] .dot-chart').forEach(keep);
  paintTasks(); paintInsight(); try { paintLaunch(); } catch (e) { /* storage off */ }
})();
