/* Predicta prototype: shared page shell for every signed-in page.
   Logos (from brand/brand.js), the once-a-session logo intro, the section tabs, scroll reveal, click ripples,
   counting numbers and segmented buttons. Load it at the end of <body>, before the page's own script. */
(function () {
  "use strict";
  var BRAND = window.TS_BRAND || { name: "Predicta" };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function restartAnim(el, cls) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); }

  /* ---------- branding ---------- */
  function logoHTML() {
    return (BRAND.mark ? '<img class="mark" src="' + esc(BRAND.mark) + '" alt="">' : "") +
      (BRAND.wordmark ? '<img class="wordmark" src="' + esc(BRAND.wordmark) + '" alt="' + esc(BRAND.name) + '">'
                      : '<span class="name">' + esc(BRAND.name) + "</span>");
  }
  function applyBrand() {
    var co = BRAND.company;
    if ($("brand")) { $("brand").innerHTML = logoHTML(); $("brand").setAttribute("aria-label", BRAND.name + " prototype home"); }
    if ($("foot-brand")) $("foot-brand").innerHTML = logoHTML();
    if (co) {
      if ($("by")) $("by").innerHTML = "by <b>" + esc(co.name) + "</b>";
      if ($("maker-title")) $("maker-title").textContent = "A product of " + co.name;
      var logo = $("maker-logo");
      if (logo) { if (co.logo) { logo.src = co.logo; logo.alt = co.name; } else logo.remove(); }
    }
    [["icon", BRAND.icon], ["apple-touch-icon", BRAND.appleIcon || BRAND.icon]].forEach(function (pair) {
      if (!pair[1]) return;
      var l = document.createElement("link"); l.rel = pair[0]; l.href = pair[1]; document.head.appendChild(l);
    });
  }

  /* ---------- section tabs: mark the current page ---------- */
  function markTab() {
    var page = (location.pathname.match(/(marketing|finance|security|log)\.html$/) || [, "home"])[1];
    if (page === "log") page = "security";
    Array.prototype.forEach.call(document.querySelectorAll(".subnav a"), function (a) {
      if (a.dataset.page === page) a.setAttribute("aria-current", "page");
    });
    var on = document.querySelector('.subnav a[aria-current="page"]');
    if (on && on.scrollIntoView && window.matchMedia("(max-width: 640px)").matches) on.scrollIntoView({ inline: "center", block: "nearest" });
  }

  /* ---------- logo intro: once per browser session, skipped for reduced motion ---------- */
  var introDone = [], introOver = true;
  function afterIntro(fn) { if (introOver) fn(); else introDone.push(fn); }
  function runIntro() {
    var sp = $("splash"), seen = false;
    try { seen = sessionStorage.getItem("predicta-intro") === "1"; sessionStorage.setItem("predicta-intro", "1"); } catch (e) { /* storage blocked: just show it */ }
    if (!sp || seen || reduceMotion.matches || !BRAND.mark) return;
    introOver = false;
    var co = BRAND.company;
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

  /* ---------- animated numbers ----------
     Tweens every number inside a piece of text ("฿12,400", "66–74", "3.2") from its old value to the new one. */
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
        return s.indexOf(",") >= 0 || Math.abs(b[k - 1]) >= 1000 ? Number(out).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : out;
      });
      if (p < 1) requestAnimationFrame(frame); else el.textContent = target;
    })(start);
  }
  /* Count up every [data-count] element once the intro is over */
  function initCounters(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll("[data-count]"), function (n, i) {
      var target = n.dataset.count;
      afterIntro(function () { setTimeout(function () { countTo(n, target, target.replace(NUM_RE, "0")); }, 150 + i * 60); });
    });
  }

  /* ---------- segmented buttons with a sliding pill ---------- */
  function moveIndicator(container) {
    var ind = container.querySelector(".seg-ind"), on = container.querySelector('button[aria-pressed="true"]');
    if (!ind || !on) return;
    ind.style.width = on.offsetWidth + "px";
    ind.style.transform = "translateX(" + on.offsetLeft + "px)";
  }
  var segs = [];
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
    if (segs.indexOf(container) < 0) segs.push(container);
    requestAnimationFrame(function () { moveIndicator(container); });
  }
  window.addEventListener("resize", function () { segs.forEach(moveIndicator); });

  /* ---------- scroll reveal and click ripples ---------- */
  function reveal(selector) {
    var els = Array.prototype.slice.call(document.querySelectorAll(selector));
    els.forEach(function (e) { e.classList.add("scroll-reveal"); });
    if (!("IntersectionObserver" in window) || reduceMotion.matches) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    afterIntro(function () { els.forEach(function (e) { io.observe(e); }); });
  }
  document.addEventListener("pointerdown", function (e) {
    if (reduceMotion.matches) return;
    var host = e.target.closest(".trend, .seg button, .btn-primary, .btn-outline, .module-card, .ripple-host"); if (!host) return;
    var r = host.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2, dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + (e.clientX - r.left - size / 2) + "px;top:" + (e.clientY - r.top - size / 2) + "px";
    host.appendChild(dot);
    setTimeout(function () { dot.remove(); }, 700);
  });

  /* ---------- money and time helpers shared by the pages ---------- */
  function baht(n) { return (n < 0 ? "−฿" : "฿") + Math.abs(Math.round(n)).toLocaleString("en-US"); }
  function clock(d) { return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }

  applyBrand();
  markTab();
  runIntro();
  reveal(".maker, [data-reveal]");

  window.TS_SHELL = {
    esc: esc, logoHTML: logoHTML, afterIntro: afterIntro, introOver: function () { return introOver; },
    countTo: countTo, initCounters: initCounters, segButtons: segButtons, moveIndicator: moveIndicator,
    reveal: reveal, restartAnim: restartAnim, reduceMotion: reduceMotion, baht: baht, clock: clock
  };
})();
