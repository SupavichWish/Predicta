/* Predicta prototype, Finance page: Wisp, a contextual advisor.
   Wisp explains the assumptions and trade-offs behind RiskSync's recommendation and the demand forecast.
   It reads the live numbers on the page (js/risksync.js and js/finance-trends.js) and answers in the browser.
   There is no AI model or server behind it: answers are built from rules, so it is a demonstration of the experience. */
(function () {
  "use strict";
  var S = window.TS_SHELL, B = window.TS_BIZ, C = B.cash, R = window.TS_RISKSYNC, esc = S.esc, baht = S.baht;
  if (!R) return;

  /* ---------- context: everything Wisp knows, read fresh for every answer ---------- */
  function opt(id) { return C.options.filter(function (o) { return o.id === id; })[0]; }
  function ctx() {
    var st = R.state, rec = R.pick();
    var list = C.options.map(function (o) {
      var close = R.closing(o);
      return { o: o, close: close, ok: close >= st.reserve, net: o.futureRevenue - o.spend, roi: o.spend ? (o.futureRevenue - o.spend) / o.spend : 0 };
    });
    return { delayed: st.delayed, reserve: st.reserve, rec: rec, list: list, base: R.closing({ spend: 0 }),
             of: function (id) { return list.filter(function (x) { return x.o.id === id; })[0]; } };
  }
  function pct(x) { return Math.round(x * 100) + "%"; }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function b(s) { return "<b>" + esc(s) + "</b>"; }

  /* ---------- answers ---------- */
  var A = {};

  A.greet = function () {
    var c = ctx();
    return ["Right now RiskSync recommends " + b(c.rec.name) + " with the payout " + (c.delayed ? "delayed" : "on schedule") + " and a " + b(baht(c.reserve)) + " reserve. Ask me why, or pick a question below."];
  };

  A.why = function () {
    var c = ctx(), r = c.of(c.rec.id), keep = c.list.filter(function (x) { return x.o.spend && x.ok; });
    if (c.rec.id === "hold") {
      return ["RiskSync recommends " + b("holding cash") + " because no spending option keeps you above your " + b(baht(c.reserve)) + " reserve.",
        "Before any spending, you'd close at " + b(baht(c.base)) + (c.delayed ? " (the " + baht(C.expectedPayout) + " payout is treated as delayed)" : "") + ". " +
        "The cheapest spend, " + lower(opt("promo").name) + " at " + baht(opt("promo").spend) + ", would take you to " + baht(c.of("promo").close) + ".",
        "If you could live with a smaller cushion, lowering the reserve to " + b(baht(c.of("promo").close)) + " would open up the promotion."];
    }
    var others = keep.filter(function (x) { return x.o.id !== c.rec.id; });
    return ["RiskSync uses two rules, in order:",
      "<ol><li><b>Keep the reserve.</b> Only options that leave at least " + baht(c.reserve) + " count. " +
        (keep.length === C.options.length - 1 ? "All three spending options pass." : keep.map(function (x) { return x.o.name; }).join(" and ") + (keep.length === 1 ? " passes." : " pass.")) + "</li>" +
      "<li><b>Then pick the biggest potential gain</b>: future revenue minus spend. " + esc(c.rec.name) + " gains " + b(baht(r.net)) +
        (others.length ? ", ahead of " + others.map(function (x) { return lower(x.o.name) + " (" + baht(x.net) + ")"; }).join(" and ") : "") + ".</li></ol>",
      c.rec.id === "inventory" ? "The trade-off: the promotion returns more " + b("per baht") + " (" + pct(c.of("promo").roi) + " vs " + pct(r.roi) + "), but inventory makes more in total. If cash feels tight, the promotion is the safer bet." :
        "Its closing cash would be " + b(baht(r.close)) + ", " + baht(r.close - c.reserve) + " above your reserve."];
  };

  A.closing = function () {
    var c = ctx(), r = c.of(c.rec.id);
    return ["Projected closing cash is simple arithmetic:",
      '<div class="w-calc"><span>Cash on hand</span><b>' + baht(C.onHand) + "</b>" +
        "<span>+ Expected payout" + (c.delayed ? " (delayed)" : "") + "</span><b>" + baht(c.delayed ? 0 : C.expectedPayout) + "</b>" +
        "<span>− Scheduled payments</span><b>" + baht(C.scheduledPayments) + "</b>" +
        "<span>− " + esc(c.rec.name) + "</span><b>" + baht(c.rec.spend) + "</b>" +
        '<span class="t">Closing cash</span><b class="t">' + baht(r.close) + "</b></div>",
      "Potential future revenue is deliberately left out. Ask me why if that seems odd."];
  };

  A.revenue = function () {
    var i = opt("inventory");
    return ["Future revenue is a " + b("hope, not cash in the bank") + ". RiskSync keeps it out of closing cash for three reasons:",
      "<ul><li>It arrives later than the bills do. Stock bought today might sell over several weeks.</li>" +
      "<li>It's an estimate. The " + baht(i.futureRevenue) + " for inventory assumes the stock sells at the expected price.</li>" +
      "<li>If it doesn't arrive, you still need to cover payments, so the reserve has to hold without it.</li></ul>",
      "It's still used to rank the options. It just never counts towards keeping you safe."];
  };

  A.reserve = function () {
    var c = ctx();
    var rows = c.list.map(function (x) {
      return "<li>" + esc(x.o.name) + ": safe up to a " + b(baht(x.close)) + " reserve</li>";
    }).join("");
    return ["The minimum reserve is the cushion you never want to drop below: enough for a bad week, a late payout or a surprise bill. It's set to " + b(baht(c.reserve)) + ".",
      "Each option stops being allowed once the reserve goes above its closing cash:<ul>" + rows + "</ul>",
      "A common rule of thumb is one to two months of fixed costs. Move the slider and I'll tell you if the recommendation changes."];
  };

  A.delayed = function () {
    var base = C.onHand - C.scheduledPayments, c = ctx();
    var ok = C.options.filter(function (o) { return o.spend && base - o.spend >= c.reserve; });
    return ["If the " + b(baht(C.expectedPayout)) + " marketplace payout is late, closing cash before any spending drops to " + b(baht(base)) + ".",
      "<ul>" + C.options.map(function (o) {
        var v = base - o.spend;
        return "<li>" + esc(o.name) + ": " + baht(v) + (v >= c.reserve ? " ✓" : ' <span class="w-bad">below reserve</span>') + "</li>";
      }).join("") + "</ul>",
      ok.length ? "With a " + baht(c.reserve) + " reserve, only " + ok.map(function (o) { return lower(o.name); }).join(" and ") + " still work."
                : "With a " + baht(c.reserve) + " reserve, nothing but holding cash works, which is why it's worth confirming the payout first.",
      "The Cybersecurity page currently flags this payout as " + b("at risk") + ", so this isn't hypothetical."];
  };

  var TRADE = {
    inventory: { plus: "Largest potential gain, and it puts stock on the shelf for the trends that are rising.",
                 minus: "Ties up the most cash. If demand cools, the money sits in boxes.",
                 assume: "The stock sells within a few weeks at normal margin." },
    promo:     { plus: "Cheapest, quickest to test and easy to stop. Best return per baht.",
                 minus: "Smaller total gain. Views don't always turn into orders.",
                 assume: "The campaign converts about as well as recent posts did." },
    reinvest:  { plus: "Builds capacity: a better demo PC and build bench help sales for months.",
                 minus: "Pays back slowly, so most of the gain lands after this period.",
                 assume: "Better in-store demos lift sales enough to repay the cost over time." },
    hold:      { plus: "Maximum safety. Nothing can go wrong with cash you haven't spent.",
                 minus: "Earns nothing. You give up the gain from the best option.",
                 assume: "Waiting doesn't cost you the opportunity (stock and demand will still be there)." }
  };

  A.option = function (id) {
    var c = ctx(), x = c.of(id), t = TRADE[id], best = c.of(R.pick().id);
    var lines = ["<b>" + esc(x.o.name) + "</b>: spend " + baht(x.o.spend) + ", closing cash " + b(baht(x.close)) +
      (x.ok ? " (" + baht(x.close - c.reserve) + " above your reserve)." : ' <span class="w-bad">(' + baht(c.reserve - x.close) + " below your reserve)</span>.")];
    if (id !== "hold") lines.push("Potential future revenue " + baht(x.o.futureRevenue) + ", so a gain of " + b(baht(x.net)) + " (" + pct(x.roi) + " on the money spent).");
    else lines.push("Opportunity cost: you'd give up about " + b(baht(Math.max(0, best.net))) + " compared with " + lower(best.o.name) + ".");
    lines.push('<div class="w-tr"><p><span class="w-plus">Upside</span>' + esc(t.plus) + '</p><p><span class="w-minus">Trade-off</span>' + esc(t.minus) +
      '</p><p><span class="w-assume">Assumes</span>' + esc(t.assume) + "</p></div>");
    if (id === R.pick().id) lines.push("This is the option RiskSync currently recommends.");
    return lines;
  };

  A.compare = function (a, z) {
    var c = ctx(), x = c.of(a), y = c.of(z);
    function row(label, f) { return "<tr><th>" + label + "</th><td>" + f(x) + "</td><td>" + f(y) + "</td></tr>"; }
    var winner = x.net >= y.net ? x : y, safer = x.close >= y.close ? x : y;
    return ['<table class="w-table"><thead><tr><th></th><th>' + esc(x.o.name) + "</th><th>" + esc(y.o.name) + "</th></tr></thead><tbody>" +
      row("Spend", function (v) { return baht(v.o.spend); }) +
      row("Closing cash", function (v) { return '<span class="' + (v.ok ? "w-ok" : "w-bad") + '">' + baht(v.close) + "</span>"; }) +
      row("Potential gain", function (v) { return baht(v.net); }) +
      row("Return per baht", function (v) { return v.o.spend ? pct(v.roi) : "—"; }) + "</tbody></table>",
      !x.ok && !y.ok ? "Neither keeps your " + b(baht(c.reserve)) + " reserve right now, so RiskSync would hold cash instead. If you had to choose, " +
        lower(safer.o.name) + " leaves " + baht(safer.close - (safer === x ? y : x).close) + " more cushion." :
      winner === safer ? esc(winner.o.name) + " wins on both gain and safety here."
        : b(winner.o.name) + " has the bigger potential gain, but " + b(lower(safer.o.name)) + " leaves you " + baht(safer.close - winner.close) + " more cash. That's the trade-off: return versus cushion."];
  };

  A.assumptions = function () {
    var c = ctx();
    return ["Every recommendation here rests on these assumptions. If any don't hold for your shop, the answer can change:",
      "<ol><li>Cash on hand (" + baht(C.onHand) + ") and scheduled payments (" + baht(C.scheduledPayments) + ") are accurate.</li>" +
      "<li>The " + baht(C.expectedPayout) + " payout " + (c.delayed ? "does " + b("not") + " arrive this period (you've marked it delayed)." : "arrives on schedule.") + "</li>" +
      "<li>Future revenue estimates are realistic, and they're never counted as available cash.</li>" +
      "<li>You can only pick " + b("one") + " option. Spending on two at once isn't modelled.</li>" +
      "<li>The " + baht(c.reserve) + " reserve is the least cash you're comfortable holding.</li>" +
      "<li>All numbers are simulated for this demo.</li></ol>"];
  };

  A.risks = function () {
    var c = ctx();
    return ["The main things that could make this advice wrong:",
      "<ul><li><b>The payout doesn't arrive.</b> That's " + baht(C.expectedPayout) + " of your plan, and Cybersecurity has flagged it as at risk.</li>" +
      "<li><b>Demand cools.</b> Inventory bought on a rising trend can stall if the forecast turns.</li>" +
      "<li><b>Revenue comes in late.</b> Sales from stock or promotions may land after next month's bills.</li>" +
      "<li><b>Unplanned costs.</b> A repair or refund eats into the " + baht(c.reserve) + " reserve.</li></ul>",
      "The reserve exists to absorb exactly these surprises, which is why RiskSync never trades it away for a bigger return."];
  };

  A.trend = function () {
    var t = window.TS_APP && window.TS_APP.snapshot ? window.TS_APP.snapshot() : null;
    if (!t) return ["The trend section hasn't loaded yet."];
    var dir = t.change > 0.03 ? "up" : t.change < -0.03 ? "down" : "roughly flat";
    return ["You're looking at " + b(t.name) + " (" + esc(t.status) + "). Search interest is about " + t.now + " today and forecast to be " + b(String(t.end)) +
      " in " + t.horizon + " days, " + dir + ", with a likely range of " + t.lo + "–" + t.hi + ".",
      "How it ties to cash: a " + (t.change > 0.03 ? "rising" : "flat or falling") + " forecast " + (t.change > 0.03 ? "supports" : "weakens the case for") +
      " " + b("buying inventory") + ", because the " + baht(opt("inventory").futureRevenue) + " revenue estimate assumes the stock sells." +
      (t.change > 0.03 ? "" : " A cheaper promotion is a lower-risk way to test demand first."),
      "Assumption to watch: the forecast extends the last 21 days with damping. A sudden launch, price cut or shortage can break it."];
  };

  A.security = function () {
    return ["The Cybersecurity page shows a " + b("potential account takeover") + ": a new-device sign-in at 09:41, then a request to change the payout bank account at 09:46.",
      "Until that's verified, the " + baht(C.expectedPayout) + " payout may not reach you, so it's sensible to plan as if it's delayed. Switch Payout status to " + b("Delayed payout") + " to see the effect.",
      '<a href="security.html">Open Cybersecurity →</a>'];
  };

  A.whoami = function () {
    return ["I'm Wisp, Predicta's contextual advisor. I read the numbers on this page and explain the reasoning, assumptions and trade-offs behind RiskSync's suggestions.",
      "In this prototype I'm a " + b("demo") + ": my answers come from rules in your browser, not a live AI model, and I don't send anything anywhere. I don't make the decision for you."];
  };

  A.fallback = function () {
    return ["I'm not sure I followed that. In this demo I can explain:",
      "<ul><li>why RiskSync recommends what it does</li><li>how closing cash and the reserve work</li><li>the trade-offs of any option, or two compared</li><li>what happens if the payout is delayed</li><li>the assumptions and risks behind the numbers</li></ul>"];
  };

  /* ---------- understanding a question ---------- */
  var OPT_WORDS = { inventory: /inventor|stock|restock|buy(ing)? (more )?(cards|gpus|stock)/, promo: /promo|campaign|advert|\bads?\b|marketing|video/,
                    reinvest: /reinvest|upgrade|equipment|bench|demo pc|store improvement/, hold: /\bhold|keep (the )?cash|save|saving|do nothing|wait/ };
  function optionsIn(t) { return Object.keys(OPT_WORDS).filter(function (k) { return OPT_WORDS[k].test(t); }); }
  function answer(raw) {
    var t = String(raw).toLowerCase().trim();
    if (/^opt:/.test(t)) return A.option(t.slice(4));
    var opts = optionsIn(t);
    if (opts.length >= 2 && /\bvs\b|versus|compare|\bor\b|better|difference|between/.test(t)) return A.compare(opts[0], opts[1]);
    if (/^(hi|hey|hello|sawasdee|yo)\b/.test(t)) return A.greet();
    if (/who are you|what are you|are you (an? )?(ai|bot|real)|what is wisp/.test(t)) return A.whoami();
    if (/assum/.test(t)) return A.assumptions();
    if (/hack|takeover|secur|fraud|scam|bank account/.test(t)) return A.security();
    if (/delay|\blate\b|doesn.?t arrive|payout|what if.*\bpay/.test(t)) return A.delayed();
    if (/future revenue|revenue|not (included|counted)|why.*(left out|exclude)/.test(t)) return A.revenue();
    if (/reserve|minimum|buffer|cushion|slider|safety net/.test(t)) return A.reserve();
    if (/calculat|closing|formula|how (is|do|does).*(cash|work)|math|add up/.test(t)) return A.closing();
    if (/risk|wrong|downside|danger|worst/.test(t)) return A.risks();
    if (/trend|forecast|demand|search|graphics|gpu|chart/.test(t)) return A.trend();
    if (opts.length === 1) return A.option(opts[0]);
    if (/why|recommend|suggest|best|should i|which/.test(t)) return A.why();
    return A.fallback();
  }

  /* Suggested questions change with what's on screen */
  function suggestions(last) {
    var c = ctx(), s = [];
    if (last !== "why") s.push(["Why " + lower(c.rec.name) + "?", "why"]);
    if (c.rec.id === "inventory") s.push(["Inventory or promotion?", "inventory vs promotion"]);
    else if (c.rec.id === "hold") s.push(["What would it take to spend?", "reserve"]);
    else s.push(["Compare with holding cash", c.rec.id + " vs hold"]);
    s.push(c.delayed ? ["Why might the payout be late?", "security"] : ["What if the payout is late?", "what if the payout is delayed"]);
    s.push(["What are you assuming?", "assumptions"]);
    s.push(["Why isn't revenue counted?", "future revenue"]);
    s.push(["What does the forecast mean for stock?", "trend"]);
    return s.filter(function (x) { return x[1] !== last; }).slice(0, 4);
  }

  /* ---------- the chat panel ---------- */
  /* Wisp's look: a glowing orb with eyes that blink (all CSS, see .orb in css/styles.css) */
  var AVATAR = '<span class="orb" aria-hidden="true"><i class="orb-eye"></i><i class="orb-eye"></i></span>';
  var SEND = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12h13M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var root = document.createElement("div");
  root.className = "wisp";
  root.innerHTML =
    '<button type="button" class="wisp-fab" id="wisp-fab" aria-expanded="false" aria-controls="wisp-panel">' +
      '<span class="wisp-av">' + AVATAR + '</span><span class="wisp-fab-label">Ask Wisp</span><span class="wisp-badge" id="wisp-badge" hidden>1</span></button>' +
    '<section class="wisp-panel" id="wisp-panel" role="dialog" aria-label="Wisp, contextual advisor" hidden>' +
      '<div class="wisp-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<header class="wisp-head"><span class="wisp-av lg">' + AVATAR + '</span>' +
        '<div><b>Wisp</b><span><i class="live" aria-hidden="true"></i>Contextual advisor · reading this page</span></div>' +
        '<button type="button" class="wisp-x" id="wisp-x" aria-label="Close Wisp"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></header>' +
      '<div class="wisp-log" id="wisp-log" aria-live="polite">' +
        '<div class="wisp-hello"><span class="wisp-av xl">' + AVATAR + '</span><h3>Hi, I\'m Wisp</h3>' +
        '<p>I explain the assumptions and trade-offs behind RiskSync\'s suggestions, so you can decide with your eyes open.</p></div>' +
      '</div>' +
      '<div class="wisp-chips" id="wisp-chips"></div>' +
      '<form class="wisp-form" id="wisp-form"><div class="wisp-input"><input id="wisp-in" type="text" autocomplete="off" placeholder="Ask Wisp anything about this plan…" aria-label="Ask Wisp a question" maxlength="200">' +
        '<button type="submit" aria-label="Send">' + SEND + '</button></div></form>' +
      '<p class="wisp-foot">Demo advisor · answers are worked out from this page\'s numbers in your browser, with no live AI model.</p>' +
    "</section>";
  document.body.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var fab = $("wisp-fab"), panel = $("wisp-panel"), log = $("wisp-log"), chips = $("wisp-chips"), form = $("wisp-form"), input = $("wisp-in");
  var started = false, busy = false, queue = [];

  function scroll() { log.scrollTop = log.scrollHeight; }
  function addUser(text) {
    var m = document.createElement("div"); m.className = "wm wm-user"; m.textContent = text; log.appendChild(m); scroll();
  }
  function addBot(parts, done) {
    busy = true;
    var typing = document.createElement("div");
    typing.className = "wm wm-bot typing"; typing.innerHTML = '<span class="wisp-av sm">' + AVATAR + '</span><div class="wb"><span class="think">Wisp is thinking</span><i></i><i></i><i></i></div>';
    log.appendChild(typing); scroll();
    var delay = S.reduceMotion.matches ? 50 : 450 + Math.min(900, parts.join("").length * 2);
    setTimeout(function () {
      typing.remove();
      var m = document.createElement("div"); m.className = "wm wm-bot";
      m.innerHTML = '<span class="wisp-av sm">' + AVATAR + '</span><div class="wb">' + parts.map(function (p) { return /^<(ol|ul|div|table)/.test(p) ? p : "<p>" + p + "</p>"; }).join("") + "</div>";
      log.appendChild(m);
      log.scrollTop = Math.max(0, m.offsetTop - 8); // show the start of the answer
      busy = false;
      if (done) done();
      if (queue.length) { var q = queue.shift(); q(); }
    }, delay);
  }
  function renderChips(last) {
    chips.innerHTML = suggestions(last).map(function (s) { return '<button type="button" data-q="' + esc(s[1]) + '"><span aria-hidden="true">✦</span>' + esc(s[0]) + "</button>"; }).join("");
  }
  function ask(label, query) {
    var go = function () {
      addUser(label);
      chips.innerHTML = "";
      addBot(answer(query || label), function () { renderChips(query); });
    };
    if (busy) queue.push(go); else go();
  }

  function open(withQuestion) {
    panel.hidden = false; fab.setAttribute("aria-expanded", "true"); root.classList.add("open"); document.body.classList.add("wisp-open");
    $("wisp-badge").hidden = true;
    if (!started) { started = true; addBot(A.greet(), function () { renderChips(); }); }
    if (withQuestion) ask(withQuestion[0], withQuestion[1]);
    if (!window.matchMedia("(pointer: coarse)").matches) setTimeout(function () { input.focus(); }, 50);
  }
  function close() { panel.hidden = true; fab.setAttribute("aria-expanded", "false"); root.classList.remove("open"); document.body.classList.remove("wisp-open"); fab.focus(); }

  fab.addEventListener("click", function () { panel.hidden ? open() : close(); });
  $("wisp-x").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
  chips.addEventListener("click", function (e) { var btn = e.target.closest("button"); if (btn) ask(btn.textContent.replace("✦", "").trim(), btn.dataset.q); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = input.value.trim(); if (!v) return;
    input.value = ""; ask(v);
  });

  // "Ask Wisp" buttons on the page
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".ask-wisp"); if (!btn) return;
    var q = btn.dataset.ask;
    var label = q === "why" ? "Why " + lower(R.pick().name) + "?" : /^opt:/.test(q) ? "Tell me about " + lower(opt(q.slice(4)).name) : q;
    open([label, q]);
  });

  /* ---------- speak up when the recommendation changes ---------- */
  var lastRec = R.pick().id, lastDelayed = R.state.delayed, timer = 0;
  document.addEventListener("risksync:change", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var c = ctx(), changed = c.rec.id !== lastRec, payoutFlip = c.delayed !== lastDelayed;
      if (!changed && !payoutFlip) return;
      var msg = [];
      if (payoutFlip) msg.push("You've marked the payout as " + b(c.delayed ? "delayed" : "on schedule") + ". Closing cash before spending is now " + b(baht(c.base)) + ".");
      if (changed) msg.push("That changes RiskSync's recommendation from " + esc(lower(opt(lastRec).name)) + " to " + b(lower(c.rec.name)) + ". Ask me why if you'd like the reasoning.");
      else msg.push("The recommendation is still " + b(lower(c.rec.name)) + ".");
      lastRec = c.rec.id; lastDelayed = c.delayed;
      if (panel.hidden) { $("wisp-badge").hidden = false; fab.classList.remove("nudge"); void fab.offsetWidth; fab.classList.add("nudge"); }
      if (!started) return; // the greeting will cover the new state
      var go = function () { addBot(msg, function () { renderChips(); }); };
      if (busy) queue.push(go); else go();
    }, 600);
  });

  window.TS_WISP = { open: open, ask: ask, answer: answer };
})();
