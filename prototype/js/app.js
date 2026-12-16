/* Predicta prototype UI: renders the dashboard, wires up the controls, and runs the animations. */
(function () {
  "use strict";
  var D = window.TS_DATA, M = window.TS_MODEL, U = M.util, BRAND = window.TS_BRAND || { name: "Predicta" };
  var NS = "http://www.w3.org/2000/svg";
  var HORIZONS = [7, 14, 30];
  var STATUS_CLASS = { "Rising": "rising", "At Peak": "peak", "Steady": "steady", "Cooling": "cooling" };
  var TAG_ICON = { Offer: "1", Promote: "2", Plan: "3" };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var today = U.startOfDay(new Date());
  var items = M.build(D, today);
  var state = { trendId: items[0].trend.id, horizon: 14, biz: "pcshop", budget: "low" };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function current() { return items.filter(function (i) { return i.trend.id === state.trendId; })[0]; }
  function bizObj() { return D.businessTypes.filter(function (b) { return b.id === state.biz; })[0]; }
  function budgetObj() { return D.budgets.filter(function (b) { return b.id === state.budget; })[0]; }
  function chgClass(x) { return x > 0.02 ? "up" : x < -0.02 ? "down" : "flat"; }
  function arrow(x) { return x > 0.02 ? "▲" : x < -0.02 ? "▼" : "■"; }
  function restartAnim(el, cls) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); }

  /* ---------- animated numbers ----------
     Tweens every number inside a piece of text ("+228%", "66–74", "1,204") from its old value to the new one. */
  var NUM_RE = /\d[\d,]*(?:\.\d+)?/g;
  function countTo(el, text, from) {
    var target = String(text), oldText = from != null ? String(from) : el.dataset.val || target.replace(NUM_RE, "0");
    el.dataset.val = target;
    if (!introOver) { el.textContent = oldText; afterIntro(function () { countTo(el, target, oldText); }); return; }
    var to = target.match(NUM_RE), was = oldText.match(NUM_RE);
    if (reduceMotion.matches || !to || !was || to.length !== was.length) { el.textContent = target; return; }
    var a = was.map(function (s) { return +s.replace(/,/g, ""); }), b = to.map(function (s) { return +s.replace(/,/g, ""); });
    var start = performance.now(), dur = 750, id = (el._tween = (el._tween || 0) + 1);
    (function frame(now) {
      if (el._tween !== id) return;
      var p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3), k = 0;
      el.textContent = target.replace(NUM_RE, function (s) {
        var v = a[k] + (b[k] - a[k]) * e, dec = (s.split(".")[1] || "").length; k++;
        var out = dec ? v.toFixed(dec) : String(Math.round(v));
        return s.indexOf(",") >= 0 ? Number(out).toLocaleString("en-US") : out;
      });
      if (p < 1) requestAnimationFrame(frame); else el.textContent = target;
    })(start);
  }

  /* ---------- branding (from brand/brand.js) ---------- */
  function logoHTML() {
    return (BRAND.mark ? '<img class="mark" src="' + esc(BRAND.mark) + '" alt="">' : "") +
      (BRAND.wordmark ? '<img class="wordmark" src="' + esc(BRAND.wordmark) + '" alt="' + esc(BRAND.name) + '">'
                      : '<span class="name">' + esc(BRAND.name) + "</span>");
  }
  function applyBrand() {
    var a = $("brand"), co = BRAND.company;
    a.innerHTML = logoHTML();
    a.setAttribute("aria-label", BRAND.name + " prototype home");
    $("foot-brand").innerHTML = logoHTML();
    if (co) {
      $("by").innerHTML = "by <b>" + esc(co.name) + "</b>";
      $("maker-title").textContent = "A product of " + co.name;
      var logo = $("maker-logo");
      if (co.logo) { logo.src = co.logo; logo.alt = co.name; } else logo.remove();
    }
    [["icon", BRAND.icon], ["apple-touch-icon", BRAND.appleIcon || BRAND.icon]].forEach(function (pair) {
      if (!pair[1]) return;
      var l = document.createElement("link"); l.rel = pair[0]; l.href = pair[1]; document.head.appendChild(l);
    });
  }

  /* ---------- logo intro: once per browser session, skipped for reduced motion ---------- */
  var introDone = [], introOver = true;
  function afterIntro(fn) { if (introOver) fn(); else introDone.push(fn); }
  function runIntro() {
    var seen = false;
    try { seen = sessionStorage.getItem("predicta-intro") === "1"; sessionStorage.setItem("predicta-intro", "1"); } catch (e) { /* storage blocked: just show it */ }
    if (seen || reduceMotion.matches || !BRAND.mark) return;
    introOver = false;
    var sp = $("splash"), co = BRAND.company;
    sp.innerHTML = '<div class="splash-in"><div class="splash-logo">' + logoHTML() + "</div>" +
      (co ? '<div class="by-line">by <b>' + esc(co.name) + "</b></div>" : "") + '<div class="bar"><i></i></div></div>';
    sp.hidden = false;
    document.body.classList.add("intro");
    var finish = function () {
      if (introOver) return;
      introOver = true;
      sp.classList.add("out");
      document.body.classList.remove("intro");
      introDone.splice(0).forEach(function (fn) { fn(); });
      setTimeout(function () { sp.hidden = true; sp.innerHTML = ""; }, 700);
    };
    sp.addEventListener("click", finish);
    setTimeout(finish, 1900);
  }

  /* ---------- ticker ---------- */
  function renderTicker() {
    var one = items.map(function (it) {
      var s = it.summary, c = s.now / s.monthAgo - 1;
      return '<button type="button" class="tick" data-id="' + it.trend.id + '">' +
        '<span class="t-st">' + it.status + "</span><b>" + esc(it.trend.name) + "</b>" +
        '<span class="t-' + chgClass(c) + '">' + arrow(c) + " " + U.pct(c) + "</span></button>";
    }).join("");
    // Two copies make the loop seamless; the second copy is for looks only.
    $("ticker").innerHTML = '<div class="ticker-set">' + one + '</div><div class="ticker-set" aria-hidden="true">' + one.replace(/<button /g, '<button tabindex="-1" ') + "</div>";
    Array.prototype.forEach.call($("ticker").querySelectorAll(".tick"), function (b) {
      b.addEventListener("click", function () {
        selectTrend(b.dataset.id, false);
        $("detail").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      });
    });
  }

  /* ---------- scroll reveal, card tilt, ripples ---------- */
  function initReveal() {
    var els = Array.prototype.slice.call(document.querySelectorAll(".q, .maker"));
    els.forEach(function (e) { e.classList.add("scroll-reveal"); });
    if (!("IntersectionObserver" in window) || reduceMotion.matches) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    afterIntro(function () { els.forEach(function (e) { io.observe(e); }); });
  }
  function initTilt() {
    var list = $("trend-list");
    list.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || reduceMotion.matches) return;
      var card = e.target.closest(".trend"); if (!card) return;
      var r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--ry", (px * 8).toFixed(2) + "deg");
      card.style.setProperty("--rx", (-py * 8).toFixed(2) + "deg");
    });
    list.addEventListener("pointerout", function (e) {
      var card = e.target.closest(".trend");
      if (card && !card.contains(e.relatedTarget)) { card.style.removeProperty("--rx"); card.style.removeProperty("--ry"); }
    });
  }
  function initRipples() {
    document.addEventListener("pointerdown", function (e) {
      if (reduceMotion.matches) return;
      var host = e.target.closest(".trend, .seg button, .tick"); if (!host) return;
      var r = host.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2, dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + (e.clientX - r.left - size / 2) + "px;top:" + (e.clientY - r.top - size / 2) + "px";
      host.appendChild(dot);
      setTimeout(function () { dot.remove(); }, 700);
    });
  }

  /* ---------- controls (segmented buttons with a sliding pill) ---------- */
  function moveIndicator(container) {
    var ind = container.querySelector(".seg-ind"), on = container.querySelector('button[aria-pressed="true"]');
    if (!ind || !on) return;
    ind.style.width = on.offsetWidth + "px";
    ind.style.transform = "translateX(" + on.offsetLeft + "px)";
  }
  function segButtons(container, options, selected, onPick) {
    container.innerHTML = '<span class="seg-ind" aria-hidden="true"></span>';
    options.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button"; b.dataset.value = o.value;
      b.innerHTML = esc(o.label) + (o.hint ? "<small>" + esc(o.hint) + "</small>" : "");
      b.setAttribute("aria-pressed", String(o.value === selected));
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-pressed") === "true") return;
        Array.prototype.forEach.call(container.querySelectorAll("button"), function (c) { c.setAttribute("aria-pressed", String(c === b)); });
        moveIndicator(container);
        onPick(o.value);
      });
      container.appendChild(b);
    });
    requestAnimationFrame(function () { moveIndicator(container); });
  }

  function initControls() {
    var sel = $("biz");
    sel.innerHTML = D.businessTypes.map(function (b) { return '<option value="' + b.id + '">' + esc(b.label) + "</option>"; }).join("");
    sel.value = state.biz;
    sel.addEventListener("change", function () { state.biz = sel.value; renderRecs(); });

    segButtons($("budget"), D.budgets.map(function (b) { return { value: b.id, label: b.label, hint: b.hint }; }), state.budget,
      function (v) { state.budget = v; renderRecs(); });

    segButtons($("horizon"), HORIZONS.map(function (h) { return { value: String(h), label: h + " days" }; }), String(state.horizon),
      function (v) { state.horizon = +v; renderForecast("forecast"); renderRecs(); });
  }

  /* ---------- trend list ---------- */
  function sparkPath(values, w, h) {
    // A minimum scale of 30 points keeps flat trends looking flat instead of magnifying small wobbles.
    var mn = Math.min.apply(null, values), mx = Math.max.apply(null, values), r = Math.max(30, mx - mn);
    mn -= (r - (mx - mn)) / 2;
    return "M" + values.map(function (v, i) {
      return (i * w / (values.length - 1)).toFixed(1) + "," + (h - 2 - (v - mn) / r * (h - 4)).toFixed(1);
    }).join("L");
  }

  function renderList() {
    var ul = $("trend-list");
    ul.innerHTML = items.map(function (it, idx) {
      var s = it.summary, t = it.trend;
      var sc = s.now / s.monthAgo - 1, mc = s.mentionsNow / s.mentionsMonthAgo - 1;
      return '<li style="--i:' + idx + '"><button type="button" class="trend" data-id="' + t.id + '" aria-pressed="' + (t.id === state.trendId) + '">' +
        '<span class="trend-top"><span class="cat">' + esc(t.category) + '</span><span class="status ' + STATUS_CLASS[it.status] + '">' + it.status + "</span></span>" +
        '<span class="trend-name">' + esc(t.name) + "</span>" +
        '<span class="trend-desc">' + esc(t.description) + "</span>" +
        '<span class="signals" title="Last 7 days, with the change compared with a month ago">' +
          '<span class="sig"><span class="k">Search interest</span><span class="v"><span class="num" data-n="' + Math.round(s.now) + '">0</span>' +
            '<span class="chg ' + chgClass(sc) + '">' + arrow(sc) + " " + U.pct(sc).replace(/^[+−]/, "") + "</span></span></span>" +
          '<span class="sig"><span class="k">Mentions / day</span><span class="v"><span class="num" data-n="' + Math.round(s.mentionsNow).toLocaleString("en-US") + '">0</span>' +
            '<span class="chg ' + chgClass(mc) + '">' + arrow(mc) + " " + U.pct(mc).replace(/^[+−]/, "") + "</span></span></span>" +
          '<svg class="spark" viewBox="0 0 84 30" aria-hidden="true" style="--i:' + idx + '"><path pathLength="1" d="' + sparkPath(it.sim.search, 84, 30) + '"/></svg>' +
        "</span>" +
      "</button></li>";
    }).join("");
    Array.prototype.forEach.call(ul.querySelectorAll(".trend"), function (btn, idx) {
      btn.addEventListener("click", function () { if (btn.dataset.id !== state.trendId) selectTrend(btn.dataset.id, true); });
      btn.querySelectorAll(".num").forEach(function (n) {
        afterIntro(function () { setTimeout(function () { countTo(n, n.dataset.n, "0"); }, 250 + idx * 80); });
      });
    });
  }

  function selectTrend(id, fromClick) {
    state.trendId = id;
    Array.prototype.forEach.call(document.querySelectorAll(".trend"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === id)); });
    renderDetail(true);
    if (fromClick && window.matchMedia("(max-width: 999px)").matches) {
      $("detail").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      $("detail").focus({ preventScroll: true });
    }
  }

  /* ---------- detail ---------- */
  function statsInto(container, list) {
    // Reuse the tiles if they exist so numbers can count from their old values.
    if (container.children.length !== list.length) {
      container.innerHTML = list.map(function (_, i) {
        return '<div class="stat" style="--i:' + i + '"><span class="k"></span><span class="v"></span><span class="s"></span></div>';
      }).join("");
    } else {
      Array.prototype.forEach.call(container.children, function (c) { restartAnim(c, "bump"); });
    }
    list.forEach(function (st, i) {
      var tile = container.children[i];
      tile.querySelector(".k").textContent = st[0];
      countTo(tile.querySelector(".v"), st[1]);
      tile.querySelector(".s").textContent = st[2] || "";
    });
  }

  function renderDetail(swap) {
    var it = current(), t = it.trend, s = it.summary;
    $("d-cat").textContent = t.category;
    var st = $("d-status"); st.className = "status " + STATUS_CLASS[it.status]; st.textContent = it.status;
    $("d-name").textContent = t.name;
    $("d-desc").textContent = t.description;
    $("d-reason").textContent = it.reason;
    if (swap) restartAnim($("detail"), "swap");

    var change = s.now / s.start - 1, mChange = s.mentionsNow / s.mentionsStart - 1;
    var peakNote = s.peakDaysAgo <= 3 ? "that's this week" : s.peakDaysAgo + " days ago";
    statsInto($("d-stats"), [
      ["Last 7 days", String(Math.round(s.now)), "average interest, index 0–100"],
      ["60-day change", U.pct(change), "from " + Math.round(s.start) + " to " + Math.round(s.now)],
      ["Peak", String(Math.round(s.peak)), U.fmtShort(s.peakDate) + ", " + peakNote],
      ["Mentions / day", Math.round(s.mentionsNow).toLocaleString("en-US"), U.pct(mChange) + " over 60 days"]
    ]);

    var sc = s.now / s.monthAgo - 1, mc = s.mentionsNow / s.mentionsMonthAgo - 1, social = ". ";
    if (mc - sc > 0.04) social = mc > 0 ? ". Over the last month, mentions have grown faster than search, which often hints at more to come. "
                                        : ". Over the last month, mentions have fallen less than search. ";
    else if (sc - mc > 0.04) social = mc < 0 ? ". Over the last month, mentions have fallen faster than search, an early sign that interest is fading. "
                                             : ". Over the last month, mentions have grown more slowly than search. ";
    $("d-history").textContent =
      "Over the past 60 days, search interest in " + U.lowerName(t.name) + " went from about " + Math.round(s.start) + " to " + Math.round(s.now) +
      " (" + U.pct(change) + "), peaking at " + Math.round(s.peak) + " on " + U.fmtShort(s.peakDate) + ". " +
      "Social mentions went from about " + Math.round(s.mentionsStart).toLocaleString("en-US") + " to " + Math.round(s.mentionsNow).toLocaleString("en-US") +
      " a day (" + U.pct(mChange) + ")" + social + t.story;

    renderForecast("all");
    renderRecs();
  }

  function renderForecast(mode) {
    var it = current(), fc = M.forecast(it.sim.search, state.horizon), end = U.addDays(today, state.horizon);
    drawChart(it, fc, mode);
    statsInto($("fc-summary"), [
      ["Forecast start", String(Math.round(fc.level)), "today, on the 21-day trend line"],
      ["In " + state.horizon + " days", String(Math.round(fc.end)), U.pct(fc.change) + " by " + U.fmtShort(end)],
      ["Illustrative range", Math.round(fc.endLo) + "–" + Math.round(fc.endHi), "on " + U.fmtShort(end)]
    ]);
    $("fc-explain").textContent = M.explainForecast(it.trend, fc, today);
  }

  function renderRecs() {
    var it = current(), fc = M.forecast(it.sim.search, state.horizon), biz = bizObj(), b = budgetObj();
    var res = M.recommend({ trend: it.trend, fc: fc, status: it.status, biz: biz, budget: b, today: today,
                            alt: M.bestRising(items, it.trend.id, biz.id, state.horizon) });
    var stanceText = { act: "it's rising and the forecast keeps climbing, so act now", peak: "it's near its high, so move fast but keep stock light",
                       steady: "it's steady, so build it in calmly", cool: "it's cooling, so test cheaply and protect your cash" }[res.stance];
    $("rec-context").innerHTML = "For " + U.aOrAn(biz.label.toLowerCase()).replace(/^(an?) (.*)$/, function (_, art, rest) { return art + " <b>" + esc(rest); }) + "</b> on a <b>" + esc(b.label.toLowerCase()) + " budget (" + esc(b.hint) + ")</b>, " +
      "using the <b>" + state.horizon + "-day forecast</b>: " + esc(stanceText) + ".";
    restartAnim($("rec-context"), "bump");
    $("recs").innerHTML = res.items.map(function (r, i) {
      return '<li class="rec" style="--i:' + i + '"><span class="rec-tag"><i aria-hidden="true">' + TAG_ICON[r.tag] + "</i>" + esc(r.tag) + "</span><h4>" + esc(r.title) + "</h4><p>" + esc(r.what) + "</p>" +
        "<dl><div><dt>When</dt><dd>" + esc(r.when) + "</dd></div><div><dt>Measure</dt><dd>" + esc(r.measure) + "</dd></div></dl></li>";
    }).join("");
  }

  /* ---------- chart ---------- */
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join("L"); }

  var chartCtx = null;
  // mode: "all" draws everything in; "forecast" re-reveals only the projection; "none" redraws instantly (resizes).
  function drawChart(it, fc, mode) {
    var svg = $("chart"), wrap = $("chart-wrap");
    var W = Math.max(280, Math.round(wrap.clientWidth)), H = Math.round(Math.max(230, Math.min(350, W * 0.43)));
    var m = { l: 34, r: 18, t: 32, b: 28 };
    var hist = it.sim.search, n = hist.length, h = fc.values.length, total = n + h;
    var top = Math.max(U.max(hist), U.max(fc.hi));
    var yMax = Math.min(100, Math.ceil((top + 4) / 10) * 10), step = yMax > 60 ? 20 : 10;
    var x = function (i) { return m.l + i * (W - m.l - m.r) / (total - 1); };
    var y = function (v) { return m.t + (H - m.t - m.b) * (1 - v / yMax); };

    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    var desc = svg.querySelector("desc");
    while (svg.lastChild !== desc) svg.removeChild(svg.lastChild);
    desc.textContent = "Line chart of simulated search interest in " + it.trend.name + " over the last 60 days, from " + hist[0] + " to " + hist[n - 1] +
      ", with a dashed " + h + "-day forecast reaching about " + Math.round(fc.end) + " (range " + Math.round(fc.endLo) + " to " + Math.round(fc.endHi) + ").";

    var defs = el("defs", {}, svg);
    var lg = el("linearGradient", { id: "line-grad", x1: "0", x2: "1", y1: "0", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#b48cff" }, lg); el("stop", { offset: "1", "stop-color": "#5a2fd0" }, lg);
    var ag = el("linearGradient", { id: "area-fill", x1: "0", x2: "0", y1: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#8f5cff", "stop-opacity": ".22" }, ag); el("stop", { offset: "1", "stop-color": "#8f5cff", "stop-opacity": "0" }, ag);

    var g = el("g", {}, svg);
    for (var v = 0; v <= yMax; v += step) {
      el("line", { "class": "grid", x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, g);
      el("text", { "class": "axis", x: m.l - 8, y: y(v) + 4, "text-anchor": "end" }, g).textContent = v;
    }
    var ticks = W < 520 ? 4 : 6;
    for (var k = 0; k < ticks; k++) {
      var i = Math.round(k * (total - 1) / (ticks - 1));
      el("text", { "class": "axis", x: x(i), y: H - 8, "text-anchor": k === 0 ? "start" : k === ticks - 1 ? "end" : "middle" }, g)
        .textContent = U.fmtShort(U.addDays(today, i - (n - 1)));
    }

    // History: soft area plus a gradient line.
    var hp = hist.map(function (val, i2) { return [x(i2), y(val)]; });
    el("path", { "class": "area", d: "M" + pts(hp) + "L" + x(n - 1).toFixed(1) + "," + y(0) + "L" + x(0) + "," + y(0) + "Z" }, g);
    el("path", { "class": "hist", pathLength: "1", d: "M" + pts(hp) }, g);

    // Forecast: range band and dashed line, revealed left to right from the start marker.
    var reveal = el("g", { "class": "reveal" }, g);
    var upper = [[x(n - 1), y(hist[n - 1])]], lower = [];
    for (var j = 0; j < h; j++) { upper.push([x(n + j), y(fc.hi[j])]); lower.unshift([x(n + j), y(fc.lo[j])]); }
    el("path", { "class": "band", d: "M" + pts(upper.concat(lower)) + "Z" }, reveal);
    var fp = [[x(n - 1), y(hist[n - 1])]].concat(fc.values.map(function (val, j2) { return [x(n + j2), y(val)]; }));
    el("path", { "class": "fc", d: "M" + pts(fp) }, reveal);

    // Marker where the forecast starts.
    var nx = x(n - 1), marker = el("g", { "class": "marker" }, g);
    el("line", { "class": "now", x1: nx, x2: nx, y1: m.t - 14, y2: H - m.b }, marker);
    var labelRight = nx < W - 150;
    el("text", { "class": "now-label", x: nx + (labelRight ? 6 : -6), y: m.t - 18, "text-anchor": labelRight ? "start" : "end" }, marker)
      .textContent = "Forecast starts · today";
    el("circle", { "class": "dot-start", cx: nx, cy: y(hist[n - 1]), r: 4.5 }, marker);

    // Forecast end point with a pulsing ring.
    var endG = el("g", { "class": "end-group" }, g);
    el("circle", { "class": "ring", cx: x(total - 1), cy: y(fc.end), r: 5 }, endG);
    el("circle", { "class": "dot-end", cx: x(total - 1), cy: y(fc.end), r: 5 }, endG);
    el("text", { "class": "end-label", x: x(total - 1) - 4, y: y(fc.end) - 12, "text-anchor": "end" }, endG).textContent = Math.round(fc.end);

    svg.classList.remove("draw-all", "draw-fc");
    if (mode === "all") { svg.style.setProperty("--end-delay", "1.75s"); void svg.getBoundingClientRect(); svg.classList.add("draw-all"); }
    else if (mode === "forecast") { svg.style.setProperty("--end-delay", ".7s"); void svg.getBoundingClientRect(); svg.classList.add("draw-fc"); }

    // Hover / touch readout.
    var guide = el("line", { "class": "guide", y1: m.t, y2: H - m.b, visibility: "hidden" }, g);
    var hdot = el("circle", { "class": "hover-dot", r: 5.5, visibility: "hidden" }, g);
    chartCtx = { it: it, fc: fc, n: n, total: total, x: x, y: y, m: m, W: W, H: H, guide: guide, hdot: hdot };
  }

  function onPointer(e) {
    if (!chartCtx) return;
    var c = chartCtx, wrap = $("chart-wrap"), rect = wrap.getBoundingClientRect();
    var px = (e.clientX - rect.left) * (c.W / rect.width);
    var i = Math.round((px - c.m.l) / ((c.W - c.m.l - c.m.r) / (c.total - 1)));
    i = Math.max(0, Math.min(c.total - 1, i));
    var isFc = i >= c.n, val = isFc ? c.fc.values[i - c.n] : c.it.sim.search[i];
    var date = U.addDays(today, i - (c.n - 1));
    c.guide.setAttribute("x1", c.x(i)); c.guide.setAttribute("x2", c.x(i)); c.guide.setAttribute("visibility", "visible");
    c.hdot.setAttribute("cx", c.x(i)); c.hdot.setAttribute("cy", c.y(val)); c.hdot.setAttribute("visibility", "visible");
    var tip = $("tip");
    tip.innerHTML = esc(U.fmtDay(date)) + "<br>" + (isFc
      ? "Forecast <b>" + Math.round(val) + "</b> (range " + Math.round(c.fc.lo[i - c.n]) + "–" + Math.round(c.fc.hi[i - c.n]) + ")"
      : (i === c.n - 1 ? "Today " : "Interest ") + "<b>" + val + "</b> · " + c.it.sim.mentions[i].toLocaleString("en-US") + " mentions");
    tip.hidden = false;
    var left = c.x(i) * rect.width / c.W, half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(rect.width - half, left)) + "px";
    tip.style.top = Math.max(0, c.y(val) * rect.height / c.H - tip.offsetHeight - 14) + "px";
  }
  function hideTip() {
    if (!chartCtx) return;
    $("tip").hidden = true;
    chartCtx.guide.setAttribute("visibility", "hidden"); chartCtx.hdot.setAttribute("visibility", "hidden");
  }

  /* ---------- start ---------- */
  applyBrand();
  runIntro();
  initControls();
  renderTicker();
  renderList();
  renderDetail(false);
  initReveal();
  initTilt();
  initRipples();

  var wrap = $("chart-wrap");
  wrap.addEventListener("pointermove", onPointer);
  wrap.addEventListener("pointerdown", onPointer);
  wrap.addEventListener("pointerleave", hideTip);
  var lastW = wrap.clientWidth, raf = 0;
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      if (Math.abs(wrap.clientWidth - lastW) < 2) return;
      lastW = wrap.clientWidth; cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { hideTip(); drawChart(current(), M.forecast(current().sim.search, state.horizon), "none"); });
    }).observe(wrap);
  }
  window.addEventListener("resize", function () { moveIndicator($("budget")); moveIndicator($("horizon")); });

  // Small hook for automated checks in the preview; not used by the page itself.
  window.TS_APP = { state: state, selectTrend: selectTrend };
})();
