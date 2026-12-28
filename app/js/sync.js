/* ==========================================================================
   Account sync. Loaded in <head> of every owner page, before anything reads saved data.
   - Modules keep using localStorage "ax-*" exactly as before; this file mirrors those keys to the
     signed-in business through /api/data (see server/handler.mjs).
   - Signed out -> the sign-in page. No API at all (plain static preview) -> sample mode, saved in this browser only.
   - Every change is queued in this browser first ("axsync.dirty.*") and sent within a second, so going offline
     or closing the tab loses nothing; the queue is sent on the next visit.
   - Two devices or tabs changing the same area: both sets of changes are combined (three-way merge); if both
     changed the very same field, the later save wins.
   window.AllinaxAccount: { real, today(), me(), avatar(), emptyPage(), emptyCard(), mode: "checking|account|sample", user, twoStep, flush(), signOut(), api(path, body) }
   ========================================================================== */
(function () {
  "use strict";
  var KEYS = /^ax-(availability|booking-draft|booking-page|bookings|brand|business|classes|customers|growth|home|message-drafts|messages|money|notifications|packages|policies|service-categories|services|settings|staff|store|support)$/;
  var LS, proto = window.Storage && Storage.prototype;
  try { LS = window.localStorage; LS.getItem("x"); } catch (e) { return; }
  var rawSet = proto.setItem, rawRemove = proto.removeItem, rawGet = proto.getItem;
  /* The demo (see js/demo.js): the sample data, with changes kept in this tab only. A real account's saved data in this
     browser is neither read nor touched. */
  var demo = null; try { demo = window.sessionStorage.getItem("axdemo"); } catch (e) { /* private mode */ }
  if (demo) {
    var SS = window.sessionStorage, area = function (fn) { return function (k, v) { k = String(k); return this === LS && KEYS.test(k) ? fn.call(SS, "demo:" + k, v) : fn.call(this, k, v); }; };
    proto.getItem = area(rawGet); proto.setItem = rawSet = area(rawSet); proto.removeItem = rawRemove = area(rawRemove);
    var bar = document.createElement("script"); bar.src = "js/demo.js"; document.head.appendChild(bar);
  }
  function get(k) { return LS.getItem(k); }
  function set(k, v) { rawSet.call(LS, k, v); }
  function del(k) { rawRemove.call(LS, k); }
  function parse(s) { try { return s == null ? null : JSON.parse(s); } catch (e) { return null; } }
  function str(v) { return v == null ? null : JSON.stringify(v); }
  function same(a, b) { return canon(a) === canon(b); }
  function canon(v) { return JSON.stringify(v, function (k, x) { if (!x || typeof x !== "object" || Array.isArray(x)) return x; var o = {}; Object.keys(x).sort().forEach(function (n) { o[n] = x[n]; }); return o; }); }
  function keys(prefix) { var out = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf(prefix) === 0) out.push(k); } return out; }

  /* ---- Three-way merge: base = what both started from ------------------------------------- */
  function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
  function byId(l) { return l.length > 0 && l.every(function (x) { return isObj(x) && x.id != null; }); }
  /* Both devices added a record with the same new number (BK-1001): two different records, so mine gets the next free number */
  function twins(a, b) { return isObj(a) && isObj(b) && ["created", "name", "cust", "vendor", "title"].some(function (f) { return a[f] != null && b[f] != null && !same(a[f], b[f]); }); }
  function nextId(id, taken) { var m = /^(.*?)(\d+)$/.exec(String(id)); if (!m) return null; var n = +m[2]; do { n++; } while (taken(m[1] + n)); return typeof id === "number" ? n : m[1] + n; }
  function renumber(rec, id) { var o = Object.assign({}, rec); if (o.id != null) o.id = id; return o; }
  function merge(base, mine, theirs) {
    if (same(mine, theirs) || same(mine, base)) return theirs;
    if (same(theirs, base)) return mine;
    if (isObj(mine) && isObj(theirs)) {
      var b = isObj(base) ? base : {}, out = {}, names = Object.keys(theirs).concat(Object.keys(mine).filter(function (k) { return !(k in theirs); }));
      names.forEach(function (k) {
        if (k === "__proto__") return;
        var inB = k in b, inM = k in mine, inT = k in theirs;
        if (inM && inT && !inB && /-\d+$/.test(k) && twins(mine[k], theirs[k])) {
          var id = nextId(k, function (x) { return x in mine || x in theirs || x in out; }); out[k] = theirs[k]; out[id] = renumber(mine[k], id);
        }
        else if (inM && inT) out[k] = merge(b[k], mine[k], theirs[k]);
        else if (inM) { if (!inB || !same(mine[k], b[k])) out[k] = mine[k]; }          // they removed it: gone, unless I changed it
        else if (!inB || !same(theirs[k], b[k])) out[k] = theirs[k];
      });
      return out;
    }
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      var o = Array.isArray(base) ? base : [], ids = byId(mine.concat(theirs));
      var key = ids ? function (x) { return String(x.id); } : canon;
      var idx = function (l) { var m = new Map(); l.forEach(function (x) { m.set(key(x), x); }); return m; };
      var B = idx(o), M = idx(mine), T = idx(theirs), res = [], front = [], used = new Set();
      theirs.forEach(function (x) {
        var k = key(x); if (used.has(k)) return; used.add(k);
        if (ids && M.has(k) && !B.has(k) && twins(M.get(k), x)) {
          var nid = nextId(x.id, function (v) { return M.has(String(v)) || T.has(String(v)) || used.has(String(v)); });
          res.push(x); if (nid != null) { used.add(String(nid)); front.push(renumber(M.get(k), nid)); }
        }
        else if (M.has(k)) res.push(ids ? merge(B.get(k), M.get(k), x) : x);
        else if (!B.has(k) || (ids && !same(x, B.get(k)))) res.push(x);
      });
      var back = [], seen = false;
      mine.forEach(function (x) {
        var k = key(x); if (T.has(k)) { seen = true; return; }
        if (B.has(k) && !(ids && !same(x, B.get(k)))) return;                            // they removed it
        (seen ? back : front).push(x);
      });
      return front.concat(res, back);
    }
    return mine;
  }

  var root = document.documentElement, A = { mode: "checking", user: null, twoStep: true, flush: flush, signOut: signOut, api: api, _merge: merge };
  window.AllinaxAccount = A;
  var stale = {};          // key -> what this page started from, once another device or tab has changed that key
  var touched = false, timer = 0, running = null, wait = 2000;
  var owner = demo ? null : get("axsync.user"), sample = !!demo;
  if (!owner && !demo) root.style.visibility = "hidden";                                         // first visit: do not flash someone else's screen
  function show() { root.style.visibility = ""; }

  /* ---- A real account starts empty ----------------------------------------------------------
     AllinaxAccount.real   true for a signed-in business, false for the sample (plain preview, screen list).
                           Decided before any other script runs and never changes while the page is open.
     When it is true: no sample record may show, "today" is the real day, and totals come from saved records.
     CSS: .sample-only is hidden for a real account, .real-only is hidden in the sample.                    */
  A.real = !!owner; A.demo = !!demo;
  A.pad = function (n) { return (n < 10 ? "0" : "") + n; };
  A.today = function () { var d = new Date(); return d.getFullYear() + "-" + A.pad(d.getMonth() + 1) + "-" + A.pad(d.getDate()); };
  A.time = function () { var d = new Date(); return A.pad(d.getHours()) + ":" + A.pad(d.getMinutes()); };
  A.esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  /* Who is signed in, from Settings. In the sample this is Maya Chen of Bloom Studio. */
  A.me = function () {
    var st = parse(get("ax-settings")) || {}, f = st.fields || {}, first = A.real ? f["first-name"] || "" : "Maya", last = A.real ? f["last-name"] || "" : "Chen";
    var full = (first + " " + last).trim() || (A.user && A.user.name) || "You", w = full.split(/\s+/), photo = /^data:image\//.test(st.photo || "") ? st.photo : "";
    return { first: first || w[0], last: last, full: full, initials: (w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : "")).toUpperCase(), email: f.email || "", photo: photo || (A.real ? "" : "assets/img/avatar-maya.png"), business: A.real ? f["business-name"] || "" : "Bloom Studio" };
  };
  /* The owner's picture, or their initials until they add one */
  A.avatar = function (cls) { var m = A.me(), c = cls ? " " + cls : ""; return m.photo ? '<img class="avatar' + c + '" src="' + A.esc(m.photo) + '" alt="">' : '<span class="avatar avatar--initials avatar--lilac' + c + '" aria-hidden="true">' + A.esc(m.initials) + "</span>"; };
  /* Empty screens. emptyPage: the full-width Figma one (ST-01b); emptyCard: a quiet one inside a card.
     o = { icon: "i-package-30", size: 30, title, text, lilac, actions: [{ label, href, attrs, primary, icon }] } */
  A.emptyPage = function (o) {
    return '<section class="empty-state empty-state--page' + (o.lilac ? " empty-state--lilac" : "") + '" aria-label="' + A.esc(o.title) + '"><span class="empty-state__icon"><span class="icon ' + o.icon + " icon--" + (o.size || 30) + '" aria-hidden="true"></span></span><div class="empty-state__copy"><h2 class="t-title-l">' + A.esc(o.title) + '</h2><p class="empty-state__text">' + A.esc(o.text) + '</p></div><div class="empty-state__actions">' + buttons(o.actions, "") + "</div></section>";
  };
  A.emptyCard = function (o) {
    return '<div class="empty-card">' + (o.title ? '<p class="t-body-m-medium">' + A.esc(o.title) + "</p>" : "") + '<p class="t-body-s c-muted">' + A.esc(o.text) + "</p>" + (o.actions && o.actions.length ? '<div class="empty-card__actions">' + buttons(o.actions, " btn--sm") + "</div>" : "") + "</div>";
  };
  function buttons(list, cls) {
    return (list || []).map(function (b) {
      var c = "btn btn--" + (b.primary ? "primary" : "white") + cls + (b.icon ? " btn--icon-left" : ""), i = (b.icon ? '<span class="icon ' + b.icon + '" aria-hidden="true"></span>' : "") + A.esc(b.label), x = b.attrs ? " " + b.attrs : "";
      return b.href ? '<a class="' + c + '" href="' + A.esc(b.href) + '"' + x + ">" + i + "</a>" : '<button class="' + c + '" type="button"' + x + ">" + i + "</button>";
    }).join("");
  }
  if (A.real) {                                                                           // shown once the modules have replaced the sample markup
    root.classList.add("is-real", "is-drawing");
    var drawn = function () { root.classList.remove("is-drawing"); };
    document.addEventListener("DOMContentLoaded", function () { setTimeout(drawn, 0); });
    setTimeout(drawn, 4000);
  }

  function toast(msg, opt) { if (window.App && App.toast) App.toast(msg, opt); else document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { if (window.App) App.toast(msg, opt); }, 50); }); }
  var RELOAD = { duration: 12000, action: "Reload", onAction: function () { location.reload(); } };

  /* ---- Watch the saved keys ---------------------------------------------------------------- */
  function changed(k, before, v) {
    if (sample) { if (v == null) del(k); else set(k, v); return; }
    if (stale[k]) { v = str(merge(parse(stale[k].base), parse(v), parse(before))); }
    if (v === before) return;
    if (!get("axsync.dirty." + k) && get("axsync.v." + k)) { try { set("axsync.base." + k, before == null ? "null" : before); } catch (e) { /* no room: merges without a base */ } }
    if (v == null) del(k); else set(k, v);                                              // may throw when full: the module shows its own message
    set("axsync.dirty." + k, String(Date.now()) + Math.random());
    later(400);
  }
  proto.setItem = function (k, v) { k = String(k); if (this === LS && KEYS.test(k)) changed(k, get(k), String(v)); else rawSet.call(this, k, v); };
  proto.removeItem = function (k) { k = String(k); if (this === LS && KEYS.test(k)) changed(k, get(k), null); else rawRemove.call(this, k); };
  window.addEventListener("storage", function (e) {
    if (e.key === "axsync.user" && A.mode === "account" && e.newValue !== owner) { location.reload(); return; }   // signed out or switched in another tab
    if (e.storageArea === LS && e.key && KEYS.test(e.key) && !stale[e.key]) stale[e.key] = { base: e.oldValue };
  });
  ["pointerdown", "keydown"].forEach(function (t) { document.addEventListener(t, function () { touched = true; }, { capture: true, once: true }); });

  /* ---- Talk to the server ------------------------------------------------------------------- */
  function api(path, body, method) {
    return fetch(path, { method: method || (body === undefined ? "GET" : "POST"), credentials: "same-origin", cache: "no-store", headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { var isJson = /json/.test(r.headers.get("content-type") || ""); return (isJson ? r.json().catch(function () { return null; }) : Promise.resolve(null)).then(function (j) { return { status: r.status, ok: r.ok, json: isJson, body: j }; }); });
  }
  function toSignIn() {
    var p = location.pathname + location.search;
    location.replace("/signin.html" + (/^\/app\/[\w-]+\.html/.test(p) ? "?next=" + encodeURIComponent(p) : ""));
  }
  function forget() { keys("axsync.").concat(keys("ax-").filter(function (k) { return KEYS.test(k); })).forEach(del); }

  function pull() {
    var have = keys("axsync.v.").map(function (k) { return k.slice(9) + ":" + get(k); }).join(",");
    return api("/api/data" + (have ? "?have=" + encodeURIComponent(have) : "")).then(function (r) {
      if (r.status === 401) { if (!keys("axsync.dirty.").length) forget(); toSignIn(); return; }
      if (r.status === 403 && r.body && r.body.code === "CUSTOMER") { forget(); location.replace("/customer.html"); return; }   // a customer account has no dashboard
      if (!r.json || r.status === 404) { if (r.status === 404 || r.ok) { sample = true; A.mode = "sample"; keys("axsync.").forEach(del); if (A.real) { location.reload(); return; } show(); return; } throw new Error("server " + r.status); }
      if (!r.ok) throw new Error("server " + r.status);
      if (owner && owner !== r.body.user.id) { forget(); owner = null; return pull(); }  // another account used this browser
      if (!owner) forget();                                                              // changes made in sample mode do not belong to an account
      var news = [];
      try {
        Object.keys(r.body.docs).forEach(function (k) {
          if (!KEYS.test(k) || get("axsync.dirty." + k)) return;                          // mine is still waiting: push() combines them
          var d = r.body.docs[k], old = get(k), v = str(d.d);
          if (v == null) del(k); else set(k, v);
          set("axsync.v." + k, String(d.v));
          if (!same(parse(old), d.d)) { news.push(k); if (!stale[k]) stale[k] = { base: old }; }
        });
        set("axsync.user", r.body.user.id);
      } catch (e) { toast("This browser is out of space, so your saved data can’t load here.", { duration: 9000 }); news = []; }
      var first = !owner; owner = r.body.user.id; A.user = r.body.user; A.twoStep = r.body.twoStep; A.role = r.body.role; A.mode = "account";
      document.dispatchEvent(new CustomEvent("allinax:account"));
      if (first && get("axsync.user") === owner) { location.reload(); return; }            // draw again, now as this account
      if (news.length && get("axsync.user") === owner) {
        if (!touched) { location.reload(); return; }                            // nothing typed yet: show the newest data straight away
        toast("There are newer changes from another device.", RELOAD);
      }
      show(); if (keys("axsync.dirty.").length) later(50);
    }).catch(function (e) {
      show(); console.warn("sync:", e.message);
      if (!owner) toast("We can’t reach your account right now. Check your connection, then reload.", RELOAD);
      setTimeout(function () { if (A.mode === "checking") pull(); }, 15000);
    });
  }

  function later(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
  function flush() {
    if (sample || A.mode !== "account") return Promise.resolve(sample);
    if (running) return running.then(function (ok) { return keys("axsync.dirty.").length ? flush() : ok; });
    var work = function () { return keys("axsync.dirty.").reduce(function (p, d) { return p.then(function (ok) { return push(d.slice(13), 0).then(function (one) { return ok && one; }); }); }, Promise.resolve(true)); };
    running = (navigator.locks ? navigator.locks.request("axsync", work) : work()).then(function (ok) { running = null; if (ok) { wait = 2000; if (keys("axsync.dirty.").length) later(50); } return ok; }, function () {
      running = null; wait = Math.min(wait * 2, 60000); later(wait); return false;        // offline or server trouble: keep the queue and try again
    });
    return running;
  }
  function push(k, tries) {
    var mark = get("axsync.dirty." + k); if (!mark) return Promise.resolve(true);
    var sent = get(k), base = +get("axsync.v." + k) || 0;
    return api("/api/data/" + k, { base: base, data: parse(sent) }, "PUT").then(function (r) {
      if (r.ok) {
        set("axsync.v." + k, String(r.body.v));
        if (get("axsync.dirty." + k) === mark) { del("axsync.dirty." + k); del("axsync.base." + k); }
        else set("axsync.base." + k, sent == null ? "null" : sent);                      // changed again meanwhile: next round
        return true;
      }
      if (r.status === 409 && tries < 5) {
        var now = get(k), b = parse(get("axsync.base." + k)), theirs = r.body.d, both = str(merge(b, parse(now), theirs));
        if (both == null) del(k); else set(k, both);
        set("axsync.v." + k, String(r.body.v)); set("axsync.base." + k, theirs == null ? "null" : str(theirs));
        if (!same(parse(both), parse(now))) { if (!stale[k]) stale[k] = { base: now }; toast("Saved, and combined with changes from another device.", RELOAD); }
        return push(k, tries + 1);
      }
      if (r.status === 401) { toast("You’re signed out. Sign in again to save your changes.", { duration: 12000, action: "Sign in", onAction: toSignIn }); return false; }
      if (r.status === 413) { toast("That’s too large to save to your account. Try smaller photos.", { duration: 9000 }); return false; }
      throw new Error("server " + r.status);
    });
  }
  window.addEventListener("online", function () { if (A.mode === "account") later(100); else if (A.mode === "checking") pull(); });
  window.addEventListener("pagehide", function () {                                      // leaving now: send small changes at once, the rest goes next time
    if (A.mode !== "account") return; var room = 60000;
    keys("axsync.dirty.").forEach(function (d) {
      var k = d.slice(13), body = '{"base":' + (+get("axsync.v." + k) || 0) + ',"data":' + (get(k) || "null") + "}", size = new Blob([body]).size;
      if (size > room) return; room -= size;
      try { fetch("/api/data/" + k, { method: "PUT", keepalive: true, credentials: "same-origin", headers: { "content-type": "application/json" }, body: body }).catch(function () {}); } catch (e) { /* sent next time */ }
    });
  });

  /* ---- Sign out ------------------------------------------------------------------------------ */
  var asked = false;
  function signOut() {
    return Promise.resolve(flush()).catch(function () { return false; }).then(function (ok) {
      if (keys("axsync.dirty.").length && !asked) { asked = true; toast("Some changes aren’t saved to your account yet. Reconnect first, or sign out again to leave without them.", { duration: 9000 }); return false; }
      return api("/api/auth/sign-out", {}).then(function (r) { if (!r.ok) throw new Error(); A.mode = "out"; forget(); location.href = "/signin.html"; return true; }).catch(function () { toast("We couldn’t sign you out. Check your connection and try again."); return false; });
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="au-01-sign-in.html"]');
    if (a && A.mode === "account" && !e.defaultPrevented) { e.preventDefault(); signOut(); }
  });
  if (demo) A.mode = "sample"; else pull();
})();
