/* ==========================================================================
   settings.js: Settings module (SE-01 .. SE-10). Load after app.js (defer).
   Uses the shared App helpers (toast, dialogs, row dialogs, field errors).

   Saved settings: localStorage "ax-settings" (see "Saved settings"), re-applied on every page.

   Hooks
   - form[data-settings-form] ..... dirty tracking against a saved snapshot.
       Header "Save changes" (type=submit form="settings-form") validates and
       saves; [data-settings-discard] restores the snapshot (Undo). Links that
       leave the page while dirty open the injected #unsaved-dialog.
   - [data-photo-input] / [data-photo-preview]   avatar upload preview (SE-01)
   - [data-live-first] [data-live-last] -> [data-live-name]
   - [data-twostep] -> [data-twostep-badge]
   - form[data-password-form], [data-signout-all]
   - [data-phone], [data-domain], [data-rate], [data-next-number]  extra checks
   - Team (SE-03): [data-member] rows, [data-member-role], [data-member-resend],
       [data-member-remove] (in #remove-dialog), form[data-invite-form] +
       <template id="member-template">, [data-member-count], [data-roles-jump] (custom roles dialog)
   - Payments (SE-04): [data-pay-method] -> [data-pay-badge]; [data-bkash]
       needs form[data-bkash-form] (the number is never stored); [data-bank-select] "Add" option opens
       #bank-dialog; [data-payout-schedule] -> [data-next-payout]
   - Currency (SE-05): [data-currency] rewrites [data-number-format] options;
       [data-charge-tax] turns the [data-off-scope] card off + [data-tax-badge]
   - Integrations (SE-07): [data-gcal] card (disconnect/connect dialogs);
       [data-integration] rows with #connect-dialog
   - Plan (SE-08): form[data-card-form], [data-invoice-download], [data-invoices-download],
       [data-invoices-csv]
   - Compare (SE-09): [data-billing-switch] monthly/yearly prices, #upgrade-dialog
       ([data-upgrade-confirm]), form[data-sales-form]
   - Data (SE-10): [data-export-btn] (CSV / ZIP download), #delete-dialog
       ([data-delete-input] must read DELETE, then [data-delete-confirm])
   A real account (AllinaxAccount.real): the page defaults are blanked first (realPage), so every field,
   row, count and export comes from the owner's own saved records. The sample is left as drawn.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, ACC = window.AllinaxAccount, REAL = !!(ACC && ACC.real);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function setBadge(el, text, variant) {
    if (!el) return;
    ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (v) { el.classList.remove("badge--" + v); });
    el.classList.add("badge--" + variant); el.textContent = text;
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
  /* ---- Saved settings: kept in this browser (localStorage "ax-settings", versioned) ----
     fields: { name: value } that differ from the page defaults, photo, team, roles, integrations,
     plan, card (masked label only). Never stored: passwords, card, bank or bKash numbers. */
  var KEY = "ax-settings", saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { saved = {}; }
  if (saved.v !== 1) saved = { v: 1 };
  saved.fields = saved.fields || {};
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) { App.toast("This browser is not letting us save. Check private mode or free some space"); return false; } }
  function field(name, fallback) { return saved.fields[name] == null ? fallback : saved.fields[name]; }

  /* ---- A real account: the owner's own records ---------------------------------- */
  function rawDoc(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
  var ownData = null;
  function own() {
    if (ownData) return ownData;
    var b = rawDoc("ax-bookings").d || {}, c = rawDoc("ax-customers").d || {}, st = rawDoc("ax-store"), gone = c.removed || [];
    var people = (c.added || []).filter(function (x) { return gone.indexOf(x.id) < 0; }).map(function (x) { return Object.assign({}, x, (c.edited || {})[x.id]); });
    var bookings = (b.added || []).map(function (x) { return Object.assign({}, x, (b.changed || {})[x.id]); }).sort(function (x, y) { return (y.date + y.start).localeCompare(x.date + x.start); });
    var orders = (st.newOrders || []).map(function (x) { return Object.assign({}, x, (st.orders || {})[x.id]); });
    var products = (st.added || []).filter(function (x) { return !(st.removed || {})[x.id]; });
    return (ownData = { customers: people, bookings: bookings, orders: orders, products: products });
  }
  function orderTotal(o) { var sub = (o.items || []).reduce(function (n, i) { return n + i.qty * i.price; }, 0); return sub + (+o.ship || 0) + Math.round(sub * (+o.taxRate || 0) * 100) / 100; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function realRows(key) {
    var d = own(), usd = function (n) { return "$" + (+n || 0).toFixed(2); }, word = function (v) { v = String(v || ""); return v.charAt(0).toUpperCase() + v.slice(1); };
    if (key === "customers") return [["Name", "Email", "Phone", "Visits", "Lifetime value"]].concat(d.customers.map(function (c) {
      var name = c.name || ((c.first || "") + " " + (c.last || "")).trim(), mine = function (x) { return x.cu ? x.cu === c.id : x.email && c.email ? x.email.toLowerCase() === c.email.toLowerCase() : x.name === name; };
      var visits = d.bookings.filter(function (b) { return mine(b) && b.status === "completed"; }).length;
      var spent = d.bookings.filter(function (b) { return mine(b) && b.pay === "paid"; }).reduce(function (n, b) { return n + (+b.amount || 0); }, 0) + d.orders.filter(function (o) { return mine(o) && o.pay === "Paid"; }).reduce(function (n, o) { return n + orderTotal(o); }, 0);
      return [name, c.email || "", c.phone || "", visits, usd(spent)];
    }));
    if (key === "orders") return [["Order", "Date", "Customer", "Item", "Total", "Payment", "Status"]].concat(d.orders.map(function (o) { return ["#" + o.id, String(o.at || "").slice(0, 10), o.name || "", (o.items || []).map(function (i) { return (i.qty > 1 ? i.qty + " x " : "") + (i.name || i.sku || ""); }).join("; "), usd(orderTotal(o)), o.pay || "", o.ful || ""]; }));
    return [["Date", "Time", "Customer", "Service", "Price", "Status"]].concat(d.bookings.map(function (b) { return [b.date, b.start, b.name || "", b.service || "", usd(b.amount), word(b.status)]; }));
  }
  /* Runs before the saved values are put back: nothing drawn for the sample stays on the page */
  function realPage() {
    var me = ACC.me(), biz = me.business || "Your business", el;
    function text(sel, t, root) { $$(sel, root).forEach(function (x) { x.textContent = t; }); }
    function drop(sel) { $$(sel).forEach(function (x) { x.remove(); }); }
    function blank(names, v) { names.split(" ").forEach(function (n) { var c = document.getElementById(n); if (c) { c.defaultValue = c.value = v || ""; } }); }
    function options(id, list) { var c = document.getElementById(id); if (c) c.innerHTML = list.map(function (o, i) { return "<option" + (i ? "" : ' selected value=""') + ">" + ACC.esc(o) + "</option>"; }).join(""); }
    function choose(id, label) { var c = document.getElementById(id); if (c) options(id, [label].concat($$("option", c).map(function (o) { return o.textContent; }))); }
    function off(id) { var c = document.getElementById(id); if (c) c.checked = c.defaultChecked = false; }
    function optional(names) { names.split(" ").forEach(function (n) { var c = document.getElementById(n); if (c) c.required = false; }); }
    function sub(ctrl, t) { var c = document.getElementById(ctrl), card = c && c.closest(".card"); if (card) $(".card__subtitle", card).textContent = t; }

    /* SE-01, SE-02 */
    blank("first-name last-name email phone business-name description biz-email biz-phone street city postcode page-address");
    choose("timezone", "Choose a time zone"); choose("category", "Choose a category"); choose("business-type", "Choose a type"); choose("country", "Choose a country");
    optional("last-name biz-email city postcode page-address");
    if ((el = $("#email"))) el.insertAdjacentHTML("afterend", '<p class="field__hint">For contact. The email you sign in with stays the same.</p>');
    if ((el = $("#page-address"))) { el.placeholder = "yourname.com"; el.insertAdjacentHTML("afterend", '<p class="field__hint">Leave it empty until you have an address. You publish from Business page.</p>'); }
    if ((el = $("[data-photo-preview]"))) {
      el.removeAttribute("src"); el.alt = ""; el.hidden = true;
      el.insertAdjacentHTML("afterend", '<span class="avatar avatar--initials avatar--lilac photo-row__avatar" data-photo-initials aria-hidden="true"></span>');
      text("[data-live-name]", me.full); text(".photo-row__text .c-muted", "Owner · " + biz);
      off("two-step");
      $("#signout-dialog .inset-box").textContent = "";
    }
    /* SE-03 */
    if ((el = $("#member-maya"))) {
      drop("#member-sofia, #member-tomas, #member-aisha");
      el.id = "member-owner"; el.setAttribute("data-name", me.full); el.setAttribute("data-email", me.email);
      $("img.avatar", el).outerHTML = ACC.avatar(); text(".t-body-m-medium", me.full, el); text(".t-body-s", me.email, el);
      text("#invite-dialog .dialog__desc", "We keep the invite here and email a link to join " + biz + " once email is connected.");
      text("#invite-dialog button[type=submit]", "Add invite");
      el = $("#remove-dialog"); el.removeAttribute("data-default-row"); el.removeAttribute("data-state-open"); text("[data-fill]", "this person", el);
    }
    /* SE-04 */
    if ($("[data-pay-badge]")) {
      ["pay-card", "pay-bank", "pay-cash"].forEach(off);
      sub("pay-card", "Choose how customers can pay you. Online payments start once a payments partner is connected.");
      options("bank-account", ["No bank account yet", "Add a bank account…"]);
      $$(".settings-card").slice(-1).forEach(function (c) { text(".card__subtitle", "Shown here once a payments partner is connected.", c); $$(".setting-line > :last-child", c).forEach(function (x) { x.textContent = "Not set yet"; }); });
    }
    /* SE-05 */
    if ($("#charge-tax")) { off("charge-tax"); off("tax-inclusive"); blank("tax-rate"); $("#tax-rate").placeholder = "0%"; choose("region", "Choose a region"); blank("invoice-next", "1001"); }
    /* SE-06 */
    sub("n-new-booking", "Sent to " + (me.email || "your email") + " once email is connected.");
    sub("c-confirm", "Sent automatically once email and SMS are connected.");
    sub("p-reminders", "On your phone and desktop, once push is connected.");
    /* SE-07 */
    if ($("[data-gcal]")) {
      options("gcal-calendar", ["My main calendar", "A new calendar for bookings"]);
      text("[data-gcal] .setting-line > :last-child", me.email);
      $("#gcal-connect-dialog .stack").innerHTML = '<div class="field"><label class="field__label" for="gcal-email">Google account email</label><input class="input" id="gcal-email" type="email" data-label="Google account email" required></div>';
      text("#gcal-connect-dialog .dialog__desc", "Add the Google account to sync bookings with. You sign in with Google once that sign-in is available.");
      blank("gcal-email connect-email", me.email);
    }
    /* SE-08, SE-09 */
    if ($("[data-card-label]")) {
      var d = own(), month = ACC.today().slice(0, 7), used = [d.bookings.filter(function (b) { return String(b.date).slice(0, 7) === month && b.status !== "cancelled"; }).length, d.products.length, 0];
      $$(".usage").forEach(function (u, i) {
        var bar = $(".usage__track", u), max = +bar.getAttribute("aria-valuemax");
        $(".usage__label", u).lastElementChild.textContent = used[i] + " of " + max; bar.setAttribute("aria-valuenow", Math.min(max, used[i]));
        $(".usage__fill", u).style.width = Math.min(100, used[i] / max * 100) + "%"; if (!used[i]) $(".usage__fill", u).hidden = true;
      });
      el = $("[data-card-label]").closest(".card");
      $(".card__header", el).insertAdjacentHTML("afterend", ACC.emptyCard({ title: "No card saved", text: "The Free plan does not need one. You can add a card once billing is connected." }));
      drop("[data-card-label], [data-card-expiry], [data-dialog-open=card-dialog], #card-dialog, [data-invoices-download], [data-invoices-csv]");
      $$(".row", el).forEach(function (x) { if (!x.children.length) x.remove(); });
      el = $("[data-invoice]").closest(".card"); drop("[data-invoice]");
      el.insertAdjacentHTML("beforeend", ACC.emptyCard({ title: "No invoices yet", text: "The Free plan costs nothing, so there is nothing to bill." }));
      delete saved.card;
    }
    if ($("#upgrade-dialog")) { text("[data-upgrade-card]", "Not needed yet"); delete saved.card; blank("sales-email", me.email); text("#sales-dialog .dialog__desc", "Tell us about your team. We keep your message and send it once email is connected."); text("#sales-dialog button[type=submit]", "Save message"); }
    /* SE-10 */
    if ($("[data-export]")) {
      var rec = own();
      $$("[data-export]").forEach(function (x) {
        var k = x.getAttribute("data-export"), n = rec[k] && rec[k].length; if (k === "everything") return;
        $(".t-body-s", x).textContent = n ? "CSV · " + plural(n, "row") : "Nothing saved yet"; $("[data-export-btn]", x).disabled = !n;
      });
      var has = [["bookings", "booking"], ["orders", "order"], ["customers", "customer"]].filter(function (k) { return rec[k[0]].length; }).map(function (k) { return plural(rec[k[0]].length, k[1]); });
      text("#delete-title", "Delete " + biz + "?");
      text("#delete-dialog .dialog__desc", "This would permanently delete your business page, " + has.map(function (x) { return x + ", "; }).join("") + "your brand kit and settings. It cannot be undone.");
    }
  }
  if (REAL) realPage();

  /* ---- Dirty tracking ------------------------------------------------------ */
  var form = $("form[data-settings-form]");
  var snapshot = null;
  function controls() { return form ? $$("input, select, textarea", form).filter(function (c) { return c.type !== "file" && !c.closest("dialog"); }) : []; }
  function read() {
    var s = {};
    controls().forEach(function (c, i) { s[i] = (c.type === "checkbox" || c.type === "radio") ? c.checked : c.value; });
    var p = $("[data-photo-preview]"); if (p) s.photo = p.getAttribute("src");
    return s;
  }
  function write(s) {
    controls().forEach(function (c, i) {
      if (!(i in s)) return;
      if (c.matches("[data-number-format]")) refreshAll(); /* its options follow the currency */
      if (c.type === "checkbox" || c.type === "radio") c.checked = s[i]; else c.value = s[i];
      var f = c.closest(".field"); if (f && f.classList.contains("field--error")) App.fieldError(c, "");
    });
    var p = $("[data-photo-preview]"); if (p && s.photo) p.setAttribute("src", s.photo); else if (p && REAL) p.removeAttribute("src");
    refreshAll();
  }
  function isDirty() {
    if (!snapshot) return false;
    var now = read();
    return Object.keys(snapshot).some(function (k) { return snapshot[k] !== now[k]; });
  }
  function changedCount() {
    var now = read();
    return Object.keys(snapshot).filter(function (k) { return snapshot[k] !== now[k]; }).length;
  }

  /* Live UI derived from control values (run after restore too) */
  var refreshers = [];
  function refreshAll() { refreshers.forEach(function (fn) { fn(); }); }

  /* Extra validation beyond app.js (returns first bad control) */
  var checks = [];
  function extraValid(root) {
    var bad = null;
    checks.forEach(function (chk) {
      $$(chk.sel, root).forEach(function (c) {
        if (c.disabled) return;
        var msg = chk.test(c.value.trim(), c);
        if (msg) { App.fieldError(c, msg); if (!bad) bad = c; }
      });
    });
    if (bad) bad.focus();
    return !bad;
  }
  checks.push({ sel: "[data-phone]", test: function (v) { return v && !/^\+?[\d\s().-]{7,}$/.test(v) ? (REAL ? "Enter a phone number with its country code." : "Enter a phone number, like +1 512 555 0142.") : ""; } });
  checks.push({ sel: "[data-domain]", test: function (v) { return v && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v) ? (REAL ? "Use letters, numbers and dots only, like yourname.com." : "Use letters, numbers and dots only, like allinax.studio.") : ""; } });
  checks.push({ sel: "[data-rate]", test: function (v) { var n = parseFloat(v.replace("%", "")); return (v && (isNaN(n) || n < 0 || n > 30 || !/^\d+(\.\d+)?\s*%?$/.test(v))) ? "Enter a rate between 0 and 30%." : ""; } });
  checks.push({ sel: "[data-next-number]", test: function (v) { return v && !/^\d{1,9}$/.test(v) ? "Use whole numbers only." : ""; } });

  function store() {
    controls().forEach(function (c) {
      if (!c.name) return;
      var box = c.type === "checkbox" || c.type === "radio", v = box ? c.checked : c.value;
      var opt = c.tagName === "SELECT" && $$("option", c).filter(function (o) { return o.defaultSelected; })[0];
      var base = box ? c.defaultChecked : c.tagName === "SELECT" ? (opt || c.options[0]).value : c.defaultValue;
      if (v === base && !(REAL && /^(first|last)-name$/.test(c.name))) delete saved.fields[c.name]; else saved.fields[c.name] = v;
    });
    var p = $("[data-photo-preview]");
    if (p) { if (/^data:image\//.test(p.getAttribute("src") || "")) saved.photo = p.getAttribute("src"); else delete saved.photo; }
    if (!persist()) return false;
    if (REAL) {
      var me = ACC.me(); $$(".profile-chip__name .c-ink").forEach(function (el) { el.textContent = me.full; });
      $$(".profile-chip .avatar, .topbar__avatar .avatar").forEach(function (i) { i.outerHTML = ACC.avatar("avatar--36"); });
      return true;
    }
    var full = (field("first-name", "Maya") + " " + field("last-name", "Chen")).trim();
    $$(".profile-chip__name .c-ink").forEach(function (el) { el.textContent = full; });
    if (p) $$(".profile-chip img.avatar, .topbar__avatar img").forEach(function (i) { i.src = p.getAttribute("src"); });
    return true;
  }
  function restore() {
    var s = {};
    controls().forEach(function (c, i) { if (c.name && c.name in saved.fields) s[i] = saved.fields[c.name]; });
    if (saved.photo) s.photo = saved.photo;
    write(s);
  }

  if (form) {
    form.addEventListener("app:submit", function (e) {
      e.preventDefault();
      if (!extraValid(form)) return;
      if (!isDirty()) { App.toast("No changes to save"); return; }
      var n = changedCount();
      if (!store()) return;
      snapshot = read();
      App.toast((n === 1 ? "1 change saved" : n + " changes saved") + ($("#n-new-booking") ? ". Messages start sending once email and SMS are connected" : ""), { duration: 4800 });
    });
    var discard = $("[data-settings-discard]");
    if (discard) discard.addEventListener("click", function () {
      if (!isDirty()) { App.toast("No changes to discard"); return; }
      var edited = read();
      write(snapshot);
      App.toast("Changes discarded", { action: "Undo", onAction: function () { write(edited); } });
    });
    // Unsaved-changes guard for links that leave the page
    var dlg = document.createElement("dialog");
    dlg.className = "dialog"; dlg.id = "unsaved-dialog"; dlg.setAttribute("aria-labelledby", "unsaved-title");
    dlg.innerHTML = '<span class="dialog__icon dialog__icon--orange"><span class="icon i-note-24 icon--24" aria-hidden="true"></span></span>' +
      '<div class="dialog__text"><h2 class="t-title-m" id="unsaved-title">Leave without saving?</h2><p class="dialog__desc">You have unsaved changes on this page. They will be lost if you leave now.</p></div>' +
      '<div class="dialog__actions"><button class="btn btn--white" type="button" data-unsaved-leave>Leave without saving</button><button class="btn btn--primary" type="button" data-unsaved-save>Save and leave</button></div>';
    document.body.appendChild(dlg);
    App.initDialogs(document);
    var pending = null;
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a[href]");
      if (!a || a.closest("dialog") || a.target === "_blank" || e.metaKey || e.ctrlKey) return;
      var href = a.getAttribute("href");
      if (!href || href.charAt(0) === "#" || !isDirty()) return;
      e.preventDefault(); e.stopPropagation();
      pending = a.href; App.openDialog("unsaved-dialog", a);
    }, true);
    dlg.addEventListener("click", function (e) {
      if (e.target.closest("[data-unsaved-leave]")) { snapshot = read(); window.location.href = pending; }
      if (e.target.closest("[data-unsaved-save]")) {
        App.closeDialog(dlg);
        if (App.validateForm(form) && extraValid(form) && store()) { snapshot = read(); App.toast("Changes saved"); setTimeout(function () { window.location.href = pending; }, 500); }
      }
    });
  }

  /* ---- SE-01 Profile --------------------------------------------------------- */
  var photoIn = $("[data-photo-input]"), photo = $("[data-photo-preview]");
  if (photoIn && photo) photoIn.addEventListener("change", function () {
    var f = photoIn.files && photoIn.files[0];
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { App.toast("Choose a PNG, JPG or WebP image"); photoIn.value = ""; return; }
    if (f.size > 5 * 1024 * 1024) { App.toast("That photo is over 5 MB. Choose a smaller one"); photoIn.value = ""; return; }
    var r = new FileReader();
    r.onload = function () {
      var img = new Image(); photoIn.value = "";
      img.onerror = function () { App.toast("That photo can’t be opened. Choose another one"); };
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
        photo.src = cv.toDataURL("image/jpeg", 0.85); photo.hidden = false; refreshAll(); App.toast("Photo ready. Save changes to keep it");
      };
      img.src = r.result;
    };
    r.readAsDataURL(f);
  });
  var first = $("[data-live-first]"), last = $("[data-live-last]"), liveName = $("[data-live-name]");
  if (first && last && liveName) {
    var nameFn = function () { liveName.textContent = (first.value.trim() + " " + last.value.trim()).trim() || "Your name"; photo && photo.setAttribute("alt", liveName.textContent); if (REAL) drawInitials(); };
    var drawInitials = function () {
      var sp = $("[data-photo-initials]"), w = liveName.textContent.split(/\s+/), on = !!photo.getAttribute("src");
      sp.textContent = first.value.trim() ? (w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : "")).toUpperCase() : ""; sp.hidden = on; photo.hidden = !on;
    };
    first.addEventListener("input", nameFn); last.addEventListener("input", nameFn); refreshers.push(nameFn);
  }
  var twostep = $("[data-twostep]"), twoBadge = $("[data-twostep-badge]");
  if (twostep && twoBadge) {
    var twoFn = function () { setBadge(twoBadge, twostep.checked ? "2-step on" : "2-step off", twostep.checked ? "success" : "neutral"); };
    twostep.addEventListener("change", twoFn); refreshers.push(twoFn);
  }
  var pwForm = $("form[data-password-form]");
  if (pwForm) pwForm.addEventListener("app:submit", function (e) {
    e.preventDefault();
    function done(msg) {
      App.closeDialog(pwForm.closest("dialog")); pwForm.reset(); pwForm._tried = false;
      var lbl = $("[data-strength-label]", pwForm); if (lbl) { setBadge(lbl, "Not set", "neutral"); }
      $$(".strength__bar", pwForm).forEach(function (b) { b.className = "strength__bar"; });
      App.toast(msg, { duration: 5200 });
    }
    if (!account()) { done("Sample mode: there is no account, so no password was changed"); return; }
    var go = $("button[type=submit]", pwForm); go.disabled = true;
    AllinaxAccount.api("/api/auth/change-password", { currentPassword: $("#pw-current").value, newPassword: $("#pw-new").value, revokeOtherSessions: true }).then(function (r) {
      if (r.ok) done("Password updated. Your other devices were signed out");
      else if (r.body && r.body.code === "INVALID_PASSWORD") { App.fieldError($("#pw-current"), "That is not your current password"); $("#pw-current").focus(); }
      else App.toast(problem(r));
    }, function () { App.toast(problem()); }).then(function () { go.disabled = false; });
  });
  function account() { return window.AllinaxAccount && AllinaxAccount.mode === "account"; }
  function problem(r) { return r && r.body && r.body.code === "EMAIL_NOT_SET_UP" ? "Codes need email, which is not switched on yet" : r && r.status === 429 ? "Too many tries. Wait a minute, then try again" : r && r.status === 401 ? "You’re signed out. Sign in again first" : "That didn’t work. Check your connection and try again"; }

  /* Two-step codes and the device list belong to the account, not to the saved settings */
  if (twostep) (function () {
    function reflect() { twostep.checked = AllinaxAccount.twoStep; if (twoFn) twoFn(); snapshot = read(); }
    if (account()) reflect(); else document.addEventListener("allinax:account", function () { setTimeout(reflect, 0); });
    twostep.addEventListener("change", function () {
      if (!account()) return;
      var on = twostep.checked, d = document.createElement("dialog"); d.className = "dialog"; d.id = "twostep-dialog"; d.setAttribute("aria-labelledby", "twostep-title");
      d.innerHTML = '<form class="dialog__form stack" data-validate><div class="dialog__text"><h2 class="t-title-m" id="twostep-title">Turn two-step verification ' + (on ? "on" : "off") + '?</h2><p class="dialog__desc">' + (on ? "We email a code when you sign in on a new device." : "Anyone who has your password could sign in without a code.") + '</p></div><div class="field"><label class="field__label" for="twostep-pw">Your password</label><input class="input" id="twostep-pw" type="password" autocomplete="current-password" required data-label="Password"></div><div class="dialog__actions"><button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--primary" type="submit">Turn ' + (on ? "on" : "off") + "</button></div></form>";
      document.body.appendChild(d);
      function finish() { reflect(); d.remove(); }
      d.addEventListener("close", finish);
      $("form", d).addEventListener("submit", function (ev) {
        ev.preventDefault(); ev.stopPropagation(); var pw = $("#twostep-pw", d); if (!pw.value) { App.fieldError(pw, "Enter your password"); return; }
        AllinaxAccount.api("/api/auth/two-factor/" + (on ? "enable" : "disable"), on ? { password: pw.value, method: "otp" } : { password: pw.value }).then(function (r) {
          if (r.ok) { AllinaxAccount.twoStep = on; App.closeDialog(d); finish(); App.toast("Two-step verification is " + (on ? "on" : "off")); }
          else if (r.body && r.body.code === "INVALID_PASSWORD") App.fieldError(pw, "That password is not right"); else App.toast(problem(r));
        }, function () { App.toast(problem()); });
      });
      App.openDialog("twostep-dialog", twostep);
    });
    document.addEventListener("click", function (ev) {
      if (!account() || !ev.target.closest('[data-dialog-open="signout-dialog"]')) return;
      var box = $("#signout-dialog .inset-box"); box.textContent = "";
      AllinaxAccount.api("/api/auth/list-sessions").then(function (r) {
        (r.ok ? r.body : []).sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); }).slice(0, 8).forEach(function (s) {
          var ua = s.userAgent || "", os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Unknown device";
          var br = /Edg\//.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser";
          var row = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span"); row.className = "kv";
          a.textContent = br + " · " + os; b.textContent = "Signed in " + new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); row.append(a, b); box.appendChild(row);
        });
      }, function () { /* the dialog still works without the list */ });
    });
  })();
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-signout-all]")) {
      App.closeDialog("signout-dialog");
      if (!account()) { App.toast("Sample mode: there are no other devices to sign out", { duration: 5200 }); return; }
      AllinaxAccount.api("/api/auth/revoke-other-sessions", {}).then(function (r) { App.toast(r.ok ? "Your other devices are signed out" : problem(r)); }, function () { App.toast(problem()); });
    }
  });

  /* ---- SE-03 Team ------------------------------------------------------------- */
  var memberList = $("#member-list");
  var BUILT_IN = ["Manager", "Staff"];
  function roleNames() { return BUILT_IN.concat((saved.roles || []).map(function (r) { return r.name; })); }
  function saveTeam() {
    saved.team = $$("[data-member]", memberList).map(function (r) {
      return { id: r.id, name: r.getAttribute("data-name"), email: r.getAttribute("data-email"), role: r.getAttribute("data-role"), added: r.hasAttribute("data-added") };
    });
    persist();
  }
  function roleBadge(r, v) { r.setAttribute("data-role", v); if (!r.hasAttribute("data-pending")) setBadge($("[data-member-badge]", r), v, v === "Manager" ? "info" : "neutral"); }
  /* Manage menus list the custom roles too */
  function fillRoleMenu(r) {
    var items = $$("[data-member-role]", r); if (!items.length) return;
    items.slice(BUILT_IN.length).forEach(function (x) { x.remove(); });
    var after = items[BUILT_IN.length - 1];
    roleNames().slice(BUILT_IN.length).forEach(function (n) {
      var b = document.createElement("button");
      b.className = "dropdown__item"; b.type = "button"; b.setAttribute("role", "menuitemradio"); b.setAttribute("data-member-role", n); b.textContent = n;
      after.parentNode.insertBefore(b, after.nextSibling); after = b;
    });
  }
  function memberRow(m) {
    var tpl = $("#member-template").content.firstElementChild.cloneNode(true), parts = m.name.split(/\s+/);
    tpl.id = m.id; tpl.setAttribute("data-name", m.name); tpl.setAttribute("data-email", m.email); tpl.setAttribute("data-role", m.role); tpl.setAttribute("data-added", "");
    $("[data-initials]", tpl).textContent = ((parts[0] || "").charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")).toUpperCase();
    $(".t-body-m-medium", tpl).textContent = m.name;
    $(".t-body-s", tpl).textContent = "Invited · " + m.email;
    $("[data-dropdown-trigger]", tpl).setAttribute("aria-label", "Manage " + m.name);
    fillRoleMenu(tpl);
    return tpl;
  }
  function updateMemberCount() {
    var c = $("[data-member-count]"); if (!c || !memberList) return;
    var n = $$("[data-member]", memberList).length;
    c.textContent = n + (n === 1 ? " member" : " members");
  }
  if (memberList) {
    updateMemberCount();
    if (saved.team) {
      $$("[data-member]", memberList).forEach(function (r) {
        var m = saved.team.filter(function (x) { return x.id === r.id; })[0];
        if (!m && r.getAttribute("data-role") !== "Owner") r.remove(); else if (m && m.role !== r.getAttribute("data-role")) roleBadge(r, m.role);
      });
      saved.team.filter(function (m) { return m.added; }).forEach(function (m) { var r = memberRow(m); memberList.appendChild(r); App.initDropdowns(r); });
      updateMemberCount();
    }
    $$("[data-member]", memberList).forEach(fillRoleMenu);
    new MutationObserver(function () { updateMemberCount(); saveTeam(); }).observe(memberList, { childList: true });
    // Mark the current role in each Manage menu when it opens
    memberList.addEventListener("click", function (e) {
      var trig = e.target.closest("[data-dropdown-trigger]");
      if (trig) {
        var row = trig.closest("[data-member]");
        $$("[data-member-role]", row).forEach(function (it) { it.setAttribute("aria-checked", it.getAttribute("data-member-role") === row.getAttribute("data-role") ? "true" : "false"); });
      }
      var roleItem = e.target.closest("[data-member-role]");
      if (roleItem) {
        var r = roleItem.closest("[data-member]"), role = roleItem.getAttribute("data-member-role"), was = r.getAttribute("data-role");
        if (role === was) return;
        var name = r.getAttribute("data-name").split(" ")[0];
        var apply = function (v) { roleBadge(r, v); saveTeam(); };
        apply(role);
        App.toast(r.hasAttribute("data-pending") ? name + " will join as " + role : name + " is now " + role, { action: "Undo", onAction: function () { apply(was); } });
      }
      var resend = e.target.closest("[data-member-resend]");
      if (resend) {
        var rr = resend.closest("[data-member]");
        App.toast("Invites are emailed once email is connected. " + rr.getAttribute("data-name").split(" ")[0] + " stays pending", { duration: 5200 });
      }
    });
    $$("[data-member]", memberList).forEach(function (r) {
      var sub = $(".t-body-s", r); if (sub && !r.getAttribute("data-email")) r.setAttribute("data-email", sub.textContent.replace("Invited · ", ""));
    });
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-member-remove]")) return;
    var dlg = $("#remove-dialog"), row = App.rowFor(dlg);
    App.closeDialog(dlg);
    if (row) App.removeRow(row, row.getAttribute("data-name") + " removed from the team");
  });
  var roleHint = $("[data-invite-role-hint]"), inviteRole = $("#invite-role");
  var ROLE_HINT = { Staff: "Staff: own calendar and assigned bookings", Manager: "Manager: bookings, store, money and customers" };
  if (roleHint && inviteRole) inviteRole.addEventListener("change", function () { roleHint.textContent = hintFor(inviteRole.value); });
  function hintFor(n) { var c = (saved.roles || []).filter(function (r) { return r.name === n; })[0]; return ROLE_HINT[n] || (c ? n + ": " + c.can.join(", ").toLowerCase() : ""); }
  var inviteForm = $("form[data-invite-form]");
  if (inviteForm) inviteForm.addEventListener("app:submit", function (e) {
    e.preventDefault();
    var name = $("#invite-name").value.trim(), email = $("#invite-email").value.trim().toLowerCase(), role = inviteRole.value;
    var dup = $$("[data-member]", memberList).some(function (r) { return (r.getAttribute("data-email") || "").toLowerCase() === email; });
    if (dup) { App.fieldError($("#invite-email"), "This person is already on your team."); $("#invite-email").focus(); return; }
    var tpl = memberRow({ id: "member-" + Date.now(), name: name, email: email, role: role });
    memberList.appendChild(tpl);
    App.initDropdowns(tpl);
    App.closeDialog(inviteForm.closest("dialog"));
    inviteForm.reset(); inviteForm._tried = false; if (roleHint) roleHint.textContent = ROLE_HINT.Staff;
    App.toast(name.split(" ")[0] + " added as pending. The invite is emailed once email is connected", { action: "Undo", onAction: function () { tpl.remove(); } });
  });
  /* Manage roles: add and remove custom roles (built-in roles stay) */
  var CAN = ["Bookings", "Store and orders", "Money", "Customers", "Website and blog", "Settings"];
  var rolesJump = $("[data-roles-jump]"), roleList = $(".role-list");
  function drawRoles() {
    $$("[data-custom-role]").forEach(function (x) { x.remove(); });
    $$("option", inviteRole).slice(BUILT_IN.length).forEach(function (o) { o.remove(); });
    (saved.roles || []).forEach(function (r) {
      var row = document.createElement("div"); row.className = "role-list__row"; row.setAttribute("data-custom-role", "");
      row.appendChild(document.createElement("span")).textContent = r.name; row.appendChild(document.createElement("span")).textContent = r.can.join(", ");
      roleList.appendChild(row);
      inviteRole.appendChild(document.createElement("option")).textContent = r.name;
    });
    $$("[data-member]", memberList).forEach(fillRoleMenu);
    var box = $("#roles-custom"); if (!box) return;
    box.innerHTML = "";
    if (!(saved.roles || []).length) { box.innerHTML = '<p class="t-body-s c-muted">No custom roles yet.</p>'; return; }
    saved.roles.forEach(function (r) {
      var line = document.createElement("div"); line.className = "kv";
      line.appendChild(document.createElement("span")).textContent = r.name + " · " + r.can.join(", ");
      var b = document.createElement("button"); b.type = "button"; b.className = "btn btn--white btn--sm"; b.textContent = "Remove"; b.setAttribute("data-role-remove", r.name); b.setAttribute("aria-label", "Remove role " + r.name);
      line.appendChild(b); box.appendChild(line);
    });
  }
  if (rolesJump) {
    var rd = document.createElement("dialog");
    rd.className = "dialog"; rd.id = "roles-dialog"; rd.setAttribute("aria-labelledby", "roles-title");
    rd.innerHTML = '<form class="dialog__form stack" data-validate novalidate data-role-form><div class="dialog__head"><span class="dialog__icon dialog__icon--lilac"><span class="icon i-user-26 icon--26" aria-hidden="true"></span></span><div class="dialog__text"><h2 class="t-title-m" id="roles-title">Manage roles</h2><p class="dialog__desc">Owner, Manager and Staff are built in. Add a role for anything else.</p></div></div>' +
      '<div class="inset-box inset-box--col" id="roles-custom"></div>' +
      '<div class="field"><label class="field__label" for="role-name">New role name</label><input class="input" id="role-name" maxlength="24" required data-label="Role name" placeholder="Front desk"></div>' +
      '<fieldset class="field role-can"><legend class="field__label">Can use</legend><div class="role-can__grid">' + CAN.map(function (c, i) { return '<label class="role-can__item"><input class="checkbox" type="checkbox" value="' + c + '"' + (i ? "" : " checked") + "><span>" + c + "</span></label>"; }).join("") + "</div></fieldset>" +
      '<div class="dialog__actions"><button class="btn btn--white" type="button" data-dialog-close>Close</button><button class="btn btn--primary" type="submit">Add role</button></div></form>';
    document.body.appendChild(rd); App.init(rd); App.initDialogs(document);
    drawRoles();
    rolesJump.addEventListener("click", function () { App.openDialog("roles-dialog", rolesJump); });
    rd.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var inp = $("#role-name", rd), n = inp.value.trim(), can = $$(".checkbox", rd).filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      if (["owner"].concat(roleNames().map(function (x) { return x.toLowerCase(); })).indexOf(n.toLowerCase()) > -1) { App.fieldError(inp, "That role already exists."); inp.focus(); return; }
      if (!can.length) { App.fieldError(inp, "Choose at least one area this role can use."); $(".checkbox", rd).focus(); return; }
      saved.roles = (saved.roles || []).concat([{ name: n, can: can }]);
      if (!persist()) return;
      drawRoles(); $("form", rd).reset(); $("form", rd)._tried = false; App.fieldError(inp, "");
      App.toast(n + " added. Choose it from Manage or when you invite someone");
    });
    rd.addEventListener("click", function (e) {
      var b = e.target.closest("[data-role-remove]"); if (!b) return;
      var n = b.getAttribute("data-role-remove"), used = $$("[data-member]", memberList).filter(function (r) { return r.getAttribute("data-role") === n; }).length, before = saved.roles;
      if (used) { App.toast(used + (used === 1 ? " person has" : " people have") + " this role. Change their role first"); return; }
      saved.roles = before.filter(function (r) { return r.name !== n; }); persist(); drawRoles();
      App.toast(n + " removed", { action: "Undo", onAction: function () { saved.roles = before; persist(); drawRoles(); } });
    });
  }

  /* ---- SE-04 Payments ----------------------------------------------------------- */
  var payBadge = $("[data-pay-badge]");
  if (payBadge) {
    var payFn = function () {
      var on = $$("[data-pay-method]").filter(function (c) { return c.checked; }).length;
      if (REAL) { setBadge(payBadge, "Not connected", "neutral"); return; }
      setBadge(payBadge, on ? "Connected" : "Paused", on ? "success" : "warning");
    };
    $$("[data-pay-method]").forEach(function (c) { c.addEventListener("change", payFn); });
    refreshers.push(payFn);
  }
  var bkash = $("[data-bkash]"), bkashForm = $("form[data-bkash-form]");
  if (bkash && bkashForm) {
    bkash._connected = saved.fields["pay-cash"] === true;
    bkash.addEventListener("click", function (e) {
      if (bkash.checked && !bkash._connected) { e.preventDefault(); App.openDialog("bkash-dialog", bkash); }
    });
    bkashForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var num = $("[data-bkash-number]", bkashForm);
      if (!/^01\d{9}$/.test(num.value.replace(/\D/g, ""))) { App.fieldError(num, "Enter an 11-digit bKash number starting with 01."); num.focus(); return; }
      bkash._connected = true; bkash.checked = true; fire(bkash, "change");
      App.closeDialog(bkashForm.closest("dialog"));
      bkashForm.reset(); bkashForm._tried = false;
      App.toast("Turned on. Save changes to keep it. The bKash number is not stored until payments are connected", { duration: 5600 });
    });
  }
  var bankSel = $("[data-bank-select]");
  if (bankSel) {
    var lastBank = bankSel.value;
    bankSel.addEventListener("change", function () {
      if (bankSel.selectedIndex === bankSel.options.length - 1) { bankSel.value = lastBank; fire(bankSel, "input"); App.openDialog("bank-dialog", bankSel); return; }
      lastBank = bankSel.value;
    });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-bank-connect]")) { App.closeDialog("bank-dialog"); App.toast("Bank accounts are added on a payments partner's page. That works once payments are connected", { duration: 5600 }); }
    });
  }
  var sched = $("[data-payout-schedule]"), nextPay = $("[data-next-payout]");
  if (sched && nextPay) {
    var NEXT = { "Daily": "$312.40 · Fri 11 Dec", "Weekly · Fridays": "$1,240.50 · Fri 11 Dec", "Monthly · 1st": "$3,980.75 · Fri 1 Jan" };
    var schedFn = function () { if (REAL) { nextPay.lastElementChild.textContent = "None yet"; return; } nextPay.lastElementChild.textContent = NEXT[sched.value] || NEXT["Weekly · Fridays"]; };
    sched.addEventListener("change", schedFn); refreshers.push(schedFn);
  }

  /* ---- SE-05 Currency and tax ------------------------------------------------------ */
  var cur = $("[data-currency]"), fmt = $("[data-number-format]");
  if (cur && fmt) {
    var SYM = { USD: "$", EUR: "€", GBP: "£", CAD: "CA$", AUD: "A$", BDT: "৳" };
    var curFn = function () {
      var code = (cur.value.match(/\((\w+)\)/) || [])[1] || "USD", s = SYM[code] || "$";
      var idx = Math.max(0, fmt.selectedIndex);
      var labels = [s + "1,234.50", s + "1.234,50", s + "1 234.50"];
      labels.forEach(function (l, i) { fmt.options[i].textContent = l; fmt.options[i].value = l; });
      fmt.selectedIndex = idx;
    };
    cur.addEventListener("change", function () { curFn(); App.toast("Prices will look like " + fmt.value + ". Save changes to keep it"); });
    fmt.addEventListener("change", function () { App.toast("Example price: " + fmt.value); });
    refreshers.push(curFn);
  }
  var chargeTax = $("[data-charge-tax]");
  if (chargeTax) {
    var scope = chargeTax.closest("[data-off-scope]"), taxBadge = $("[data-tax-badge]");
    var taxFn = function () {
      var on = chargeTax.checked;
      scope.classList.toggle("is-off", !on);
      setBadge(taxBadge, on ? "On" : "Off", on ? "success" : "neutral");
      $$("[data-off-target] input, [data-off-target] select", scope).forEach(function (c) { c.disabled = !on; if (!on) App.fieldError(c, ""); });
    };
    chargeTax.addEventListener("change", taxFn); refreshers.push(taxFn);
  }
  var rate = $("[data-rate]");
  if (rate) rate.addEventListener("blur", function () {
    var n = parseFloat(rate.value.replace("%", ""));
    if (!isNaN(n) && /^\d+(\.\d+)?\s*%?$/.test(rate.value.trim())) rate.value = n + "%";
  });

  /* ---- SE-07 Integrations ------------------------------------------------------------ */
  var gcal = $("[data-gcal]");
  var integ = saved.integrations = saved.integrations || {};
  var ACCOUNT = REAL ? ACC.me().email : field("email", "maya@allinax.studio");
  if (gcal) {
    /* on = the sample connection; "wait" = chosen here, starts when Google sign-in exists */
    var gcalState = function (state, email) {
      var on = state !== "off";
      $$("[data-gcal-on]", gcal).forEach(function (el) { el.hidden = !on; });
      $$("[data-gcal-off]", gcal).forEach(function (el) { el.hidden = on; });
      setBadge($("[data-gcal-badge]", gcal), state === "on" ? "Connected" : on ? "Waiting for sign-in" : "Not connected", state === "on" ? "success" : on ? "attention" : "neutral");
      if (email) $(".setting-line > :last-child", gcal).textContent = email;
    };
    var gcalSave = function (state, email) { if (state === (REAL ? "off" : "on")) delete integ.gcal; else integ.gcal = { state: state, email: email }; persist(); gcalState(state, email); };
    if (integ.gcal) gcalState(integ.gcal.state, integ.gcal.email); else if (REAL) gcalState("off");
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-gcal-disconnect]")) {
        var was = integ.gcal;
        App.closeDialog("gcal-disconnect-dialog"); gcalSave("off");
        App.toast("Google Calendar disconnected", { action: "Undo", onAction: function () { gcalSave(was ? was.state : "on", was && was.email); } });
      }
      if (e.target.closest("[data-gcal-connect]")) App.openDialog("gcal-connect-dialog", e.target.closest("button"));
      if (e.target.closest("[data-gcal-confirm]")) {
        var pick = REAL ? $("#gcal-email") : $('input[name="gcal-account"]:checked');
        if (REAL) { pick.value = pick.value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(pick.value)) { App.fieldError(pick, "Enter the email of your Google account."); pick.focus(); return; } App.fieldError(pick, ""); }
        App.closeDialog("gcal-connect-dialog"); gcalSave("wait", pick ? pick.value : ACCOUNT);
        App.toast("Saved. Google Calendar starts syncing once Google sign-in is connected", { duration: 5200 });
      }
    });
  }
  function setIntegration(row, on) {
    var b = $("[data-integration-badge]", row);
    b.hidden = !on; if (on) setBadge(b, "Waiting for sign-in", "attention");
    $$("[data-when]", row).forEach(function (x) { x.hidden = (x.getAttribute("data-when") === "on") !== on; });
    var off = $("[data-integration-disconnect]", row); if (off) off.textContent = "Cancel";
  }
  $$("[data-integration]").forEach(function (r) { if (integ[r.id]) setIntegration(r, true); });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-integration-connect]")) {
      var dlg = $("#connect-dialog"), row = App.rowFor(dlg), em = $("#connect-email", dlg), nm = row.getAttribute("data-name");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) { App.fieldError(em, "Enter the email you use for " + nm + "."); em.focus(); return; }
      App.fieldError(em, "");
      integ[row.id] = em.value.trim(); if (!persist()) return;
      App.closeDialog(dlg); setIntegration(row, true);
      App.toast("Saved. " + nm + " connects once its sign-in is available", { duration: 5200 });
    }
    var dc = e.target.closest("[data-integration-disconnect]");
    if (dc) {
      var r = dc.closest("[data-integration]"), mail = integ[r.id];
      delete integ[r.id]; persist(); setIntegration(r, false);
      App.toast(r.getAttribute("data-name") + " request cancelled", { action: "Undo", onAction: function () { integ[r.id] = mail; persist(); setIntegration(r, true); } });
    }
  });

  /* ---- SE-08 Plan and billing ----------------------------------------------------------- */
  var cardForm = $("form[data-card-form]");
  function showCard() {
    if (!saved.card) return;
    if ($("[data-card-label]")) { $("[data-card-label] > :last-child").textContent = saved.card.label; $("[data-card-expiry] > :last-child").textContent = saved.card.expires; }
    if ($("[data-upgrade-card]")) $("[data-upgrade-card]").textContent = saved.card.label;
  }
  function luhn(d) { for (var t = 0, i = 0; i < d.length; i++) { var n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; } return t % 10 === 0; }
  showCard();
  if (cardForm) {
    var num = $("[data-card-number]"), exp = $("[data-card-exp]"), cvc = $("[data-card-cvc]");
    num.addEventListener("input", function () { num.value = num.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "); });
    exp.addEventListener("input", function () { var d = exp.value.replace(/\D/g, "").slice(0, 4); exp.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d; });
    cvc.addEventListener("input", function () { cvc.value = cvc.value.replace(/\D/g, "").slice(0, 4); });
    cardForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var digits = num.value.replace(/\D/g, ""), ed = exp.value.replace(/\D/g, ""), bad = false;
      if (digits.length < 13 || !luhn(digits)) { App.fieldError(num, "Enter a valid card number."); bad = bad || num; }
      var mm = parseInt(ed.slice(0, 2), 10), yy = parseInt(ed.slice(2), 10);
      if (ed.length !== 4 || mm < 1 || mm > 12 || (2000 + yy) < 2026 || ((2000 + yy) === 2026 && mm < 12)) { App.fieldError(exp, "Enter a future date as MM / YY."); bad = bad || exp; }
      if (!/^\d{3,4}$/.test(cvc.value)) { App.fieldError(cvc, "Enter the 3 or 4 digit code."); bad = bad || cvc; }
      if (bad) { bad.focus(); return; }
      var brand = digits.charAt(0) === "4" ? "Visa" : digits.charAt(0) === "5" ? "Mastercard" : digits.charAt(0) === "3" ? "American Express" : "Card";
      /* the number and code are dropped here; only the masked label is kept */
      saved.card = { label: brand + " ending " + digits.slice(-4), expires: ed.slice(0, 2) + " / 20" + ed.slice(2) };
      digits = ""; persist(); showCard();
      App.closeDialog(cardForm.closest("dialog"));
      num.value = ""; exp.value = ""; cvc.value = ""; cardForm._tried = false;
      App.toast("Card label saved. Only the last four digits are kept, and nothing is charged", { duration: 5200 });
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-invoice-download]");
    if (b) {
      var m = b.getAttribute("data-invoice-download"), file = "AllinaX-invoice-" + m.replace(" ", "-") + ".pdf";
      App.downloadPDF(file, {
        title: "Invoice", subtitle: "AllinaX plan · " + m, from: "AllinaX",
        meta: [["Billed to", field("business-name", "AllinaX Studio")], ["Address", [field("street", "214 Willow Street, Suite 3"), field("city", "Austin"), field("postcode", "78701")].filter(Boolean).join(", ")], ["Period", m], ["Status", "Paid"]],
        columns: ["Description", "Amount"], rows: [["Free plan · " + m, "$0.00"]], totals: [["Total", "$0.00"]]
      });
      App.toast(file + " downloaded");
    }
    if (e.target.closest("[data-invoices-csv]")) {
      App.downloadCSV("AllinaX-billing-history.csv", [["Invoice", "Amount"]].concat($$("[data-invoice]").map(function (l) { return [l.firstElementChild.textContent, l.lastElementChild.textContent.trim()]; })));
      App.toast("AllinaX-billing-history.csv downloaded");
    }
    if (e.target.closest("[data-invoices-download]")) {
      var card = $("[data-invoice]").closest(".card");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("is-flash"); void card.offsetWidth; card.classList.add("is-flash");
      $("[data-invoice-download]", card).focus({ preventScroll: true });
    }
  });
  /* A plan choice is kept, never charged: SE-08 says it is waiting for billing */
  var planSub = $(".plan-name") && $(".card__subtitle", $(".plan-name").closest(".card"));
  if (planSub && saved.plan) planSub.textContent = "You are on the Free plan. " + saved.plan.name + " (" + saved.plan.period + ") starts once billing is connected.";

  /* ---- SE-09 Compare plans ----------------------------------------------------------------- */
  var sw = $("[data-billing-switch]");
  var period = "monthly";
  function applyPeriod() {
    $$("[data-plan]").forEach(function (p) {
      var price = p.getAttribute("data-" + period);
      $("[data-plan-price]", p).textContent = "$" + price;
      $("[data-plan-per]", p).textContent = period === "yearly" && price !== "0" ? "/month, billed yearly" : "/month";
    });
  }
  if (sw) sw.addEventListener("click", function (e) {
    var t = e.target.closest("[data-period]"); if (!t) return;
    period = t.getAttribute("data-period");
    $$("[data-period]", sw).forEach(function (b) { b.setAttribute("aria-pressed", b === t ? "true" : "false"); });
    applyPeriod();
  });
  var upDlg = $("#upgrade-dialog");
  function fillUpgrade(row) {
    if (!row) return;
    var m = row.getAttribute("data-" + period);
    $("[data-upgrade-period]", upDlg).textContent = period === "yearly" ? "Yearly" : "Monthly";
    $("[data-upgrade-price]", upDlg).textContent = "$" + m + " per month" + (period === "yearly" ? ", billed yearly" : "");
    $("[data-upgrade-total]", upDlg).textContent = "$" + (period === "yearly" ? m * 12 : +m).toLocaleString("en-US") + ".00";
  }
  if (upDlg) {
    upDlg.addEventListener("app:rowdialog", function (e) { fillUpgrade(e.detail.row); });
    if (upDlg.open) fillUpgrade(App.rowFor(upDlg));
    upDlg.addEventListener("click", function (e) {
      if (!e.target.closest("[data-upgrade-confirm]")) return;
      var row = App.rowFor(upDlg), name = row.getAttribute("data-name");
      saved.plan = { id: row.getAttribute("data-plan"), name: name, period: period };
      if (!persist()) return;
      App.closeDialog(upDlg); drawPlan();
      App.toast(name + " chosen. Nothing was charged. It starts once billing is connected", { duration: 5200, action: "Undo", onAction: function () { delete saved.plan; persist(); drawPlan(); } });
    });
    var labels = $$("[data-plan-btn]").map(function (b) { return b.textContent; });
    var drawPlan = function () {
      $$("[data-plan]").forEach(function (p, i) {
        var b = $("[data-plan-btn]", p); if (b.tagName === "A") return;
        var mine = !!saved.plan && saved.plan.id === p.getAttribute("data-plan");
        b.textContent = mine ? "Cancel this choice" : labels[i];
        if (mine) { b.removeAttribute("data-row-dialog"); b.setAttribute("data-plan-cancel", ""); } else { b.setAttribute("data-row-dialog", "upgrade-dialog"); b.removeAttribute("data-plan-cancel"); }
      });
    };
    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-plan-cancel]")) return;
      var was = saved.plan; delete saved.plan; persist();
      setTimeout(drawPlan, 0);
      App.toast("Choice cancelled. You stay on the Free plan", { action: "Undo", onAction: function () { saved.plan = was; persist(); drawPlan(); } });
    });
    if (saved.plan) drawPlan();
  }
  var salesForm = $("form[data-sales-form]");
  if (salesForm) salesForm.addEventListener("app:submit", function (e) {
    e.preventDefault(); App.closeDialog(salesForm.closest("dialog"));
    saved.sales = (saved.sales || []).concat([{ email: $("#sales-email").value.trim(), size: $("#sales-size").value, text: $("#sales-msg").value.trim() }]).slice(-20);
    if (!persist()) return;
    $("#sales-msg").value = ""; salesForm._tried = false;
    App.toast("Message saved. It reaches our team once email is connected", { duration: 5200 });
  });

  /* ---- SE-10 Data and privacy ------------------------------------------------------------------ */
  /* Sample records with the counts shown on the page (same rows every time) */
  function sample(key) {
    var F = ["Daniel", "Priya", "Sofia", "Marcus", "Elena", "Hannah", "Tom", "Aisha", "Jonas", "Lucia", "Noah", "Grace", "Omar", "Mina", "Peter", "Clara"], L = ["Okafor", "Shah", "Lindqvist", "Reed", "Petrova", "Weiss", "Baker", "Patel", "Weber", "Romano", "Kim", "Miller", "Haddad", "Park"];
    var S = [["Signature facial", 120], ["Brow lamination", 70], ["Deep tissue massage", 95], ["Gel manicure", 45], ["Brow shaping", 35]], P = [["Face oil 30 ml", 48], ["Gift set", 38], ["Cleansing balm", 34], ["Sheet mask set", 22]];
    var who = function (i) { return F[i % 16] + " " + L[(i * 3 + Math.floor(i / 16)) % 14]; };
    var two = function (n) { return ("0" + n).slice(-2); }, day = function (back) { var d = new Date(2026, 11, 10 - back); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
    var rows = [], i;
    if (key === "customers") { rows.push(["Name", "Email", "Phone", "Visits", "Lifetime value"]); for (i = 0; i < 214; i++) rows.push([who(i), who(i).toLowerCase().replace(" ", ".") + (i + 1) + "@example.com", "+1 512 555 " + ("0" + (100 + i)).slice(-4), 1 + i * 7 % 18, "$" + (45 + i * 37 % 1200) + ".00"]); }
    if (key === "orders") { rows.push(["Order", "Date", "Customer", "Item", "Total", "Status"]); for (i = 0; i < 86; i++) rows.push(["#" + (1042 - i), day(i * 2), who(i * 5 % 214), P[i % 4][0], "$" + P[i % 4][1] + ".00", i < 3 ? "Paid" : i < 6 ? "Shipped" : "Delivered"]); }
    if (key === "bookings") { rows.push(["Date", "Time", "Customer", "Service", "Price", "Status"]); for (i = 0; i < 342; i++) rows.push([day(Math.floor(i / 4)), ["09:00", "10:30", "13:30", "15:00"][i % 4], who(i * 3 % 214), S[i % 5][0], "$" + S[i % 5][1] + ".00", i < 4 ? "Confirmed" : i % 17 ? "Completed" : "Cancelled"]); }
    return rows;
  }
  function csv(rows) { return "\ufeff" + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n"); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-export-btn]"); if (!b) return;
    var key = b.closest("[data-export]").getAttribute("data-export"), file = "allinax-" + key + "-" + (REAL ? ACC.today() : "2026-12-10") + "." + (key === "everything" ? "zip" : "csv");
    if (REAL && key === "everything") {
      var docs = []; for (var i = 0; i < localStorage.length; i++) if (/^ax-/.test(localStorage.key(i))) docs.push(localStorage.key(i));
      App.downloadZIP(file, ["customers", "orders", "bookings"].map(function (k) { return { name: k + ".csv", data: csv(realRows(k)) }; })
        .concat(docs.sort().map(function (k) { return { name: "data/" + k.slice(3) + ".json", data: JSON.stringify(rawDoc(k), null, 2) }; }))
        .concat([{ name: "README.txt", data: "AllinaX data export, " + ACC.today() + ".\r\nThe CSV files open in any spreadsheet. The data folder holds everything saved in your account.\r\n" }]));
    } else if (REAL) App.downloadCSV(file, realRows(key));
    else if (key === "everything") {
      var brand = null; try { brand = JSON.parse(localStorage.getItem("ax-brand") || "null"); } catch (err) { brand = null; }
      App.downloadZIP(file, ["customers", "orders", "bookings"].map(function (k) { return { name: k + ".csv", data: csv(sample(k)) }; }).concat([
        { name: "settings.json", data: JSON.stringify({ business: field("business-name", "AllinaX Studio"), changed: saved.fields, team: saved.team || [], roles: saved.roles || [] }, null, 2) },
        { name: "brand.json", data: JSON.stringify(brand || { note: "Brand kit has no changes" }, null, 2) },
        { name: "README.txt", data: "AllinaX data export, 10 Dec 2026.\r\nThe customers, orders and bookings files hold sample records until your account is connected.\r\n" }]));
    } else App.downloadCSV(file, sample(key));
    App.toast(file + " downloaded");
  });
  var delDlg = $("#delete-dialog");
  if (delDlg) {
    var delIn = $("[data-delete-input]", delDlg), delBtn = $("[data-delete-confirm]", delDlg);
    delIn.addEventListener("input", function () { delBtn.disabled = delIn.value.trim() !== "DELETE"; });
    delDlg.addEventListener("close", function () { delIn.value = ""; delBtn.disabled = true; });
    delBtn.addEventListener("click", function () {
      App.closeDialog(delDlg);
      App.toast(REAL ? "Nothing was deleted. Account deletion is not available yet" : "Nothing was deleted. Account deletion works once accounts are connected", { duration: 5600 });
    });
  }

  /* ---- Saved profile and business name on the other Settings pages ---------------- */
  if (!REAL) (function () {
  var fullName = (field("first-name", "Maya") + " " + field("last-name", "Chen")).trim(), mail = field("email", "maya@allinax.studio"), biz = field("business-name", "AllinaX Studio");
  function swap(sel, from, to) { if (from !== to) $$(sel).forEach(function (el) { el.textContent = el.textContent.split(from).join(to); }); }
  swap(".photo-row__text .c-muted, #invite-dialog .dialog__desc, #delete-title", "AllinaX Studio", biz);
  swap(".card__subtitle", "maya@allinax.studio", mail);
  $$("#sales-email, #connect-email").forEach(function (i) { i.value = i.defaultValue = mail; });
  if (cardForm) $("#card-name").value = $("#card-name").defaultValue = fullName;
  var own = $("#member-maya");
  if (own) { swap("#member-maya .t-body-m-medium", "Maya Chen", fullName); swap("#member-maya .t-body-s", "maya@allinax.studio", mail); if (saved.photo) $("img.avatar", own).src = saved.photo; }
  })();

  if (form) restore(); else refreshAll();
  if (form) snapshot = read();
})();
