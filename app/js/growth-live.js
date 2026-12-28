/* ==========================================================================
   growth-live.js: Growth pages for a real account (AllinaxAccount.real). Load after js/growth.js.
   The sample is left to growth.js; this file does nothing there.

   Rankings, searches, AI answers and listing checks need Google or other services, so those parts say
   "not connected yet". What the owner enters by hand is saved in "ax-growth":
     keywords.added [{k, page, loc, at}]          GR-03 / GR-12
     prompts [text]                               GR-04
     reviews [{id, name, rating, source, date, text, reply: {t, d}}]   GR-06 (ids from RV-1001)
     requests [{id, to: [{name, contact}], n, by, msg, d}]             GR-06 / GR-13, drafts until email is connected
     listings {name: "ok"}, gbp {name, sync}, photos [{name, src}], hours                GR-07 / GR-14
   Page titles (GR-02) and blog posts (GR-08 to GR-11) stay in growth.js and growth-blog.js.
   ========================================================================== */
(function () {
  "use strict";
  var G = window.Growth; if (!G || !G.REAL) return;
  var $ = G.$, $$ = G.$$, S = G.S, esc = G.esc, toast = G.toast, ACC = window.AllinaxAccount, TODAY = ACC.today();
  var no = +(/gr-(\d\d)/.exec(window.location.pathname) || [])[1], content = $(".content"), head = $(".page-header__actions");
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], NOPE = "Not connected yet";
  var f = G.settings().fields || {};

  /* ---- Small helpers ------------------------------------------------------- */
  function day(iso) { var p = String(iso).split("-"); return +p[2] + " " + MON[p[1] - 1] + " " + p[0]; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function draw(html) { while ($(".tabs", content).nextSibling) $(".tabs", content).nextSibling.remove(); content.insertAdjacentHTML("beforeend", html); }
  function btn(label, attrs, kind, icon) { return '<button class="btn btn--' + (kind || "white") + (icon ? " btn--icon-left" : "") + '" type="button" ' + attrs + ">" + (icon ? '<span class="icon ' + icon + '" aria-hidden="true"></span>' : "") + esc(label) + "</button>"; }
  function link(label, href, kind) { return '<a class="btn btn--' + (kind || "white") + '" href="' + href + '">' + esc(label) + "</a>"; }
  function small(label, attrs, kind) { return btn(label, attrs, (kind || "white") + " btn--md"); }
  function card(title, sub, body, badge) { return '<section class="card card--lg"><div class="card-head"><div class="card-head__text gap-2"><h2 class="t-title-s">' + esc(title) + "</h2>" + (sub ? '<span class="card-head__sub">' + sub + "</span>" : "") + "</div>" + (badge || "") + "</div>" + body + "</section>"; }
  function badge(kind, text, attrs) { return '<span class="badge badge--' + kind + '"' + (attrs ? " " + attrs : "") + ">" + esc(text) + "</span>"; }
  function stats(label, list) { return '<section class="stat-row" aria-label="' + label + '">' + list.map(function (x) { return '<div class="stat-card stat-card--flat stat-card--top"><div class="stat-card__text"><span class="t-overline stat-card__label">' + x[0] + '</span><span class="t-num-l">' + esc(x[1]) + '</span><span class="stat-card__caption">' + esc(x[2]) + "</span></div></div>"; }).join("") + "</section>"; }
  function field(id, label, control, hint) { return '<div class="field"><label class="field__label" for="' + id + '">' + label + "</label>" + control + (hint ? '<p class="field__hint">' + esc(hint) + "</p>" : "") + "</div>"; }
  function options(list, value) { return list.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (o[0] === value ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }
  // Dialog with a form; save(form) returns false to stay open
  function formDialog(id, title, desc, body, label, save, opener) {
    var d = G.dialog(id, title, '<form class="col gap-9" id="' + id + '-form" novalidate>' + (desc ? '<p class="dialog__desc">' + esc(desc) + "</p>" : "") + body + "</form>", '<button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--dark" type="submit" form="' + id + '-form">' + esc(label) + "</button>", opener);
    $("form", d).addEventListener("submit", function (e) { e.preventDefault(); if (save(d) !== false) App.closeDialog(d); });
    return d;
  }
  function need(ctrl, msg) { App.fieldError(ctrl, msg || ""); if (msg) ctrl.focus(); return !msg; }
  // Saves, redraws and offers Undo; before = the value of S[key] to go back to
  function commit(key, next, paint, msg) {
    var before = S[key]; S[key] = next;
    if (!G.keep()) { S[key] = before; return false; }
    paint(); if (msg) toast(msg, { action: "Undo", duration: 6000, onAction: function () { if (before === undefined) delete S[key]; else S[key] = before; G.keep(); paint(); } });
    return true;
  }
  function lines(v) { var seen = {}; return v.split("\n").map(function (x) { return x.trim().replace(/\s+/g, " "); }).filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; }); }
  function on(sel, fn) { document.addEventListener("click", function (e) { var t = e.target.closest(sel); if (t) fn(t); }); }
  function offPage(icon, title, text, actions) { head.innerHTML = ""; draw(ACC.emptyPage({ icon: icon, size: 20, lilac: true, title: title, text: text, actions: actions })); }

  /* ---- GR-01 SEO and GEO ----------------------------------------------------- */
  function seoPage() {
    var pages = G.PAGES.map(function (n) { var d = G.pageData(n), c = G.seoChecks(d); return { n: n, d: d, good: Object.keys(c).filter(function (k) { return c[k][0] === "success"; }).length }; });
    var titled = pages.filter(function (p) { return p.d.title; }).length, described = pages.filter(function (p) { return p.d.desc; }).length;
    var fix = pages.filter(function (p) { return !p.d.title || !p.d.desc; }), href = function (n) { return "gr-02-page.html?page=" + encodeURIComponent(n); };
    head.innerHTML = link(fix.length ? "Write page titles" : "Edit page titles", href((fix[0] || pages[0]).n), "primary");
    draw(stats("SEO stats", [["Page titles", titled + " of " + pages.length, "Written by you"], ["Descriptions", described + " of " + pages.length, "Written by you"], ["Google clicks", "–", NOPE], ["AI mentions", "–", NOPE]]) +
      '<div class="row-2 row-2--stretch">' + card("What to fix next", "Based on the titles and descriptions you save.", fix.length ? '<div class="row-table">' + fix.map(function (p) { var none = !p.d.title && !p.d.desc; return '<div><span class="row-table__main">' + (none ? "Add a title and description to " : !p.d.title ? "Add a title to " : "Add a description to ") + p.n + "</span>" + '<a class="btn btn--secondary btn--sm" href="' + href(p.n) + '">Fix</a></div>'; }).join("") + "</div>" : ACC.emptyCard({ title: "Nothing to fix", text: "Every page has a title and a description." }), fix.length ? badge("attention", fix.length + " open") : badge("success", "Done")) +
      card("AI answer visibility", "How often AI assistants mention you.", ACC.emptyCard({ title: NOPE, text: "Mentions show here once AI assistants are connected.", actions: [{ label: "Choose questions to check", href: "gr-04-ai.html" }] })) + "</div>" +
      card("Your pages", "Title length, description length and keyword in the title.", '<div class="row-table">' + pages.map(function (p) { return '<div><span class="row-table__stack"><span>' + p.n + "</span><span>" + esc(p.d.title || "No title yet") + "</span></span>" + (p.d.index === false ? badge("neutral", "Hidden from Google") : "") + badge(p.good === 3 ? "success" : p.good ? "attention" : "neutral", p.good + " of 3 checks") + '<a class="btn btn--white btn--md" href="' + href(p.n) + '" aria-label="Edit SEO for ' + p.n + '">Edit SEO</a></div>'; }).join("") + "</div>"));
  }

  /* ---- GR-03 Keywords --------------------------------------------------------- */
  function keywords() {
    var K = function () { return (S.keywords && S.keywords.added) || []; }, first = $("#add-keywords-dialog"); if (first) first.remove();
    var place = [f.city, f.country].filter(Boolean).join(", ");
    head.innerHTML = btn("Export", "data-gl-export", "secondary", "i-download") + btn("Add keywords", "data-gl-add", "primary");
    function set(list, msg) { return commit("keywords", { added: list, daily: [] }, paint, msg); }
    function paint() {
      var l = K(); $("[data-gl-export]").hidden = !l.length;
      if (!l.length) { draw(ACC.emptyPage({ icon: "i-search-20", size: 20, lilac: true, title: "No keywords yet", text: "Add the searches you want customers to find you with. Positions on Google show once search data is connected.", actions: [{ label: "Add keywords", attrs: "data-gl-add", primary: true }] })); return; }
      var month = l.filter(function (x) { return String(x.at).slice(0, 7) === TODAY.slice(0, 7); }).length;
      draw(stats("Keyword stats", [["Tracked keywords", l.length, month + " added this month"], ["In top 10", "–", NOPE], ["Avg. position", "–", NOPE], ["In top 3", "–", NOPE]]) +
        card("Tracked keywords", "Positions show once search data is connected.", '<div class="row-table row-table--gap16 row-table--flush" id="tracked-list">' + l.map(function (x, i) { return '<div data-gl-kw="' + i + '"><span class="row-table__stack"><span>' + esc(x.k) + "</span><span>" + esc((x.page || "No page") + (x.loc ? " · " + x.loc : "")) + "</span></span>" + badge("neutral", "Not checked yet") + '<span class="row-table__actions">' + small("Edit", 'data-gl-edit aria-label="Edit ' + esc(x.k) + '"') + small("Remove", 'data-gl-remove aria-label="Remove ' + esc(x.k) + '"') + "</span></div>"; }).join("") + "</div>"));
    }
    var extra = function (x) { return field("kw-page", "Page", '<select class="input select" id="kw-page">' + options(["Home page"].concat(G.PAGES.slice(1)), x.page) + "</select>") + field("kw-loc", "Search location", '<input class="input" id="kw-loc" maxlength="60" placeholder="City or country" value="' + esc(x.loc || "") + '">'); };
    function add(opener) {
      formDialog("kw-dialog", "Add keywords", "One search per line, like the words a customer would type.", field("kw-lines", "Keywords", '<textarea class="input" id="kw-lines" rows="4"></textarea>') + extra({ loc: place }), "Add keywords", function (d) {
        var ta = $("#kw-lines", d), l = lines(ta.value.replace(/,/g, "\n")), have = K().map(function (x) { return x.k.toLowerCase(); }), fresh = l.filter(function (x) { return have.indexOf(x.toLowerCase()) < 0; });
        if (!need(ta, !l.length ? "Add at least one keyword, one per line." : l.some(function (x) { return x.length > 80; }) ? "Keep each keyword under 80 characters." : !fresh.length ? "You already follow " + (l.length === 1 ? "this keyword." : "these keywords.") : "")) return false;
        return set(fresh.map(function (k) { return { k: k, page: $("#kw-page", d).value, loc: $("#kw-loc", d).value.trim(), at: TODAY }; }).concat(K()), plural(fresh.length, "keyword") + " added" + (l.length > fresh.length ? ". " + (l.length - fresh.length) + " already followed" : ""));
      }, opener);
    }
    paint();
    on("[data-gl-add]", add);
    on("[data-gl-edit]", function (b) {
      var i = +b.closest("[data-gl-kw]").getAttribute("data-gl-kw"), x = K()[i];
      formDialog("kw-dialog", "Edit keyword", "", field("kw-one", "Keyword", '<input class="input" id="kw-one" maxlength="80" value="' + esc(x.k) + '">') + extra(x), "Save", function (d) {
        var c = $("#kw-one", d), k = c.value.trim().replace(/\s+/g, " ");
        if (!need(c, !k ? "Add the keyword." : K().some(function (y, j) { return j !== i && y.k.toLowerCase() === k.toLowerCase(); }) ? "You already follow this keyword." : "")) return false;
        return set(K().map(function (y, j) { return j === i ? Object.assign({}, y, { k: k, page: $("#kw-page", d).value, loc: $("#kw-loc", d).value.trim() }) : y; }), "Keyword saved");
      }, b);
    });
    on("[data-gl-remove]", function (b) { var i = +b.closest("[data-gl-kw]").getAttribute("data-gl-kw"), x = K()[i]; set(K().filter(function (y, j) { return j !== i; }), "“" + x.k + "” removed"); });
    on("[data-gl-export]", function () { App.downloadCSV("keywords-" + TODAY + ".csv", [["Keyword", "Page", "Location", "Added"]].concat(K().map(function (x) { return [x.k, x.page || "", x.loc || "", x.at || ""]; }))); toast("Downloaded " + plural(K().length, "keyword")); });
    if (no === 12) document.addEventListener("DOMContentLoaded", function () { add(null); });
  }

  /* ---- GR-04 AI visibility ------------------------------------------------------ */
  function ai() {
    var P = function () { return S.prompts || []; };
    head.innerHTML = btn("Add questions", "data-gl-prompts", "primary");
    function paint() {
      var l = P(); $("[data-gl-prompts]", head).textContent = l.length ? "Edit questions" : "Add questions";
      if (!l.length) { draw(ACC.emptyPage({ icon: "i-sparkles-30", lilac: true, title: "AI checks are not connected yet", text: "Write down what customers may ask an AI assistant. We keep your questions and check the answers once assistants are connected.", actions: [{ label: "Add questions", attrs: "data-gl-prompts", primary: true }] })); return; }
      draw(stats("AI visibility stats", [["Questions saved", l.length + " of 20", "Ready to check"], ["AI mentions", "–", NOPE], ["Share of voice", "–", NOPE], ["Cited pages", "–", NOPE]]) +
        card("Questions we will check", "Checks start once AI assistants are connected.", '<div class="row-table row-table--flush row-table--gap16">' + l.map(function (p, i) { return '<div><span class="row-table__main">' + esc(p) + "</span>" + badge("neutral", "Not checked yet") + '<span class="row-table__actions"><a class="btn btn--white btn--md" href="gr-10-blog.html?new=' + encodeURIComponent(p) + '" aria-label="Write a post on ' + esc(p) + '">Write a post</a>' + small("Remove", 'data-gl-unprompt="' + i + '" aria-label="Remove ' + esc(p) + '"') + "</span></div>"; }).join("") + "</div>"));
    }
    paint();
    on("[data-gl-prompts]", function (b) {
      formDialog("prompts-dialog", "Your questions", "One per line, up to 20.", field("prompt-lines", "Questions", '<textarea class="input gr-lines" id="prompt-lines">' + esc(P().join("\n")) + "</textarea>"), "Save questions", function (d) {
        var ta = $("#prompt-lines", d), l = lines(ta.value);
        if (!need(ta, !l.length && !P().length ? "Add at least one question." : l.length > 20 ? "Keep it to 20 questions. You have " + l.length + "." : l.some(function (x) { return x.length > 120; }) ? "Keep each question under 120 characters." : "")) return false;
        return commit("prompts", l, paint, l.length ? plural(l.length, "question") + " saved" : "Questions removed");
      }, b);
    });
    on("[data-gl-unprompt]", function (b) { var i = +b.getAttribute("data-gl-unprompt"); commit("prompts", P().filter(function (x, j) { return j !== i; }), paint, "Question removed"); });
  }

  /* ---- GR-06 Reviews / GR-13 Request reviews ---------------------------------------- */
  // Customers who visited or ordered in the last n days, with an email or phone
  function recent(n) {
    function raw(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
    var d = new Date(); d.setDate(d.getDate() - n); var from = d.getFullYear() + "-" + ACC.pad(d.getMonth() + 1) + "-" + ACC.pad(d.getDate());
    var b = raw("ax-bookings").d || {}, st = raw("ax-store"), cu = raw("ax-customers").d || {}, people = {};
    (cu.added || []).forEach(function (c) { people[c.id] = Object.assign({}, c, (cu.edited || {})[c.id]); });
    var seen = {}, out = [];
    function put(x, date) { var c = people[x.cu] || x, to = c.email || c.phone || x.email || x.phone; if (!to || date < from || date > TODAY || seen[to.toLowerCase()] || (cu.removed || []).indexOf(x.cu) > -1) return; seen[to.toLowerCase()] = 1; out.push({ name: c.name || x.name || "", contact: to }); }
    (b.added || []).forEach(function (x) { x = Object.assign({}, x, (b.changed || {})[x.id]); if (x.status === "completed") put(x, x.date); });
    (st.newOrders || []).forEach(function (o) { o = Object.assign({}, o, (st.orders || {})[o.id]); if (o.pay === "Paid") put(o, String(o.at).slice(0, 10)); });
    return out;
  }
  function reviews() {
    var R = function () { return S.reviews || []; }, only = 0, more = 10, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, old = $("#request-dialog"); if (old) old.remove();
    function nextId(list, pre) { return pre + (list.reduce(function (m, x) { return Math.max(m, +String(x.id).replace(/\D/g, "") || 0); }, 1000) + 1); }
    function autoOn() { return !!(G.settings().fields || {})["c-review"]; }
    head.innerHTML = btn("Request reviews", "data-gl-request", "secondary") + btn("Add a review", "data-gl-review", "primary");
    function paint() {
      var l = R().slice().sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); }), n = l.length, req = S.requests || [];
      var drafts = req.length ? card("Saved requests", "They send once email and SMS are connected.", '<div class="row-table row-table--gap16 row-table--flush">' + req.map(function (r, i) { return '<div><span class="row-table__stack"><span>' + plural(r.n, "customer") + "</span><span>" + esc(r.by + " · saved " + day(r.d)) + "</span></span>" + badge("neutral", "Draft") + small("Remove", 'data-gl-unrequest="' + i + '" aria-label="Remove request to ' + plural(r.n, "customer") + '"') + "</div>"; }).join("") + "</div>") : "";
      var auto = card("Ask for reviews automatically", "After a completed visit.", '<label class="toggle-row"><input class="toggle" type="checkbox"' + (autoOn() ? " checked" : "") + ' data-gl-auto><span class="toggle-row__text"><span class="toggle-row__title">Send a review request</span><span class="toggle-row__sub">Starts once email is connected.</span></span></label>');
      if (!n) { draw(ACC.emptyPage({ icon: "i-star-20", size: 20, title: "No reviews yet", text: "Add reviews you already have, or prepare a request to your customers. New Google reviews show here once Google is connected.", actions: [{ label: "Request reviews", attrs: "data-gl-request" }, { label: "Add a review", attrs: "data-gl-review", primary: true }] }) + '<div class="row-2">' + auto + drafts + "</div>"); return; }
      var sum = l.reduce(function (t, r) { return t + r.rating; }, 0), waiting = l.filter(function (r) { return !r.reply; }).length, month = l.filter(function (r) { return r.date.slice(0, 7) === TODAY.slice(0, 7); }).length;
      if (only && !l.some(function (r) { return r.rating === only; })) only = 0;
      var shown = l.filter(function (r) { return !only || r.rating === only; });
      draw(stats("Review stats", [["Average rating", (sum / n).toFixed(1), "Out of 5 stars"], ["Total reviews", n, month + " this month"], ["Awaiting reply", waiting, waiting ? "Write a reply" : "All answered"], ["Response rate", Math.round((n - waiting) / n * 100) + "%", (n - waiting) + " of " + n + " answered"]]) +
        '<div class="split split--520">' + card("Your reviews", only ? "Showing " + shown.length + " with " + plural(only, "star") + ' · <button class="link-btn" type="button" data-gl-all>Show all</button>' : "Added by you. Google reviews join once Google is connected.", '<div class="review-list" id="review-list">' + shown.slice(0, more).map(function (r) {
          return '<article data-gl-id="' + r.id + '"><div class="review__head"><div class="review__who"><span>' + esc(r.name) + "</span><span>" + plural(r.rating, "star") + " · " + esc(r.source) + " · " + day(r.date) + '</span></div><div class="btn-row">' + small(r.reply ? "Edit reply" : "Reply", "data-gl-reply", r.reply ? "white" : "dark") + small("Edit", 'data-gl-review aria-label="Edit the review from ' + esc(r.name) + '"') + small("Delete", 'data-gl-delete aria-label="Delete the review from ' + esc(r.name) + '"') + "</div></div>" + (r.text ? '<p class="review__text">' + esc(r.text) + "</p>" : "") + (r.reply ? '<div class="review__answer"><span>Your reply · ' + day(r.reply.d) + " · not posted from here</span><span>" + esc(r.reply.t) + "</span></div>" : "") + "</article>";
        }).join("") + "</div>" + (shown.length > more ? "<div>" + small("Show more", "data-gl-more") + "</div>" : "")) +
        '<div class="col">' + card("Rating breakdown", "", '<div class="hbars hbars--muted' + (only ? " is-filtered" : "") + '">' + [5, 4, 3, 2, 1].map(function (s) { var c = l.filter(function (r) { return r.rating === s; }).length; return '<div class="hbar hbar--filter" role="button" tabindex="0" aria-pressed="' + (only === s) + '" data-gl-stars="' + s + '"><div class="hbar__label"><span>' + plural(s, "star") + "</span><span>" + c + '</span></div><div class="hbar__track"><div class="hbar__fill hbar__fill--700" style="width:' + c / n * 100 + '%"></div></div></div>'; }).join("") + "</div>") + auto + drafts + "</div></div>");
    }
    function one(b) { var a = b.closest("[data-gl-id]"); return a && R().filter(function (r) { return r.id === a.getAttribute("data-gl-id"); })[0]; }
    paint();
    on("[data-gl-review]", function (b) {
      var r = one(b), v = r || { rating: 5, source: "Google", date: TODAY, name: "", text: "" };
      formDialog("review-dialog", r ? "Edit review" : "Add a review", r ? "" : "Copy in a review a customer left you.", field("rv-name", "Customer name", '<input class="input" id="rv-name" maxlength="80" value="' + esc(v.name) + '">') + '<div class="grid-2">' + field("rv-rating", "Rating", '<select class="input select" id="rv-rating">' + options([5, 4, 3, 2, 1].map(function (s) { return [String(s), plural(s, "star")]; }), String(v.rating)) + "</select>") + field("rv-source", "Where", '<select class="input select" id="rv-source">' + options(["Google", "Facebook", "Yelp", "In person", "Email or message", "Other"], v.source) + "</select>") + "</div>" + field("rv-date", "Date", '<input class="input" type="date" id="rv-date" max="' + TODAY + '" value="' + v.date + '">') + field("rv-text", "Review", '<textarea class="input" id="rv-text" maxlength="1000">' + esc(v.text) + "</textarea>"), r ? "Save" : "Add review", function (d) {
        var nm = $("#rv-name", d), dt = $("#rv-date", d);
        if (!need(nm, nm.value.trim() ? "" : "Add the customer’s name.") || !need(dt, !dt.value ? "Pick the date of the review." : dt.value > TODAY ? "The date can’t be in the future." : "")) return false;
        var rec = { name: nm.value.trim(), rating: +$("#rv-rating", d).value, source: $("#rv-source", d).value, date: dt.value, text: $("#rv-text", d).value.trim() };
        return commit("reviews", r ? R().map(function (x) { return x.id === r.id ? Object.assign({}, x, rec) : x; }) : [Object.assign({ id: nextId(R(), "RV-") }, rec)].concat(R()), paint, r ? "Review saved" : "Review added");
      }, b);
    });
    on("[data-gl-delete]", function (b) { var r = one(b); commit("reviews", R().filter(function (x) { return x.id !== r.id; }), paint, "Review from " + r.name + " deleted"); });
    on("[data-gl-reply]", function (b) {
      var r = one(b);
      var d = formDialog("reply-dialog", "Reply to " + r.name, "Saved here so you can post it where the review was left.", field("rv-reply", "Your reply", '<textarea class="input" id="rv-reply" maxlength="1000">' + esc(r.reply ? r.reply.t : "") + "</textarea>"), "Save reply", function (dl) {
        var c = $("#rv-reply", dl), t = c.value.trim(); if (!r.reply && !need(c, t ? "" : "Write a reply before saving.")) return false;
        return commit("reviews", R().map(function (x) { if (x.id !== r.id) return x; x = Object.assign({}, x); if (t) x.reply = { t: t, d: TODAY }; else delete x.reply; return x; }), paint, t ? "Reply saved" : "Reply removed");
      }, b);
      $("textarea", d).focus();
    });
    function stars(b) { var s = +b.getAttribute("data-gl-stars"); only = only === s ? 0 : s; paint(); var again = $('[data-gl-stars="' + s + '"]'); if (again) again.focus(); }
    on("[data-gl-stars]", stars);
    document.addEventListener("keydown", function (e) { var b = e.target.closest && e.target.closest("[data-gl-stars]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); stars(b); } });
    on("[data-gl-all]", function () { only = 0; paint(); });
    on("[data-gl-more]", function () { more += 10; paint(); });
    // Same switch as Settings > Notifications > Review requests ("c-review")
    document.addEventListener("change", function (e) {
      if (!e.target.matches("[data-gl-auto]")) return;
      var st = G.settings(), yes = e.target.checked; st.v = st.v || 1; st.fields = st.fields || {}; if (yes) st.fields["c-review"] = true; else delete st.fields["c-review"];
      try { localStorage.setItem("ax-settings", JSON.stringify(st)); toast(yes ? "Saved. Requests go out after each visit once email is connected" : "Automatic review requests are off"); } catch (err) { toast("This browser is not letting us save"); }
    });
    function request(opener) {
      var sets = [30, 7, 90].map(function (n) { return [n, recent(n)]; }), list = sets.filter(function (x) { return x[1].length; }).map(function (x) { return [String(x[0]), "Customers from the last " + x[0] + " days (" + x[1].length + ")"]; }).concat([["custom", "Specific customers"]]);
      var d = formDialog("request-dialog", "Request reviews", "Ask customers to rate you. Requests are kept as drafts and send once email and SMS are connected.", field("req-to", "Send to", '<select class="input select" id="req-to">' + options(list) + "</select>") + '<div data-custom>' + field("req-emails", "Customer emails", '<textarea class="input" id="req-emails" placeholder="name@example.com"></textarea>', "Separate emails with commas or new lines.") + "</div>" + field("req-by", "Send by", '<select class="input select" id="req-by">' + options(["Email and SMS", "Email only", "SMS only"]) + "</select>") + field("req-msg", "Message", '<textarea class="input" id="req-msg" maxlength="500">Hi {first name}, thanks for visiting ' + esc(ACC.me().business || "us") + ". Could you take a minute to share how it went?</textarea>"), "Save request", function (dl) {
        var to = $("#req-to", dl).value, em = $("#req-emails", dl), msg = $("#req-msg", dl), people;
        if (to === "custom") {
          var all = em.value.split(/[\s,;]+/).filter(Boolean).filter(function (x, i, a) { return a.indexOf(x) === i; }), bad = all.filter(function (x) { return !EMAIL.test(x); })[0];
          if (!need(em, !all.length ? "Add at least one customer email." : bad ? "Check " + bad + ". Use an email like name@example.com." : "")) return false;
          people = all.map(function (x) { return { name: "", contact: x }; });
        } else people = sets.filter(function (x) { return String(x[0]) === to; })[0][1];
        if (!need(msg, msg.value.trim() ? "" : "Write a short message.")) return false;
        return commit("requests", [{ id: nextId(S.requests || [], "RQ-"), to: people, n: people.length, by: $("#req-by", dl).value, msg: msg.value.trim(), d: TODAY }].concat(S.requests || []).slice(0, 50), paint, "Request to " + plural(people.length, "customer") + " saved as a draft");
      }, opener);
      var sel = $("#req-to", d), box = $("[data-custom]", d), upd = function () { box.hidden = sel.value !== "custom"; }; sel.addEventListener("change", upd); upd();
    }
    on("[data-gl-request]", request);
    on("[data-gl-unrequest]", function (b) { var i = +b.getAttribute("data-gl-unrequest"); commit("requests", S.requests.filter(function (x, j) { return j !== i; }), paint, "Request removed"); });
    if (no === 13) document.addEventListener("DOMContentLoaded", function () { request(null); });
  }

  /* ---- GR-07 Listings / GR-14 Connect Google ------------------------------------------ */
  function listings() {
    var SITES = [["Google Maps", "https://www.google.com/maps"], ["Apple Maps", "https://maps.apple.com"], ["Bing Places", "https://www.bingplaces.com"], ["Yelp", "https://biz.yelp.com"], ["Facebook", "https://www.facebook.com/business"], ["TripAdvisor", "https://www.tripadvisor.com/Owners"]];
    var mine = [["Business name", f["business-name"]], ["Address", [f.street, f.city, f.postcode, f.country].filter(Boolean).join(", ")], ["Phone", f["biz-phone"]]], missing = mine.filter(function (x) { return !x[1]; }).length;
    var kv = function (l) { return l.map(function (x) { return '<div class="kv"><span>' + x[0] + "</span><span>" + esc(x[1] || "Not added yet") + "</span></div>"; }).join(""); };
    var old = $("#connect-dialog"); if (old) old.remove();
    head.innerHTML = btn("Connect Google profile", "data-gl-connect", "primary");
    var pick = document.createElement("input"); pick.type = "file"; pick.accept = "image/*"; pick.multiple = true; pick.hidden = true; pick.setAttribute("data-gl-file", ""); document.body.appendChild(pick);
    function paint() {
      var ok = SITES.filter(function (s) { return (S.listings || {})[s[0]] === "ok"; }).length, ph = S.photos || [], g = S.gbp;
      $("[data-gl-connect]", head).textContent = g ? "Edit Google profile" : "Connect Google profile";
      draw(stats("Listing stats", [["Listings correct", ok + " of " + SITES.length, "Checked by you"], ["Photos saved", ph.length + " of 8", "Ready to upload"], ["Profile views", "–", NOPE], ["Calls and directions", "–", NOPE]]) +
        '<div class="split split--624">' + card("Business listings", "Keep name, address and phone the same everywhere.", '<div class="row-table row-table--flush row-table--gap16 row-table--py16">' + SITES.map(function (s) { var y = (S.listings || {})[s[0]] === "ok"; return '<div data-gl-site="' + s[0] + '"><span class="row-table__main">' + s[0] + "</span>" + badge(y ? "success" : "neutral", y ? "Correct" : "Not checked") + small(y ? "View" : "Check", 'data-gl-check aria-label="' + (y ? "View " : "Check ") + s[0] + '"', "secondary") + "</div>"; }).join("") + "</div>") +
        '<div class="col">' + card("Your details", "Use the same details on every listing.", '<div class="kv-rows">' + mine.map(function (x) { return "<div><span>" + x[0] + "</span><span>" + esc(x[1] || "Not added yet") + "</span></div>"; }).join("") + '</div><div class="btn-row">' + link(missing ? "Add your details" : "Edit details", "se-02-business.html", missing ? "dark" : "secondary") + "</div>") +
        card("Google Business Profile", "Your listing on Google Search and Maps.", '<p class="t-body-m c-body">' + (g ? "“" + esc(g.name) + "” links once Google sign-in is available." : "Google sign-in is not available yet. Save your profile name and photos now, and they are ready when it is.") + '</p><div class="btn-row">' + btn("Add photos", "data-gl-photos", "secondary") + (g ? btn("Remove", 'data-gl-disconnect aria-label="Remove the Google profile"') : "") + "</div>" + (ph.length ? '<div class="gr-thumbs">' + ph.map(function (p, i) { return '<span class="gr-thumb"><img src="' + esc(p.src) + '" alt="' + esc(p.name) + '"><button class="btn btn--ghost btn--sm" type="button" data-gl-unphoto="' + i + '" aria-label="Remove ' + esc(p.name) + '">Remove</button></span>'; }).join("") + "</div>" : ""), badge(g ? "attention" : "neutral", g ? "Waiting for sign-in" : NOPE)) +
        card("Opening hours", "", '<label class="toggle-row"><input class="toggle" type="checkbox"' + (S.hours === false ? "" : " checked") + ' data-gl-hours><span class="toggle-row__text"><span class="toggle-row__title">Update all listings together</span><span class="toggle-row__sub">Hours reach your listings once they are connected.</span></span></label>') + "</div></div>");
    }
    paint();
    on("[data-gl-check]", function (b) {
      var n = b.closest("[data-gl-site]").getAttribute("data-gl-site"), s = SITES.filter(function (x) { return x[0] === n; })[0], y = (S.listings || {})[n] === "ok";
      var d = G.dialog("listing-dialog", n, '<p class="dialog__desc">Open ' + n + ", compare it with your details below, then mark it here. We can’t check it for you yet.</p>" + '<div class="inset-box inset-box--col">' + kv(mine) + "</div>", '<a class="btn btn--white" href="' + s[1] + '" target="_blank" rel="noopener noreferrer">Open ' + n + '</a><button class="btn btn--dark" type="button" data-mark>' + (y ? "Mark as not checked" : "Mark as correct") + "</button>", b);
      $("[data-mark]", d).addEventListener("click", function () { var next = Object.assign({}, S.listings); if (y) delete next[n]; else next[n] = "ok"; App.closeDialog(d); commit("listings", next, paint, n + (y ? " marked as not checked" : " marked as correct")); });
    });
    function connect(opener) {
      var g = S.gbp || { name: f["business-name"] || "", sync: true };
      formDialog("connect-dialog", "Google Business Profile", "Google sign-in is not available yet. Save the name of your profile and we link it when it is.", field("gbp-name", "Profile name on Google", '<input class="input" id="gbp-name" maxlength="80" value="' + esc(g.name) + '">') + '<label class="toggle-row"><input class="toggle" type="checkbox" id="gbp-sync"' + (g.sync ? " checked" : "") + '><span class="toggle-row__text"><span class="toggle-row__title">Sync opening hours and photos</span><span class="toggle-row__sub">Once your profile is linked.</span></span></label>', "Save profile", function (d) {
        var c = $("#gbp-name", d); if (!need(c, c.value.trim() ? "" : "Add the name of your profile.")) return false;
        return commit("gbp", { name: c.value.trim(), sync: $("#gbp-sync", d).checked }, paint, "Profile saved. It links once Google sign-in is available");
      }, opener);
    }
    on("[data-gl-connect]", connect);
    on("[data-gl-disconnect]", function () { commit("gbp", undefined, paint, "Google profile removed"); });
    on("[data-gl-photos]", function () { pick.click(); });
    on("[data-gl-unphoto]", function (b) { var i = +b.getAttribute("data-gl-unphoto"); commit("photos", S.photos.filter(function (x, j) { return j !== i; }), paint, "Photo removed"); });
    pick.addEventListener("change", function () {
      var files = Array.prototype.slice.call(pick.files), room = 8 - (S.photos || []).length; pick.value = ""; if (!files.length) return;
      if (room <= 0) { toast("You can keep 8 photos here until Google is connected."); return; }
      Promise.all(files.slice(0, room).map(function (x) { return G.shrink(x, 320).then(function (src) { return { name: x.name, src: src }; }, function () { return null; }); })).then(function (l) {
        l = l.filter(Boolean); if (!l.length) { toast("That file is not an image we can read."); return; }
        commit("photos", (S.photos || []).concat(l), paint, plural(l.length, "photo") + " saved. Uploads start once Google is connected");
      });
    });
    document.addEventListener("change", function (e) { if (!e.target.matches("[data-gl-hours]")) return; S.hours = e.target.checked; if (G.keep()) toast(S.hours ? "Saved. Hours reach every listing once they are connected" : "Saved. Listings keep their own hours"); });
    if (no === 14) document.addEventListener("DOMContentLoaded", function () { connect(null); });
  }

  /* ---- Which page ------------------------------------------------------------------------ */
  if (no === 1) seoPage();
  else if (no === 3 || no === 12) keywords();
  else if (no === 4) ai();
  else if (no === 5) offPage("i-search-20", "Search data is not connected yet", "Clicks, searches and positions come from Google. They show here once your page is published and Google is connected.", [{ label: "Follow keywords", href: "gr-03-keywords.html" }, { label: "Write page titles", href: "gr-01-seo.html", primary: true }]);
  else if (no === 6 || no === 13) reviews();
  else if (no === 7 || no === 14) listings();
  else if (no === 11) offPage("i-trending-up-20", "Blog analytics are not connected yet", "Views, readers and leads show here once your page is published and people read your posts.", [{ label: "See your posts", href: "gr-09-blog.html" }, { label: "Write a post", href: "gr-10-blog.html?new=1", primary: true }]);
})();
