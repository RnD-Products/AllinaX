/* Money sample data + store. Loaded (defer) after js/app.js and before js/money.js on every mn-* page.
   Money.list(kind) / get(kind, id)   kinds: tx, inv, quote, exp, link, po. Seeds below plus saved changes, newest first.
   Money.act(message, fn, opts)       runs fn (which calls put / del / set), saves, tells the page to redraw, toasts with Undo.
   Money.row[kind](record)            the <tr> markup of a list row (pure string, also used for the static first page).
   Saved changes live in localStorage "ax-money" { v, put: { kind: { id: record | null } }, set: {} }.
   Never store card or bank numbers here. The sample "today" is Wed 25 Nov 2026, as in the Figma frames.
   A real account (Money.REAL, see js/sync.js) has no sample records and uses the real date. There the transactions are
   worked out, each once: bookings with a payment (TX-BK-1001), paid store orders (TX-OR-1001) and the payments recorded
   here (TX-1001). Money.flows() is every payment and refund as { day, amt, tax, from }, the base of every total.        */
(function () {
  "use strict";
  var M = window.Money = {}, KEY = "ax-money";
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  M.TODAY = "2026-11-25";
  M.STUDIO = "Bloom Studio";
  var ACC = window.AllinaxAccount, REAL = M.REAL = !!(ACC && ACC.real);
  function dt(iso) { var p = String(iso).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  M.add = function (i, n) { var d = dt(i); d.setDate(d.getDate() + n); return iso(d); };
  M.diff = function (a, b) { return Math.round((dt(b) - dt(a)) / 864e5); };
  M.short = function (i) { var d = dt(i); return d.getDate() + " " + MONTHS[d.getMonth()]; };
  M.day = function (i, year) { var d = dt(i); return DAYS[d.getDay()] + " " + M.short(i) + (year ? " " + d.getFullYear() : ""); };
  M.parseDay = function (label) { if (/^\d{4}-\d\d-\d\d$/.test(label)) return label; var m = /(\d{1,2}) (\w{3})\w* (\d{4})/.exec(label); return m ? iso(new Date(+m[3], MONTHS.indexOf(m[2]), +m[1])) : M.TODAY; };
  M.month = function (i) { return MONTHS[+i.slice(5, 7) - 1].toLowerCase(); };
  function r2(n) { return Math.round(n * 100) / 100; }
  M.r2 = r2;
  M.fmt = function (n, sym) { return (n < 0 ? "−" : "") + (sym || "$") + Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
  M.whole = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
  M.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var esc = M.esc;

  /* ---- People ---- */
  var IMG = {
    "Amina Rahman": '<img class="avatar{c}" src="assets/img/money/amina.png" alt="">',
    "Deni Danos": '<img class="avatar{c}" src="assets/img/money/deni.png" alt="">',
    "Sofia Lindqvist": '<span class="avatar avatar--crop{c}"><img src="assets/img/money/sofia.png" alt="" style="left:0;top:-1.28%;width:100%;height:133.33%"></span>',
    "Hana Sato": '<span class="avatar avatar--crop{c}"><img src="assets/img/money/hana.png" alt="" style="left:0;top:-66.25%;width:127.5%;height:191.25%"></span>'
  };
  M.people = {
    "Daniel Okafor": ["daniel.okafor@mail.com", "+1 512 555 0184", "lilac", ["214 Willow Street, Apt 3B", "Austin, TX 78701", "United States"]],
    "Amina Rahman": ["amina.r@mail.com", "+1 415 555 0121", "", ["18 Linden Court", "Oakland, CA 94607", "United States"]],
    "Sofia Lindqvist": ["sofia.l@mail.com", "+1 415 555 0132", "", ["9 Harbour View", "San Francisco, CA 94107", "United States"]],
    "Marcus Bell": ["marcus.bell@mail.com", "+1 312 555 0177", "green", ["77 Lake Shore Drive", "Chicago, IL 60611", "United States"]],
    "Hana Sato": ["hana.sato@mail.com", "+1 206 555 0149", "", ["402 Pine Street", "Seattle, WA 98101", "United States"]],
    "Lucas Meyer": ["lucas.m@mail.com", "+1 917 555 0163", "lilac", ["31 Mercer Street", "New York, NY 10013", "United States"]],
    "Priya Nair": ["priya.nair@mail.com", "+1 408 555 0118", "lilac", ["5 Orchard Lane", "San Jose, CA 95112", "United States"]],
    "Tomás Ruiz": ["tomas.ruiz@mail.com", "+1 305 555 0190", "orange", ["12 Palm Avenue", "Miami, FL 33131", "United States"]],
    "Deni Danos": ["deni.danos@mail.com", "+1 619 555 0105", "", ["60 Coral Way", "San Diego, CA 92101", "United States"]],
    "Elena Petrova": ["elena.petrova@mail.com", "+1 617 555 0136", "yellow", ["8 Beacon Row", "Boston, MA 02108", "United States"]],
    "Noah Patel": ["noah.patel@mail.com", "+1 213 555 0171", "green", ["240 Sunset Place", "Los Angeles, CA 90026", "United States"]],
    "Grace Liu": ["grace.liu@mail.com", "+1 503 555 0128", "orange", ["15 Alder Street", "Portland, OR 97205", "United States"]],
    "Emma Rossi": ["emma.rossi@mail.com", "+1 720 555 0145", "yellow", ["93 Larimer Street", "Denver, CO 80202", "United States"]],
    "Omar Haddad": ["omar.haddad@mail.com", "+1 313 555 0159", "neutral", ["27 Cass Avenue", "Detroit, MI 48201", "United States"]],
    "Chloe Martin": ["chloe.martin@mail.com", "+1 504 555 0112", "lilac", ["41 Magnolia Street", "New Orleans, LA 70115", "United States"]],
    "Ben Carter": ["ben.carter@mail.com", "+1 615 555 0188", "green", ["6 Music Row", "Nashville, TN 37203", "United States"]],
    "Yuki Tanaka": ["yuki.tanaka@mail.com", "+1 808 555 0154", "orange", ["19 Kapiolani Road", "Honolulu, HI 96814", "United States"]],
    "Fatima Noor": ["fatima.noor@mail.com", "+1 713 555 0167", "yellow", ["88 Montrose Street", "Houston, TX 77006", "United States"]]
  };
  M.MAIN = ["Sofia Lindqvist", "Daniel Okafor", "Priya Nair", "Tomás Ruiz", "Lucas Meyer", "Amina Rahman", "Marcus Bell", "Hana Sato"];
  var EVERY = Object.keys(M.people).filter(function (n) { return n !== "Deni Danos"; });
  M.email = function (n) { return (M.people[n] || [""])[0]; };
  M.initials = function (n) { var p = String(n).trim().split(/\s+/); return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : "")).toUpperCase(); };
  M.avatar = function (n, extra) {
    var c = extra ? " " + extra : "", p = M.people[n];
    if (IMG[n]) return IMG[n].replace("{c}", c);
    return '<span class="avatar avatar--initials avatar--' + ((p && p[2]) || "neutral") + c + '">' + esc(M.initials(n)) + "</span>";
  };

  /* ---- Deterministic random numbers (the same rows on every load) ---- */
  function maker(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(rnd, a) { return a[Math.floor(rnd() * a.length)]; }
  function shuffle(rnd, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* n picks from options [{ amt }] that add up to target exactly */
  function toTotal(rnd, n, options, target) {
    var out = [], sum = 0, i, k;
    for (i = 0; i < n; i++) { out.push(pick(rnd, options)); sum += out[i].amt; }
    for (k = 0; k < 20000 && Math.abs(sum - target) > 0.004; k++) {
      i = Math.floor(rnd() * n); var o = pick(rnd, options), next = sum - out[i].amt + o.amt;
      if (Math.abs(next - target) < Math.abs(sum - target)) { out[i] = o; sum = next; }
    }
    return out;
  }
  function repeat(n, v) { var a = []; while (n--) a.push(v); return a; }

  /* ---- Payouts: weekly periods, newest first ---- */
  var OLD = "Old account";
  function po(n, date, from, to, count, status, fees, net, old) {
    return { id: "PO-0" + n, date: date, from: from, to: to, count: count, status: status, fees: fees, net: net, old: !!old };
  }
  var pos = [
    po(112, "2026-12-04", "2026-11-23", "2026-11-29", 41, "scheduled", 67, 2310), po(111, "2026-11-27", "2026-11-16", "2026-11-22", 47, "transit", 72, 2480),
    po(110, "2026-11-20", "2026-11-09", "2026-11-15", 52, "paid", 77, 2640), po(109, "2026-11-13", "2026-11-02", "2026-11-08", 44, "paid", 68, 2310),
    po(108, "2026-11-06", "2026-10-26", "2026-11-01", 49, "paid", 71, 2430), po(107, "2026-10-30", "2026-10-19", "2026-10-25", 38, "paid", 58, 1980),
    po(106, "2026-10-23", "2026-10-12", "2026-10-18", 45, "paid", 66, 2260), po(105, "2026-10-16", "2026-10-05", "2026-10-11", 36, "failed", 0, 1870, true)
  ];
  (function () {
    var rnd = maker(28), i, day = "2026-10-09";
    for (i = 104; i > 84; i--) {
      var net = 1500 + Math.round((i - 84) * 21 + rnd() * 260); net = Math.round(net / 10) * 10;
      pos.push(po(("0" + i).slice(-3).replace(/^0+(?=\d{3})/, ""), day, M.add(day, -11), M.add(day, -5), 26 + Math.round((i - 84) * 0.5 + rnd() * 8), "paid", Math.round(net * 0.029), net, true));
      day = M.add(day, -7);
    }
    pos.forEach(function (p) { p.id = "PO-" + ("000" + p.id.replace(/\D/g, "").replace(/^0+/, "")).slice(-4); });
  })();
  function poFor(day) { for (var i = 0; i < pos.length; i++) if (day >= pos[i].from && day <= pos[i].to) return pos[i].id; return ""; }

  /* ---- Invoices ---- */
  function line(d, sub, qty, rate) { return { d: d, sub: sub || "", qty: qty, rate: rate }; }
  function total(lines) { return r2(lines.reduce(function (t, l) { return t + l.qty * l.rate; }, 0)); }
  function inv(n, who, issued, terms, status, lines, more) {
    var t = total(lines), o = { id: "INV-" + n, cust: who, email: M.email(who), issued: issued, terms: terms, due: M.add(issued, terms), status: status, lines: lines, total: t, paid: status === "paid" || status === "refunded" ? t : 0, delivery: "Email · opened", views: 1 };
    for (var k in more) o[k] = more[k];
    return o;
  }
  var RETAINER = "Consulting retainer — November";
  var invs = [
    inv(2046, "Tomás Ruiz", "2026-11-25", 25, "sent", [line("Website audit", "Two sites", 2, 325), line("Packaging concept", "Three routes", 1, 420), line("Consultation", "60 min", 1, 90)], { dueText: "Sat 20 Dec", delivery: "Email · unopened", views: 0 }),
    inv(2045, "Hana Sato", "2026-11-25", 1, "paid", [line("Product photography", "Half-day shoot", 1, 260), line("Strategy session", "90 min", 1, 120)], { paidOn: "2026-11-26", delivery: "Payment link" }),
    inv(2044, "Priya Nair", "2026-11-24", 20, "viewed", [line("Consulting retainer — December", "Monthly strategy sessions", 1, 890)], { dueText: "Sun 14 Dec" }),
    inv(2043, "Daniel Okafor", "2026-11-23", 1, "paid", [line("Product photography", "Half-day shoot", 2, 260)], { paidOn: "2026-11-24", delivery: "Payment link" }),
    inv(2042, "Amina Rahman", "2026-11-22", 15, "soon", [line("Wellness day booking", "Small group", 1, 275)]),
    inv(2041, "Sofia Lindqvist", "2026-11-20", 22, "soon", [line(RETAINER, "Monthly strategy sessions · 4 hrs", 1, 480), line("Brand workshop (half-day)", "On-site · 25 Nov", 1, 160)], { dueText: "Fri 12 Dec", termsText: "Net 14", views: 2, viewedOn: "2026-11-23", note: "Net 14 terms agreed on the call. Chase on 10 Dec if still unpaid." }),
    inv(2040, "Marcus Bell", "2026-11-19", 14, "draft", [line("Social media pack", "12 posts", 1, 190), line("Strategy session", "90 min", 2, 120)], { delivery: "Not sent", views: 0 }),
    inv(2038, "Lucas Meyer", "2026-11-09", 11, "overdue", [line("Brand workshop (full day)", "On-site", 1, 1250)], { delivery: "Reminder sent" })
  ];
  var LINES = [
    [line("Strategy session", "90 min", 1, 120)], [line("Strategy session", "90 min", 2, 120)], [line("Social media pack", "12 posts", 1, 190)], [line("Copywriting", "Per page", 3, 140)],
    [line(RETAINER, "Monthly strategy sessions", 1, 480)], [line("Website audit", "One site", 1, 325)], [line("Website audit", "Two sites", 2, 325)], [line("Logo refresh", "Two rounds", 1, 650)],
    [line("Packaging concept", "Three routes", 1, 420)], [line("Product photography", "Half-day shoot", 1, 260), line("Retouching", "10 images", 10, 15)], [line("Brand workshop (half-day)", "On-site", 1, 160), line("Design review (hours)", "", 4, 60)],
    [line("Brand identity package", "Logo, type and colour", 1, 1100)], [line(RETAINER, "Monthly strategy sessions", 1, 480), line("Design review (hours)", "", 5, 60)], [line("Landing page design", "One page", 1, 780), line("Copywriting", "Per page", 1, 140)]
  ].map(function (l) { return { amt: total(l), lines: l }; });
  (function () {
    var rnd = maker(41), nums = [2039], i, day;
    for (i = 2037; i > 2008; i--) nums.push(i);
    var st = shuffle(rnd, repeat(15, "paid").concat(repeat(2, "draft"), repeat(5, "cancelled"), repeat(4, "refunded"), repeat(4, "scheduled")));
    var paid = toTotal(rnd, 15, LINES, 8520);
    nums.forEach(function (n, k) {
      day = n === 2039 ? "2026-11-19" : M.add("2026-11-09", -Math.floor((2037 - n) / 29 * 9));
      var s = st[k], l = s === "paid" ? paid.pop().lines : pick(rnd, LINES).lines, m = {};
      if (s === "draft") m = { delivery: "Not sent", views: 0 };
      if (s === "scheduled") m = { delivery: "Not sent", views: 0, goesOut: "2026-12-01" };
      if (s === "refunded") m = { refundedOn: M.add(day, 6), refunded: total(l), delivery: "Payment link" };
      if (s === "cancelled") m = { cancelledOn: M.add(day, 2) };
      if (s === "paid") m = { delivery: rnd() < 0.6 ? "Payment link" : "Bank transfer" };
      invs.push(inv(n, pick(rnd, k < 6 ? EVERY : M.MAIN.concat(EVERY)), day, 14, s, l, m));
    });
    for (i = 2008; i > 1984; i--) {
      day = M.add("2026-10-31", -Math.floor((2008 - i) / 24 * 31));
      invs.push(inv(i, pick(rnd, EVERY), day, 14, "paid", pick(rnd, LINES).lines, { delivery: rnd() < 0.6 ? "Payment link" : "Bank transfer" }));
    }
  })();
  function invBy(id) { return invs.filter(function (x) { return x.id === id; })[0]; }

  /* ---- Transactions ---- */
  var PRODUCTS = {
    hydra: ["Hydra glow serum", "30 ml · HG-30", 38, "assets/img/product-hydra-glow.png"], vitc: ["Vitamin C brightening serum", "30 ml · VC-30", 44, "assets/img/store/p-vitamin-c.jpg"],
    clean: ["Gentle foaming cleanser", "150 ml · GC-150", 24, "assets/img/store/p-cleanser.jpg"], spf: ["SPF 50 daily sunscreen", "50 ml · SP-50", 29, "assets/img/store/p-spf.jpg"],
    lash: ["Lash conditioning serum", "5 ml · LC-05", 32, "assets/img/store/p-lash-serum.jpg"], gua: ["Rose quartz gua sha set", "2 pieces · GS-02", 26, "assets/img/store/p-gua-sha.jpg"],
    brow: ["Brow lamination kit", "Pro kit · BL-01", 58, "assets/img/store/p-brow-kit.jpg"], gift: ["Gift card", "Digital · GC-50", 50, "assets/img/store/p-gift-card.jpg"]
  };
  M.PRODUCTS = PRODUCTS;
  var CARTS = [["hydra"], ["vitc"], ["clean"], ["spf"], ["lash"], ["gua"], ["brow"], ["gift"], ["hydra", "gua"], ["hydra", "clean"], ["vitc", "spf"], ["clean", "spf"], ["lash", "gua"], ["vitc", "clean"], ["hydra", "vitc"], ["brow", "lash"], ["hydra", "spf", "clean"]].map(function (c) {
    var s = c.reduce(function (t, k) { return t + PRODUCTS[k][2]; }, 0), ship = s < 50 ? 4.5 : 0;
    return { amt: s + ship, items: c, ship: ship };
  });
  var SERVICES = [["Deep tissue 60 min", 120], ["Consultation", 90], ["Group class", 35], ["Group class ×2", 70], ["Express facial", 45], ["Yoga drop-in", 20], ["Swedish massage 30 min", 55], ["Hot stone 90 min", 150], ["Brow shaping", 25], ["Gel manicure", 40]].map(function (s) { return { amt: s[1], name: s[0] }; });
  function tx(n, type, who, day, time, status, method, last4, amt, more) {
    var o = { id: "TX-" + n, type: type, cust: who, email: M.email(who), day: day, time: time, status: status, method: method, last4: last4 || "", amt: amt, po: status === "paid" || status === "refunded" ? poFor(day) : "", period: poFor(day), refunded: status === "refunded" ? amt : 0 };
    for (var k in more) o[k] = more[k];
    return o;
  }
  var txs = [
    tx(5412, "order", "Daniel Okafor", "2026-11-25", "10:42", "paid", "card", "4242", 82, { order: 1042, items: ["hydra", "vitc"], ship: 0, brand: "Visa", note: "Customer requested a receipt copy for their expense report." }),
    tx(5411, "booking", "Amina Rahman", "2026-11-25", "09:15", "paid", "card", "1881", 120, { service: "Deep tissue 60 min" }),
    tx(5410, "invoice", "Sofia Lindqvist", "2026-11-24", "17:03", "pending", "bank", "", 640, { inv: "INV-2041", sub: "Consulting retainer" }),
    tx(5409, "order", "Marcus Bell", "2026-11-24", "14:26", "refunded", "card", "0077", 48.5, { order: 1041, items: ["vitc"], ship: 4.5, tags: "refund" }),
    tx(5408, "booking", "Hana Sato", "2026-11-24", "11:48", "paid", "cash", "", 90, { service: "Consultation" }),
    tx(5407, "invoice", "Lucas Meyer", "2026-11-23", "16:30", "failed", "card", "5521", 1250, { inv: "INV-2038", sub: "Brand workshop" }),
    tx(5406, "order", "Priya Nair", "2026-11-23", "12:05", "paid", "wallet", "", 64, { order: 1040, items: ["hydra", "gua"], ship: 0 }),
    tx(5405, "booking", "Tomás Ruiz", "2026-11-23", "09:41", "paid", "card", "3309", 70, { service: "Group class ×2" }),
    tx(5404, "invoice", "Deni Danos", "2026-11-23", "09:32", "paid", "card", "6120", 153, { inv: "INV-2042", sub: "Wellness day booking" })
  ];
  (function () {
    var rnd = maker(5404), id = 5403, order = 1039, slots = [];
    /* times for n payments on the days from..to, latest first */
    function days(from, to, n, open, close) {
      var len = M.diff(from, to) + 1, i, list = [];
      for (i = 0; i < n; i++) {
        var at = (i + 0.2 + rnd() * 0.6) / n * len, d = Math.floor(at), m = Math.round(open + (at - d) * (close - open));
        list.push([M.add(to, -d), close + open - m]);
      }
      return list.map(function (x) { return [x[0], ("0" + Math.floor(x[1] / 60)).slice(-2) + ":" + ("0" + x[1] % 60).slice(-2)]; });
    }
    function method(type) {
      var r = rnd();
      if (type === "invoice") return r < 0.65 ? "bank" : "card";
      return r < 0.76 ? "card" : r < 0.88 ? "wallet" : r < 0.95 ? "cash" : "bank";
    }
    function last4() { return ("000" + Math.floor(rnd() * 9999)).slice(-4); }
    function push(slot, type, amt, more, status) {
      var m = more.how || method(type); delete more.how;
      if (type === "refund") { type = more.service ? "booking" : "order"; more.tags = "refund"; if (m === "cash" || m === "bank") m = "card"; }
      txs.push(tx(id--, type, more.cust || pick(rnd, EVERY), slot[0], slot[1], status || "paid", m, m === "card" ? last4() : "", amt, more));
    }
    /* November: 96 bookings, 71 orders, 38 invoice payments and 9 refunds = 214 */
    slots = days("2026-11-23", "2026-11-23", 32, 25, 565).concat(days("2026-11-16", "2026-11-22", 47, 480, 1290), days("2026-11-09", "2026-11-15", 52, 480, 1290), days("2026-11-02", "2026-11-08", 44, 480, 1290), days("2026-11-01", "2026-11-01", 30, 485, 1290));
    var types = shuffle(rnd, repeat(93, "booking").concat(repeat(69, "order"), repeat(35, "invoice"), repeat(8, "refund")));
    var book = toTotal(rnd, 93, SERVICES, 5560), cart = toTotal(rnd, 69, CARTS, 3974);
    var refunds = shuffle(rnd, [
      ["refunded", 109, { items: ["clean", "spf", "lash", "clean"], ship: 0 }], ["refunded", 28.5, { items: ["clean"], ship: 4.5 }],
      ["requested", 42.5, { items: ["hydra"], ship: 4.5 }], ["requested", 58, { items: ["brow"], ship: 0 }], ["requested", 90, { service: "Consultation" }],
      ["requested", 36.5, { items: ["lash"], ship: 4.5 }], ["requested", 45, { service: "Express facial" }], ["requested", 33.5, { items: ["spf"], ship: 4.5 }]
    ]);
    var mine = invs.filter(function (x) { return x.status === "paid" && !x.paidOn && x.issued >= "2026-11-01"; }), older = invs.filter(function (x) { return x.issued < "2026-11-01"; });
    var open = shuffle(rnd, repeat(7, "pending").concat(repeat(2, "failed"))), waiting = [320, 180, 260, 145, 210, 275, 280], left = 35;
    function settle(x, slot) { x.paidOn = slot[0]; push(slot, "invoice", x.total, { inv: x.id, sub: x.lines[0].d.replace(/ — .*/, ""), cust: x.cust, how: x.delivery === "Bank transfer" ? "bank" : "card" }); }
    slots.forEach(function (s, i) {
      var t = types[i], c;
      if (t === "booking") { c = book.pop(); push(s, t, c.amt, { service: c.name }); }
      else if (t === "order") { c = cart.pop(); push(s, t, c.amt, { items: c.items, ship: c.ship, order: order-- }); }
      else if (t === "refund") { c = refunds.pop(); if (c[2].items) c[2].order = order--; push(s, t, c[1], c[2], c[0]); }
      else {
        left--;
        var ready = mine.filter(function (x) { return x.issued <= s[0]; })[0];
        if (ready && (mine.length > left - 9 || rnd() < 0.5)) { mine.splice(mine.indexOf(ready), 1); settle(ready, s); return; }
        var kind = open.length && (left < open.length + mine.length + 1 || rnd() < 0.4) ? open.pop() : "", o = older.shift();
        if (!o) { c = pick(rnd, LINES); push(s, "invoice", c.amt, { manual: true, sub: "Recorded by hand", how: "bank" }); return; }
        if (!kind) { settle(o, s); return; }
        if (kind === "pending") { var w = waiting.pop(); o.lines = [line("Consultation package", "", 1, w)]; o.total = w; }
        o.paid = 0; o.status = kind === "pending" ? "pending" : "overdue"; o.delivery = kind === "pending" ? "Payment link" : "Reminder sent";
        push(s, "invoice", o.total, { inv: o.id, sub: o.lines[0].d.replace(/ — .*/, ""), cust: o.cust, how: kind === "pending" ? "bank" : "card" }, kind);
      }
    });
    mine.concat(older).forEach(function (x) { x.paidOn = M.add(x.issued, 5); });
    /* October: 158 payments, so each payout period holds the number its row shows */
    slots = days("2026-10-26", "2026-10-31", 19, 480, 1290).concat(days("2026-10-19", "2026-10-25", 38, 480, 1290), days("2026-10-12", "2026-10-18", 45, 480, 1290), days("2026-10-05", "2026-10-11", 36, 480, 1290), days("2026-10-01", "2026-10-04", 20, 480, 1290));
    types = shuffle(rnd, repeat(90, "booking").concat(repeat(68, "order")));
    slots.forEach(function (s, i) {
      var c = types[i] === "booking" ? pick(rnd, SERVICES) : pick(rnd, CARTS);
      push(s, types[i], c.amt, types[i] === "booking" ? { service: c.name } : { items: c.items, ship: c.ship, order: order-- });
    });
  })();

  /* ---- Quotes ---- */
  function quote(n, who, issued, valid, status, project, lines, follow, more) {
    var o = { id: "Q-0" + n, cust: who, email: M.email(who), issued: issued, terms: valid, due: M.add(issued, valid), status: status, project: project, lines: lines, total: total(lines), follow: follow, views: status === "draft" ? 0 : 1 };
    for (var k in more) o[k] = more[k];
    return o;
  }
  var quotes = [
    quote(311, "Sofia Lindqvist", "2026-11-25", 14, "sent", "Brand identity package", [line("Logo and identity", "Three routes", 1, 2600), line("Brand guidelines", "PDF, 40 pages", 1, 1600)], "Opened 2×", { views: 2, note: "Sofia asked about a half-day workshop add-on. Chase on 2 Dec if no reply." }),
    quote(310, "Tomás Ruiz", "2026-11-24", 14, "viewed", "Group class bundle", [line("Group class", "Bundle of 16", 16, 35)], "Opened 1×"),
    quote(309, "Priya Nair", "2026-11-23", 14, "accepted", "Website refresh", [line("Landing page design", "Two pages", 2, 780), line("Copywriting", "Two pages", 2, 170)], "Invoice created", { doneOn: "2026-11-24", inv: "INV-2044" }),
    quote(308, "Daniel Okafor", "2026-11-20", 14, "draft", "Product photography", [line("Product photography", "Half-day shoot", 3, 260)], "Not sent"),
    quote(307, "Amina Rahman", "2026-11-18", 14, "declined", "Wellness retreat deposit", [line("Wellness retreat", "Deposit for 10 guests", 1, 1350)], "Reason: budget", { doneOn: "2026-11-20" }),
    quote(306, "Hana Sato", "2026-11-12", 16, "expired", "Consultation ×6", [line("Consultation", "60 min", 6, 90)], "Reminder sent"),
    quote(305, "Marcus Bell", "2026-11-10", 14, "accepted", "Logo refresh", [line("Logo refresh", "Two rounds", 1, 650)], "Invoice created", { doneOn: "2026-11-13", inv: "INV-2040" }),
    quote(304, "Lucas Meyer", "2026-11-06", 14, "accepted", "Brand workshop", [line("Brand workshop (full day)", "On-site", 1, 1250)], "Invoice INV-2038", { doneOn: "2026-11-09", inv: "INV-2038" })
  ];
  (function () {
    var rnd = maker(303), small = [["Class pack for two", 150], ["Gift facial", 120], ["Team yoga morning", 170], ["Strategy session", 120]], big = [["Website refresh", 1560], ["Social media pack", 570], ["Packaging concept", 840], ["Studio signage", 460], ["Team wellness day", 980], ["Product photography", 520], ["Menu redesign", 380], ["Launch campaign", 1900], ["Copywriting", 420]];
    var st = shuffle(rnd, ["sent", "viewed", "sent", "viewed", "draft", "draft", "declined"].concat(repeat(6, "accepted")));
    st.concat(shuffle(rnd, repeat(6, "accepted").concat(["declined", "declined"]))).forEach(function (s, i) {
      var day = i < 13 ? M.add("2026-11-05", -Math.floor(i / 13 * 5)) : M.add("2026-10-29", -(i - 13) * 4), p = s === "sent" || s === "viewed" ? small.pop() : pick(rnd, big);
      quotes.push(quote(303 - i, pick(rnd, EVERY), day, i < 13 && (s === "sent" || s === "viewed") ? 30 : 14, s, p[0], [line(p[0], "", 1, p[1])],
        { sent: "Opened 0×", viewed: "Opened 1×", draft: "Not sent", declined: "Reason: timing", accepted: "Invoice created" }[s], s === "accepted" || s === "declined" ? { doneOn: M.add(day, 3), inv: "" } : {}));
    });
  })();

  /* ---- Expenses ---- */
  function exp(n, vendor, cat, sub, day, amt, pay, tone, receipt, by) { return { id: "EXP-0" + n, vendor: vendor, cat: cat, sub: sub, day: day, amt: amt, tax: 0, pay: pay, tone: tone, receipt: receipt !== false, by: by || "Paid by Maya Chen", notes: "" }; }
  var CARD = "Card ·4417";
  var exps = [
    exp(218, "Adobe", "Software", "Subscription", "2026-11-25", 59.99, CARD, "yellow"), exp(217, "Canva", "Software", "Subscription", "2026-11-25", 15, CARD, "lilac"),
    exp(216, "Studio rent", "Rent", "Fixed cost", "2026-11-24", 480, "Bank transfer", "neutral", true, "Dhaka · monthly"), exp(215, "Meta Ads", "Marketing", "Campaign · Nov", "2026-11-24", 210, CARD, "orange"),
    exp(214, "Uber", "Travel", "Client visit", "2026-11-23", 18.4, "Cash", "green", false), exp(213, "Office snacks", "Supplies", "Studio", "2026-11-23", 42, "Cash", "neutral", false),
    exp(212, "Figma", "Software", "Subscription", "2026-11-22", 45, CARD, "lilac"), exp(211, "Shopify apps", "Software", "Subscription", "2026-11-21", 29, CARD, "green")
  ];
  (function () {
    var S = "Software", K = "Marketing", T = "Travel", U = "Supplies", E = "Equipment", rnd = maker(210), tones = ["yellow", "lilac", "orange", "green", "neutral"];
    var nov = [["Google Workspace", S, 72], ["Notion", S, 48], ["Slack", S, 87.5], ["Zoom", S, 31.98], ["Mailchimp", S, 79], ["Xero", S, 62], ["Dropbox", S, 36], ["Webflow", S, 117], ["Calendly", S, 36], ["Loom", S, 45], ["Grammarly", S, 30], ["Hotjar", S, 99], ["Semrush", S, 139.95], ["Adobe Stock", S, 109.58],
      ["Google Ads", K, 320, "Campaign · Nov"], ["Instagram boost", K, 140, "Campaign · Nov"], ["Flyer print", K, 95, "Print"], ["Studio photographer", K, 260, "Photo shoot"], ["TikTok Ads", K, 150, "Campaign · Nov"], ["Poster print", K, 45, "Print"], ["Local magazine", K, 110, "Print advert"], ["Sticker run", K, 50, "Print"],
      ["US-Bangla Airlines", T, 169, "Client visit"], ["Hotel Agrabad", T, 214, "Client visit"], ["Bangladesh Railway", T, 86, "Client visit"], ["Uber", T, 22.6, "Client visit"], ["Pathao", T, 14, "Delivery run"],
      ["Massage oils", U, 96, "Treatment room"], ["Towels", U, 74, "Treatment room"], ["Mailer boxes", U, 58, "Packaging"], ["Cleaning kit", U, 32, "Studio"], ["Printer paper", U, 18, "Office"], ["Tea and coffee", U, 27, "Studio"], ["Candles", U, 41, "Studio"],
      ["Face steamer", E, 129, "Treatment room"], ["Ring light", E, 64, "Content"], ["Storage shelves", E, 88, "Studio"], ["Card reader stand", E, 39, "Front desk"], ["Desk lamps", E, 92, "Studio"]];
    shuffle(rnd, nov).forEach(function (x, i) { exps.push(exp(210 - i, x[0], x[1], x[3] || "Subscription", M.add("2026-11-20", -Math.floor(i / 39 * 20)), x[2], x[2] < 30 && x[1] !== S ? "Cash" : CARD, tones[(i * 3 + x[0].length) % 5])); });
    [["Studio rent", "Rent", 480, "Fixed cost"], ["Adobe", S, 59.99], ["Google Ads", K, 290, "Campaign · Oct"], ["Slack", S, 87.5], ["Towels", U, 68, "Treatment room"], ["Uber", T, 31.2, "Client visit"], ["Figma", S, 45], ["Flyer print", K, 80, "Print"], ["Massage oils", U, 84, "Treatment room"], ["Notion", S, 48], ["Novoair", T, 158, "Client visit"], ["Canva", S, 15]].forEach(function (x, i) {
      exps.push(exp(171 - i, x[0], x[1], x[3] || "Subscription", M.add("2026-10-30", -Math.floor(i * 2.4)), x[2], x[1] === "Rent" ? "Bank transfer" : CARD, tones[(i * 2 + x[0].length) % 5]));
    });
  })();

  /* ---- Payment links ---- */
  function link(id, name, ref, status, amt, uses, multi, day) {
    var r = ref && (invBy(ref) || quotes.filter(function (q) { return q.id === ref; })[0]);
    return { id: id, name: name, slug: id, ref: ref || "", cust: r ? r.cust : "", status: status, amt: amt, any: amt == null, uses: uses, usage: multi ? "Unlimited uses" : "Single use", day: day || "2026-11-20" };
  }
  var links = [
    link("brand-ws", "Brand workshop deposit", "INV-2041", "active", 640, 0), link("group-class", "Group class drop-in", "", "active", 35, 9, true), link("retainer-dec", "Consulting retainer", "INV-2044", "active", 890, 0),
    link("tip", "Tip jar", "", "active", null, 7, true), link("studio-dep", "Studio deposit", "Q-0308", "paid", 260, 1), link("retreat", "Wellness retreat", "Q-0307", "expired", 1350, 0),
    link("logo-refresh", "Logo refresh", "Q-0305", "paid", 650, 1), link("summer", "Summer promo", "", "disabled", 49, 6, true),
    link("gift-50", "Gift card top-up", "", "active", 50, 4, true, "2026-11-17"), link("photo-day", "Product photography", "INV-2043", "paid", 520, 1, false, "2026-11-16"), link("strategy", "Strategy session", "INV-2045", "paid", 380, 1, false, "2026-11-15"),
    link("yoga-autumn", "Autumn yoga pass", "", "expired", 120, 11, true, "2026-11-14"), link("workshop-seat", "Workshop seat", "", "active", 85, 3, true, "2026-11-12")
  ];
  (function () {
    var names = ["Copywriting deposit", "Packaging concept", "Website audit", "Social media pack", "Design review", "Landing page design", "Brand identity deposit"], from = invs.filter(function (x) { return x.status === "paid" && x.issued >= "2026-11-01" && x.id < "INV-2040"; });
    names.forEach(function (n, i) { links.push(link(n.toLowerCase().replace(/ /g, "-"), n, from[i].id, "paid", from[i].total, 1, false, M.add("2026-11-11", -i))); });
    links.push(link("early-bird", "Early bird retreat", "", "expired", 950, 2, true, "2026-11-03"), link("sample-kit", "Sample kit", "", "expired", 15, 8, true, "2026-11-02"), link("open-day", "Open day ticket", "", "disabled", 10, 14, true, "2026-11-02"), link("spring-class", "Spring class pass", "", "expired", 95, 5, true, "2026-11-01"));
  })();

  if (REAL) {
    txs = []; invs = []; quotes = []; exps = []; links = []; pos = []; IMG = {}; M.MAIN = []; M.PRODUCTS = {};
    Object.defineProperty(M, "TODAY", { enumerable: true, get: function () { return ACC.today(); } });
    Object.defineProperty(M, "STUDIO", { enumerable: true, get: function () { return ACC.me().business || "Your business"; } });
    /* The owner's customers by name; the name is what Money records keep */
    var who = {}, whoRaw = null;
    Object.defineProperty(M, "people", { enumerable: true, get: function () {
      var raw = ""; try { raw = localStorage.getItem("ax-customers") || ""; } catch (e) { /* storage off */ }
      if (raw === whoRaw) return who; whoRaw = raw; who = {};
      if (window.BK) window.BK.customers().forEach(function (c) { if (!who[c.name]) { who[c.name] = [c.email || "", c.phone || "", c.color || "lilac", null]; who[c.name].c = c; } });
      return who;
    } });
    M.avatar = function (n, extra) { var p = M.people[n], c = p && p.c; return c && c.photo ? '<img class="avatar' + (extra ? " " + extra : "") + '" src="' + esc(c.photo) + '" style="object-position:center top" alt="">' : '<span class="avatar avatar--initials avatar--' + (c && c.color || "neutral") + (extra ? " " + extra : "") + '">' + esc(M.initials(n)) + "</span>"; };
  }
  M.seed = { tx: txs, inv: invs, quote: quotes, exp: exps, link: links, po: pos };
  var index = {};
  Object.keys(M.seed).forEach(function (k) { index[k] = {}; M.seed[k].forEach(function (r) { index[k][r.id] = r; }); });

  /* ================================================================== Store */
  function blank() { return { v: 1, put: {}, set: {} }; }
  var db = blank();
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); db = s && s.v === 1 && s.put && s.set ? s : blank(); } catch (e) { db = blank(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* private mode or full: this page only */ } }
  load();
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function saved(kind) { return db.put[kind] || {}; }
  /* ---- A real account: records worked out when they are read ---- */
  function real(kind, r) {                                          // late invoices and quotes that ran out follow the date
    if (!r || kind !== "inv" && kind !== "quote") return r;
    var s = r.status, now = M.TODAY, to = s;
    if (kind === "quote" && /^(sent|issued|viewed|expired)$/.test(s)) to = r.due < now ? "expired" : s === "expired" ? "issued" : s;
    if (kind === "inv" && /^(sent|issued|viewed|soon|pending|overdue)$/.test(s)) to = r.due < now ? "overdue" : M.diff(now, r.due) <= 3 ? "soon" : s === "overdue" || s === "soon" ? "issued" : s;
    if (to !== s) { r = copy(r); r.status = to; }
    return r;
  }
  var EXTRA = ["mail", "request", "refunds"], WORKED = /^TX-(BK|OR)-/, kept = { raw: null, list: [] };
  M.worked = function (id) { return REAL && WORKED.test(id); };     // comes from a booking or an order, so it is changed there
  function bookings() { var B = window.BK; if (!B) return []; if (B.all) return B.all(); return (B.store().added || []).map(function (b) { return B.get(b.id) || b; }); }
  function part(t) {                                                // what Money itself adds to a booking or order payment
    var x = saved("tx")[t.id]; if (x) EXTRA.forEach(function (k) { if (x[k]) t[k] = x[k]; });
    var sum = r2((t.refunds || []).reduce(function (n, r) { return n + r.amt; }, 0));
    if (Math.abs(sum - t.refunded) > 0.005) t.refunds = t.refunded ? [{ amt: t.refunded, reason: t._why || "Refund", day: t._back, by: "" }] : [];
    t.status = t.refunded > t.amt - 0.005 ? "refunded" : t.request && !t.refunded ? "requested" : t.refunded ? "partial" : "paid";
    return t;
  }
  function worked() {
    var raw = ["ax-bookings", "ax-store", "ax-customers", "ax-services"].map(function (k) { return localStorage.getItem(k) || ""; }).join("\n") + JSON.stringify(saved("tx"));
    if (raw === kept.raw) return kept.list;
    var out = [], B = window.BK, S = window.App && window.App.store;
    try {
      bookings().forEach(function (b) {
        var got = B.paidFor ? B.paidFor(b) : { paid: +b.amount || 0, fee: +b.amount || 0, part: +b.dep || 0 }[b.pay] || 0; if (!(got > 0)) return;
        var hit = (b.log || []).filter(function (l) { return /paid|payment|deposit/i.test(l.t); }).pop(), at = String(b.paidAt || hit && hit.at || b.created || b.date);
        var back = b.pay === "refunded" ? Math.min(got, +b.refunded || got) : 0;
        out.push(part({ id: "TX-" + b.id, src: b.id, type: "booking", cust: b.name || "Walk-in customer", cu: b.cu || "", email: b.email || "", day: at.slice(0, 10), time: at.slice(11, 16), status: "paid", method: "other", methodText: "Recorded by hand", offline: true, amt: r2(got), refunded: r2(back), _back: String(b.refundedAt || at).slice(0, 10), _why: "Booking refund",
          request: b.pay === "refund" ? { amt: r2(+b.refundDue || got), reason: "Booking cancelled" } : null, service: b.service || "", inv: "", sym: "", tax: 0, po: "", period: "" }));
      });
    } catch (e) { if (window.console) console.error("Money could not read the bookings", e); }
    try {
      if (S && S.orders) S.orders().forEach(function (o) {
        if (o.pay === "Unpaid") return; var got = r2(S.total(o)); if (!(got > 0)) return;
        var back = r2(Math.min(got, +o.refunded || (o.pay === "Refunded" ? got : 0))), at = String(o.paidAt || o.at), day = at.slice(0, 10);
        out.push(part({ id: "TX-OR-" + o.id, src: o.id, order: o.id, type: "order", cust: o.name || "Walk-in customer", cu: o.cu || "", email: o.email || "", day: day, time: at.slice(11, 16) || (o.at.slice(0, 10) === day ? o.at.slice(11, 16) : ""), status: "paid", method: /paid in person/i.test(o.card || "") ? "other" : "card", methodText: o.card || "Recorded by hand", offline: true, amt: got, refunded: back, _back: String(o.refundedAt || day).slice(0, 10), _why: o.refundWhy || "Order refund",
          items: o.items, ship: +o.ship || 0, taxRate: o.taxRate || 0, taxIncl: !!o.taxIncl, channel: o.channel, ful: o.ful, addr: o.addr, inv: "", sym: "", tax: S.tax(o), po: "", period: "" }));
      });
    } catch (e) { if (window.console) console.error("Money could not read the store orders", e); }
    kept = { raw: raw, list: out }; return out;
  }
  M.flows = function () {
    var out = [];
    M.list("tx").forEach(function (t) {
      if (t.status === "pending" || t.status === "failed") return;
      var from = t.type === "booking" ? "book" : t.type === "order" ? "store" : "inv", share = t.amt ? (t.tax || 0) / t.amt : 0;
      out.push({ day: t.day, time: t.time || "", amt: t.amt, tax: t.tax || 0, from: from, sym: t.sym || "", tx: t });
      (t.refunds || []).forEach(function (r) { out.push({ day: r.day, time: "", amt: -r.amt, tax: -r2(share * r.amt), from: from, sym: t.sym || "", tx: t, back: true }); });
    });
    return out;
  };
  M.taxRate = function () { var f = {}; try { f = (JSON.parse(localStorage.getItem("ax-settings")) || {}).fields || {}; } catch (e) { /* storage off */ } var n = parseFloat(f["tax-rate"]); return f["charge-tax"] === false || !(n > 0) ? 0 : n; };
  function numbering() { var f = {}; try { f = (JSON.parse(localStorage.getItem("ax-settings")) || {}).fields || {}; } catch (e) { /* storage off */ } return { pre: f["invoice-prefix"] || "INV-", from: parseInt(f["invoice-next"], 10) || 1001 }; }
  M.changed = function (kind, id) { return id in saved(kind); };
  M.dirty = function (kind) { return Object.keys(saved(kind)).length > 0; };
  M.get = function (kind, id) { var s = saved(kind); if (REAL) return M.worked(id) && kind === "tx" ? worked().filter(function (t) { return t.id === id; })[0] || null : real(kind, s[id]) || null; if (id in s) return s[id]; return index[kind][id] || null; };
  M.list = function (kind) {
    if (REAL) {
      var mine = saved(kind), all = Object.keys(mine).filter(function (id) { return mine[id] && !(kind === "tx" && WORKED.test(id)); }).map(function (id) { return real(kind, mine[id]); });
      if (kind === "tx") return all.concat(worked()).sort(function (a, b) { return (b.day + (b.time || "")).localeCompare(a.day + (a.time || "")) || (b.at || 0) - (a.at || 0); });
      return all.sort(function (a, b) { return kind === "exp" && b.day.localeCompare(a.day) || (b.at || 0) - (a.at || 0); });
    }
    var s = saved(kind), out = Object.keys(s).filter(function (id) { return s[id] && !index[kind][id]; }).map(function (id) { return s[id]; });
    out.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    return out.concat(M.seed[kind].filter(function (r) { return s[r.id] !== null; }).map(function (r) { return s[r.id] || r; }));
  };
  M.put = function (kind, id, patch) {
    if (REAL && kind === "tx" && WORKED.test(id)) { var o = (db.put.tx = db.put.tx || {})[id] || { id: id }; o = copy(o); EXTRA.forEach(function (x) { if (x in patch) o[x] = patch[x]; }); db.put.tx[id] = o; return o; }
    var r = copy(M.get(kind, id) || { id: id, at: Date.now() }); for (var k in patch) r[k] = patch[k];
    (db.put[kind] = db.put[kind] || {})[id] = r; return r;
  };
  M.del = function (kind, id) { db.put[kind] = db.put[kind] || {}; if (index[kind][id]) db.put[kind][id] = null; else delete db.put[kind][id]; };
  M.cfg = function (key, fallback) { return key in db.set ? db.set[key] : fallback; };
  M.set = function (key, value) { if (value == null) delete db.set[key]; else db.set[key] = value; };
  var listeners = [];
  M.onChange = function (fn) { listeners.push(fn); };
  function tell() { listeners.forEach(function (f) { f(); }); }
  M.commit = function () { save(); tell(); };
  window.addEventListener && window.addEventListener("storage", function (e) { if (e.key === KEY) { load(); tell(); } });
  /* Undo puts back only what this action touched */
  M.act = function (msg, fn, opts) {
    var was = copy(db), res = fn(), now = copy(db); M.commit();
    if (typeof msg === "function") msg = msg(res);
    if (!msg) return res;
    opts = opts || {};
    function back(a, b, live) {
      Object.keys(a).concat(Object.keys(b)).forEach(function (k) {
        if (JSON.stringify(a[k]) === JSON.stringify(b[k])) return;
        if (k in a) live[k] = a[k]; else delete live[k];
      });
    }
    window.App.toast(msg, opts.action ? opts : { action: "Undo", duration: opts.duration || 4500, onAction: function () {
      Object.keys(now.put).forEach(function (k) { db.put[k] = db.put[k] || {}; back(was.put[k] || {}, now.put[k], db.put[k]); });
      back(was.set, now.set, db.set); M.commit(); if (opts.onUndo) opts.onUndo();
    } });
    return res;
  };
  M.next = function (kind) {
    var pre = { inv: ["INV-", 4], quote: ["Q-", 4], exp: ["EXP-", 4], tx: ["TX-", 4] }[kind], max = 0;
    if (REAL) {
      var num = kind === "inv" ? numbering() : { pre: pre[0], from: 1001 }, ids = Object.keys(saved(kind));
      if (kind === "inv") ["tx", "quote"].forEach(function (k) { Object.keys(saved(k)).forEach(function (id) { if (saved(k)[id] && saved(k)[id].inv) ids.push(saved(k)[id].inv); }); });   // a deleted invoice's payments keep its number
      ids.forEach(function (id) { if (id.indexOf(num.pre) === 0 && /^\d+$/.test(id.slice(num.pre.length))) num.from = Math.max(num.from, +id.slice(num.pre.length) + 1); });
      return num.pre + num.from;
    }
    M.list(kind).forEach(function (r) { var n = parseInt(r.id.replace(/\D/g, ""), 10); if (n > max && r.id.indexOf(pre[0]) === 0) max = n; });
    return pre[0] + ("000" + (max + 1)).slice(-Math.max(pre[1], String(max + 1).length));
  };
  /* Change of a figure since the sample data: sum over records now minus sum over the seeds */
  M.delta = function (kind, fn) { if (!M.dirty(kind)) return 0; function s(l) { return l.reduce(function (t, r) { return t + fn(r); }, 0); } return r2(s(M.list(kind)) - s(M.seed[kind])); };

  /* ================================================================== Rules */
  M.INV = {
    draft: ["neutral", "Draft", "draft"], sent: ["neutral", "Sent", "sent"], issued: ["neutral", "Issued", "sent"], viewed: ["info", "Viewed", "sent"], soon: ["attention", "Due soon", "sent"], pending: ["attention", "Pending", "sent"], partial: ["attention", "Partly paid", "sent"],
    paid: ["success", "Paid", "paid"], overdue: ["danger", "Overdue", "overdue"], refunded: ["info", "Refunded", "refunded"], cancelled: ["neutral", "Cancelled", "cancelled"], scheduled: ["attention", "Scheduled", "scheduled"]
  };
  M.TX = { paid: ["success", "Paid"], pending: ["attention", "Pending"], refunded: ["info", "Refunded"], partial: ["attention", "Part refunded"], failed: ["danger", "Failed"], requested: ["attention", "Refund asked"] };
  M.QUOTE = { draft: ["", "Draft", "draft"], sent: ["attention", "Sent", "sent"], issued: ["attention", "Issued", "sent"], viewed: ["info", "Viewed", "sent"], accepted: ["success", "Accepted", "accepted"], declined: ["danger", "Declined", "declined"], expired: ["warning", "Expired", "sent expired"] };
  M.PO = { scheduled: ["attention", "Scheduled"], requested: ["attention", "Requested"], transit: ["info", "In transit"], paid: ["success", "Paid"], failed: ["danger", "Failed"] };
  M.LINK = { active: ["success", "Active"], paid: ["info", "Paid"], expired: ["warning", "Expired"], disabled: ["neutral", "Disabled"] };
  M.open = function (r) { return ["sent", "issued", "viewed", "soon", "pending", "partial", "overdue"].indexOf(r.status) > -1; };
  M.left = function (r) { return r2(r.total - (r.paid || 0)); };
  M.first = function (r) { return String(r.cust || "The customer").split(" ")[0]; };
  M.sums = function (r) {
    var sub = total(r.lines), d = r.discount ? (r.discountType === "percent" ? sub * r.discount / 100 : r.discount) : 0; d = r2(Math.min(sub, d));
    var tax = r2((sub - d) * (r.tax || 0) / 100);
    return { sub: sub, discount: d, tax: tax, rate: +(r.tax || 0), total: r2(sub - d + tax) };
  };
  if (REAL) {
    M.LINK.active = ["neutral", "Not live yet"];
    M.txFor = function (invId) { var l = M.list("tx").filter(function (t) { return t.inv === invId; }); return l.filter(function (t) { return t.status !== "refunded"; })[0] || l[0] || null; };
    /* The invoice's paid sum follows its payments */
    M.settle = function (invId) {
      var r = M.get("inv", invId); if (!r) return;
      var l = M.list("tx").filter(function (t) { return t.inv === invId; }), all = r2(l.reduce(function (n, t) { return n + t.amt; }, 0)), back = r2(l.reduce(function (n, t) { return n + (t.refunded || 0); }, 0)), last = l[0];
      var kept = r2(all - back), shut = l.length > 0 && all > r.total - 0.005 && (/^(paid|refunded)$/.test(r.status) || kept > r.total - 0.005);   // closed: a refund stays a refund. Open: it is owed again
      var st = shut ? (back > all - 0.005 ? "refunded" : "paid") : kept > 0 ? "partial" : /^(paid|partial|refunded)$/.test(r.status) ? "issued" : r.status;
      M.put("inv", invId, { paid: shut ? r.total : kept, refunded: back, status: st, paidOn: shut ? r.paidOn || last.day : "", paidDay: last ? last.day : "", refundedOn: st === "refunded" ? r.refundedOn || M.TODAY : "" });
    };
  }
  M.when = function (t, year) { return M.day(t.day, year) + (t.time ? (year ? " at " : " · ") + t.time : ""); };
  M.dueDay = function (r, year) { return r.dueText ? r.dueText + (year ? " 2026" : "") : M.day(r.due, year); };
  M.methodLabel = function (t) { return t.methodText || { card: "Card" + (t.last4 ? " ·" + t.last4 : ""), bank: "Bank transfer", cash: "Cash · offline", wallet: "Wallet", other: "Recorded by hand" }[t.method]; };
  M.fee = function (t) { return t.offline || t.method === "cash" || t.method === "bank" ? 0 : r2(t.amt * 0.029 + 0.27); };
  M.txFor = function (invId) { return M.list("tx").filter(function (t) { return t.inv === invId && t.status !== "failed" && t.status !== "pending"; })[0] || null; };
  M.source = function (t) {
    if (REAL && t.type === "order") return { text: "Order #" + t.order, sub: "Store", href: "st-04-order.html?id=" + encodeURIComponent(t.order), channel: t.channel || "Store" };
    if (REAL && t.type === "booking") return { text: "Booking " + t.src, sub: t.service, href: "bk-03-booking.html?id=" + encodeURIComponent(t.src), channel: "Bookings" };
    if (t.type === "order") return { text: "Order #" + t.order, sub: "Store", href: "st-04-order.html", channel: "Online store" };
    if (t.type === "booking") return { text: "Booking", sub: t.service, href: "bk-03-booking.html", channel: "Booking page" };
    if (t.inv) return { text: "Invoice " + t.inv, sub: t.sub || "", href: "mn-06-invoice.html?id=" + encodeURIComponent(t.inv), channel: t.offline ? "Recorded by hand" : "Payment link" };
    return { text: "On account", sub: "Recorded by hand", href: "", channel: "Recorded by hand" };
  };

  /* ================================================================== Row markup (pure strings) */
  function badge(b, attr) { return '<span class="badge' + (b[0] ? " badge--" + b[0] : "") + '"' + (attr ? " " + attr : "") + ">" + esc(b[1]) + "</span>"; }
  M.badge = badge;
  function a(href, text, more) { return '<a class="dropdown__item" role="menuitem" href="' + href + '"' + (more || "") + ">" + text + "</a>"; }
  function b(attr, text) { return '<button class="dropdown__item" role="menuitem" type="button" ' + attr + ">" + text + "</button>"; }
  var RULE = '<div class="dropdown__divider" role="separator"></div>';
  function red(attr, text) { return RULE + '<button class="dropdown__item c-red" role="menuitem" type="button" ' + attr + ">" + text + "</button>"; }
  function menu(name, items) { return '<td class="text-right"><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32 icon-btn--surface" type="button" data-dropdown-trigger aria-label="Actions for ' + esc(name) + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu">' + items + "</div></div></td>"; }
  function box(name) { return '<td><input class="checkbox checkbox--ink" type="checkbox" data-select-row aria-label="Select ' + esc(name) + '"></td>'; }
  function person(who, email, link) {
    if (link) return '<a class="cell-customer" href="cu-02-customer.html">' + M.avatar(who) + "<div><span>" + esc(who) + '</span><span class="table__sub">' + esc(email) + "</span></div></a>";
    return '<div class="cell-person">' + M.avatar(who) + '<div><span class="t-medium">' + esc(who) + '</span><span class="table__sub">' + esc(email) + "</span></div></div>";
  }
  function open(kind, r, attrs) { return '<tr id="row-' + esc(r.id.toLowerCase()) + '" data-row data-kind="' + kind + '" data-id="' + esc(r.id) + '"' + Object.keys(attrs).map(function (k) { return " data-" + k + '="' + esc(attrs[k]) + '"'; }).join("") + ">"; }
  function range(day) { if (REAL) return "all|" + day.slice(0, 7) + "|" + day.slice(0, 4) + (day <= M.TODAY && M.diff(day, M.TODAY) < 90 ? "|90d" : ""); var m = M.month(day); return day.slice(0, 4) !== "2026" ? "all" : m + (m === "nov" || m === "dec" ? "|novdec" : "") + (day >= "2026-08-27" ? "|90d" : "") + "|year"; }
  function q(id) { return encodeURIComponent(id); }
  M.row = {
    tx: function (t) {
      var s = M.source(t), st = M.TX[t.status], href = "mn-03-transaction.html?id=" + q(t.id), items = a(href, "View transaction");
      if (t.status === "paid" || t.status === "partial") items += b('data-tx-act="receipt"', "Download receipt") + b('data-tx-act="send"', "Send receipt") + RULE + a("mn-10-refund.html?id=" + q(t.id), "Refund");
      else if (t.status === "pending") items += b('data-tx-act="remind"', "Send reminder") + (t.inv ? a("mn-06-invoice.html?id=" + q(t.inv), "Open invoice") : "");
      else if (t.status === "failed") items += b('data-tx-act="retry"', "Retry payment") + b('data-tx-act="link"', "Copy payment link");
      else if (t.status === "requested") items += b('data-tx-act="receipt"', "Download receipt") + RULE + a("mn-10-refund.html?id=" + q(t.id), "Refund");
      else items += b('data-tx-act="receipt"', "Download refund receipt");
      if (REAL && !WORKED.test(t.id)) items += red("data-rec-delete", "Delete");
      return open("tx", t, { href: href, tags: t.tags || (t.type + (t.refunded ? " refund" : "")), method: t.method, range: range(t.day) + (t.period ? "|" + t.period : "") }) + box(t.id) +
        '<td><a class="t-medium tx-ref" href="' + href + '">' + esc(t.id) + '</a><span class="table__sub">' + M.when(t) + "</span></td><td>" + person(t.cust, t.email) + "</td>" +
        "<td>" + (s.href ? '<a class="t-medium tx-ref" href="' + s.href + '">' + esc(s.text) + "</a>" : '<span class="t-medium">' + esc(s.text) + "</span>") + '<span class="table__sub">' + esc(s.sub) + "</span></td>" +
        "<td>" + badge(st, "data-status") + '</td><td><span class="badge">' + esc(M.methodLabel(t)) + '</span></td><td class="t-medium">' + (t.status === "refunded" ? "−" : "") + M.fmt(t.amt, t.sym) + "</td>" + menu(t.id, items) + "</tr>";
    },
    inv: function (r) {
      var st = M.INV[r.status], href = "mn-06-invoice.html?id=" + q(r.id), tag = st[2], due = M.dueDay(r), sub = "In " + M.diff(M.TODAY, r.due) + " days", late = M.diff(r.due, M.TODAY);
      if (late === 0) sub = "Today"; else if (late === -1) sub = "Tomorrow"; else if (late > 0) sub = late + " days ago";
      if (r.status === "paid") { due = r.paidOn ? "Paid " + M.short(r.paidOn) : "Paid"; sub = r.paidOn && r.paidOn > r.due ? "Late" : "On time"; }
      if (r.status === "overdue") { due = late + " days ago"; sub = "Overdue"; }
      if (r.status === "draft") { due = "—"; sub = "Not sent yet"; }
      if (r.status === "scheduled") { due = "Goes out " + M.short(r.goesOut); sub = "Repeats monthly"; }
      if (r.status === "refunded") { due = "Refunded " + M.short(r.refundedOn); sub = "In full"; }
      if (r.status === "cancelled") { due = "—"; sub = "Cancelled " + M.short(r.cancelledOn); }
      if (r.status === "partial") sub = M.fmt(M.left(r), r.sym) + " left";
      var items = a(href, "View invoice") + a("mn-05-invoice.html?id=" + q(r.id), "Edit invoice");
      if (r.status === "paid" || r.status === "refunded") items += b("data-inv-receipt", "Send receipt") + (r.status === "paid" ? a("mn-10-refund.html?inv=" + q(r.id), "Refund") : "");
      else if (r.status !== "cancelled") items += b('data-row-dialog="send-dialog"', r.status === "draft" || r.status === "scheduled" ? "Send invoice" : "Send again") + (M.open(r) ? b("data-invoice-remind", "Send reminder") : "");
      items += b("data-invoice-duplicate", "Duplicate") + red("data-rec-delete", "Delete");
      return open("inv", r, { tags: tag + " inv", customer: r.cust, range: range(r.issued), name: r.id, invoice: r.id, first: M.first(r), email: r.email, amount: M.fmt(r.total, r.sym), subject: "Invoice " + r.id + " from " + (REAL ? M.STUDIO : "AllinaX") + " · " + M.fmt(r.total, r.sym) + (r.status === "draft" ? "" : " due " + M.short(r.due)) }) + box(r.id) +
        '<td><a class="tx-ref t-medium" href="' + href + '">' + esc(r.id) + '</a><span class="table__sub" data-issued>' + (r.status === "draft" ? "Created " : "Issued ") + M.day(r.issued) + "</span></td><td>" + person(r.cust || "No customer", r.email, true) + "</td>" +
        '<td><span class="t-medium" data-due>' + due + '</span><span class="table__sub" data-due-sub>' + sub + "</span></td><td>" + badge(st, "data-status") + '</td><td><span class="badge" data-delivery>' + esc(r.delivery) + '</span></td><td class="t-medium">' + M.fmt(r.total, r.sym) + "</td>" + menu(r.id, items) + "</tr>";
    },
    quote: function (r) {
      var st = M.QUOTE[r.status], href = "mn-19-quote.html?id=" + q(r.id), s = r.status, done = r.doneOn ? M.short(r.doneOn) : "";
      var sub = s === "draft" ? "Not sent yet" : s === "accepted" ? "Accepted " + done : s === "expired" ? "Expired " + M.short(r.due) : "Valid until " + M.short(r.due);
      var items = a(href, "View quote");
      if (s !== "accepted") items += a("mn-12-quote.html?id=" + q(r.id), "Edit quote");
      if (s === "draft") items += b('data-quote-action="send"', "Send quote");
      if (s === "sent" || s === "issued" || s === "viewed" || s === "expired") items += b('data-quote-action="resend"', "Resend quote");
      if (s === "sent" || s === "issued" || s === "viewed") items += b('data-quote-action="accept"', "Mark accepted") + b('data-quote-action="decline"', "Mark declined");
      if (s === "accepted") items += r.inv ? a("mn-06-invoice.html?id=" + q(r.inv), "View invoice") : b('data-quote-action="convert"', "Convert to invoice");
      items += b('data-quote-action="duplicate"', "Duplicate") + red("data-rec-delete", "Delete");
      return open("quote", r, { tags: st[2], customer: r.cust, range: range(r.issued), name: r.id, status: s, email: r.email }) + box(r.id) +
        '<td><a class="cell-stack" href="' + href + '"><span class="t-body-m-medium">' + esc(r.id) + '</span><span class="table__sub" data-quote-date>' + (s === "draft" ? "Created " : "Issued ") + M.day(r.issued) + "</span></a></td><td>" + person(r.cust || "No customer", r.email, true) + "</td>" +
        '<td><div class="cell-stack"><span class="t-body-m-medium">' + esc(r.project) + '</span><span class="table__sub" data-quote-sub>' + sub + "</span></div></td><td>" + badge(st, "data-status") + '</td><td><span class="badge" data-follow>' + esc(r.follow) + '</span></td><td class="t-medium">' + M.fmt(r.total, r.sym) + "</td>" + menu(r.id, items) + "</tr>";
    },
    exp: function (r) {
      var two = /\s/.test(r.vendor) && r.tone === "neutral" ? M.initials(r.vendor) : r.vendor.slice(0, 2);
      return open("exp", r, { tags: r.cat.toLowerCase(), category: r.cat, range: range(r.day), name: r.vendor, amount: M.fmt(r.amt), "receipt-state": r.receipt ? "added" : "missing" }) + box(r.id) +
        '<td><div class="cell-stack"><span class="t-body-m-medium">' + r.id + '</span><span class="table__sub">' + M.day(r.day) + '</span></div></td><td><div class="cell-customer"><span class="avatar avatar--initials avatar--' + r.tone + '">' + esc(two) + "</span><div><span>" + esc(r.vendor) + '</span><span class="table__sub">' + esc(r.by) + "</span></div></div></td>" +
        '<td><div class="cell-stack"><span class="t-body-m-medium">' + esc(r.cat) + '</span><span class="table__sub">' + esc(r.sub) + "</span></div></td><td>" + badge(r.receipt ? ["success", "Receipt added"] : ["warning", "Missing receipt"], "data-receipt") + '</td><td><span class="badge">' + esc(r.pay) + '</span></td><td class="t-medium">' + M.fmt(r.amt) + "</td>" +
        menu(r.vendor, a("mn-14-add.html?id=" + r.id, "Edit expense") + (r.receipt ? b('data-expense-action="view"', "View receipt") : b('data-expense-action="receipt"', "Attach receipt")) + b('data-expense-action="duplicate"', "Duplicate") + red("data-rec-delete", "Delete")) + "</tr>";
    },
    link: function (r) {
      var url = "allinax.app/pay/" + r.slug, st = r.status, inv = /^INV/.test(r.ref);
      var items = b('data-copy="https://' + esc(url) + '"', "Copy link") + a("mn-06b-customer.html?link=" + q(r.id), "Preview checkout");
      if (r.ref) items += inv ? a("mn-06-invoice.html?id=" + q(r.ref), "View invoice") : a("mn-19-quote.html?id=" + q(r.ref), "View quote");
      if (st === "active" || st === "disabled") items += b("data-link-toggle", st === "disabled" ? "Enable link" : "Disable link");
      return open("link", r, { tags: st, type: r.any ? "any" : "fixed", range: range(r.day), name: r.name }) + box(r.name) +
        '<td><div class="cell-link"><span class="t-medium">' + esc(r.name) + '</span><span class="cell-link__url">' + esc(url) + '</span></div></td><td><div class="cell-person">' + (r.cust ? M.avatar(r.cust) : '<span class="avatar avatar--dash" aria-hidden="true">–</span>') + '<div><span class="t-medium">' + esc(r.cust || "Standalone") + '</span><span class="table__sub">' + (r.ref ? "Linked to " + esc(r.ref) : "Open to anyone") + "</span></div></div></td>" +
        '<td><span class="t-medium">' + (r.any ? "Customer chooses" : "Fixed amount") + '</span><span class="table__sub">' + esc(r.usage) + "</span></td><td>" + badge(M.LINK[st], "data-status") + '</td><td><span class="use-count">' + r.uses + " payment" + (r.uses === 1 ? "" : "s") + '</span></td><td class="t-medium">' + (r.any ? "Any amount" : M.fmt(r.amt)) + "</td>" + menu(r.name, items + red("data-rec-delete", "Delete link")) + "</tr>";
    },
    po: function (r) {
      var st = M.PO[r.status], day = M.poDay(r), from = r.from.slice(5, 7) === r.to.slice(5, 7) ? +r.from.slice(8) : M.short(r.from), items = "";
      if (r.status === "scheduled") items += b('data-payout-action="now"', "Pay out now");
      if (r.status === "requested") items += b('data-payout-action="cancel"', "Cancel request");
      if (r.status === "failed") items += b('data-payout-action="retry"', "Retry payout") + b("data-payout-settings", "Update bank details");
      items += b("data-payout-open", "View payout") + a("mn-02-transactions.html?payout=" + r.id, "View transactions") + b("data-payout-statement", "Download statement");
      return open("po", r, { href: "mn-09-payouts.html?id=" + r.id, tags: r.status === "requested" ? "scheduled" : r.status, month: M.month(day), dest: r.old ? "old-0932" : "dbbl-4417", net: M.fmt(r.net) }) + box(r.id) +
        "<td>" + r.id + '<span class="table__sub">' + M.day(day) + '</span></td><td><div class="cell-person"><span class="avatar avatar--initials avatar--' + (r.old ? "neutral" : "green") + '">' + (r.old ? "BK" : "DB") + "</span><div><span>" + (r.old ? OLD : "Dutch-Bangla Bank") + '</span><span class="table__sub">Account ending ' + (r.old ? "0932" : "4417") + "</span></div></div></td>" +
        "<td>" + from + " – " + M.short(r.to) + '<span class="table__sub">' + r.count + " transactions</span></td><td>" + badge(st, "data-status") + '</td><td><span class="badge">Fees ' + M.fmt(r.fees) + "</span></td><td>" + M.fmt(r.net) + "</td>" + menu(r.id, items) + "</tr>";
    }
  };
  /* ---- Payout schedule: the scheduled payout follows the saved choice (weekly on Fridays by default) ---- */
  M.WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  M.schedule = function () { return M.cfg("schedule", { every: "weekly", day: 5 }); };
  M.scheduleText = function () { var s = M.schedule(); return s.every === "daily" ? "Every business day" : s.every === "monthly" ? "Monthly on the 1st" : "Weekly on " + M.WEEKDAYS[s.day] + "s"; };
  M.poDay = function (r) {
    if (r.status !== "scheduled" && r.status !== "requested" || r.retry) return r.date;
    var s = M.schedule(), d = M.add(r.to, 1);
    if (s.every === "monthly") return M.add(r.to.slice(0, 8) + "01", 0).slice(0, 5) === "2026-" ? iso(new Date(dt(r.to).getFullYear(), dt(r.to).getMonth() + 1, 1)) : r.date;
    while (s.every === "daily" ? dt(d).getDay() % 6 === 0 : dt(d).getDay() !== +s.day) d = M.add(d, 1);
    return d;
  };
})();
