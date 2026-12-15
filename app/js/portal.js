/* ==========================================================================
   Customer portal (CP-01 .. CP-16) · module behaviours
   Loaded after js/shell.js and js/app.js. Renders the portal sidebar
   ("Sidebar / Customer") into <aside data-shell="portal"> using
   body[data-active], draws the CP-02 stat graphics and wires the portal flows.

   Hooks
   - [data-shell="portal"]            portal sidebar (active item = body[data-active])
   - [data-cp-graphic="eq|steps|radial"]  CP-02 stat graphics (SVG generated)
   - [data-portal-email]              text = email kept in sessionStorage (never in URL)
   - form[data-cp-find]               CP-01 email-or-phone lookup -> CP-01b
   - [data-cp-cancel-confirm]         CP-04b confirm -> CP-03 (Figma); CP-03 [data-cp-cancelled-target] shows it cancelled once
   - [data-cp-reschedule]             CP-05 day/time chips, live summary, confirm -> CP-05b
   - [data-cp-rescheduled]            CP-05b fills the chosen day/time
   - form[data-cp-refund]             CP-15 refund request (validation + toast)
   - [data-cp-pay]                    CP-09 pay -> CP-09b (method label passed in session)
   - form[data-cp-card]               CP-10b demo card form: format checks only, stores
                                      nothing but a masked label ("•••• 4242")
   - [data-cp-cards]                  CP-10 saved cards: make default / remove (+ Undo)
   - form[data-cp-composer]           CP-12 composer appends messages locally
   - form[data-cp-profile]            CP-13 save (validation + toast); [data-cp-pref] toggles
   - [data-cp-delete-input]           CP-14b "Type DELETE" gate for [data-cp-delete-confirm]
   - form[data-cp-review]             CP-16 star rating + text validation
   - [data-cp-signout]                clears the portal session, goes to CP-01
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY_EMAIL = "allinax.portal.email";
  var KEY_RESCHEDULE = "allinax.portal.reschedule";
  var KEY_PAID = "allinax.portal.paidWith";
  var DEFAULT_EMAIL = "sofia.lindqvist@mail.com";
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function sdel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function toast(msg, opts) { if (window.App && App.toast) return App.toast(msg, opts); }
  function fieldError(ctrl, msg) { if (window.App && App.fieldError) App.fieldError(ctrl, msg); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- Portal shell -------------------------------------------------------- */
  var NAV = [
    { group: "Menu", items: [
      ["home", "Home", "cp-02-portal.html", "i-home"],
      ["bookings", "Bookings", "cp-03-my.html", "i-calendar"],
      ["orders", "Orders", "cp-06-my.html", "i-package icon--flip-y"],
      ["invoices", "Invoices", "cp-08-invoices.html", "i-invoice"],
      ["messages", "Messages", "cp-11-messages.html", "i-message"]
    ] },
    { group: "Account", items: [
      ["profile", "Profile", "cp-13-profile.html", "i-user"],
      ["payments", "Payment methods", "cp-10-saved.html", "i-credit-card"],
      ["privacy", "Privacy and data", "cp-14-privacy.html", "i-lock"],
      ["help", "Help and support", null, "i-help-circle"]
    ] }
  ];
  function renderShell(el) {
    var active = document.body.getAttribute("data-active");
    el.classList.add("sidebar", "sidebar--portal");
    el.setAttribute("aria-label", "Customer portal");
    var groups = NAV.map(function (g) {
      return '<div class="nav-group"><p class="nav-group__label t-overline">' + g.group + '</p>' +
        '<span class="nav-group__dots icon icon--18 i-more" aria-hidden="true"></span><div class="nav-group__items">' +
        g.items.map(function (it) {
          var on = it[0] === active;
          var inner = '<span class="icon ' + it[3] + '" aria-hidden="true"></span><span class="nav-item__label">' + it[1] + "</span>";
          if (!it[2]) return '<button class="nav-item" type="button" data-nav="' + it[0] + '" data-toast="Help and support opens in the studio’s help centre">' + inner + "</button>";
          return '<a class="nav-item' + (on ? " is-active" : "") + '" href="' + it[2] + '" data-nav="' + it[0] + '"' + (on ? ' aria-current="page"' : "") + ">" + inner + "</a>";
        }).join("") + "</div></div>";
    }).join("");
    el.innerHTML =
      '<div class="sidebar__top">' +
        '<div class="sidebar__header">' +
          '<a class="portal-logo" href="cp-02-portal.html" aria-label="SirioN customer portal"><img src="assets/img/portal/logo-sirion.svg" alt=""><span>SirioN</span></a>' +
          '<button class="sidebar__collapse" type="button" data-sidebar-toggle data-tooltip="Collapse sidebar" aria-label="Collapse sidebar" aria-expanded="true"><span class="icon i-sidebar" aria-hidden="true"></span></button>' +
        "</div>" +
        '<nav class="sidebar__groups" aria-label="Portal">' + groups + "</nav>" +
      "</div>" +
      '<a class="profile-chip" href="cp-13-profile.html" aria-label="Sofia Lindqvist, Customer" data-sidebar-tip="Sofia Lindqvist">' +
        '<span class="avatar--crop profile-chip__avatar"><img src="assets/img/portal/avatar-sofia-portal.png" alt=""></span>' +
        '<span class="profile-chip__name"><span class="t-body-s-medium c-ink">Sofia Lindqvist</span><span class="c-muted">Customer</span></span>' +
      "</a>";
  }
  $$('[data-shell="portal"]').forEach(renderShell);
  if (window.AllinaxSidebar) window.AllinaxSidebar.sync();

  /* ---- CP-02 graphics ------------------------------------------------------ */
  var NS = "http://www.w3.org/2000/svg";
  function svg(w, h, body) { return '<svg xmlns="' + NS + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' + body + "</svg>"; }
  var GRAPHICS = {
    // Hairline equaliser: 28 bars, 2px wide every 5px; 11 ink (next visits) + 17 inset.
    eq: function (el) {
      var ink = [[36, 10], [10, 23], [36, 10], [54, 0], [30, 13], [24, 16], [20, 18], [16, 20], [10, 23], [10, 23], [36, 10]];
      var b = "";
      for (var i = 0; i < 28; i++) {
        var hv = ink[i] || [10, 23];
        b += '<rect x="' + i * 5 + '" y="' + hv[1] + '" width="2" height="' + hv[0] + '" rx="1" fill="var(--color-' + (ink[i] ? "ink" : "inset") + ')"/>';
      }
      el.innerHTML = svg(137, 54, b) + '<span class="cp-graphic__label" style="left:0;top:62px">2 Dec</span><span class="cp-graphic__label" style="right:0;top:62px">29 Dec</span>';
    },
    // Stepped tracker: Ordered -> Delivered, 4 steps (2 done, current, upcoming)
    steps: function (el) {
      var lefts = [0, 35.67, 71.34, 107.01], hs = [14, 26, 38, 50], caps = ["ink", "ink", "yellow", "inset"], b = "";
      for (var i = 0; i < 4; i++) {
        var top = 48 - hs[i];
        b += '<g' + (i === 3 ? ' opacity="0.55"' : "") + '><rect x="' + lefts[i] + '" y="' + top + '" width="29" height="' + hs[i] + '" rx="2" fill="var(--color-inset)"/>' +
          '<rect x="' + lefts[i] + '" y="' + top + '" width="29" height="3" rx="1.5" fill="var(--color-' + caps[i] + ')"/></g>';
      }
      el.innerHTML = svg(136, 48, b) + '<span class="cp-graphic__label" style="left:0;top:50px">Ordered</span><span class="cp-graphic__label" style="left:84px;top:50px">Delivered</span>';
    },
    // Radial spokes: 72 spokes, inset tracks r19..50, lilac value spokes (spoke 2 ink)
    radial: function (el) {
      var v = [17, 31, 21.552, 25, 27.586, 31.034, 26.724, 25.862, 25.862, 29.31, 31.034, 24.138, 25, 22.414, 26.724, 18.966, 25, 23.276, 15, 14.655, 16.379, 21.552, 11.207, 15.517, 9.483, 12.069, 10.345, 12.931, 8.621, 7.759, 11.207, 11.207, 12.931, 10.345, 8.621, 7.759, 14, 8.621, 10.345, 7.759, 11.207, 8.621, 12.069, 9.483, 7.759, 7.759, 9.483, 11.207, 7.759, 9.483, 8.621, 9.483, 10.345, 11.207, 11, 8.621, 9.483, 8.621, 13.793, 8.621, 8.621, 8.621, 13.793, 11.207, 17.241, 12.069, 15.517, 21.552, 24.138, 21.552, 18.966, 23.276];
      var c = 60, b = "";
      function line(a, r1, r2, color, w) {
        var rad = (a - 90) * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
        return '<line x1="' + (c + r1 * cs).toFixed(2) + '" y1="' + (c + r1 * sn).toFixed(2) + '" x2="' + (c + r2 * cs).toFixed(2) + '" y2="' + (c + r2 * sn).toFixed(2) + '" stroke="var(--color-' + color + ')" stroke-width="' + w + '" stroke-linecap="round"/>';
      }
      for (var i = 0; i < 72; i++) b += line(i * 5, 19, 50, "inset", 0.86);
      for (var j = 0; j < 72; j++) b += line(j * 5, 19, 19 + v[j], j === 1 ? "ink" : "lilac", j % 18 === 0 ? 2 : 1.72);
      el.innerHTML = svg(120, 120, b) + '<span class="cp-radial__value">' + esc(el.getAttribute("data-value") || "") + "</span>";
    }
  };
  $$("[data-cp-graphic]").forEach(function (el) { var f = GRAPHICS[el.getAttribute("data-cp-graphic")]; if (f) f(el); });

  /* ---- Session email ------------------------------------------------------- */
  $$("[data-portal-email]").forEach(function (el) { el.textContent = sget(KEY_EMAIL) || DEFAULT_EMAIL; });

  /* ---- CP-01 lookup ---------------------------------------------------------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^\+?[\d\s().-]{7,20}$/;
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (f.matches && f.matches("[data-cp-find]")) {
      var inp = $("[data-cp-contact]", f), v = inp.value.trim();
      var digits = v.replace(/\D/g, "");
      var ok = EMAIL_RE.test(v) || (PHONE_RE.test(v) && digits.length >= 7);
      if (!ok) { e.preventDefault(); fieldError(inp, "Enter an email like name@mail.com or a phone number with at least 7 digits."); inp.focus(); return; }
      sset(KEY_EMAIL, v); // kept in sessionStorage only, never in the URL
    }
  });
  $$("[data-cp-resend]").forEach(function (b) {
    b.addEventListener("click", function () { toast("New link sent to " + (sget(KEY_EMAIL) || DEFAULT_EMAIL)); });
  });

  /* ---- CP-04b cancel booking --------------------------------------------
     Figma prototype: "Cancel booking" navigates to CP-03 My bookings. The choice is
     kept in sessionStorage so CP-03 can show the booking as cancelled once (+ toast). */
  var KEY_CANCELLED = "allinax.portal.cancelled";
  $$("[data-cp-cancel-confirm]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      sset(KEY_CANCELLED, "1");
      window.location.href = "cp-03-my.html";
    });
  });
  if (sget(KEY_CANCELLED) && $("[data-cp-cancelled-target]")) {
    sdel(KEY_CANCELLED);
    var cItem = $("[data-cp-cancelled-target]"), cBadge = $(".badge", cItem);
    if (cBadge) { cBadge.className = "badge badge--danger"; cBadge.textContent = "Cancelled"; }
    /* app.js is deferred (runs after this file), so wait for it before toasting */
    document.addEventListener("DOMContentLoaded", function () { toast("Booking cancelled. Your $30.00 deposit is on its way back."); });
  }

  /* ---- CP-05 reschedule ---------------------------------------------------- */
  $$("[data-cp-reschedule]").forEach(function (root) {
    var days = $("[data-rs-days]", root), times = $("[data-rs-times]", root);
    var out = $("[data-rs-new]", root), timeSub = $("[data-rs-time-sub]", root), confirm = $("[data-rs-confirm]", root);
    var current = root.getAttribute("data-current");
    function picked(group) { var c = $('.chip[aria-pressed="true"]', group); return c ? c.getAttribute("data-value") : ""; }
    function update() {
      var d = picked(days), t = picked(times);
      out.textContent = d + " · " + t;
      timeSub.textContent = d + " · times in your local time";
      var same = (d + " · " + t) === current;
      confirm.setAttribute("aria-disabled", same ? "true" : "false");
    }
    root.addEventListener("click", function (e) { if (e.target.closest(".chip")) setTimeout(update, 0); });
    confirm.addEventListener("click", function () {
      if (confirm.getAttribute("aria-disabled") === "true") { toast("Pick a different day or time"); return; }
      sset(KEY_RESCHEDULE, JSON.stringify({ day: picked(days), time: picked(times) }));
      window.location.href = "cp-05b-rescheduled.html";
    });
    update();
  });
  $$("[data-cp-rescheduled]").forEach(function (root) {
    var data = null; try { data = JSON.parse(sget(KEY_RESCHEDULE) || "null"); } catch (e) { data = null; }
    if (!data) return;
    var short = data.day.replace(/ \w+$/, function (m) { return m; });
    $$("[data-rs-day]", root).forEach(function (el) { el.textContent = short; });
    $$("[data-rs-time]", root).forEach(function (el) { el.textContent = data.time; });
  });

  /* ---- CP-15 refund request ------------------------------------------------ */
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-refund]"))) return;
    e.preventDefault();
    var reason = $("[data-refund-reason]", f), details = $("[data-refund-details]", f);
    if (reason.value === "Other" && !details.value.trim()) { fieldError(details, "Tell the studio what happened so they can review it."); details.focus(); return; }
    fieldError(details, "");
    App.closeDialog(f.closest("dialog"));
    $$("[data-refund-open]").forEach(function (b) { b.disabled = true; var l = $("[data-label]", b); if (l) l.textContent = "Refund requested"; });
    toast("Refund request sent for order #1042. The studio replies within 2 business days.");
  });

  /* ---- CP-09 pay ------------------------------------------------------------- */
  $$("[data-cp-pay]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sel = $(btn.getAttribute("data-cp-pay"));
      var label = sel ? sel.options[sel.selectedIndex].getAttribute("data-short") || sel.value : "Visa 4242";
      sset(KEY_PAID, label);
      window.location.href = "cp-09b-payment.html";
    });
  });
  $$("[data-cp-paid-with]").forEach(function (el) { var v = sget(KEY_PAID); if (v) el.textContent = v; });

  /* ---- CP-10b add a card (DEMO ONLY) -------------------------------------------
     Format checks run in the browser only. Nothing is sent anywhere and the card
     number / CVC are never stored: only a masked label such as "•••• 4242". */
  function luhn(num) {
    var sum = 0, alt = false;
    for (var i = num.length - 1; i >= 0; i--) { var n = +num.charAt(i); if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; }
    return sum % 10 === 0;
  }
  function brand(num) { return /^4/.test(num) ? "Visa" : /^(5[1-5]|2[2-7])/.test(num) ? "Mastercard" : /^3[47]/.test(num) ? "Amex" : "Card"; }
  $$("form[data-cp-card]").forEach(function (f) {
    var num = $("[data-card-number]", f), exp = $("[data-card-expiry]", f), cvc = $("[data-card-cvc]", f);
    num.addEventListener("input", function () { num.value = num.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "); });
    exp.addEventListener("input", function () {
      var d = exp.value.replace(/\D/g, "").slice(0, 4);
      exp.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d;
    });
    cvc.addEventListener("input", function () { cvc.value = cvc.value.replace(/\D/g, "").slice(0, 4); });
    f.closest("dialog").addEventListener("close", function () { f.reset(); f._tried = false; $$(".field--error", f).forEach(function (x) { x.classList.remove("field--error"); }); });
  });
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-card]"))) return;
    e.preventDefault();
    var num = $("[data-card-number]", f), exp = $("[data-card-expiry]", f), cvc = $("[data-card-cvc]", f);
    var digits = num.value.replace(/\D/g, ""), bad = null;
    if (digits.length < 13 || !luhn(digits)) { fieldError(num, "Enter a valid card number."); bad = bad || num; } else fieldError(num, "");
    var m = exp.value.replace(/\s/g, "").match(/^(\d{2})\/(\d{2})$/), expOk = false;
    if (m) { var mm = +m[1], yy = 2000 + +m[2], now = new Date(); expOk = mm >= 1 && mm <= 12 && (yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1)); }
    if (!expOk) { fieldError(exp, "Use MM / YY, not in the past."); bad = bad || exp; } else fieldError(exp, "");
    if (!/^\d{3,4}$/.test(cvc.value)) { fieldError(cvc, "3 or 4 digits."); bad = bad || cvc; } else fieldError(cvc, "");
    if (bad) { bad.focus(); return; }
    var card = { brand: brand(digits), last4: digits.slice(-4), expires: m[1] + "/" + m[2] };
    digits = ""; // drop the number; only the masked label below is kept in page state
    num.value = ""; cvc.value = "";
    App.closeDialog(f.closest("dialog"));
    document.dispatchEvent(new CustomEvent("cp:cardadded", { detail: card }));
    toast(card.brand + " •••• " + card.last4 + " saved");
  });

  /* ---- CP-10 saved cards / CP-09 pay-with select ------------------------------ */
  function cardRow(c) {
    var row = document.createElement("div");
    row.className = "cp-item";
    row.setAttribute("data-card", "");
    row.setAttribute("data-name", c.brand + " ending " + c.last4);
    row.innerHTML = '<span class="cp-thumb cp-thumb--inset"><span class="icon icon--24 i-credit-card-24" aria-hidden="true"></span></span>' +
      '<div class="cp-item__text"><span class="cp-item__title">' + esc(c.brand) + " ending " + esc(c.last4) + '</span><span class="cp-item__sub">Expires ' + esc(c.expires) + "</span></div>" +
      '<span class="cp-card-actions"></span>';
    return row;
  }
  function renderCardActions(list) {
    $$("[data-card]", list).forEach(function (row) {
      var isDefault = row.hasAttribute("data-default");
      $(".cp-card-actions", row).outerHTML = '<span class="cp-card-actions row gap-8">' + (isDefault
        ? '<span class="badge badge--info">Default</span><button class="btn btn--md btn--icon-left btn--danger-tint" type="button" data-card-remove><span class="icon i-trash" aria-hidden="true"></span>Remove</button>'
        : '<button class="btn btn--md btn--icon-left btn--white" type="button" data-card-default><span class="icon i-check" aria-hidden="true"></span>Make default</button>') + "</span>";
    });
    var n = $$("[data-card]", list).length;
    $$("[data-card-count]").forEach(function (el) { el.textContent = n + (n === 1 ? " card" : " cards"); });
  }
  $$("[data-cp-cards]").forEach(function (list) {
    renderCardActions(list);
    list.addEventListener("click", function (e) {
      var row = e.target.closest("[data-card]");
      if (!row) return;
      if (e.target.closest("[data-card-default]")) {
        var old = $("[data-card][data-default]", list);
        if (old) old.removeAttribute("data-default");
        row.setAttribute("data-default", "");
        list.insertBefore(row, list.firstChild);
        renderCardActions(list);
        toast(row.getAttribute("data-name") + " is now your default card", { action: "Undo", onAction: function () {
          row.removeAttribute("data-default"); if (old) { old.setAttribute("data-default", ""); list.insertBefore(old, list.firstChild); } renderCardActions(list);
        } });
      }
      if (e.target.closest("[data-card-remove]")) {
        var next = row.nextSibling, wasDefault = row.hasAttribute("data-default");
        row.remove();
        var heir = wasDefault ? $("[data-card]", list) : null;
        if (heir) heir.setAttribute("data-default", "");
        renderCardActions(list);
        toast(row.getAttribute("data-name") + " removed", { action: "Undo", onAction: function () {
          if (heir) heir.removeAttribute("data-default");
          list.insertBefore(row, next && next.parentNode === list ? next : null);
          if (wasDefault) list.insertBefore(row, list.firstChild);
          renderCardActions(list);
        } });
      }
    });
    document.addEventListener("cp:cardadded", function (e) { list.appendChild(cardRow(e.detail)); renderCardActions(list); });
  });
  $$("[data-cp-payselect]").forEach(function (sel) {
    document.addEventListener("cp:cardadded", function (e) {
      var c = e.detail, o = document.createElement("option");
      o.textContent = c.brand + " ending " + c.last4; o.setAttribute("data-short", c.brand + " " + c.last4);
      sel.appendChild(o); sel.value = o.textContent;
    });
  });

  /* ---- Messages: composer -------------------------------------------------- */
  function hhmm() { var d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  $$("form[data-cp-composer]").forEach(function (f) {
    var input = $("[data-composer-input]", f), thread = $(f.getAttribute("data-cp-composer"));
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) { f.classList.add("is-error"); input.setAttribute("aria-invalid", "true"); input.placeholder = "Write a message before sending"; input.focus(); return; }
      f.classList.remove("is-error"); input.removeAttribute("aria-invalid"); input.placeholder = "Write a message…";
      var msg = document.createElement("div");
      msg.className = "cp-msg cp-msg--out";
      msg.innerHTML = '<div class="cp-msg__stack"><div class="cp-bubble"></div><span class="cp-msg__meta">' + hhmm() + " · Sent</span></div>";
      $(".cp-bubble", msg).textContent = text;
      thread.appendChild(msg);
      thread.scrollTop = thread.scrollHeight;
      input.value = "";
      var preview = $("[data-conv-preview]");
      if (preview) preview.textContent = "You: " + text;
      var time = $("[data-conv-time]"); if (time) time.textContent = hhmm();
    });
    input.addEventListener("input", function () { if (input.value.trim()) f.classList.remove("is-error"); });
  });

  /* ---- CP-13 profile ---------------------------------------------------------- */
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-profile]"))) return;
    e.preventDefault();
    var phone = $("[data-cp-phone]", f);
    var d = phone.value.replace(/\D/g, "");
    if (phone.value.trim() && (!PHONE_RE.test(phone.value.trim()) || d.length < 7)) { fieldError(phone, "Enter a phone number with at least 7 digits."); phone.focus(); return; }
    var email = $('input[type="email"]', f);
    if (email) sset(KEY_EMAIL, email.value.trim());
    toast("Profile saved");
  });
  $$("[data-cp-pref]").forEach(function (t) {
    t.addEventListener("change", function () { toast(t.getAttribute("data-cp-pref") + (t.checked ? " on" : " off")); });
  });

  /* ---- CP-14b delete my data -------------------------------------------------- */
  $$("[data-cp-delete-input]").forEach(function (inp) {
    var btn = $("[data-cp-delete-confirm]", inp.closest("dialog"));
    function sync() { btn.disabled = inp.value.trim() !== "DELETE"; }
    inp.addEventListener("input", sync); sync();
    btn.addEventListener("click", function () {
      if (inp.value.trim() !== "DELETE") { fieldError(inp, "Type DELETE in capitals to confirm."); return; }
      [KEY_EMAIL, KEY_RESCHEDULE, KEY_PAID].forEach(sdel);
      window.location.href = "cp-01-find.html";
    });
    inp.closest("dialog").addEventListener("close", function () { inp.value = ""; fieldError(inp, ""); sync(); });
  });

  /* ---- CP-16 review ------------------------------------------------------------- */
  $$("form[data-cp-review]").forEach(function (f) {
    var group = $("[data-rating]", f);
    group.addEventListener("click", function (e) {
      var c = e.target.closest(".chip"); if (!c) return;
      $$(".chip", group).forEach(function (x) { x.setAttribute("aria-checked", x === c ? "true" : "false"); x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
      group.classList.remove("is-error"); var h = $("[data-rating-hint]", f); if (h) h.hidden = true;
    });
  });
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-review]"))) return;
    e.preventDefault();
    var group = $("[data-rating]", f), chosen = $('.chip[aria-pressed="true"]', group), text = $("[data-review-text]", f);
    var bad = false;
    if (!chosen) { group.classList.add("is-error"); var h = $("[data-rating-hint]", f); if (h) h.hidden = false; bad = true; }
    if (text.value.trim().length < 10) { fieldError(text, "Write at least 10 characters about your visit."); if (!bad) text.focus(); bad = true; }
    if (bad) return;
    App.closeDialog(f.closest("dialog"));
    $$("[data-review-open]").forEach(function (b) { b.outerHTML = '<span class="badge badge--success">Reviewed</span>'; });
    toast("Thanks, Sofia. Your " + chosen.getAttribute("data-value") + "-star review is posted.");
  });

  /* [data-composer-focus] ("Message the studio" in the details pane) */
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-composer-focus]")) return;
    var inp = $("[data-composer-input]"); if (inp) inp.focus();
  });

  /* ---- Sign out ---------------------------------------------------------------- */
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-cp-signout]")) return;
    [KEY_EMAIL, KEY_RESCHEDULE, KEY_PAID].forEach(sdel);
  });
})();
