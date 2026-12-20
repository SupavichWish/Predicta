/* Predicta prototype, Finance page: RiskSync decision comparison.
   Projected closing cash = cash on hand + expected payout (if it arrives) − scheduled payments − the option's spend.
   Potential future revenue is shown but never counted as available cash.
   Links in: ?payout=delayed (from Cybersecurity) and ?from=marketing (from the Marketing campaign card). */
(function () {
  "use strict";
  var S = window.TS_SHELL, C = window.TS_BIZ.cash, esc = S.esc, baht = S.baht;
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var state = { delayed: q.get("payout") === "delayed", reserve: C.minReserve, from: q.get("from") };

  function closing(o) { return C.onHand + (state.delayed ? 0 : C.expectedPayout) - C.scheduledPayments - o.spend; }
  function pctOf(v) { return Math.max(0, Math.min(100, v / C.barScale * 100)); }

  /* Recommended: of the options that keep the reserve, the one with the best potential return over its spend.
     If no spending option keeps the reserve, holding cash is recommended. */
  function pick() {
    var best = null;
    C.options.forEach(function (o) {
      if (!o.spend || closing(o) < state.reserve) return;
      if (!best || o.futureRevenue - o.spend > best.futureRevenue - best.spend) best = o;
    });
    return best || C.options.filter(function (o) { return o.id === "hold"; })[0];
  }

  function renderFigures() {
    var list = [
      ["Cash on hand", baht(C.onHand), ""],
      ["Expected payout", baht(state.delayed ? 0 : C.expectedPayout), state.delayed ? "Delayed: " + baht(C.expectedPayout) + " on hold" : ""],
      ["Scheduled payments", baht(C.scheduledPayments), ""],
      ["Minimum reserve", baht(state.reserve), ""]
    ];
    var box = $("rs-figures");
    if (!box.children.length) {
      box.innerHTML = list.map(function (f, i) {
        return '<div class="rs-fig" style="--i:' + i + '"><span class="k"></span><span class="v"></span><span class="s"></span></div>';
      }).join("");
    }
    list.forEach(function (f, i) {
      var tile = box.children[i];
      tile.querySelector(".k").textContent = f[0];
      S.countTo(tile.querySelector(".v"), f[1]);
      tile.querySelector(".s").textContent = f[2];
      tile.classList.toggle("warn", i === 1 && state.delayed);
    });
  }

  function renderOptions(first) {
    var rec = pick(), list = $("rs-options");
    if (!list.children.length) {
      list.innerHTML = C.options.map(function (o, i) {
        return '<li class="rs-opt" data-id="' + o.id + '" style="--i:' + i + '">' +
          '<div class="rs-opt-top"><h3>' + (i + 1) + ". " + esc(o.name) + '</h3><span class="rs-badge"></span></div>' +
          '<div class="rs-opt-nums"><div><span class="k">Expenditure</span><b class="spend"></b></div>' +
          '<div><span class="k">Projected closing cash</span><b class="close"></b></div></div>' +
          '<div class="rs-bar" aria-hidden="true"><i class="fill"></i><i class="reserve-mark"></i></div>' +
          '<p class="rs-note">Potential future revenue: <b>' + baht(o.futureRevenue) + "</b> — not included in available cash.</p>" +
          '<p class="rs-why muted">' + esc(o.note) + "</p>" +
          '<button type="button" class="ask-wisp" data-ask="opt:' + o.id + '">Ask Wisp about this option</button></li>';
      }).join("");
    }
    C.options.forEach(function (o) {
      var li = list.querySelector('[data-id="' + o.id + '"]'), c = closing(o), ok = c >= state.reserve;
      S.countTo(li.querySelector(".spend"), baht(o.spend), first ? baht(0) : null);
      var cl = li.querySelector(".close");
      S.countTo(cl, baht(c), first ? baht(0) : null);
      cl.className = "close " + (ok ? "ok" : "bad");
      li.querySelector(".fill").style.width = pctOf(c) + "%";
      li.querySelector(".fill").className = "fill " + (ok ? "ok" : "bad");
      li.querySelector(".reserve-mark").style.left = pctOf(state.reserve) + "%";
      var badge = li.querySelector(".rs-badge"), isRec = o.id === rec.id;
      badge.textContent = isRec ? "Recommended" : ok ? "" : "Below reserve";
      badge.className = "rs-badge" + (isRec ? " rec" : ok ? "" : " bad");
      li.classList.toggle("is-rec", isRec);
      li.classList.toggle("is-low", !ok);
      li.classList.toggle("from-mkt", state.from === "marketing" && o.id === "promo");
    });
    var fills = list.querySelectorAll(".fill");
    if (first) {
      Array.prototype.forEach.call(fills, function (f) { var w = f.style.width; f.style.width = "0%"; S.afterIntro(function () { setTimeout(function () { f.style.width = w; }, 300); }); });
    }
    renderInsight(rec);
  }

  function renderInsight(rec) {
    var keep = C.options.filter(function (o) { return o.spend && closing(o) >= state.reserve; });
    var base = closing({ spend: 0 }), text;
    if (!state.delayed && rec.id !== "hold" && keep.length === C.options.length - 1) {
      text = "The expected payout supports greater spending flexibility. Compare potential returns against expenditure and liquidity requirements.";
    } else if (state.delayed) {
      text = "Without the " + baht(C.expectedPayout) + " payout, closing cash is " + baht(base) + " before any spending. " +
        (keep.length ? "Only " + keep.map(function (o) { return o.name.toLowerCase(); }).join(" and ") + " keep" + (keep.length === 1 ? "s" : "") +
                       " the " + baht(state.reserve) + " reserve, so start there and hold larger purchases until the payout is verified."
                     : (base >= state.reserve ? "No spending option keeps the " + baht(state.reserve) + " reserve: hold cash until the payout is verified."
                                              : "Even holding cash leaves you below the " + baht(state.reserve) + " reserve: delay scheduled payments where you can and verify the payout first."));
    } else if (keep.length) {
      text = "With a " + baht(state.reserve) + " reserve, " + keep.map(function (o) { return o.name.toLowerCase(); }).join(", ") +
        " still keep enough cash. " + rec.name + " offers the best potential return for what it costs.";
    } else {
      text = "A " + baht(state.reserve) + " reserve leaves no room to spend this week. Hold cash, or lower the reserve if you can accept less cushion.";
    }
    $("rs-insight").textContent = text;
    $("rs-link").hidden = !state.delayed;
    S.restartAnim($("rs-insight").parentNode, "bump");
  }

  function render(first) {
    renderFigures(); renderOptions(first);
    // Tell Wisp (js/wisp.js) the numbers changed
    if (!first) document.dispatchEvent(new CustomEvent("risksync:change"));
  }

  // Payout status
  S.segButtons($("payout"), [{ value: "on", label: "On schedule" }, { value: "delayed", label: "Delayed payout" }],
    state.delayed ? "delayed" : "on", function (v) { state.delayed = v === "delayed"; render(); });

  // Reserve slider
  var r = $("reserve");
  r.max = C.reserveMax; r.step = C.reserveStep; r.value = state.reserve;
  function paintSlider() {
    var p = r.value / r.max * 100;
    r.style.setProperty("--p", p + "%");
    $("reserve-out").textContent = baht(+r.value);
  }
  r.addEventListener("input", function () { state.reserve = +r.value; paintSlider(); render(); });
  paintSlider();

  // Arriving from another page
  var note = $("rs-handoff");
  if (state.delayed) {
    note.innerHTML = "<b>From Cybersecurity:</b> the " + baht(C.expectedPayout) + " marketplace payout is on hold until it's verified. Showing the cash position without it.";
    note.hidden = false;
  } else if (state.from === "marketing") {
    var f = window.TS_BIZ.marketing.featured;
    note.innerHTML = "<b>From Marketing:</b> " + esc(f.title) + ", a " + baht(f.budget) + " test over " + f.days + " days. It's option 2, Run promotion, below.";
    note.hidden = false;
  }

  render(true);
  if (location.hash === "#risksync" || state.from || state.delayed) {
    S.afterIntro(function () { $("risksync").scrollIntoView({ behavior: S.reduceMotion.matches ? "auto" : "smooth", block: "start" }); });
  }

  window.TS_RISKSYNC = { state: state, closing: closing, pick: pick };
})();
