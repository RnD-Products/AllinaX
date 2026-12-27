/* ==========================================================================
   settings.js: Settings module (SE-01 .. SE-10). Load after app.js (defer).
   Uses the shared App helpers (toast, dialogs, row dialogs, field errors).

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
       <template id="member-template">, [data-member-count], [data-roles-jump]
   - Payments (SE-04): [data-pay-method] -> [data-pay-badge]; [data-bkash]
       needs form[data-bkash-form]; [data-bank-select] "Add" option opens
       #bank-dialog; [data-payout-schedule] -> [data-next-payout]
   - Currency (SE-05): [data-currency] rewrites [data-number-format] options;
       [data-charge-tax] turns the [data-off-scope] card off + [data-tax-badge]
   - Integrations (SE-07): [data-gcal] card (disconnect/connect dialogs);
       [data-integration] rows with #connect-dialog
   - Plan (SE-08): form[data-card-form], [data-invoice-download], [data-invoices-download],
       [data-invoices-csv]
   - Compare (SE-09): [data-billing-switch] monthly/yearly prices, #upgrade-dialog
       ([data-upgrade-confirm]), form[data-sales-form]
   - Data (SE-10): [data-export-btn] (CSV download), #delete-dialog
       ([data-delete-input] must read DELETE, then [data-delete-confirm])
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function setBadge(el, text, variant) {
    if (!el) return;
    ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (v) { el.classList.remove("badge--" + v); });
    el.classList.add("badge--" + variant); el.textContent = text;
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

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
      if (c.type === "checkbox" || c.type === "radio") c.checked = s[i]; else c.value = s[i];
      var f = c.closest(".field"); if (f && f.classList.contains("field--error")) App.fieldError(c, "");
    });
    var p = $("[data-photo-preview]"); if (p && s.photo) p.setAttribute("src", s.photo);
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
  checks.push({ sel: "[data-phone]", test: function (v) { return v && !/^\+?[\d\s().-]{7,}$/.test(v) ? "Enter a phone number, like +1 512 555 0142." : ""; } });
  checks.push({ sel: "[data-domain]", test: function (v) { return v && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v) ? "Use letters, numbers and dots only, like allinax.studio." : ""; } });
  checks.push({ sel: "[data-rate]", test: function (v) { var n = parseFloat(v.replace("%", "")); return (v && (isNaN(n) || n < 0 || n > 30 || !/^\d+(\.\d+)?\s*%?$/.test(v))) ? "Enter a rate between 0 and 30%." : ""; } });
  checks.push({ sel: "[data-next-number]", test: function (v) { return v && !/^\d{1,9}$/.test(v) ? "Use whole numbers only." : ""; } });

  if (form) {
    snapshot = read();
    form.addEventListener("app:submit", function (e) {
      e.preventDefault();
      if (!extraValid(form)) return;
      if (!isDirty()) { App.toast("No changes to save"); return; }
      var n = changedCount();
      snapshot = read();
      App.toast(n === 1 ? "1 change saved" : n + " changes saved");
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
        if (App.validateForm(form) && extraValid(form)) { snapshot = read(); App.toast("Changes saved"); setTimeout(function () { window.location.href = pending; }, 500); }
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
    r.onload = function () { photo.src = r.result; photoIn.value = ""; App.toast("Photo ready. Save changes to keep it"); };
    r.readAsDataURL(f);
  });
  var first = $("[data-live-first]"), last = $("[data-live-last]"), liveName = $("[data-live-name]");
  if (first && last && liveName) {
    var nameFn = function () { liveName.textContent = (first.value.trim() + " " + last.value.trim()).trim() || "Your name"; photo && photo.setAttribute("alt", liveName.textContent); };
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
    App.closeDialog(pwForm.closest("dialog")); pwForm.reset(); pwForm._tried = false;
    var lbl = $("[data-strength-label]", pwForm); if (lbl) { setBadge(lbl, "Not set", "neutral"); }
    $$(".strength__bar", pwForm).forEach(function (b) { b.className = "strength__bar"; });
    App.toast("Password updated");
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-signout-all]")) { App.closeDialog("signout-dialog"); App.toast("Signed out of 3 other devices"); }
  });

  /* ---- SE-03 Team ------------------------------------------------------------- */
  var memberList = $("#member-list");
  function updateMemberCount() {
    var c = $("[data-member-count]"); if (!c || !memberList) return;
    var n = $$("[data-member]", memberList).length;
    c.textContent = n + (n === 1 ? " member" : " members");
  }
  if (memberList) {
    new MutationObserver(updateMemberCount).observe(memberList, { childList: true });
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
        var apply = function (v) {
          r.setAttribute("data-role", v);
          if (!r.hasAttribute("data-pending")) setBadge($("[data-member-badge]", r), v, v === "Manager" ? "info" : "neutral");
        };
        apply(role);
        App.toast(r.hasAttribute("data-pending") ? name + " will join as " + role : name + " is now " + role, { action: "Undo", onAction: function () { apply(was); } });
      }
      var resend = e.target.closest("[data-member-resend]");
      if (resend) {
        var rr = resend.closest("[data-member]");
        App.toast("Invite sent again to " + rr.getAttribute("data-email"));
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
  if (roleHint && inviteRole) inviteRole.addEventListener("change", function () { roleHint.textContent = ROLE_HINT[inviteRole.value]; });
  var inviteForm = $("form[data-invite-form]");
  if (inviteForm) inviteForm.addEventListener("app:submit", function (e) {
    e.preventDefault();
    var name = $("#invite-name").value.trim(), email = $("#invite-email").value.trim().toLowerCase(), role = inviteRole.value;
    var dup = $$("[data-member]", memberList).some(function (r) { return (r.getAttribute("data-email") || "").toLowerCase() === email; });
    if (dup) { App.fieldError($("#invite-email"), "This person is already on your team."); $("#invite-email").focus(); return; }
    var tpl = $("#member-template").content.firstElementChild.cloneNode(true);
    var id = "member-" + Date.now();
    tpl.id = id; tpl.setAttribute("data-name", name); tpl.setAttribute("data-email", email); tpl.setAttribute("data-role", role);
    var parts = name.split(/\s+/);
    $("[data-initials]", tpl).textContent = ((parts[0] || "").charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")).toUpperCase();
    $(".t-body-m-medium", tpl).textContent = name;
    $(".t-body-s", tpl).textContent = "Invited · " + email;
    var trig = $("[data-dropdown-trigger]", tpl); trig.setAttribute("aria-label", "Manage " + name);
    memberList.appendChild(tpl);
    App.initDropdowns(tpl);
    App.closeDialog(inviteForm.closest("dialog"));
    inviteForm.reset(); inviteForm._tried = false; if (roleHint) roleHint.textContent = ROLE_HINT.Staff;
    App.toast("Invite sent to " + email, { action: "Undo", onAction: function () { tpl.remove(); } });
  });
  var rolesJump = $("[data-roles-jump]");
  if (rolesJump) rolesJump.addEventListener("click", function () {
    var c = $("#roles-card"); c.scrollIntoView({ behavior: "smooth", block: "center" }); c.focus({ preventScroll: true });
    c.classList.remove("is-flash"); void c.offsetWidth; c.classList.add("is-flash");
    App.toast("Custom roles are coming soon. Change a member's role from Manage");
  });

  /* ---- SE-04 Payments ----------------------------------------------------------- */
  var payBadge = $("[data-pay-badge]");
  if (payBadge) {
    var payFn = function () {
      var on = $$("[data-pay-method]").filter(function (c) { return c.checked; }).length;
      setBadge(payBadge, on ? "Connected" : "Paused", on ? "success" : "warning");
    };
    $$("[data-pay-method]").forEach(function (c) { c.addEventListener("change", payFn); });
    refreshers.push(payFn);
  }
  var bkash = $("[data-bkash]"), bkashForm = $("form[data-bkash-form]");
  if (bkash && bkashForm) {
    bkash.addEventListener("click", function (e) {
      if (bkash.checked && !bkash._connected) { e.preventDefault(); App.openDialog("bkash-dialog", bkash); }
    });
    bkashForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var num = $("[data-bkash-number]", bkashForm);
      if (!/^01\d{9}$/.test(num.value.replace(/\D/g, ""))) { App.fieldError(num, "Enter an 11-digit bKash number starting with 01."); num.focus(); return; }
      bkash._connected = true; bkash.checked = true; fire(bkash, "change");
      App.closeDialog(bkashForm.closest("dialog"));
      App.toast("Cash and bKash turned on. Save changes to keep it");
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
      if (e.target.closest("[data-bank-connect]")) { App.closeDialog("bank-dialog"); App.toast("Our payments partner's secure page opens here in the live app"); }
    });
  }
  var sched = $("[data-payout-schedule]"), nextPay = $("[data-next-payout]");
  if (sched && nextPay) {
    var NEXT = { "Daily": "$312.40 · Fri 11 Dec", "Weekly · Fridays": "$1,240.50 · Fri 11 Dec", "Monthly · 1st": "$3,980.75 · Fri 1 Jan" };
    var schedFn = function () { nextPay.lastElementChild.textContent = NEXT[sched.value] || NEXT["Weekly · Fridays"]; };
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
    cur.addEventListener("change", function () { curFn(); App.toast("Prices now show as " + fmt.value); });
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
  if (gcal) {
    var gcalState = function (on, email) {
      $$("[data-gcal-on]", gcal).forEach(function (el) { el.hidden = !on; });
      $$("[data-gcal-off]", gcal).forEach(function (el) { el.hidden = on; });
      setBadge($("[data-gcal-badge]", gcal), on ? "Connected" : "Not connected", on ? "success" : "neutral");
      if (email) $(".setting-line > :last-child", gcal).textContent = email;
    };
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-gcal-disconnect]")) {
        App.closeDialog("gcal-disconnect-dialog"); gcalState(false);
        App.toast("Google Calendar disconnected", { action: "Undo", onAction: function () { gcalState(true); } });
      }
      if (e.target.closest("[data-gcal-connect]")) App.openDialog("gcal-connect-dialog", e.target.closest("button"));
      if (e.target.closest("[data-gcal-confirm]")) {
        var pick = $('input[name="gcal-account"]:checked');
        App.closeDialog("gcal-connect-dialog"); gcalState(true, pick ? pick.value : null);
        App.toast("Google Calendar connected");
      }
    });
  }
  function setIntegration(row, on) {
    $("[data-integration-badge]", row).hidden = !on;
    $$("[data-when]", row).forEach(function (b) { b.hidden = (b.getAttribute("data-when") === "on") !== on; });
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-integration-connect]")) {
      var dlg = $("#connect-dialog"), row = App.rowFor(dlg), em = $("#connect-email", dlg);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) { App.fieldError(em, "Enter the email you use for " + row.getAttribute("data-name") + "."); em.focus(); return; }
      App.fieldError(em, "");
      App.closeDialog(dlg); setIntegration(row, true);
      App.toast(row.getAttribute("data-name") + " connected");
    }
    var dc = e.target.closest("[data-integration-disconnect]");
    if (dc) {
      var r = dc.closest("[data-integration]");
      setIntegration(r, false);
      App.toast(r.getAttribute("data-name") + " disconnected", { action: "Undo", onAction: function () { setIntegration(r, true); } });
    }
  });

  /* ---- SE-08 Plan and billing ----------------------------------------------------------- */
  var cardForm = $("form[data-card-form]");
  if (cardForm) {
    var num = $("[data-card-number]"), exp = $("[data-card-exp]"), cvc = $("[data-card-cvc]");
    num.addEventListener("input", function () { num.value = num.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "); });
    exp.addEventListener("input", function () { var d = exp.value.replace(/\D/g, "").slice(0, 4); exp.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d; });
    cvc.addEventListener("input", function () { cvc.value = cvc.value.replace(/\D/g, "").slice(0, 4); });
    cardForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var digits = num.value.replace(/\D/g, ""), ed = exp.value.replace(/\D/g, ""), bad = false;
      if (digits.length < 13) { App.fieldError(num, "Enter the full card number."); bad = bad || num; }
      var mm = parseInt(ed.slice(0, 2), 10), yy = parseInt(ed.slice(2), 10);
      if (ed.length !== 4 || mm < 1 || mm > 12 || (2000 + yy) < 2026 || ((2000 + yy) === 2026 && mm < 12)) { App.fieldError(exp, "Enter a future date as MM / YY."); bad = bad || exp; }
      if (!/^\d{3,4}$/.test(cvc.value)) { App.fieldError(cvc, "Enter the 3 or 4 digit code."); bad = bad || cvc; }
      if (bad) { bad.focus(); return; }
      var brand = digits.charAt(0) === "4" ? "Visa" : digits.charAt(0) === "5" ? "Mastercard" : digits.charAt(0) === "3" ? "American Express" : "Card";
      $("[data-card-label] > :last-child").textContent = brand + " ending " + digits.slice(-4);
      $("[data-card-expiry] > :last-child").textContent = ed.slice(0, 2) + " / 20" + ed.slice(2);
      App.closeDialog(cardForm.closest("dialog"));
      num.value = ""; exp.value = ""; cvc.value = ""; cardForm._tried = false;
      App.toast("Card updated");
    });
  }
  function invoiceText(month) {
    return "AllinaX invoice\nAllinaX Studio · 214 Willow Street, Suite 3, Austin\n\nPeriod: " + month + "\nPlan: Free plan\nAmount: $0.00\nStatus: Paid\n";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-invoice-download]");
    if (b) { var m = b.getAttribute("data-invoice-download"); download("AllinaX-invoice-" + m.replace(" ", "-") + ".txt", invoiceText(m)); App.toast(m + " invoice downloaded"); }
    if (e.target.closest("[data-invoices-csv]")) {
      var all = $$("[data-invoice]").map(function (l) { return '"' + l.firstElementChild.textContent + '",' + l.lastElementChild.textContent.trim(); });
      download("AllinaX-billing-history.csv", "Invoice,Amount\n" + all.join("\n") + "\n", "text/csv");
      App.toast("Billing history downloaded");
    }
    if (e.target.closest("[data-invoices-download]")) {
      var card = $("[data-invoice]").closest(".card");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("is-flash"); void card.offsetWidth; card.classList.add("is-flash");
      var rows = $$("[data-invoice]").map(function (l) { return '"' + l.firstElementChild.textContent + '",' + l.lastElementChild.textContent.trim(); });
      App.toast("Use the download button on a line to get one invoice", { action: "Download all", onAction: function () {
        download("AllinaX-billing-history.csv", "Invoice,Amount\n" + rows.join("\n") + "\n", "text/csv");
      } });
    }
  });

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
      App.closeDialog(upDlg);
      $$("[data-plan]").forEach(function (p) {
        var btn = $("[data-plan-btn]", p), mine = p === row, isFree = p.getAttribute("data-plan") === "free";
        var nb;
        if (mine) { nb = document.createElement("a"); nb.href = "se-08-plan.html"; nb.textContent = "Current plan"; }
        else { nb = document.createElement("button"); nb.type = "button"; if (isFree) { nb.textContent = "Downgrade"; nb.setAttribute("data-toast", "Downgrades take effect at the end of your billing period"); } else { nb.textContent = "Switch"; nb.setAttribute("data-row-dialog", "upgrade-dialog"); } }
        nb.className = btn.className; nb.setAttribute("data-plan-btn", "");
        btn.replaceWith(nb);
      });
      App.toast("You're on " + name + " now. Receipt sent to maya@allinax.studio");
    });
  }
  var salesForm = $("form[data-sales-form]");
  if (salesForm) salesForm.addEventListener("app:submit", function (e) {
    e.preventDefault(); App.closeDialog(salesForm.closest("dialog"));
    $("#sales-msg").value = ""; salesForm._tried = false;
    App.toast("Thanks. Our team will email you within one business day");
  });

  /* ---- SE-10 Data and privacy ------------------------------------------------------------------ */
  var SAMPLE = {
    customers: "Name,Email,Phone,Visits,Lifetime value\nDaniel Okafor,daniel@mail.com,+1 512 555 0198,14,$1,240.00\nPriya Shah,priya@mail.com,+1 512 555 0110,9,$860.00\n",
    orders: "Order,Date,Customer,Total,Status\n#1042,08 Dec 2026,Priya Shah,$64.00,Paid\n#1041,07 Dec 2026,Daniel Okafor,$38.00,Shipped\n",
    bookings: "Date,Time,Customer,Service,Status\n10 Dec 2026,09:00,Sofia Lindqvist,Signature facial,Confirmed\n10 Dec 2026,11:30,Daniel Okafor,Brow shaping,Confirmed\n"
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-export-btn]"); if (!b) return;
    var row = b.closest("[data-export]"), key = row.getAttribute("data-export"), name = row.getAttribute("data-name");
    b.classList.add("is-busy"); b.textContent = "Preparing…";
    setTimeout(function () {
      b.classList.remove("is-busy"); b.textContent = "Export";
      if (key === "everything") { App.toast("Your ZIP is being prepared. We'll email maya@allinax.studio when it's ready"); return; }
      download("allinax-" + key + "-2026-12-10.csv", SAMPLE[key], "text/csv");
      App.toast(name + " exported as CSV");
    }, 900);
  });
  var delDlg = $("#delete-dialog");
  if (delDlg) {
    var delIn = $("[data-delete-input]", delDlg), delBtn = $("[data-delete-confirm]", delDlg);
    delIn.addEventListener("input", function () { delBtn.disabled = delIn.value.trim() !== "DELETE"; });
    delDlg.addEventListener("close", function () { delIn.value = ""; delBtn.disabled = true; });
    delBtn.addEventListener("click", function () {
      App.closeDialog(delDlg);
      if (form) snapshot = read();
      App.toast("Account deletion scheduled. Signing you out…");
      setTimeout(function () { window.location.href = "au-01-sign-in.html"; }, 1800);
    });
  }

  refreshAll();
  if (form) snapshot = read();
})();
