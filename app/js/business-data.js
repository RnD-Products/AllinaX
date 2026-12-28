/* ==========================================================================
   business-data.js: the business page (window.App.site): its pages, sections,
   search texts, domain and switches. Load before js/app.js. Used by bp-*.html,
   bp-preview.html and the Home cards.
   Saved in this browser as "ax-business" { v: 1, ... }. There is no hosting yet,
   so "published" is the owner's choice, not a page on the internet.
     App.site.data            the saved changes (only what differs from the sample)
     App.site.change(fn)      run fn(data), save; returns an undo function
     App.site.pages()         [{ name, icon, meta, added, live }]
     App.site.sections(page)  [{ id, name, icon, meta, headline, text, visible }]
     App.site.seo(page)       [title, description, link]
   ========================================================================== */
(function () {
  "use strict";
  var App = (window.App = window.App || {}), KEY = "ax-business", ACC = window.AllinaxAccount || {}, REAL = !!ACC.real, W = (App.site = { address: REAL ? "" : "bloomstudio.site", REAL: REAL });
  function read() { try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) { if (REAL && d.live !== true) d.live = false; return d; } } catch (e) { /* start fresh */ } return { v: 1, live: REAL ? false : null, added: [], sections: {}, seo: {}, toggles: {}, domain: null, at: null }; }
  W.data = read(); W.saved = true;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(W.data)); W.saved = true; } catch (e) { W.saved = false; } }
  W.change = function (fn) {
    var before = JSON.stringify(W.data); fn(W.data); W.data.at = new Date().toISOString(); save(); W.paint();
    return function () { W.data = JSON.parse(before); save(); W.paint(); };
  };
  window.addEventListener("storage", function (e) { if (e.key === KEY) { W.data = read(); W.paint(); } });

  var S = function (id, icon, meta, headline, text) { return { id: id, name: id, icon: icon, meta: meta, headline: headline, text: text, visible: true }; };
  var PAGES = [["Home", "i-home-20"], ["Services", "i-tag-20"], ["Book now", "i-calendar-20"], ["About", "i-users-20"], ["Contact", "i-mail-20"]];
  W.LAYOUTS = { Gallery: ["i-image-20", "Show your best work"], Pricing: ["i-dollar-circle-20", "Packages and offers"], FAQ: ["i-help-circle-20", "Answer common questions"], Blog: ["i-news-20", "Share news and tips"] };
  var contact = function () { return S("Contact form", "i-mail-20", "Map, hours and enquiry form", "Visit us", "Find us in the heart of the city, open six days a week"); };
  var team = function () { return S("Team", "i-users-20", "Meet the people behind the work", "Meet the team", "The people behind every treatment"); };
  /* A real account starts with neutral text built from the business name and its services */
  W.name = function () { return REAL ? ACC.me().business || "Your business" : "Bloom Studio"; };
  function offered() {
    if (window.BK && BK.services) return BK.services().filter(function (s) { return s.online !== false; });
    try { var d = JSON.parse(localStorage.getItem("ax-services")) || {}; d = d.d || d; return Object.keys(d).map(function (k) { return d[k]; }).filter(function (s) { return s && s.name && !s.archived && s.online !== false; }); } catch (e) { return []; }
  }
  function own(page) {
    var name = W.name(), sv = offered(), n = sv.length, few = sv.slice(0, 3).map(function (s) { return s.name; }), list = few.length > 1 ? few.slice(0, -1).join(", ") + " and " + few[few.length - 1] : few[0];
    var count = n ? n + (n === 1 ? " service" : " services") + " with prices" : "No services yet", off = function (s) { s.visible = false; return s; };
    var hello = function () { return S("Contact form", "i-mail-20", "Hours and enquiry form", "Get in touch", "Send a message or check the opening hours"); }, crew = function () { return S("Team", "i-users-20", "The people customers can book", "Meet the team", ""); };
    var menu = function (h, t) { return S("Services", "i-tag-20", count, h, t); };
    return ({
      Home: function () { return [S("Hero", "i-layout-20", "Headline and booking button", name, list ? "Book " + list + " online" : "Welcome. Pick a service and a time that suits you"), menu("Services and prices", "Pick a service and book online"), off(S("Reviews", "i-star-20", "No reviews yet", "What our customers say", "")), crew(), off(S("Gallery", "i-image-20", "No photos yet", "Photos", "")), hello()]; },
      Services: function () { return [S("Hero", "i-layout-20", "Headline", "Services", "Everything you can book, with clear prices"), menu("Services and prices", "Pick a service and book online"), off(S("Reviews", "i-star-20", "No reviews yet", "What our customers say", ""))]; },
      "Book now": function () { return [S("Booking widget", "i-calendar-20", "Service, time and details", "Book an appointment", "Pick a service and a time that suits you")]; },
      About: function () { return [S("Story", "i-book-20", "Headline and your story", "About " + name, "Tell customers who you are and what you do."), crew()]; },
      Contact: function () { return [hello()]; },
      Gallery: function () { return [S("Gallery", "i-image-20", "No photos yet", "Our work", "")]; },
      Pricing: function () { return [menu("Prices", "What each service costs")]; },
      FAQ: function () { return [S("Questions", "i-help-circle-20", "Questions and answers", "Good to know", "How do I book?\nPick a service and a time on the Book now page.")]; },
      Blog: function () { return [S("Posts", "i-news-20", "News and tips", "News and tips", "Your first post appears here once you write it.")]; }
    }[page] || function () { return [S("Hero", "i-layout-20", "Headline", page, "")]; })();
  }
  function base(page) {
    if (REAL) return own(page);
    return ({
      Home: function () { return [S("Hero", "i-layout-20", "Headline, photo and booking button", "Bloom Studio", "Skin, lash and brow care in the heart of the city"), S("Services", "i-tag-20", "8 services with prices", "Treatments and prices", "Facials, lash lifts and brow shaping, with clear prices"), S("Reviews", "i-star-20", "Latest 5 star reviews", "What our clients say", "Our latest 5 star reviews from Google"), team(), S("Gallery", "i-image-20", "12 photos", "Our studio", "A look inside Bloom Studio"), contact()]; },
      Services: function () { return [S("Hero", "i-layout-20", "Headline and photo", "Services", "Every treatment, with clear prices"), S("Services", "i-tag-20", "8 services with prices", "Treatments and prices", "Pick a treatment and book online"), S("Reviews", "i-star-20", "Latest 5 star reviews", "What our clients say", "Our latest 5 star reviews from Google")]; },
      "Book now": function () { return [S("Booking widget", "i-calendar-20", "Service, time and details", "Book an appointment", "Pick a treatment and a time that suits you")]; },
      About: function () { return [S("Story", "i-book-20", "Headline and your story", "About Bloom Studio", "We opened Bloom Studio to make good skin, lash and brow care simple, calm and clear."), team()]; },
      Contact: function () { return [contact()]; },
      Gallery: function () { return [S("Gallery", "i-image-20", "Photos in a grid", "Our work", "A look at recent treatments and our studio")]; },
      Pricing: function () { return [S("Services", "i-tag-20", "Services with prices", "Prices", "What each treatment costs")]; },
      FAQ: function () { return [S("Questions", "i-help-circle-20", "Questions and answers", "Good to know", "How do I book?\nPick a treatment and a time on the Book now page.\n\nCan I move my booking?\nYes, up to 24 hours before your appointment.")]; },
      Blog: function () { return [S("Posts", "i-news-20", "News and tips", "News and tips", "Your first post appears here once you write it.")]; }
    }[page] || function () { return [S("Hero", "i-layout-20", "Headline and photo", page, "")]; })();
  }
  W.sections = function (page) {
    var saved = W.data.sections[page], list = base(page); if (!saved) return list;
    var by = {}; list.forEach(function (s) { by[s.id] = s; });
    var out = saved.filter(function (s) { return by[s.id]; }).map(function (s) { var o = by[s.id]; ["headline", "text", "visible"].forEach(function (k) { if (s[k] != null) o[k] = s[k]; }); delete by[s.id]; return o; });
    return out.concat(Object.keys(by).map(function (k) { return by[k]; }));
  };
  W.saveSections = function (page, list) { return W.change(function (d) { d.sections[page] = list.map(function (s) { return { id: s.id, headline: s.headline, text: s.text, visible: s.visible }; }); }); };
  W.pages = function () {
    return PAGES.map(function (p) { return { name: p[0], icon: p[1], live: true }; }).concat(W.data.added.map(function (a) { return { name: a.name, icon: W.LAYOUTS[a.name][0], added: true, live: !!a.live }; }));
  };
  var SEO = {
    "Home": ["Bloom Studio · Skin, lash and brow care", "Book facials, lash lifts and brow shaping in the heart of the city. Open six days a week.", "/"],
    "Services": ["Services and prices · Bloom Studio", "Facials, lash lifts and brow shaping with clear prices. See every treatment and book online.", "/services"],
    "Book now": ["Book an appointment · Bloom Studio", "Pick a treatment and a time that suits you. Instant confirmation by email.", "/book"],
    "About": ["About Bloom Studio", "", "/about"], "Contact": ["Contact and opening hours · Bloom Studio", "", "/contact"]
  };
  if (REAL) ["Home", "Services", "Book now", "About", "Contact"].forEach(function (p) { var n = W.name(); SEO[p] = [{ Home: n, Services: "Services and prices · " + n, "Book now": "Book an appointment · " + n, About: "About " + n, Contact: "Contact and opening hours · " + n }[p], "", SEO[p][2]]; });
  W.seo = function (page) { var s = W.data.seo[page]; if (s) return s.slice(); if (REAL && !SEO[page]) return [page + " · " + W.name(), "", "/" + page.toLowerCase()]; s = SEO[page] || [page + " · Bloom Studio", "", "/" + page.toLowerCase()]; return [s[0], s[1], W.address + s[2]]; };
  W.on = function (name) { return W.data.toggles[name] !== false; };
  W.publish = function () { return W.change(function (d) { d.live = true; d.added.forEach(function (a) { a.live = true; }); delete d.toggles["Show page publicly"]; }); };
  W.LIVE_NOTE = "It opens to visitors once hosting is connected.";

  /* Things several pages show: hero text, status badge, page list, health. Without saved changes nothing is touched. */
  var painted = false;
  /* A real account: no address, visits or score yet, so the cards say what is saved and nothing more */
  function when(at) { var d = new Date(at), n = new Date(); return d.toDateString() === n.toDateString() ? "today" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
  function paintReal() {
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }, live = W.data.live === true, name = W.name(), pages = W.pages();
    $$('[data-copy^="https://bloomstudio"]').forEach(function (b) { b.remove(); });
    $$(".link-row").forEach(function (r) { r.remove(); });
    $$(".site-preview__url").forEach(function (p) { p.textContent = live ? "Public address not live yet" : "Not published yet"; });
    $$(".site-preview__bg").forEach(function (i) { i.remove(); });
    $$(".site-preview__nav span:first-child").forEach(function (s) { s.textContent = "Home"; });
    $$("[data-site-updated], .bp-preview > .t-body-s").forEach(function (p) { p.textContent = (live ? "Published. The public address is not live yet." : "Draft. Only you can see it.") + (W.data.at ? " Updated " + when(W.data.at) + "." : ""); });
    $$("[data-bp-status], [data-site-status]").forEach(function (b) { var hid = live && !W.on("Show page publicly"); b.textContent = live ? hid ? "Hidden" : "Published" : "Draft"; b.className = "badge badge--" + (live && !hid ? "success" : "neutral"); });
    $$("[data-bp-page-count]").forEach(function (c) { c.textContent = pages.length; });
    var drafts = pages.filter(function (p) { return !p.live; }).length;
    $$("[data-bp-page-sub]").forEach(function (c) { c.textContent = pages.length + " pages · " + (!live ? "not published yet" : drafts ? drafts + (drafts > 1 ? " drafts" : " draft") : "all published"); });
    var miss = pages.filter(function (p) { return !W.seo(p.name)[1].trim(); }), n = miss.length, ok = pages.length - n;
    $$("[data-site-health]").forEach(function (h) {
      var num = h.querySelector(".t-num-2xl"), m = h.querySelector(".meter"), seg = m ? Math.round(ok / pages.length * m.children.length) : 0; num.textContent = ok;
      num.nextElementSibling.innerHTML = '<p class="t-overline c-muted">of ' + pages.length + " pages described</p>";
      if (m) { m.setAttribute("aria-label", ok + " of " + pages.length + " pages have a search description"); Array.prototype.forEach.call(m.children, function (s, i) { s.className = "meter__seg meter__seg--" + (i >= seg ? "border" : i < 11 ? "yellow" : "orange"); }); }
      h.querySelector(".t-body-m.c-muted").textContent = n ? "A short description tells people what each page is about in search results." : "Every page has a description.";
      var l = $$(".list-item", h); if (l[0]) { l[0].querySelector(".list-item__title").textContent = n ? "Add a description to " + n + (n === 1 ? " page" : " pages") : "All pages have a description"; l[0].querySelector(".list-item__meta").textContent = n ? "Next: " + miss[0].name : "Nothing to fix"; l[0].href = "bp-05-seo.html?page=" + encodeURIComponent(n ? miss[0].name : "Home"); }
      if (l[1]) { l[1].querySelector(".list-item__title").textContent = "AI search visibility"; l[1].querySelector(".list-item__meta").textContent = "Not tracked yet"; }
    });
    $$("#health-title + .card__subtitle").forEach(function (p) { p.textContent = "Search descriptions"; });
  }
  W.paint = function () {
    if (!REAL && !W.data.at && !painted) return; painted = true;
    var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }, hero = W.sections("Home")[0], home = W.sections("Home");
    home.forEach(function (s) { if (s.id === "Hero") hero = s; });
    $$(".site-preview__body").forEach(function (b) { b.querySelector(".t-title-m").textContent = hero.headline; b.querySelector(".t-body-s").textContent = hero.text; });
    if (REAL) return paintReal();
    $$("[data-site-updated]").forEach(function (p) { p.textContent = p.getAttribute("data-site-updated"); });
    var off = W.data.live === false, hidden = !W.on("Show page publicly");
    $$("[data-site-status]").forEach(function (b) { b.textContent = off ? "Draft" : hidden ? "Hidden" : "Published"; b.classList.toggle("badge--success", !off && !hidden); b.classList.toggle("badge--neutral", off || hidden); });
    var pages = W.pages(), drafts = pages.filter(function (p) { return !p.live; }).length;
    $$("[data-bp-page-count]").forEach(function (c) { c.textContent = pages.length; });
    $$("[data-bp-page-sub]").forEach(function (c) { c.textContent = pages.length + " pages · " + (drafts ? drafts + " draft" + (drafts > 1 ? "s" : "") : "all published"); });
    var miss = pages.filter(function (p) { return p.live && !W.seo(p.name)[1].trim(); }), n = miss.length, score = Math.max(40, 90 - n * 4);
    $$("[data-site-health]").forEach(function (h) {
      h.querySelector(".t-num-2xl").textContent = score; var m = h.querySelector(".meter"), seg = Math.round(score / 100 * 28); m.setAttribute("aria-label", "Page health " + score + " of 100");
      Array.prototype.forEach.call(m.children, function (s, i) { s.className = "meter__seg meter__seg--" + (i >= seg ? "border" : i < 11 ? "yellow" : "orange"); });
      h.querySelector(".t-body-m.c-muted").textContent = "Your page is easy to find. " + (n ? (n === 1 ? "One quick fix" : n === 2 ? "Two quick fixes" : n + " quick fixes") + " could lift it to 90." : "Every page has a description.");
      var a = h.querySelector(".list-item"); if (!a) return;
      a.querySelector(".list-item__title").textContent = n ? "Add a description to " + n + (n === 1 ? " page" : " pages") : "All pages have a description"; a.querySelector(".list-item__meta").textContent = n ? n + " quick SEO fix" + (n === 1 ? "" : "es") : "Nothing to fix"; a.href = "bp-05-seo.html?page=" + encodeURIComponent(n ? miss[0].name : "Home");
    });
  };
})();
