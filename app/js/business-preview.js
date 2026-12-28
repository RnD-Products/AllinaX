/* ==========================================================================
   business-preview.js: draws bp-preview.html from App.site (sections, pages,
   switches) and the owner's real services and team (js/bookings-data.js).
   ?page=Name picks the page. Text comes from the owner, so all of it is escaped.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, W = App.site, BK = window.BK, esc = BK.esc, page = new URLSearchParams(location.search).get("page") || "Home", REAL = W.REAL, none = function (t) { return '<p class="t-body-m c-muted">' + t + "</p>"; };
  var $ = BK.$, pages = W.pages(), book = W.on("Show booking widget"); if (!pages.some(function (p) { return p.name === page; })) page = "Home";
  var url = function (p) { return "bp-preview.html?page=" + encodeURIComponent(p); };
  var bookBtn = function (cls) { return book ? '<a class="btn btn--primary ' + (cls || "") + '" href="' + url("Book now") + '">Book now</a>' : ""; };
  var head = function (s) { return '<div class="bpv-head"><h2 class="t-title-l">' + esc(s.headline) + "</h2>" + (s.text ? '<p class="t-body-l c-body">' + esc(s.text) + "</p>" : "") + "</div>"; };
  var PHOTOS = ["assets/img/bloom-site-hero.png", "assets/img/store/p-eye-patches.jpg", "assets/img/store/p-cleanser.jpg", "assets/img/store/p-gua-sha.jpg", "assets/img/store/p-silk-mask.jpg", "assets/img/store/p-argan-oil.jpg"];
  var services = BK.services().filter(function (s) { return s.online !== false; });
  function rows(withBook) {
    if (REAL && !services.length) return none("Your services show here once you add them.");
    return '<div class="bpv-grid">' + services.map(function (s) {
      return '<article class="card"><div class="row justify-between gap-6"><h3 class="t-title-s">' + esc(s.name) + '</h3><span class="t-title-s">' + (+s.price ? BK.money(s.price) : "Free") + '</span></div><p class="t-body-m c-muted">' + s.mins + " min · " + esc(s.desc || "") + "</p>" + (withBook && book ? '<div><button class="btn btn--dark btn--md" type="button" data-pv-book="' + esc(s.name) + '">Book</button></div>' : "") + "</article>";
    }).join("") + "</div>";
  }
  function hours() { var h = BK.availability().hours; return [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<div class="kv"><span>' + BK.LONGDAYS[d] + "</span><span>" + (h[d][2] ? h[d][0] + " – " + h[d][1] : "Closed") + "</span></div>"; }).join(""); }
  var DRAW = {
    "Hero": function (s) { return '<section class="bpv-hero">' + (REAL ? "" : '<img src="assets/img/bloom-site-hero.png" alt="">') + '<div class="bpv-hero__text"><h1 class="t-display">' + esc(s.headline) + '</h1><p class="t-body-l">' + esc(s.text) + "</p>" + bookBtn() + "</div></section>"; },
    "Services": function (s) { return "<section>" + head(s) + rows(true) + "</section>"; },
    "Booking widget": function (s) { return "<section>" + head(s) + (book ? rows(true) : '<p class="t-body-m c-muted">Online booking is switched off in Settings.</p>') + "</section>"; },
    "Reviews": function (s) { return !W.on("Show reviews") ? "" : REAL ? "<section>" + head(s) + none("Your reviews show here once you have some.") + "</section>" : "<section>" + head(s) + '<div class="bpv-grid"><blockquote class="card"><p class="t-body-l">The best facial I have had. Calm studio and Maya really listens.</p><footer class="t-body-s c-muted">Priya N. · 5 stars on Google</footer></blockquote></div></section>'; },
    "Team": function (s) { return "<section>" + head(s) + '<div class="bpv-grid">' + BK.staff().map(function (m) { return '<article class="card row gap-6">' + BK.staffAvatar(m) + '<div><h3 class="t-title-s">' + esc(m.name) + '</h3><p class="t-body-s c-muted">' + esc(m.role || m.title || "") + "</p></div></article>"; }).join("") + "</div></section>"; },
    "Gallery": function (s) { return "<section>" + head(s) + (REAL ? none("Photos show here once you can add them.") : "") + '<div class="bpv-photos">' + (REAL ? [] : PHOTOS).map(function (p) { return '<img src="' + p + '" alt="" loading="lazy">'; }).join("") + "</div></section>"; },
    "Contact form": function (s) { return "<section>" + head(s) + '<div class="bpv-two"><div class="card"><h3 class="t-title-s">Opening hours</h3><div class="stack gap-6">' + hours() + '</div></div><form class="card" data-pv-form novalidate><div class="field"><label class="field__label" for="pv-name">Your name</label><input class="input" id="pv-name" autocomplete="off"></div><div class="field"><label class="field__label" for="pv-msg">Message</label><textarea class="input" id="pv-msg" rows="3"></textarea></div><div><button class="btn btn--dark" type="submit">Send enquiry</button></div></form></div></section>'; },
    "Story": function (s) { return "<section>" + head(s) + "</section>"; },
    "Posts": function (s) { return "<section>" + head(s) + "</section>"; },
    "Questions": function (s) { return '<section><div class="bpv-head"><h2 class="t-title-l">' + esc(s.headline) + '</h2></div><div class="stack gap-6">' + s.text.split(/\n\s*\n/).filter(Boolean).map(function (q) { var l = q.split("\n"); return '<article class="card"><h3 class="t-title-s">' + esc(l.shift()) + '</h3><p class="t-body-m c-body">' + esc(l.join(" ")) + "</p></article>"; }).join("") + "</div></section>"; }
  };
  var me = pages.filter(function (p) { return p.name === page; })[0], home = W.sections("Home").filter(function (s) { return s.id === "Hero"; })[0];
  document.title = W.seo(page)[0] + " · Preview";
  $("[data-pv-note]").textContent = (REAL ? "Preview of the " + page + " page" : "Preview of " + W.seo(page)[2]) + (me.live && W.data.live !== false ? "" : " · draft") + ". Only you can see this.";
  $("[data-pv-edit]").href = "bp-03-sections.html?page=" + encodeURIComponent(page);
  $("[data-pv-site]").innerHTML = '<header class="bpv-nav"><a class="t-title-s" href="' + url("Home") + '">' + esc(REAL ? W.name() : home.headline) + '</a><nav aria-label="Pages">' + pages.filter(function (p) { return p.name !== "Home" && p.name !== "Book now" && (p.live || p.name === page); }).map(function (p) { return '<a href="' + url(p.name) + '"' + (p.name === page ? ' aria-current="page"' : "") + ">" + esc(p.name) + "</a>"; }).join("") + "</nav>" + bookBtn("btn--md") + '</header><main class="bpv-main">' + (W.sections(page).filter(function (s) { return s.visible; }).map(function (s) { return DRAW[s.id] ? DRAW[s.id](s) : ""; }).join("") || '<p class="t-body-l c-muted">Every section on this page is hidden.</p>') + "</main>";
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pv-book]"); if (!b) return;
    App.toast("Customers book here once your page is online.", { action: "Add a booking", duration: 6000, onAction: function () { location.href = "bk-04-new.html?service=" + encodeURIComponent(b.getAttribute("data-pv-book")); } });
  });
  document.addEventListener("submit", function (e) { if (e.target.matches("[data-pv-form]")) { e.preventDefault(); App.toast("This is a preview. Enquiries reach you once your page is online."); } });
})();
