/* Super admin demo: made-up businesses, plans and requests. Every figure is added up from this list, and changes are
   kept in this tab only. There is no real admin access: the server never gives anyone more than their own business. */
(function () {
  "use strict";
  var App = window.App, KEY = "demo:admin", PRICE = { Free: 0, Starter: 19, Pro: 39 };
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  // name, owner, place, plan, joined, days since last active, status
  var LIST = [
    ["Bloom Studio", "Maya Chen", "Austin, USA", "Pro", "2026-06-12", 0], ["Nadia Bridal", "Nadia Rahman", "London, UK", "Starter", "2026-07-03", 0],
    ["Marcus Detailing", "Marcus Webb", "Austin, USA", "Starter", "2026-07-21", 1], ["Kitchen Table Bakery", "Farhana Ali", "Toronto, Canada", "Pro", "2026-08-09", 0],
    ["Fernwick Candle Co.", "Isla Fern", "Bristol, UK", "Starter", "2026-08-30", 3], ["Clayhouse Ceramics", "Owen Clay", "Leeds, UK", "Free", "2026-09-14", 12],
    ["Ironbark Strength", "Jude Banks", "Denver, USA", "Pro", "2026-09-26", 2], ["Tidynest Cleaning", "Carla Diaz", "Miami, USA", "Free", "2026-10-08", 5],
    ["Wagwell Grooming", "Theo Lang", "Calgary, Canada", "Starter", "2026-10-19", 1], ["Little Fig Yoga", "Anna Figg", "Vancouver, Canada", "Free", "2026-11-04", 0, "setup"],
    ["Northlight Photo", "Sam North", "Glasgow, UK", "Free", "2026-11-17", 0, "setup"], ["Ember & Blade", "Kit Ember", "Chicago, USA", "Starter", "2026-11-22", 21, "paused"]
  ];
  var ASKS = [
    ["Kitchen Table Bakery", "Can two staff share one calendar?", "Bookings", "2 hours ago"], ["Marcus Detailing", "A deposit shows as unpaid", "Payments", "5 hours ago"],
    ["Little Fig Yoga", "Help moving classes from a spreadsheet", "Setup", "Yesterday"], ["Ember & Blade", "Why is my account paused?", "Account", "2 days ago"]
  ];
  var STATUS = { live: ["Live", "success"], setup: ["Setting up", "warning"], paused: ["Paused", "neutral"] };
  var saved = {}; try { saved = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { /* start fresh */ }
  saved.status = saved.status || {}; saved.done = saved.done || {};
  var view = { status: "all", plan: "", q: "" };
  var keep = function () { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* this page only */ } };
  var rows = function () { return LIST.map(function (x, i) { return { i: i, name: x[0], owner: x[1], place: x[2], plan: x[3], joined: x[4], ago: x[5], status: saved.status[i] || x[6] || "live" }; }); };
  var day = function (iso) { return new Date(iso + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  var ago = function (n) { return n === 0 ? "Today" : n === 1 ? "Yesterday" : n + " days ago"; };
  var set = function (k, v) { document.querySelector('[data-ad="' + k + '"]').textContent = v; };
  var shown = function () { return rows().filter(function (b) { return (view.status === "all" || b.status === view.status) && (!view.plan || b.plan === view.plan) && (b.name + " " + b.owner + " " + b.place).toLowerCase().indexOf(view.q) > -1; }); };

  function draw() {
    var all = rows(), n = function (f) { return all.filter(f).length; };
    var paying = all.filter(function (b) { return PRICE[b.plan] && b.status !== "paused"; }), open = ASKS.length - Object.keys(saved.done).length;
    set("total", all.length); set("total-sub", n(function (b) { return b.joined >= "2026-11"; }) + " new this month");
    set("mrr", "$" + paying.reduce(function (s, b) { return s + PRICE[b.plan]; }, 0)); set("mrr-sub", paying.length + " paying, paused ones left out");
    set("active", n(function (b) { return b.ago < 7 && b.status !== "paused"; })); set("active-sub", "Signed in within 7 days");
    set("open", open); set("open-sub", open ? "Waiting for a reply" : "All answered");

    var months = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map(function (m) { return [m, n(function (b) { return b.joined.slice(0, 7) === m; })]; });
    var top = Math.max.apply(null, months.map(function (m) { return m[1]; }));
    $("[data-ad-bars]").innerHTML = months.map(function (m) { return '<div><span class="t-body-s-medium">' + m[1] + '</span><i style="height:' + Math.round(m[1] / top * 120) + 'px"></i><span class="t-body-s c-muted">' + new Date(m[0] + "-01T00:00").toLocaleDateString("en-GB", { month: "short" }) + "</span></div>"; }).join("");
    $("[data-ad-plans]").innerHTML = Object.keys(PRICE).map(function (p) { var c = n(function (b) { return b.plan === p; }); return '<div class="ad-plan"><div><span class="t-body-m-medium">' + p + '</span><span class="t-body-m c-muted">' + c + " · " + (PRICE[p] ? "$" + PRICE[p] + " a month" : "no charge") + '</span></div><div class="progress"><div class="progress__fill" style="width:' + Math.round(c / all.length * 100) + '%"></div></div></div>'; }).join("");
    $("[data-ad-chips]").innerHTML = [["all", "All"], ["live", "Live"], ["setup", "Setting up"], ["paused", "Paused"]].map(function (c) { return '<button class="chip" type="button" data-ad-status="' + c[0] + '" aria-pressed="' + (view.status === c[0]) + '">' + c[1] + '<span class="chip__count">' + n(function (b) { return c[0] === "all" || b.status === c[0]; }) + "</span></button>"; }).join("");
    table();
    $("[data-ad-requests]").innerHTML = ASKS.map(function (a, i) { var d = saved.done[i]; return '<div class="list-item"><div class="list-item__text"><span class="list-item__title">' + esc(a[1]) + '</span><span class="list-item__meta">' + esc(a[0]) + " · " + a[2] + " · " + a[3] + "</span></div>" + (d ? '<span class="badge badge--success">Answered</span>' : '<button class="btn btn--white btn--sm" type="button" data-ad-done="' + i + '">Mark answered</button>') + "</div>"; }).join("");
  }
  function table() {
    var l = shown(); $("[data-ad-none]").hidden = l.length > 0;
    $("[data-ad-rows]").innerHTML = l.map(function (b) {
      var s = STATUS[b.status], w = b.name.replace(/[^A-Za-z ]/g, "").split(/\s+/);
      return '<tr><td><span class="cell-customer"><span class="avatar avatar--initials avatar--lilac" aria-hidden="true">' + esc(w[0][0] + (w[1] || "")[0]).toUpperCase() + "</span><div><span>" + esc(b.name) + '</span><span class="table__sub">' + esc(b.owner) + "</span></div></span></td><td>" + esc(b.place) + "</td><td>" + b.plan + "</td><td>" + day(b.joined) + "</td><td>" + ago(b.ago) + '</td><td><span class="badge badge--' + s[1] + '">' + s[0] + '</span></td><td><button class="btn btn--white btn--sm" type="button" data-ad-toggle="' + b.i + '" aria-label="' + (b.status === "paused" ? "Resume " : "Pause ") + esc(b.name) + '">' + (b.status === "paused" ? "Resume" : "Pause") + "</button></td></tr>";
    }).join("");
  }
  document.addEventListener("click", function (e) {
    var t = function (s) { return e.target.closest("[" + s + "]"); }, x;
    if ((x = t("data-ad-status"))) { view.status = x.getAttribute("data-ad-status"); draw(); }
    else if ((x = t("data-ad-toggle"))) {
      var i = +x.getAttribute("data-ad-toggle"), b = rows()[i], was = saved.status[i], to = b.status === "paused" ? "live" : "paused";
      saved.status[i] = to; keep(); draw();
      App.toast(b.name + (to === "paused" ? " is paused" : " is live again"), { action: "Undo", onAction: function () { if (was) saved.status[i] = was; else delete saved.status[i]; keep(); draw(); } });
    } else if ((x = t("data-ad-done"))) {
      var k = x.getAttribute("data-ad-done"); saved.done[k] = 1; keep(); draw();
      App.toast("Marked as answered", { action: "Undo", onAction: function () { delete saved.done[k]; keep(); draw(); } });
    } else if (t("data-ad-export")) {
      var csv = "Business,Owner,Location,Plan,Joined,Status\n" + shown().map(function (b) { return [b.name, b.owner, b.place, b.plan, b.joined, STATUS[b.status][0]].map(function (v) { return '"' + v + '"'; }).join(","); }).join("\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "businesses.csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); App.toast("businesses.csv downloaded");
    }
  });
  $("[data-ad-search]").addEventListener("input", function (e) { view.q = e.target.value.trim().toLowerCase(); table(); });
  $("[data-ad-plan]").addEventListener("change", function (e) { view.plan = e.target.value; table(); });
  draw();
})();
