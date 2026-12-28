/* ==========================================================================
   Demo: anyone can look around with the sample data from the Figma design.
   - Started by /demo.html or the demo login on /signin.html, which set sessionStorage "axdemo" to
     "owner", "customer" or "admin". It lasts until this tab closes or the visitor leaves the demo.
   - js/sync.js keeps every demo change in this tab ("demo:ax-*"), away from a real account's data.
   This file only draws the small "Sample data" bar and handles leaving.
   Loaded by sync.js on owner pages, by a script tag on portal and admin pages.
   ========================================================================== */
(function () {
  "use strict";
  var role = null; try { role = sessionStorage.getItem("axdemo"); } catch (e) { /* private mode */ }
  var plain = /^517[34]$/.test(location.port);                                  // plain design preview on this computer
  if (window.top !== window || (plain && !role)) return;
  function leave(to) {
    try { Object.keys(sessionStorage).forEach(function (k) { if (k === "axdemo" || k.indexOf("demo:") === 0) sessionStorage.removeItem(k); }); } catch (e) { /* nothing kept */ }
    location.href = to;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('[data-demo-to], a[href="au-01-sign-in.html"], [data-cp-signout]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); leave(a.getAttribute("data-demo-to") || "/signin.html");
  }, true);
  function draw() {
    var d = document.createElement("div"); d.className = "demo-bar"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Demo");
    d.innerHTML = '<span class="demo-bar__dot" aria-hidden="true"></span><span class="demo-bar__text">Sample data</span>' +
      '<a class="btn btn--primary btn--sm" href="/signup.html" data-demo-to="/signup.html">Create account</a>' +
      '<a class="btn btn--sm demo-bar__leave" href="/demo.html" data-demo-to="/demo.html">Leave</a>';
    document.body.appendChild(d);
  }
  if (document.body) draw(); else document.addEventListener("DOMContentLoaded", draw);
})();
