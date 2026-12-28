/* ==========================================================================
   store-data.js: the Store records (products, orders, discounts, shipping,
   couriers, reorders). Load it before js/app.js, then js/store.js draws the pages.
   Also used by Home, Search and the Business page preview.

   Sample records are built here; anything the owner changes is saved in this
   browser under "ax-store" and laid over them (js/sync.js mirrors it to the account).
   A real account (AllinaxAccount.real) has no sample records: every list holds only what
   the owner added, TODAY is the real day, and couriers and shipping zones start empty.
     App.store.products() / product(sku) / orders() / order(id) / discounts() / discount(code)
     App.store.shipping() / couriers() / reorders()
     App.store.change(fn)   run fn(db), save, tell the page; returns an undo function
   ========================================================================== */
(function () {
  "use strict";
  var App = (window.App = window.App || {});
  var KEY = "ax-store", ACC = window.AllinaxAccount, REAL = !!(ACC && ACC.real), TODAY = REAL ? ACC.today() : "2026-11-25";   // the sample is set on one day
  var S = (App.store = { TODAY: TODAY, REAL: REAL });
  if (REAL) Object.defineProperty(S, "TODAY", { enumerable: true, get: function () { return (TODAY = ACC.today()); } });   // a page left open past midnight

  /* ---- Saved changes ---------------------------------------------------------- */
  function blank() { return { v: 1, products: {}, added: [], removed: {}, orders: {}, newOrders: [], discounts: {}, newDiscounts: [], removedDiscounts: {}, shipping: null, couriers: {}, customCouriers: [], reorders: [], log: [] }; }
  function read() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) { var b = blank(); Object.keys(b).forEach(function (k) { if (d[k] == null) d[k] = b[k]; }); return d; } } catch (e) { /* storage off */ }
    return blank();
  }
  var db = read(), watchers = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
  function tell() { watchers.forEach(function (fn) { fn(); }); }
  S.saved = true;
  S.onChange = function (fn) { watchers.push(fn); };
  S.change = function (fn) {
    var before = JSON.stringify(db);
    fn(db); S.saved = save(); tell();
    return function () { db = JSON.parse(before); S.saved = save(); tell(); };
  };
  window.addEventListener("storage", function (e) { if (e.key === KEY) { db = read(); tell(); } });

  /* ---- Helpers ------------------------------------------------------------------- */
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function copy(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  S.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  S.usd = function (n) { return (n < 0 ? "−$" : "$") + Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
  S.day = function (iso, year) { var p = iso.slice(0, 10).split("-"), d = new Date(+p[0], p[1] - 1, +p[2]); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + (year ? " " + d.getFullYear() : ""); };
  S.short = function (iso) { return S.day(iso).replace(/^\w+ /, ""); };
  S.addDays = function (iso, n) { var p = iso.slice(0, 10).split("-"), d = new Date(Date.UTC(+p[0], p[1] - 1, +p[2] + n)); return d.toISOString().slice(0, 10); };
  S.now = function () { var d = new Date(); return S.TODAY + "T" + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
  S.initials = function (n) { var w = String(n).trim().split(/\s+/); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); };

  /* ---- Products ------------------------------------------------------------------
     sku, name, pack, category, price, on hand, picture [, status, reserved, full level, reorder at, incoming] */
  var IMG = "assets/img/store/p-";
  var P = [
    ["HG-30", "Hydra glow serum", "30 ml", "Skincare", 38, 124, "hydra-glow", "Active", 6, 120, 10, 0],
    ["VC-30", "Vitamin C brightening serum", "30 ml", "Skincare", 44, 86, "vitamin-c", "Active", 4, 105, 10, 0],
    ["GC-150", "Gentle foaming cleanser", "150 ml", "Skincare", 24, 8, "cleanser", "Active", 2, 44, 10, 0],
    ["SP-50", "SPF 50 daily sunscreen", "50 ml", "Skincare", 29, 212, "spf", "Active", 12, 200, 10, 0],
    ["LC-05", "Lash conditioning serum", "5 ml", "Lashes and brows", 32, 41, "lash-serum", "Active", 3, 64, 10, 0],
    ["GS-02", "Rose quartz gua sha set", "2 pieces", "Tools", 26, 0, "gua-sha", "Active", 0, 40, 5, 0],
    ["BL-01", "Brow lamination kit", "Pro kit", "Lashes and brows", 58, 17, "brow-kit", "Active", 2, 47, 20, 0],
    ["SM-01", "Silk sleep mask", "One size", "Accessories", 22, 24, "silk-mask", "Draft", 0, 40, 10, 0],
    ["GC-50", "Gift card", "Digital", "Gift cards", 50, 0, "gift-card", "Active", 0, 1, 0, 0],
    ["CE-30", "Collagen eye patches", "30 pairs", "Skincare", 27, 31, "eye-patches", "Active", 1, 53, 10, 0],
    ["AH-100", "Argan hair oil", "100 ml", "Hair", 36, 0, "argan-oil", "Active", 0, 60, 10, 40],
    ["FO-30", "Rose Facial Oil", "30 ml", "Skincare", 42, 4, "vitamin-c"],
    ["HA-50", "Hyaluronic day cream", "50 ml", "Skincare", 46, 22, "hydra-glow"],
    ["RN-30", "Retinol night serum", "30 ml", "Skincare", 52, 18, "vitamin-c"],
    ["NZ-30", "Niacinamide balancing serum", "30 ml", "Skincare", 36, 27, "hydra-glow"],
    ["RM-75", "Rose clay mask", "75 ml", "Skincare", 28, 24, "cleanser"],
    ["CB-100", "Cleansing balm", "100 ml", "Skincare", 34, 31, "cleanser"],
    ["ST-150", "Soothing toner", "150 ml", "Skincare", 22, 26, "cleanser"],
    ["SM-10", "Sheet mask set", "10 masks", "Skincare", 22, 38, "eye-patches"],
    ["NC-50", "Overnight repair cream", "50 ml", "Skincare", 49, 19, "hydra-glow"],
    ["EC-15", "Caffeine eye cream", "15 ml", "Skincare", 31, 16, "eye-patches"],
    ["LB-10", "Lip repair balm", "10 ml", "Skincare", 22, 35, "spf"],
    ["MW-200", "Micellar water", "200 ml", "Skincare", 18, 29, "cleanser"],
    ["EX-60", "Enzyme exfoliating powder", "60 g", "Skincare", 30, 14, "cleanser", "Draft"],
    ["AF-200", "After-sun gel", "200 ml", "Skincare", 21, 0, "spf", "Active", 0, 45, 10, 30],
    ["LT-08", "Keratin lash treatment", "8 ml", "Lashes and brows", 41, 17, "lash-serum"],
    ["LG-10", "Clear brow gel", "10 ml", "Lashes and brows", 19, 33, "lash-serum"],
    ["LC-60", "Lash cleanser and brush", "60 ml", "Lashes and brows", 16, 28, "lash-serum"],
    ["BT-04", "Brow tint kit", "4 shades", "Lashes and brows", 38, 12, "brow-kit", "Draft"],
    ["LR-20", "Lash lift rods", "20 pieces", "Lashes and brows", 24, 6, "brow-kit"],
    ["BS-12", "Brow styling soap", "12 g", "Lashes and brows", 14, 36, "brow-kit"],
    ["LE-05", "Lash extension sealant", "5 ml", "Lashes and brows", 27, 0, "lash-serum"],
    ["MS-10", "Tubing mascara", "10 ml", "Lashes and brows", 25, 21, "lash-serum"],
    ["JR-01", "Jade face roller", "1 piece", "Tools", 24, 20, "gua-sha"],
    ["IG-02", "Ice globes", "2 pieces", "Tools", 39, 15, "gua-sha"],
    ["DR-25", "Derma roller", "0.25 mm", "Tools", 35, 13, "gua-sha", "Draft"],
    ["SP-05", "Silicone mask spatulas", "5 pieces", "Tools", 9, 37, "gua-sha"],
    ["FT-01", "Facial cleansing brush", "1 piece", "Tools", 32, 0, "gua-sha", "Active", 0, 40, 10, 25],
    ["TW-02", "Precision tweezers", "2 pieces", "Tools", 17, 23, "brow-kit"],
    ["KS-06", "Konjac sponge set", "6 pieces", "Tools", 15, 25, "eye-patches"],
    ["HB-02", "Spa headband", "2 pack", "Accessories", 16, 30, "silk-mask"],
    ["PC-01", "Silk pillowcase", "Queen", "Accessories", 48, 12, "silk-mask"],
    ["SC-03", "Silk scrunchies", "3 pack", "Accessories", 18, 34, "silk-mask"],
    ["TB-01", "Cosmetic travel bag", "One size", "Accessories", 28, 15, "silk-mask", "Draft"],
    ["HM-200", "Repair hair mask", "200 ml", "Hair", 33, 19, "argan-oil"],
    ["SS-150", "Scalp scrub", "150 ml", "Hair", 29, 9, "argan-oil"],
    ["HS-100", "Heat protect spray", "100 ml", "Hair", 23, 22, "argan-oil"],
    ["RS-50", "Rosemary scalp serum", "50 ml", "Hair", 37, 11, "argan-oil", "Draft"],
    ["BO-100", "Summer shimmer body oil", "100 ml", "Skincare", 31, 0, "argan-oil", "Archived"],
    ["HK-25", "Holiday glow kit 2025", "4 pieces", "Skincare", 84, 0, "hydra-glow", "Archived"],
    ["LP-08", "Lash primer", "8 ml", "Lashes and brows", 18, 0, "lash-serum", "Archived"],
    ["TB-30", "Tinted lip balm", "30 g", "Skincare", 17, 0, "spf", "Archived"]
  ];
  var seedProducts = (REAL ? [] : P).map(function (a, i) {
    return {
      id: a[0], sku: a[0], name: a[1], pack: a[2], category: a[3], price: a[4], onhand: a[5], img: IMG + a[6] + ".jpg", status: a[7] || "Active",
      reserved: a[8] != null ? a[8] : a[5] > 12 ? i % 4 : 0, max: a[9] || Math.max(20, Math.ceil(a[5] * 1.5 / 5) * 5), reorder: a[10] != null ? a[10] : 10, incoming: a[11] || 0,
      digital: a[0] === "GC-50", location: i % 5 === 3 ? "Warehouse" : "Studio 2 · Austin", cost: Math.round(a[4] * 0.38 * 2) / 2,
      quietLow: a[0] === "BL-01"                                    // ST-01 shows this one as plain "units"; ST-05 as low
    };
  });
  function merged(p) { return db.products[p.id] ? copy(p, db.products[p.id]) : p; }
  S.seedProducts = function () { return seedProducts; };
  S.products = function () { return db.added.concat(seedProducts).filter(function (p) { return !db.removed[p.id]; }).map(merged); };
  S.product = function (id) { id = String(id || "").toUpperCase(); return S.products().filter(function (p) { return p.id.toUpperCase() === id || p.sku.toUpperCase() === id; })[0] || null; };
  S.stockOf = function (p) {
    if (p.digital || p.track === false) return ["In stock", "success", "instock"];
    if (p.onhand <= 0) return p.incoming ? ["On order · " + p.incoming, "info", "onorder"] : ["Out of stock", "danger", "out"];
    return p.onhand <= p.reorder ? ["Low stock", "warning", "low"] : ["In stock", "success", "instock"];
  };
  /* inside S.change: patch a product, or move its stock (kept in the stock history) */
  S.patch = function (d, id, o) { d.products[id] = copy(d.products[id] || {}, o); };
  S.move = function (d, id, units, reason, extra) {
    var p = S.product(id); if (!p || p.digital) return;
    var next = Math.max(0, p.onhand + units);
    S.patch(d, p.id, copy({ onhand: next, quietLow: false, max: Math.max(p.max, next) }, extra));
    if (units) { d.log.unshift({ id: p.id, at: new Date().toISOString(), by: units, to: next, why: reason }); d.log = d.log.slice(0, 300); }
  };
  S.log = function (id) { return db.log.filter(function (l) { return l.id === id; }); };

  /* ---- Orders --------------------------------------------------------------------- */
  function item(sku, qty, price, name, pack) { var p = seedProducts.filter(function (x) { return x.sku === sku; })[0] || {}; return { sku: sku, qty: qty || 1, price: price != null ? price : p.price, name: name || p.name, pack: pack || p.pack, img: p.img }; }
  var FIRST = [
    [1042, "Daniel Okafor", "yellow", "2026-11-25T10:42", "Online store", [item("HG-30"), item("VC-30")], "Paid", "Not shipped", { phone: "+1 512 555 0184", card: "Visa ending 4417", addr: ["214 Willow Street, Apt 3B", "Austin, TX 78701"], note: "Customer asked for a gift note. Include a handwritten card." }],
    [1041, "Lena Fischer", "lilac", "2026-11-25T09:15", "Online store", [item("GS-02")], "Paid", "Shipped"],
    [1040, "Sofia Marino", "green", "2026-11-24T18:30", "Online store", [item("SP-50"), item("VC-30"), item("HG-50", 1, 54, "Hydra glow serum", "50 ml")], "Paid", "Delivered"],
    [1039, "Aisha Rahman", "orange", "2026-11-24T16:02", "Booking checkout", [item("BL-01")], "Unpaid", "Not shipped"],
    [1038, "Emma Rossi", "lilac", "2026-11-24T12:48", "Online store", [item("LC-05"), item("LT-08")], "Paid", "Shipped"],
    [1037, "Priya Nair", "neutral", "2026-11-23T20:11", "Local pickup", [item("VC-30")], "Paid", "Delivered", { label: "Vitamin C serum" }],
    [1036, "Noah Patel", "yellow", "2026-11-23T14:25", "Online store", [item("GC-150")], "Refunded", "Returned", { ship: 5, taxRate: 0, refunded: 29 }],
    [1035, "Marcus Webb", "green", "2026-11-23T11:07", "Online store", [item("HG-30"), item("VC-30"), item("BL-01"), item("LB-10")], "Paid", "Delivered"],
    [1034, "Grace Liu", "orange", "2026-11-22T19:40", "Booking checkout", [item("GC-50")], "Paid", "Delivered", { label: "Gift card · $50", taxRate: 0 }]
  ];
  var NAMES = "Hannah Weber,Mateo Silva,Chloe Martin,Ivy Thompson,Omar Haddad,Ruby Clarke,Jonas Lindberg,Mei Tanaka,Carla Mendes,Theo Bennett,Zara Hussain,Olivia Grant,Lucas Moreau,Amara Eze,Freya Olsen,Diego Ramos,Nina Kowalski,Ethan Brooks,Leila Farah,Samuel Ortiz,Bianca Conti,Kofi Mensah,Alice Novak,Ravi Menon,Julia Sommer,Henry Walsh,Yara Costa,Tom Fletcher,Maya Singh,Clara Jensen,Victor Hugo Lima,Elena Petrova,Isaac Cole,Paula Duarte,Anika Shah,Felix Braun,Naomi Adler,Liam Doyle,Rosa Delgado,Imani Carter".split(",");
  var STREETS = ["Cedar Lane", "Barton Avenue", "Lamar Street", "Pecan Court", "Riverside Drive", "Oak Hollow", "Congress Avenue", "Juniper Way", "Maple Ridge", "Rosewood Street"];
  var CITIES = ["Austin, TX 78704", "Austin, TX 78702", "Round Rock, TX 78664", "San Marcos, TX 78666", "Austin, TX 78745", "Georgetown, TX 78626", "Dallas, TX 75201", "Houston, TX 77002", "San Antonio, TX 78205", "Austin, TX 78757"];
  var CARDS = ["Visa ending 4417", "Mastercard ending 2210", "Visa ending 9034", "Amex ending 1007", "Visa ending 5561", "Apple Pay"];
  var COLORS = ["yellow", "lilac", "green", "orange", "neutral"];
  function mail(n) { return n.toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/ +/g, ".") + "@mail.com"; }
  function build(id, name, color, at, channel, items, pay, ful, more) {
    var n = id * 7, o = { id: String(id), name: name, color: color, email: mail(name), at: at, channel: channel, items: items, pay: pay, ful: ful, ship: 0, taxRate: 0.085, refunded: 0, note: "",
      phone: "+1 512 555 01" + ("0" + (n % 90 + 10)).slice(-2), card: CARDS[id % CARDS.length], addr: [(100 + n % 860) + " " + STREETS[id % 10], CITIES[(id * 3) % 10]], packed: ful !== "Not shipped" };
    if (ful === "Shipped" || ful === "Returned" || ful === "Delivered" && channel !== "Local pickup") { o.courier = id % 3 ? "USPS" : "UPS"; o.tracking = o.courier === "USPS" ? "9400 1118 9956 " + (1000 + n % 9000) + " " + (1000 + (n * 13) % 9000) : "1Z 999 AA1 01 " + (1000 + n % 9000) + " " + (1000 + (n * 13) % 9000); }
    return copy(o, more);
  }
  var seedOrders = (REAL ? [] : FIRST).map(function (a) { return build.apply(null, a); });
  if (!REAL) (function () {                                         // #1033 to #917: 126 in all, as the chips say
    var OPEN = { 1033: 1, 1031: 1, 1030: 1, 1028: 1, 1026: 1 }, SENT = { 1032: 1, 1029: 1, 1027: 1, 1025: 1, 1024: 1, 1022: 1, 1021: 1 }, READY = { 1023: 1, 1019: 1, 1016: 1, 1012: 1, 1010: 1 };
    var seed = 20261125; function rnd(n) { seed = (seed * 48271) % 2147483647; return seed % n; }
    var pool = seedProducts.filter(function (p) { return p.status === "Active" && !p.digital; });
    for (var id = 1033, k = 0, last = 0, nth = 0; id >= 917; id--, k++) {
      var day = Math.max(1, 22 - Math.floor(k * 22 / 117)), mins, items = [], used = {}, count = [1, 1, 2, 1, 3, 2][rnd(6)];
      nth = day === last ? nth + 1 : 0; last = day; mins = 1150 - nth * 131 - (k * 17) % 60;   // newest first within the day
      while (items.length < count) { var p = pool[rnd(pool.length)]; if (used[p.sku]) continue; used[p.sku] = 1; items.push(item(p.sku, rnd(7) === 0 ? 2 : 1)); }
      var name = id === 1003 || id === 968 ? "Daniel Okafor" : NAMES[(k * 17 + 3) % NAMES.length];
      var ful = OPEN[id] ? "Not shipped" : SENT[id] ? "Shipped" : READY[id] ? "Ready for pickup" : "Delivered";
      seedOrders.push(build(id, name, name === "Daniel Okafor" ? "yellow" : COLORS[k % 5], "2026-11-" + ("0" + day).slice(-2) + "T" + ("0" + Math.floor(mins / 60)).slice(-2) + ":" + ("0" + mins % 60).slice(-2),
        READY[id] ? "Local pickup" : ["Online store", "Online store", "Booking checkout", "Online store", "Local pickup"][ful === "Delivered" ? rnd(5) : rnd(4)], items, id === 1028 ? "Unpaid" : "Paid", ful));
    }
    seedOrders.sort(function (a, b) { return b.id - a.id; });
  })();
  S.orders = function () { return db.newOrders.concat(seedOrders).map(function (o) { return db.orders[o.id] ? copy(o, db.orders[o.id]) : o; }); };
  S.order = function (id) { id = String(id || "").replace(/\D/g, ""); return S.orders().filter(function (o) { return o.id === id; })[0] || null; };
  S.orderChanged = function (id) { return !!db.orders[id]; };
  S.patchOrder = function (d, id, o) { d.orders[id] = copy(d.orders[id] || {}, o); };
  S.nextOrderId = function () { return String(S.orders().reduce(function (m, o) { return Math.max(m, +o.id || 0); }, REAL ? 1000 : 0) + 1); };
  S.subtotal = function (o) { return o.items.reduce(function (n, i) { return n + i.qty * i.price; }, 0); };
  S.units = function (o) { return o.items.reduce(function (n, i) { return n + i.qty; }, 0); };
  S.tax = function (o) {                                              // items marked notax are left out; taxIncl: the prices already hold it
    var sum = o.items.reduce(function (n, i) { return n + (i.notax ? 0 : i.qty * i.price); }, 0), rate = o.taxRate || 0;
    return Math.round((o.taxIncl ? sum - sum / (1 + rate) : sum * rate) * 100) / 100;
  };
  S.total = function (o) { return S.subtotal(o) + o.ship + (o.taxIncl ? 0 : S.tax(o)); };
  /* What came in and stayed: nothing until paid, less refunds */
  S.received = function (o) { return o.pay === "Unpaid" ? 0 : Math.max(0, Math.round((S.total(o) - (o.refunded || 0)) * 100) / 100); };
  /* The owner's tax, from Settings: { rate: 0.085, name, incl } */
  S.taxRule = function () {
    if (!REAL) return { rate: 0.085, name: "Tax", incl: false };
    var f = {}; try { f = (JSON.parse(localStorage.getItem("ax-settings")) || {}).fields || {}; } catch (e) { /* storage off */ }
    var n = parseFloat(f["tax-rate"]); return { rate: f["charge-tax"] === false || !(n > 0) ? 0 : n / 100, name: f["tax-name"] || "Tax", incl: f["tax-inclusive"] === true };
  };
  S.toShip = function () { return S.orders().filter(function (o) { return o.ful === "Not shipped"; }); };

  /* ---- Discounts --------------------------------------------------------------------
     code, name, type, value, used, max, start, end, status */
  var seedDiscounts = (REAL ? [] : [
    ["WELCOME10", "Welcome offer", "Percentage off", "10", 142, 500, "2026-01-05", "", "Active", { customers: "First-time customers", applies: "All products", min: "" }],
    ["SUMMER20", "Summer glow sale", "Percentage off", "20", 86, 200, "2026-06-01", "2026-11-30", "Active", { applies: "Collection · Summer glow", min: "$40.00" }],
    ["FREESHIP", "Free shipping over $75", "Free shipping", "75", 64, 0, "2026-02-01", "", "Active", { applies: "All products", min: "$75.00" }],
    ["BOGO-LASH", "Lash serum bundle", "Buy X get Y", "Buy 2 get 1", 21, 50, "2026-11-15", "2026-12-15", "Active", { applies: "All products", min: "" }],
    ["GIFT15", "Gift card bonus", "Fixed amount off", "15", 18, 20, "2026-10-01", "", "Active", { applies: "All products", min: "$50.00" }],
    ["BLACKFRI30", "Black Friday", "Percentage off", "30", 0, 300, "2026-11-27", "2026-11-30", "Scheduled", { applies: "All products", min: "" }],
    ["NEWYEAR25", "New year reset", "Percentage off", "25", 0, 0, "2027-01-01", "2027-01-07", "Scheduled", { applies: "All products", min: "" }],
    ["AUTUMN15", "Autumn offer", "Percentage off", "15", 198, 200, "2026-09-01", "2026-10-31", "Expired", { applies: "All products", min: "" }],
    ["REFER10", "Referral reward", "Fixed amount off", "10", 57, 0, "2026-03-01", "", "Active", { customers: "Returning customers", applies: "All products", min: "" }],
    ["PUMPKIN10", "Halloween weekend", "Percentage off", "10", 39, 0, "2026-10-30", "2026-11-01", "Expired", { applies: "All products", min: "" }],
    ["SINGLES11", "Singles day treat", "Fixed amount off", "11", 47, 0, "2026-11-10", "2026-11-11", "Expired", { applies: "Collection · Bestsellers", min: "$60.00" }],
    ["VETERANS20", "Veterans Day thank you", "Percentage off", "20", 26, 0, "2026-11-11", "2026-11-12", "Expired", { applies: "All products", min: "" }]
  ]).map(function (a) { return copy({ code: a[0], name: a[1], type: a[2], value: a[3], used: a[4], max: a[5], start: a[6], end: a[7], status: a[8], customers: "Everyone", once: true, combine: false, startTime: "9:00 am", endTime: "11:59 pm" }, a[9]); });
  function dated(d) {                                                // real dates pass: a scheduled code starts, an ended one expires
    if (!REAL) return d; var t = S.TODAY, to = d.status === "Scheduled" && d.start <= t ? "Active" : d.status;
    if (to === "Active" && d.end && d.end < t) to = "Expired"; return to === d.status ? d : copy(d, { status: to });
  }
  S.discounts = function () {
    return db.newDiscounts.concat(seedDiscounts).filter(function (d) { return !db.removedDiscounts[d.code]; }).map(function (d) { return dated(db.discounts[d.code] ? copy(d, db.discounts[d.code]) : d); });
  };
  S.discount = function (code) { code = String(code || "").toUpperCase(); return S.discounts().filter(function (d) { return d.code.toUpperCase() === code; })[0] || null; };
  S.nearLimit = function (d) { return d.status === "Active" && d.max > 0 && d.used / d.max >= 0.85; };
  S.typeName = function (t) { return { "Percentage off": "Percentage", "Fixed amount off": "Fixed amount" }[t] || t; };
  S.valueText = function (d) {
    var n = parseFloat(String(d.value).replace(/[^0-9.]/g, ""));
    return d.type === "Percentage off" ? n + "% off" : d.type === "Fixed amount off" ? "$" + (n % 1 ? n.toFixed(2) : n) + " off" : d.type === "Free shipping" ? (n ? "Orders $" + n + "+" : "Any order") : d.value || "Buy 2 get 1";
  };
  S.datesText = function (d) {
    if (d.status === "Draft" && !d.end) return "From " + S.short(d.start);
    if (!d.end) return d.start > S.TODAY ? "From " + S.short(d.start) : "Ongoing";
    var a = S.short(d.start), b = S.short(d.end); return a.split(" ")[1] === b.split(" ")[1] ? a.split(" ")[0] + " – " + b : a + " – " + b;
  };

  /* ---- Shipping ------------------------------------------------------------------------ */
  S.shippingSeed = function () {
    if (REAL) return { zones: [], free: false, freeOver: 0, pickup: false, delivery: false, ready: "2 hours", location: "", handling: "1 business day", cutoff: "2:00 pm local time", box: "Small box · 12 × 8 × 8 cm", weight: "0 kg" };
    return {
      zones: [
        { name: "United States", countries: "All 50 states", rates: [{ name: "Standard", time: "3–5 business days", price: 5, when: "Any order" }, { name: "Express", time: "1–2 business days", price: 12, when: "Any order" }] },
        { name: "Canada", countries: "All provinces", rates: [{ name: "Standard", time: "5–8 business days", price: 12, when: "Any order" }, { name: "Express", time: "2–3 business days", price: 24, when: "Any order" }] },
        { name: "Rest of world", countries: "42 countries", rates: [] }
      ],
      free: true, freeOver: 75, pickup: true, delivery: false, ready: "2 hours", location: "Studio 2 · Austin", handling: "1 business day", cutoff: "2:00 pm local time", box: "Small box · 12 × 8 × 8 cm", weight: "0.08 kg"
    };
  };
  S.shipping = function () { return db.shipping ? JSON.parse(JSON.stringify(db.shipping)) : S.shippingSeed(); };

  /* ---- Couriers -------------------------------------------------------------------------
     state: on (works now), waiting (details saved, courier sign-in still to come), off */
  var seedCouriers = [
    { id: "courier-u-4", name: "USPS", state: "on", services: ["Ground Advantage", "Priority Mail", "Priority Mail Express"], service: "Ground Advantage", main: true },
    { id: "courier-u-3", name: "UPS", state: "off", services: ["Ground", "2nd Day Air", "Next Day Air"] },
    { id: "courier-f-5", name: "FedEx", state: "off", services: ["Home Delivery", "Ground", "Express Saver"] },
    { id: "courier-de-11", name: "DHL Express", state: "off", services: ["Worldwide", "Economy Select"] },
    { id: "courier-cp-11", name: "Canada Post", state: "off", services: ["Regular Parcel", "Expedited Parcel", "Xpresspost"] },
    { id: "courier-lc-13", name: "Local courier", state: "off", manual: true, services: ["Local delivery"] },
    { id: "courier-oc-13", name: "Other courier", state: "off", manual: true, services: ["Standard"] }
  ];
  if (REAL) seedCouriers = seedCouriers.map(function (c) { return copy(c, { state: "off", main: false }); });   // none is connected until the owner sets one up
  S.couriers = function () { return seedCouriers.concat(db.customCouriers).map(function (c) { return db.couriers[c.id] ? copy(c, db.couriers[c.id]) : c; }); };
  S.courier = function (id) { return S.couriers().filter(function (c) { return c.id === id; })[0] || null; };

  /* ---- Reorders ---------------------------------------------------------------------------- */
  S.reorders = function () { return db.reorders; };
  S.reorderQty = function (p) { return Math.max(1, p.max - p.onhand - (p.incoming || 0)); };
})();
