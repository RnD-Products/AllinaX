/* ==========================================================================
   business.js: Business page module (BP-01 .. BP-07). Load after app.js (defer).
   Uses the shared App helpers (toast, dialogs, form validation, field errors).
   Copy link ([data-copy]), dialogs ([data-dialog-open] / [data-dialog-close]) and
   page states (body[data-state] -> dialog[data-state-open]) come from app.js.

   Hooks
   - ?bp_toast=Message ............ one-shot toast after a page switch (publish / unpublish)
   - [data-bp-preview] ............ BP-01b: scrolls to #page-preview with a toast
   - [data-bp-publish] ............ BP-07 dialog: publish, then go to BP-01 (published)
   - [data-bp-unpublish] .......... BP-06 dialog: unpublish, then go to BP-01b (draft)
   - [data-bp-types] [data-bp-type] + [data-bp-add-page]
                                    BP-02: pick a layout, add it to #page-list
                                    ([data-bp-page-count], [data-bp-page-sub])
   - [data-bp-sections] [data-bp-section] + form[data-bp-section-form]
                                    BP-03: a row fills the Edit section form; Save writes back
   - [data-bp-page-name] .......... BP-03: page name from ?page=
   - form[data-bp-domain-form] / form[data-bp-connect-form], input[data-bp-domain]
                                    BP-04: domain check, connect dialog, pending status
   - [data-bp-recheck] [data-bp-dns-row] ... BP-04 status rows
   - form[data-bp-seo-form] [data-bp-seo-page] ... BP-05: per-page SEO fields, ?page=
   - input[data-bp-toggle="Name"] . any toggle: "Name on/off" toast
   - [data-bp-public] [data-bp-vis-badge] ... BP-06 visibility badge
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var params = new URLSearchParams(window.location.search);
  var DOMAIN_RE = /^(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,24}$/i;

  function setBadge(el, text, variant) {
    if (!el) return;
    ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (v) { el.classList.remove("badge--" + v); });
    el.classList.add("badge--" + variant); el.textContent = text;
  }
  function go(href, toast) {
    window.location.href = href + (toast ? "?bp_toast=" + encodeURIComponent(toast) : "");
  }

  /* ---- One-shot toast after navigation --------------------------------------- */
  var oneShot = params.get("bp_toast");
  if (oneShot) {
    App.toast(oneShot);
    params.delete("bp_toast");
    var q = params.toString();
    history.replaceState(null, "", window.location.pathname + (q ? "?" + q : "") + window.location.hash);
  }

  /* ---- Draft overview: preview + publish -------------------------------------- */
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-bp-preview]")) {
      var p = $("#page-preview");
      if (p) p.scrollIntoView({ behavior: "smooth", block: "start" });
      App.toast("This is how customers will see your page");
    }
    var pub = e.target.closest("[data-bp-publish]");
    if (pub) {
      var notify = $("[data-bp-notify]");
      App.closeDialog(pub.closest("dialog"));
      go("bp-01-overview.html", "Your page is live" + (notify && notify.checked ? " · customers will get an email" : ""));
    }
    var unpub = e.target.closest("[data-bp-unpublish]");
    if (unpub) {
      App.closeDialog(unpub.closest("dialog"));
      go("bp-01b-draft.html", "Your page is offline");
    }
  });

  /* ---- Toggles: short confirmation ------------------------------------------- */
  document.addEventListener("change", function (e) {
    var t = e.target.closest("input[data-bp-toggle]");
    if (!t) return;
    App.toast(t.getAttribute("data-bp-toggle") + (t.checked ? " on" : " off"));
    if (t.hasAttribute("data-bp-public")) {
      setBadge($("[data-bp-vis-badge]"), t.checked ? "Published" : "Hidden", t.checked ? "success" : "neutral");
    }
  });

  /* ---- BP-02: add a page -------------------------------------------------------- */
  var types = $("[data-bp-types]");
  if (types) {
    types.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-bp-type]");
      if (!opt) return;
      $$("[data-bp-type]", types).forEach(function (o) { o.setAttribute("aria-checked", o === opt ? "true" : "false"); });
    });
    var addBtn = $("[data-bp-add-page]");
    addBtn.addEventListener("click", function () {
      var opt = $('[data-bp-type][aria-checked="true"]', types);
      if (!opt) { App.toast("Choose a layout first"); var first = $("[data-bp-type]", types); if (first) first.focus(); return; }
      var list = $("#page-list");
      var name = opt.getAttribute("data-bp-type");
      var row = document.createElement("a");
      row.className = "list-item";
      row.href = "bp-03-sections.html?page=" + encodeURIComponent(name);
      row.innerHTML = '<span class="icon icon--20 list-item__icon" aria-hidden="true"></span>' +
        '<span class="list-item__text"><span class="list-item__title"></span><span class="list-item__meta">New page · draft</span></span>' +
        '<span class="icon i-arrow-right icon--arrow-r list-item__chevron" aria-hidden="true"></span>';
      opt.getAttribute("data-icon").split(" ").forEach(function (c) { row.firstChild.classList.add(c); });
      $(".list-item__title", row).textContent = name;
      list.appendChild(row);
      opt.remove();
      var n = $$(".list-item", list).length;
      var count = $("[data-bp-page-count]"); if (count) count.textContent = n;
      var sub = $("[data-bp-page-sub]"); if (sub) sub.textContent = n + " pages · 1 draft";
      if (!$("[data-bp-type]", types)) { addBtn.disabled = true; addBtn.textContent = "All layouts added"; }
      App.toast(name + " page added");
    });
  }

  /* ---- BP-03: sections ------------------------------------------------------------ */
  var pageName = $("[data-bp-page-name]");
  if (pageName && params.get("page")) pageName.textContent = params.get("page");
  var secList = $("[data-bp-sections]");
  var secForm = $("form[data-bp-section-form]");
  if (secList && secForm) {
    var headline = secForm.elements.headline, text = secForm.elements.text, vis = $("[data-bp-section-visible]", secForm);
    var current = function () { return $('[data-bp-section][aria-current="true"]', secList); };
    var load = function (row) {
      $$("[data-bp-section]", secList).forEach(function (r) { r.removeAttribute("aria-current"); });
      row.setAttribute("aria-current", "true");
      $("[data-bp-section-name]").textContent = row.getAttribute("data-bp-section");
      headline.value = row.getAttribute("data-headline");
      text.value = row.getAttribute("data-text");
      vis.checked = row.getAttribute("data-visible") === "true";
      App.fieldError(headline, "");
      secForm._tried = false;
    };
    secList.addEventListener("click", function (e) {
      var row = e.target.closest("[data-bp-section]");
      if (row) { load(row); headline.focus(); }
    });
    secForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var row = current(); if (!row) return;
      row.setAttribute("data-headline", headline.value.trim());
      row.setAttribute("data-text", text.value.trim());
      row.setAttribute("data-visible", vis.checked ? "true" : "false");
      row.classList.toggle("is-hidden", !vis.checked);
      var name = row.getAttribute("data-bp-section");
      App.toast(name + " section saved" + (vis.checked ? "" : " · hidden from your page"));
    });
  }

  /* ---- BP-04: domain ---------------------------------------------------------------- */
  function checkDomain(input) {
    var v = input.value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
    input.value = v;
    if (!DOMAIN_RE.test(v)) { App.fieldError(input, "Enter a domain like yourbusiness.com"); input.focus(); return null; }
    if (v === "bloomstudio.site" || v === "www.bloomstudio.site") { App.fieldError(input, "This is already your page address. Enter a domain you own."); input.focus(); return null; }
    App.fieldError(input, "");
    return v;
  }
  var domainForm = $("form[data-bp-domain-form]");
  var connectForm = $("form[data-bp-connect-form]");
  if (domainForm && connectForm) {
    domainForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var v = checkDomain(domainForm.elements.domain);
      if (!v) return;
      connectForm.elements.domain.value = v;
      App.fieldError(connectForm.elements.domain, "");
      App.openDialog("connect-dialog", domainForm.querySelector("[type=submit]"));
    });
    connectForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var v = checkDomain(connectForm.elements.domain);
      if (!v) return;
      var registrar = connectForm.elements.registrar.value;
      App.closeDialog("connect-dialog");
      domainForm.elements.domain.value = v;
      var badge = $("[data-bp-custom-badge]"); if (badge) { badge.hidden = false; setBadge(badge, "Pending", "attention"); }
      var sub = $("[data-bp-custom-sub]"); if (sub) sub.textContent = v + " · waiting for DNS";
      var dns = $("[data-bp-dns]"); if (dns) dns.textContent = "Waiting for " + v + " · add the records at " + registrar;
      var last = $("[data-bp-last]"); if (last) last.textContent = "Just now";
      var checked = $("[data-bp-checked]"); if (checked) checked.textContent = "Checked just now";
      App.toast(v + " is connecting · this can take up to 24 hours");
    });
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-bp-recheck]")) {
      var last = $("[data-bp-last]"); if (last) last.textContent = "Just now";
      var checked = $("[data-bp-checked]"); if (checked) checked.textContent = "Checked just now";
      App.toast("Connection checked · everything works");
    }
    if (e.target.closest("[data-bp-dns-row]")) {
      var dns = $("[data-bp-dns]");
      App.toast(dns ? dns.textContent : "DNS records verified");
    }
  });

  /* ---- BP-05: SEO --------------------------------------------------------------------- */
  var seoForm = $("form[data-bp-seo-form]");
  if (seoForm) {
    var SEO = {
      "Home": ["Bloom Studio · Skin, lash and brow care", "Book facials, lash lifts and brow shaping in the heart of the city. Open six days a week.", "bloomstudio.site/"],
      "Services": ["Services and prices · Bloom Studio", "Facials, lash lifts and brow shaping with clear prices. See every treatment and book online.", "bloomstudio.site/services"],
      "Book now": ["Book an appointment · Bloom Studio", "Pick a treatment and a time that suits you. Instant confirmation by email.", "bloomstudio.site/book"],
      "About": ["About Bloom Studio", "", "bloomstudio.site/about"],
      "Contact": ["Contact and opening hours · Bloom Studio", "", "bloomstudio.site/contact"]
    };
    var sel = seoForm.elements.page;
    var fields = [seoForm.elements.title, seoForm.elements.description, seoForm.elements.link];
    var shown = sel.value;
    var stash = function () { SEO[shown] = fields.map(function (f) { return f.value; }); };
    var show = function (name) {
      shown = name;
      fields.forEach(function (f, i) { f.value = SEO[name][i]; App.fieldError(f, ""); });
      seoForm._tried = false;
    };
    sel.addEventListener("change", function () { stash(); show(sel.value); });
    var want = params.get("page");
    if (want && SEO[want]) { sel.value = want; show(want); }
    seoForm.addEventListener("app:submit", function (e) {
      e.preventDefault();
      stash();
      App.toast("SEO for " + shown + " saved");
    });
  }
})();
