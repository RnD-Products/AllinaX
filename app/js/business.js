/* ==========================================================================
   business.js: Business page module (BP-01 .. BP-07). Load after app.js (defer).
   The page itself (pages, sections, search texts, domain, switches) lives in
   js/business-data.js as App.site and is saved in this browser.
   Copy link ([data-copy]), dialogs and page states come from app.js.

   Hooks
   - [data-bp-preview] ............ a link to bp-preview.html (the page as customers see it)
   - [data-bp-publish] / [data-bp-unpublish] ... BP-07 / BP-06 dialogs
   - [data-bp-types] [data-bp-type] + [data-bp-add-page] ... BP-02: add a page to #page-list
   - [data-bp-sections] + form[data-bp-section-form] ... BP-03: pick, edit, hide, reorder
                                    (drag, or Alt + arrow keys). ?page= picks the page
   - form[data-bp-domain-form] / form[data-bp-connect-form] ... BP-04 custom domain
   - [data-bp-ssl] [data-bp-dns-row] [data-bp-recheck] ... BP-04 status rows
   - form[data-bp-seo-form] ....... BP-05: search texts per page, ?page=
   - input[data-bp-toggle="Name"] . a saved switch
   - [data-site-status] [data-site-updated] [data-site-health] ... kept current by App.site.paint
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, W = App.site;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var params = new URLSearchParams(window.location.search);
  var DOMAIN_RE = /^(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,24}$/i;

  function setBadge(el, text, variant) {
    if (!el) return;
    ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (v) { el.classList.remove("badge--" + v); });
    el.classList.add("badge--" + variant); el.textContent = text;
  }
  function go(href, toast) {
    try { sessionStorage.setItem("ax-bp-flash", toast); } catch (e) { /* no message then */ }
    window.location.href = href;
  }
  function kept(msg) { return msg + (W.saved ? "" : ". This browser's storage is full, so it won't be kept."); }

  /* ---- An unpublished page opens as a draft ------------------------------------ */
  var REAL = W.REAL;
  if (W.data.live === false && /bp-01-overview/.test(location.pathname)) { location.replace("bp-01b-draft.html"); return; }
  if (REAL && W.data.live === true && /bp-01b-draft/.test(location.pathname)) { location.replace("bp-01-overview.html"); return; }
  try { var flash = sessionStorage.getItem("ax-bp-flash"); if (flash) { sessionStorage.removeItem("ax-bp-flash"); App.toast(flash); } } catch (e) { /* no message then */ }
  W.paint(); if (REAL) realCopy();

  /* ---- A real account: say what is not connected yet instead of the sample address, visits and checks ---- */
  function realCopy() {
    var ACC = window.AllinaxAccount, live = W.data.live === true, text = function (sel, t) { $$(sel).forEach(function (el) { el.textContent = t; }); };
    var val = function (id, v) { var i = document.getElementById(id); if (i) { i.value = v; i.defaultValue = v; } };
    text("#preview-title", live ? "Your page" : "Page preview");
    $$(".bp-stats").forEach(function (b) { b.outerHTML = ACC.emptyCard({ text: "Visits and bookings from your page are counted once it is online." }); }); text("#week-title", "Visits");
    $$("#domain-title, #address-title").forEach(function (h) { setBadge($(".badge", h.parentNode), "Not live yet", "neutral"); });
    var lock = $('.list-item[data-dialog-open="publish-dialog"]'); if (lock) { $(".list-item__title", lock).textContent = "Your page is a draft"; $(".list-item__meta", lock).textContent = "Check the text, then publish it. The public address is not live yet."; }
    val("page-address", "Not live yet"); val("pub-address", "Not live yet"); val("domain-name", ""); val("connect-domain", ""); $$("#seo-desc, #sec-text").forEach(function (t) { t.textContent = ""; });
    $$("#domain-name, #connect-domain").forEach(function (i) { i.placeholder = "yourbusiness.com"; });
    text("#publish-dialog .dialog__desc", "This saves your page as published. The public address is not live yet: it opens to visitors once hosting is connected.");
    var tell = $("[data-bp-notify]"); if (tell) tell.closest(".toggle-row").remove();
    text("#unpublish-dialog .dialog__desc", "Your page goes back to a draft. Your text and settings stay as they are.");
    var sub = function (name, t) { var i = $('input[data-bp-toggle="' + name + '"]'); if (i) $(".toggle-row__sub", i.closest(".toggle-row")).textContent = t; };
    sub("Redirect www", "Used once your address is live"); sub("Show page publicly", "Used once your address is live"); sub("Let search engines find it", "Used once your address is live"); sub("Count visits", "Counting starts once your page is online"); sub("Show reviews", "Shows your reviews once you have some");
    text("[data-bp-checked]", "Checks start once hosting is connected"); text("[data-bp-last]", "Not checked yet"); text("[data-bp-ssl] .list-item__meta", "Added once your address is live");
    $$("#health-title").forEach(function (h) { h.textContent = "Search texts"; }); text("#vis-title", "Visibility");
  }

  /* ---- Publish / unpublish -------------------------------------------------------- */
  var pubPages = $("#pub-pages"); if (pubPages) pubPages.value = W.pages().length + " pages · all ready";
  document.addEventListener("click", function (e) {
    var pub = e.target.closest("[data-bp-publish]");
    if (pub) {
      var notify = $("[data-bp-notify]"); W.publish(); App.closeDialog(pub.closest("dialog"));
      go("bp-01-overview.html", kept("Page published. " + W.LIVE_NOTE + (notify && notify.checked ? " Customer emails need email connected first." : "")));
    }
    var unpub = e.target.closest("[data-bp-unpublish]");
    if (unpub) { W.change(function (d) { d.live = false; }); App.closeDialog(unpub.closest("dialog")); go("bp-01b-draft.html", "Your page is unpublished"); }
  });

  /* ---- Switches --------------------------------------------------------------------- */
  function visBadge() { var t = $("[data-bp-public]"); if (t) setBadge($("[data-bp-vis-badge]"), W.data.live === false ? "Draft" : t.checked ? "Published" : "Hidden", t.checked && W.data.live !== false ? "success" : "neutral"); }
  $$("input[data-bp-toggle]").forEach(function (t) { t.checked = W.on(t.getAttribute("data-bp-toggle")); });
  visBadge();
  document.addEventListener("change", function (e) {
    var t = e.target.closest("input[data-bp-toggle]"); if (!t) return;
    var name = t.getAttribute("data-bp-toggle");
    W.change(function (d) { if (t.checked) delete d.toggles[name]; else d.toggles[name] = false; });
    App.toast(kept(name + (t.checked ? " on" : " off"))); visBadge();
  });
  var unBtn = $(".bp-unpub-btn");
  if (unBtn && W.data.live === false) {                                // already offline: offer the way back
    $("#unpub-title").textContent = "Publish page"; $("#unpub-title").nextElementSibling.textContent = REAL ? "Your page is a draft" : "Your page is offline. Publish it to open it again";
    unBtn.outerHTML = '<a class="btn btn--white bp-unpub-btn" href="bp-07-publish.html">Publish page</a>';
  }

  /* ---- Page lists (BP-01, BP-02): pages the owner added follow the first five ---- */
  var list = $("#page-list");
  function drawAdded() {
    if (!list) return; $$("[data-added]", list).forEach(function (a) { a.remove(); });
    if (REAL) W.pages().forEach(function (p, i) { if (p.added) return; var row = $$(".list-item", list)[i], n = W.sections(p.name).filter(function (s) { return s.visible; }).length; if (row) $(".list-item__meta", row).textContent = n + (n === 1 ? " section" : " sections") + (W.data.live === true ? "" : " · draft"); });
    W.pages().forEach(function (p) {
      if (!p.added) return;
      list.insertAdjacentHTML("beforeend", '<a class="list-item" data-added href="bp-03-sections.html?page=' + encodeURIComponent(p.name) + '"><span class="icon icon--20 ' + p.icon + ' list-item__icon" aria-hidden="true"></span><span class="list-item__text"><span class="list-item__title">' + esc(p.name) + '</span><span class="list-item__meta">' + (p.live ? W.LAYOUTS[p.name][1] : "New page · draft") + '</span></span><span class="icon i-arrow-right icon--arrow-r list-item__chevron" aria-hidden="true"></span></a>');
    });
  }
  drawAdded();
  var types = $("[data-bp-types]");
  if (types) {
    var addBtn = $("[data-bp-add-page]");
    var drawTypes = function () {
      var have = W.pages().map(function (p) { return p.name; }), left = 0;
      $$("[data-bp-type]", types).forEach(function (o) { o.hidden = have.indexOf(o.getAttribute("data-bp-type")) > -1; o.setAttribute("aria-checked", "false"); if (!o.hidden) left++; });
      addBtn.disabled = !left; addBtn.textContent = left ? "Add page" : "All layouts added";
      drawAdded();
    };
    drawTypes();
    types.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-bp-type]"); if (!opt) return;
      $$("[data-bp-type]", types).forEach(function (o) { o.setAttribute("aria-checked", o === opt ? "true" : "false"); });
    });
    addBtn.addEventListener("click", function () {
      var opt = $('[data-bp-type][aria-checked="true"]', types);
      if (!opt) { App.toast("Choose a layout first"); var first = $$("[data-bp-type]", types).filter(function (o) { return !o.hidden; })[0]; if (first) first.focus(); return; }
      var name = opt.getAttribute("data-bp-type"), undo = W.change(function (d) { d.added.push({ name: name, live: false }); }); drawTypes();
      App.toast(kept(name + " page added as a draft"), { action: "Undo", duration: 5000, onAction: function () { undo(); drawTypes(); } });
    });
  }

  /* ---- BP-03: sections ------------------------------------------------------------------ */
  var secList = $("[data-bp-sections]"), secForm = $("form[data-bp-section-form]");
  if (secList && secForm) {
    var page = params.get("page") || "Home", rec = W.pages().filter(function (p) { return p.name === page; })[0]; if (!rec) { page = "Home"; rec = W.pages()[0]; }
    var secs = W.sections(page), cur = secs[0].id, headline = secForm.elements.headline, text = secForm.elements.text, vis = $("[data-bp-section-visible]", secForm);
    var at = function (id) { return secs.filter(function (s) { return s.id === id; })[0]; };
    var drawSecs = function () {
      $("[data-bp-page-name]").textContent = page; $(".badge-count", secList.closest(".card")).textContent = secs.length;
      secList.innerHTML = secs.map(function (s) {
        return '<button class="list-item' + (s.visible ? "" : " is-hidden") + '" type="button" draggable="true" data-bp-section="' + esc(s.id) + '" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"' + (s.id === cur ? ' aria-current="true"' : "") + '><span class="icon icon--20 ' + s.icon + ' list-item__icon" aria-hidden="true"></span><span class="list-item__text"><span class="list-item__title">' + esc(s.name) + '</span><span class="list-item__meta">' + esc(s.visible ? s.meta : "Hidden from your page") + '</span></span><span class="icon i-arrow-right icon--arrow-r list-item__chevron" aria-hidden="true"></span></button>';
      }).join("");
    };
    var load = function (id) {
      cur = id; var s = at(id); drawSecs(); $("[data-bp-section-name]").textContent = s.name;
      headline.value = s.headline; text.value = s.text; vis.checked = s.visible; App.fieldError(headline, ""); secForm._tried = false;
    };
    var typed = function () { var s = at(cur); return s.headline !== headline.value.trim() || s.text !== text.value.trim() || s.visible !== vis.checked; };
    var move = function (id, to) {
      var from = secs.indexOf(at(id)); if (to < 0 || to >= secs.length || to === from) return;
      secs.splice(to, 0, secs.splice(from, 1)[0]); var undo = W.saveSections(page, secs); drawSecs(); $('[data-bp-section="' + id + '"]', secList).focus();
      App.toast(kept(id + " moved to position " + (to + 1)), { action: "Undo", duration: 5000, onAction: function () { undo(); secs = W.sections(page); drawSecs(); } });
    };
    load(cur);
    secList.addEventListener("click", function (e) {
      var row = e.target.closest("[data-bp-section]"); if (!row) return; var id = row.getAttribute("data-bp-section");
      if (id !== cur && typed()) { App.makeDialog({ id: "leave-section", title: "Leave without saving?", desc: "Your changes to the " + cur + " section are not saved.", actions: [["Keep editing"], ["Leave", "dark", function () { load(id); }]] }); return; }
      load(id); headline.focus();
    });
    secList.addEventListener("keydown", function (e) {
      var row = e.target.closest("[data-bp-section]"); if (!row || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault(); var id = row.getAttribute("data-bp-section"); move(id, secs.indexOf(at(id)) + (e.key === "ArrowUp" ? -1 : 1));
    });
    var held = null;
    secList.addEventListener("dragstart", function (e) { var r = e.target.closest("[data-bp-section]"); held = r && r.getAttribute("data-bp-section"); if (held) { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", held); } });
    secList.addEventListener("dragover", function (e) { if (held) { e.preventDefault(); var r = e.target.closest("[data-bp-section]"); $$("[data-bp-section]", secList).forEach(function (x) { x.classList.toggle("is-over", x === r && r.getAttribute("data-bp-section") !== held); }); } });
    secList.addEventListener("drop", function (e) { var r = e.target.closest("[data-bp-section]"); if (!held || !r) return; e.preventDefault(); var id = held; held = null; move(id, secs.indexOf(at(r.getAttribute("data-bp-section")))); });
    secList.addEventListener("dragend", function () { held = null; $$(".is-over", secList).forEach(function (x) { x.classList.remove("is-over"); }); });
    secForm.addEventListener("app:submit", function (e) {
      e.preventDefault(); var s = at(cur); s.headline = headline.value.trim(); s.text = text.value.trim(); s.visible = vis.checked; W.saveSections(page, secs); drawSecs();
      App.toast(kept(s.name + " section saved" + (vis.checked ? "" : " · hidden from your page")), { action: "Preview", duration: 5000, onAction: function () { location.href = "bp-preview.html?page=" + encodeURIComponent(page); } });
    });
    if (rec.added) {                                                   // only pages the owner added can be published on their own or deleted
      secList.closest(".card").insertAdjacentHTML("beforeend", '<div class="row gap-4" style="flex-wrap:wrap">' + (rec.live ? "" : '<button class="btn btn--dark" type="button" data-page-live>Publish this page</button>') + '<button class="btn btn--white" type="button" data-page-delete>Delete page</button></div>');
      document.addEventListener("click", function (e) {
        if (e.target.closest("[data-page-live]")) { W.change(function (d) { d.added.forEach(function (a) { if (a.name === page) a.live = true; }); }); e.target.closest("button").remove(); App.toast(kept(page + " page published. " + W.LIVE_NOTE)); }
        if (e.target.closest("[data-page-delete]")) App.makeDialog({ id: "delete-page", title: "Delete the " + page + " page?", desc: "Its sections and search texts are removed.", actions: [["Keep page"], ["Delete page", "danger", function () { W.change(function (d) { d.added = d.added.filter(function (a) { return a.name !== page; }); delete d.sections[page]; delete d.seo[page]; }); go("bp-02-pages.html", page + " page deleted"); }]] });
      });
    }
  }

  /* ---- BP-04: domain ----------------------------------------------------------------------- */
  function checkDomain(input) {
    var v = input.value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
    input.value = v;
    if (!DOMAIN_RE.test(v)) { App.fieldError(input, "Enter a domain like yourbusiness.com"); input.focus(); return null; }
    if (v === W.address || v === "www." + W.address) { App.fieldError(input, "This is already your page address. Enter a domain you own."); input.focus(); return null; }
    App.fieldError(input, "");
    return v;
  }
  function records(domain) { var parts = domain.split("."), subd = parts.length > 2 && !/^(co|com|org|net)$/.test(parts[parts.length - 2]) || parts.length > 3; return subd ? [["CNAME", parts[0], "pages.allinax.example"], ["TXT", "_allinax." + parts[0], "verify=" + domain]] : [["A", "@", "192.0.2.10"], ["CNAME", "www", "pages.allinax.example"], ["TXT", "_allinax", "verify=" + domain]]; }
  function dnsDialog() {
    var c = W.data.domain, d = c ? c.name : W.address; if (REAL && !c) { App.makeDialog({ id: "dns-dialog", title: "DNS records", desc: "Connect a domain you own first. The records to add appear here.", actions: [["Close"]] }); return; }
    var rows = records(d);
    App.makeDialog({ id: "dns-dialog", wide: true, title: "DNS records for " + d, desc: c ? "Add these at " + (c.registrar === "Other" ? "the company where you bought the domain" : c.registrar) + ". The values are placeholders: your real ones appear here once hosting is connected." : "Sample records for your page address. Real ones appear here once hosting is connected.",
      body: '<div class="list">' + rows.map(function (r) { return '<div class="list-item"><span class="list-item__text"><span class="list-item__title">' + r[0] + " · " + esc(r[1]) + '</span><span class="list-item__meta" style="overflow-wrap:anywhere">' + esc(r[2]) + '</span></span><button class="btn btn--white btn--sm" type="button" data-copy="' + esc(r[2]) + '" data-copy-toast="' + r[0] + ' value copied" aria-label="Copy the ' + r[0] + ' value">Copy</button></div>'; }).join("") + "</div>",
      actions: c ? [["Remove domain", "ghost", function () { var undo = W.change(function (x) { x.domain = null; }); drawDomain(); App.toast(c.name + " removed", { action: "Undo", duration: 5000, onAction: function () { undo(); drawDomain(); } }); }], ["Close"]] : [["Close"]] });
  }
  var domainForm = $("form[data-bp-domain-form]"), connectForm = $("form[data-bp-connect-form]");
  function drawDomain() {
    var c = W.data.domain; if (!domainForm) return;
    $("[data-bp-custom-badge]").hidden = !c; setBadge($("[data-bp-custom-badge]"), "Pending", "attention");
    $("[data-bp-custom-sub]").textContent = c ? c.name + " · waiting for DNS" : "Use an address you own";
    $("[data-bp-dns]").textContent = c ? "Waiting for " + c.name + " · see the records to add" : REAL ? "No domain added yet" : "Verified for " + W.address;
    if (c) domainForm.elements.domain.value = c.name;
  }
  if (domainForm && connectForm) {
    drawDomain();
    domainForm.addEventListener("app:submit", function (e) {
      e.preventDefault(); var v = checkDomain(domainForm.elements.domain); if (!v) return;
      connectForm.elements.domain.value = v; App.fieldError(connectForm.elements.domain, "");
      App.openDialog("connect-dialog", domainForm.querySelector("[type=submit]"));
    });
    connectForm.addEventListener("app:submit", function (e) {
      e.preventDefault(); var v = checkDomain(connectForm.elements.domain); if (!v) return;
      W.change(function (d) { d.domain = { name: v, registrar: connectForm.elements.registrar.value }; });
      App.closeDialog("connect-dialog"); drawDomain(); App.toast(kept(v + " saved. It connects once hosting is set up.")); dnsDialog();
    });
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-bp-recheck]")) App.toast(REAL ? "Checks start once hosting is connected" : "Live checks start once hosting is connected. This is the last sample result.");
    if (e.target.closest("[data-bp-dns-row]")) dnsDialog();
    if (e.target.closest("[data-bp-ssl]")) App.makeDialog({ id: "ssl-dialog", title: "SSL certificate", desc: REAL ? "It encrypts what visitors send to your page. It is added once hosting is connected." : "It encrypts what visitors send to your page. Sample details until hosting is connected.", body: REAL ? "" : '<div class="inset-box inset-box--col">' + [["Address", W.address], ["Status", "Active"], ["Renews", "Automatically"], ["Custom domain", W.data.domain ? W.data.domain.name + " · waiting for DNS" : "None"]].map(function (r) { return '<div class="kv"><span>' + r[0] + "</span><span>" + esc(r[1]) + "</span></div>"; }).join("") + "</div>" });
  });

  /* ---- BP-05: SEO ----------------------------------------------------------------------------- */
  var seoForm = $("form[data-bp-seo-form]");
  if (seoForm) {
    var sel = seoForm.elements.page, fields = [seoForm.elements.title, seoForm.elements.description, seoForm.elements.link], drafts = {};
    W.pages().forEach(function (p) { if (p.added) sel.add(new Option(p.name, p.name)); });
    var shown = sel.value, show = function (name) { shown = name; (drafts[name] || W.seo(name)).forEach(function (v, i) { fields[i].value = v; App.fieldError(fields[i], ""); }); seoForm._tried = false; };
    sel.addEventListener("change", function () { drafts[shown] = fields.map(function (f) { return f.value; }); show(sel.value); });
    var want = params.get("page"); if (want && $$("option", sel).some(function (o) { return o.value === want; })) sel.value = want;
    show(sel.value);
    seoForm.addEventListener("app:submit", function (e) {
      e.preventDefault(); var link = fields[2].value.trim().replace(/^https?:\/\//i, "").toLowerCase();
      if (REAL && link.charAt(0) !== "/") link = "/" + link;
      if (link.indexOf(W.address + "/") !== 0 || !/^[a-z0-9.\/-]+$/.test(link)) { App.fieldError(fields[2], REAL ? "Use letters, numbers and dashes, like /services" : "Start with " + W.address + "/ and use letters, numbers and dashes."); fields[2].focus(); return; }
      var other = W.pages().filter(function (p) { return p.name !== shown && W.seo(p.name)[2] === link; })[0];
      if (other) { App.fieldError(fields[2], "The " + other.name + " page already uses this link."); fields[2].focus(); return; }
      fields[2].value = link; var v = fields.map(function (f) { return f.value.trim(); }); W.change(function (d) { d.seo[shown] = v; }); delete drafts[shown];
      App.toast(kept("SEO for " + shown + " saved"));
    });
  }
})();
