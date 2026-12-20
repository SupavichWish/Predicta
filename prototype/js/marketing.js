/* Predicta prototype, Marketing page.
   Compares social media engagement (views and link clicks per 100 accounts reached), product page visits
   (Google Analytics) and marketplace orders against the campaign objective, then recommends campaign formats,
   distribution channels and how to split the budget. All figures come from js/biz-data.js (simulated). */
(function () {
  "use strict";
  var S = window.TS_SHELL, MK = window.TS_BIZ.marketing, esc = S.esc, baht = S.baht;
  var $ = function (id) { return document.getElementById(id); };
  var state = { objective: "interest", budget: "s" };
  function sum(list, key) { return list.reduce(function (a, x) { return a + x[key]; }, 0); }
  function fmt(n, dec) { return Number(n).toLocaleString("en-US", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }); }

  /* ---------- totals ---------- */
  var ch = MK.channels, pr = MK.products;
  var T = {
    reach: sum(ch, "reach"), views: sum(ch, "views"), clicks: sum(ch, "clicks"), spend: sum(ch, "spend"),
    visits: sum(pr, "visits"), carts: sum(pr, "carts"), orders: sum(pr, "orders"), preorders: sum(pr, "preorders"),
    socialVisits: MK.visitSources.filter(function (s) { return s.name === "Social media"; })[0].visits
  };
  T.viewsPer100 = T.views / T.reach * 100;
  T.clicksPer100 = T.clicks / T.reach * 100;
  T.conversion = T.orders / T.visits * 100;
  T.cartRate = T.carts / T.visits * 100;
  ch.forEach(function (c) {
    c.viewsPer100 = c.views / c.reach * 100;
    c.clicksPer100 = c.clicks / c.reach * 100;
    c.ordersPer1k = c.orders / c.spend * 1000;
  });

  function objective() { return MK.objectives.filter(function (o) { return o.id === state.objective; })[0]; }
  function budget() { return MK.budgets.filter(function (b) { return b.id === state.budget; })[0]; }
  function status(ratio) { return ratio >= 1 ? ["On track", "ok"] : ratio >= 0.85 ? ["Close", "warn"] : ["Behind", "bad"]; }

  /* ---------- scorecard ---------- */
  function renderScore() {
    var o = objective(), worst = 1;
    $("obj-goal").textContent = "Objective: " + o.goal + ".";
    $("kpis").innerHTML = o.kpis.map(function (k, i) {
      var v = T[k.metric], ratio = v / k.target, st = status(ratio);
      worst = Math.min(worst, ratio);
      return '<div class="kpi kpi-' + st[1] + '" style="--i:' + i + '">' +
        '<div class="kpi-top"><span class="k">' + esc(k.name) + '</span><span class="chip chip-' + st[1] + '">' + st[0] + "</span></div>" +
        '<b class="kpi-v" data-count="' + fmt(v, k.dec) + k.unit + '">' + fmt(v, k.dec) + k.unit + "</b>" +
        '<div class="meter" aria-hidden="true"><i style="--w:' + Math.min(100, ratio * 100).toFixed(1) + '%"></i><span class="target" title="Target"></span></div>' +
        '<span class="muted small">Target ' + fmt(k.target, k.dec) + k.unit + " · " + Math.round(ratio * 100) + "% of target</span></div>";
    }).join("");
    var v = status(worst), msg = { ok: "On track for this objective", warn: "Nearly there", bad: "Behind on this objective" }[v[1]];
    var vd = $("verdict"); vd.className = "verdict v-" + v[1]; vd.textContent = msg;
    S.initCounters($("kpis"));
  }

  /* ---------- funnel ---------- */
  function renderFunnel() {
    var steps = [
      ["Accounts reached", T.reach, "Social media"], ["Video views", T.views, "Social media"],
      ["Product link clicks", T.clicks, "Social media"], ["Product page visits", T.visits, "Google Analytics"],
      ["Added to cart", T.carts, "Marketplace"], ["Orders", T.orders, "Marketplace"]
    ];
    // Log scale so the small late steps are still visible next to reach
    var max = Math.log10(steps[0][1]);
    $("funnel").innerHTML = steps.map(function (s, i) {
      var w = Math.max(8, Math.log10(s[1]) / max * 100), prev = steps[i - 1];
      var rate = prev ? (s[1] / prev[1] * 100) : null;
      return '<li style="--i:' + i + '"><div class="f-label"><b>' + esc(s[0]) + '</b><span class="src-tag">' + esc(s[2]) + "</span></div>" +
        '<div class="f-bar"><i style="--w:' + w.toFixed(1) + '%"></i><span data-count="' + fmt(s[1]) + '">' + fmt(s[1]) + "</span></div>" +
        '<span class="f-rate muted small">' + (rate == null ? "" : rate > 100 ? "includes search and marketplace visits" : fmt(rate, 1) + "% of previous step") + "</span></li>";
    }).join("");
    S.initCounters($("funnel"));
  }

  /* ---------- social table: highlight the best channel for the objective ---------- */
  var SCORE = { awareness: "viewsPer100", interest: "clicksPer100", sales: "ordersPer1k" };
  var SCORE_NAME = { awareness: "views per 100 reached", interest: "link clicks per 100 reached", sales: "orders per ฿1,000 spent" };
  function ranked() {
    var key = SCORE[state.objective];
    return ch.slice().sort(function (a, b) { return b[key] - a[key]; });
  }
  function renderSocial() {
    var best = ranked()[0].id, maxV = Math.max.apply(null, ch.map(function (c) { return c.viewsPer100; })), maxC = Math.max.apply(null, ch.map(function (c) { return c.clicksPer100; }));
    $("social-body").innerHTML = ch.map(function (c, i) {
      return '<tr class="' + (c.id === best ? "best" : "") + '" style="--i:' + i + '">' +
        '<td data-label="Channel"><b>' + esc(c.name) + "</b>" + (c.id === best ? '<span class="chip chip-ok">Best for ' + esc(objective().label.toLowerCase()) + "</span>" : "") + "</td>" +
        '<td data-label="Reached">' + fmt(c.reach) + "</td>" +
        '<td data-label="Views / 100"><span class="cell-bar"><i style="--w:' + (c.viewsPer100 / maxV * 100).toFixed(0) + '%"></i></span>' + fmt(c.viewsPer100, 1) + "</td>" +
        '<td data-label="Clicks / 100"><span class="cell-bar alt"><i style="--w:' + (c.clicksPer100 / maxC * 100).toFixed(0) + '%"></i></span>' + fmt(c.clicksPer100, 2) + "</td>" +
        '<td data-label="Spend">' + baht(c.spend) + "</td></tr>";
    }).join("") +
      '<tr class="total"><td data-label="Channel"><b>All channels</b></td><td data-label="Reached">' + fmt(T.reach) + '</td><td data-label="Views / 100">' + fmt(T.viewsPer100, 1) +
      '</td><td data-label="Clicks / 100">' + fmt(T.clicksPer100, 2) + '</td><td data-label="Spend">' + baht(T.spend) + "</td></tr>";
  }

  function renderProducts() {
    var maxVis = Math.max.apply(null, pr.map(function (p) { return p.visits; }));
    $("product-body").innerHTML = pr.map(function (p, i) {
      var conv = p.orders / p.visits * 100;
      return '<tr style="--i:' + i + '"><td data-label="Product"><b>' + esc(p.name) + "</b>" + (p.preorders ? '<span class="muted small sub-line">' + p.preorders + " pre-orders</span>" : "") + "</td>" +
        '<td data-label="Page visits"><span class="cell-bar"><i style="--w:' + (p.visits / maxVis * 100).toFixed(0) + '%"></i></span>' + fmt(p.visits) + "</td>" +
        '<td data-label="Add to cart">' + fmt(p.carts) + "</td>" +
        '<td data-label="Orders">' + fmt(p.orders) + "</td>" +
        '<td data-label="Visit → order"><span class="chip chip-' + (conv >= 3 ? "ok" : conv >= 2 ? "warn" : "bad") + '">' + fmt(conv, 1) + "%</span></td></tr>";
    }).join("");
    var total = sum(MK.visitSources, "visits"), colors = ["var(--purple)", "var(--purple-400)", "#0b7a52", "#b45309"];
    $("visit-stack").innerHTML = MK.visitSources.map(function (s, i) {
      return '<i style="--w:' + (s.visits / total * 100).toFixed(1) + "%;background:" + colors[i] + '" title="' + esc(s.name) + '"></i>';
    }).join("");
    $("visit-legend").innerHTML = MK.visitSources.map(function (s, i) {
      return '<span><i style="background:' + colors[i] + '"></i>' + esc(s.name) + " <b>" + fmt(s.visits) + "</b> (" + Math.round(s.visits / total * 100) + "%)</span>";
    }).join("");
  }

  /* ---------- recommendations ---------- */
  function formats() {
    var top = ranked()[0];
    if (state.objective === "awareness") return [
      ["Short-form video teaser", "15–30 s first look at the new cards. Short video gets the most views per 100 reached (" + fmt(top.viewsPer100, 1) + " on " + top.name + ")."],
      ["Creator benchmark collab", "A local PC builder runs game benchmarks. Borrowed trust widens reach beyond current followers."],
      ["Countdown posts", "Three posts in the week before stock lands to keep the launch in feeds."]
    ];
    if (state.objective === "interest") return [
      ["Short-form video + pre-order list", "Video with a product link that opens a pre-order form. Link clicks are at " + fmt(T.clicksPer100, 2) + " per 100 reached against a 2.5 target."],
      ["Spec comparison carousel", "Old card vs new card side by side; the graphics card page already has the most visits (" + fmt(pr[0].visits) + ")."],
      ["Retarget page visitors", "Remind people who viewed the product page but didn't sign up."]
    ];
    return [
      ["Marketplace flash voucher", "A 48-hour voucher on the marketplace store. Visit-to-order is " + fmt(T.conversion, 1) + "% against a 3% target."],
      ["Retargeting video", "Short ad to people who added to cart but didn't buy (" + fmt(T.carts - T.orders) + " this week)."],
      ["Bundle offer", "Pair graphics cards with SSDs, which convert best (" + fmt(pr[2].orders / pr[2].visits * 100, 1) + "%)."]
    ];
  }

  function allocation() {
    var b = budget().amount, key = SCORE[state.objective], top = ranked().slice(0, 3), parts = [];
    var pool = b;
    if (state.objective === "sales") { parts.push({ name: "Marketplace vouchers", share: 0.3 }); pool = b * 0.7; }
    if (state.objective === "interest") { parts.push({ name: "Pre-order page and retargeting", share: 0.15 }); pool = b * 0.85; }
    var w = top.map(function (c) { return Math.pow(c[key], 2); }), wsum = w.reduce(function (a, x) { return a + x; }, 0);
    top.forEach(function (c, i) { parts.push({ name: c.name, share: (w[i] / wsum) * (pool / b), channel: c }); });
    // Round to ฿100, give the remainder to the biggest share
    parts.forEach(function (p) { p.amount = Math.round(p.share * b / 100) * 100; });
    var diff = b - parts.reduce(function (a, p) { return a + p.amount; }, 0), big = parts.slice().sort(function (x, y) { return y.amount - x.amount; })[0];
    big.amount += diff;
    return parts.sort(function (x, y) { return y.amount - x.amount; });
  }

  function renderRecs() {
    var o = objective(), b = budget(), F = MK.featured;
    $("rec-sub").textContent = "For the " + o.label.toLowerCase() + " objective with a " + baht(b.amount) + " budget, ranked by " + SCORE_NAME[state.objective] + ".";
    $("camp-eyebrow").textContent = F.eyebrow;
    $("camp-title").textContent = F.title;
    $("camp-desc").textContent = F.desc;
    S.countTo($("camp-budget"), baht(F.budget), "฿0");
    S.countTo($("camp-days"), F.days + " days", "0 days");

    $("formats").innerHTML = formats().map(function (f, i) {
      return '<li style="--i:' + i + '"><b>' + esc(f[0]) + "</b><span class=\"muted small\">" + esc(f[1]) + "</span></li>";
    }).join("");

    var key = SCORE[state.objective], r = ranked();
    $("channels").innerHTML = r.map(function (c, i) {
      var val = state.objective === "sales" ? fmt(c[key], 1) + " orders / ฿1,000" : fmt(c[key], state.objective === "interest" ? 2 : 1) + (state.objective === "interest" ? " clicks" : " views") + " / 100 reached";
      return '<li class="' + (i < 3 ? "use" : "skip") + '" style="--i:' + i + '"><span class="rank">' + (i + 1) + "</span><div><b>" + esc(c.name) + '</b><span class="muted small">' + val + "</span></div>" +
        '<span class="chip chip-' + (i < 3 ? "ok" : "muted") + '">' + (i < 3 ? "Use" : "Pause") + "</span></li>";
    }).join("");

    var parts = allocation(), colors = ["var(--purple)", "var(--purple-400)", "#0b7a52", "#b45309"];
    $("alloc-total").textContent = "of " + baht(b.amount);
    $("alloc-stack").innerHTML = parts.map(function (p, i) {
      return '<i style="--w:' + (p.amount / b.amount * 100).toFixed(1) + "%;background:" + colors[i] + '"><span>' + Math.round(p.amount / b.amount * 100) + "%</span></i>";
    }).join("");
    $("alloc-list").innerHTML = parts.map(function (p, i) {
      return '<li style="--i:' + i + '"><i style="background:' + colors[i] + '"></i><span>' + esc(p.name) + '</span><b data-count="' + baht(p.amount) + '">' + baht(p.amount) + "</b></li>";
    }).join("");
    S.restartAnim($("alloc-stack"), "grow");
    S.initCounters($("alloc-list"));
  }

  function renderAll() { renderScore(); renderSocial(); renderRecs(); }

  S.segButtons($("objective"), MK.objectives.map(function (o) { return { value: o.id, label: o.label }; }), state.objective,
    function (v) { state.objective = v; renderAll(); });
  S.segButtons($("mbudget"), MK.budgets.map(function (b) { return { value: b.id, label: baht(b.amount), hint: b.label }; }), state.budget,
    function (v) { state.budget = v; renderRecs(); });

  renderFunnel();
  renderProducts();
  renderAll();

  window.TS_MARKETING = { state: state, totals: T, allocation: allocation };
})();
