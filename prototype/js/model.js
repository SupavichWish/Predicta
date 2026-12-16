/* Predicta prototype model: simulation, status, forecast and recommendations.
   Pure functions only (no DOM), so the logic is easy to check on its own. */
(function (root) {
  "use strict";

  var HISTORY_DAYS = 60;
  var FIT_DAYS = 21;      // forecast looks at the last three weeks
  var DAMPING = 0.9;      // each day ahead keeps 90% of the previous day's push
  var Z80 = 1.28;         // roughly an 80% band, if the recent wobble continues
  var DAY = 86400000;

  /* ---------- helpers ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gaussian(rand) {
    var u = 1 - rand(), v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function max(a) { return Math.max.apply(null, a); }
  function linreg(ys) {
    var n = ys.length, xbar = (n - 1) / 2, ybar = mean(ys), sxy = 0, sxx = 0;
    for (var i = 0; i < n; i++) { sxy += (i - xbar) * (ys[i] - ybar); sxx += (i - xbar) * (i - xbar); }
    var slope = sxy / sxx, intercept = ybar - slope * xbar, ss = 0;
    for (var j = 0; j < n; j++) { var r = ys[j] - (intercept + slope * j); ss += r * r; }
    return { slope: slope, intercept: intercept, sd: Math.sqrt(ss / Math.max(1, n - 2)) };
  }
  function movingAvg(a, w) {
    var out = [];
    for (var i = 0; i < a.length; i++) out.push(mean(a.slice(Math.max(0, i - w + 1), i + 1)));
    return out;
  }
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function fmtShort(d) { return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
  function fmtDay(d) { return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); }
  function fmtRange(a, b) { return fmtDay(a) + " – " + fmtDay(b); }
  function pct(x) { var v = Math.round(x * 100); return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + "%"; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // For names used mid-sentence: lowercase the first letter only when it starts an ordinary word,
  // so abbreviations like "NVMe", "GPUs" and "AI" keep their capitals.
  function lowerName(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
  function aOrAn(s) { return (/^[aeiou]/i.test(s) ? "an " : "a ") + s; }

  /* ---------- simulated history ---------- */
  function simulate(trend, today) {
    var rand = mulberry32(trend.seed), dates = [], search = [], mentions = [];
    for (var t = 0; t < HISTORY_DAYS; t++) {
      dates.push(addDays(today, t - (HISTORY_DAYS - 1)));
      var weekly = trend.weekly * Math.sin(2 * Math.PI * t / 7);
      search.push(Math.round(clamp(trend.shape(t) + weekly + trend.noise * gaussian(rand), 1, 100)));
      // Social chatter tends to move a few days ahead of search, so it reads the shape 3 days later.
      var m = trend.mentionsPerPoint * (trend.shape(t + 3) + weekly) * (1 + 0.07 * gaussian(rand));
      mentions.push(Math.max(0, Math.round(m)));
    }
    return { dates: dates, search: search, mentions: mentions };
  }

  /* ---------- what has happened ---------- */
  function summarize(sim) {
    var s = sim.search, m = sim.mentions, n = s.length;
    var ma = movingAvg(s, 7), peakIdx = 6;
    for (var i = 6; i < n; i++) if (ma[i] > ma[peakIdx]) peakIdx = i;
    var last14 = s.slice(-14), fit14 = linreg(last14);
    return {
      start: mean(s.slice(0, 7)), now: mean(s.slice(-7)),
      monthAgo: mean(s.slice(n - 37, n - 30)),
      peak: ma[peakIdx], peakDate: sim.dates[peakIdx], peakDaysAgo: n - 1 - peakIdx,
      early: mean(s.slice(0, 14)), recent: mean(last14),
      change14: fit14.slope * 13 / mean(last14),
      mentionsStart: mean(m.slice(0, 7)), mentionsNow: mean(m.slice(-7)),
      mentionsMonthAgo: mean(m.slice(n - 37, n - 30))
    };
  }

  function classify(sum) {
    if (sum.change14 >= 0.08) return { status: "Rising", reason: "Up " + pct(sum.change14).slice(1) + " over the last two weeks." };
    if (sum.change14 <= -0.08) return { status: "Cooling", reason: "Down " + pct(sum.change14).slice(1) + " over the last two weeks." };
    if (sum.now >= 0.92 * sum.peak && sum.recent / sum.early >= 1.3)
      return { status: "At Peak", reason: "Near its 60-day high after a " + (sum.recent / sum.early).toFixed(1) + "× climb, and the climb has flattened." };
    if (sum.now < 0.8 * sum.peak) return { status: "Cooling", reason: Math.round((1 - sum.now / sum.peak) * 100) + "% below its peak and not recovering." };
    return { status: "Steady", reason: "Moved less than 8% either way over the last two weeks." };
  }

  /* ---------- where it is likely to go ---------- */
  // Damped trend: fit a straight line to the last 21 days, start from where that line ends today,
  // then add the daily slope again for each day ahead, but shrink its effect by DAMPING each day.
  function forecast(series, horizon) {
    var recent = series.slice(-FIT_DAYS), fit = linreg(recent);
    var level = fit.intercept + fit.slope * (FIT_DAYS - 1);
    var values = [], lo = [], hi = [], damp = 1, cum = 0;
    for (var k = 1; k <= horizon; k++) {
      damp *= DAMPING; cum += damp;
      var v = level + fit.slope * cum;
      var half = Z80 * fit.sd * Math.sqrt(1 + k / 7);
      values.push(clamp(v, 0, 100)); lo.push(clamp(v - half, 0, 100)); hi.push(clamp(v + half, 0, 100));
    }
    var end = values[horizon - 1];
    return { horizon: horizon, level: level, slope: fit.slope, sd: fit.sd, values: values, lo: lo, hi: hi,
             end: end, endLo: lo[horizon - 1], endHi: hi[horizon - 1], change: (end - level) / level };
  }

  function explainForecast(trend, fc, today) {
    var h = fc.horizon, endDate = addDays(today, h), slope = fc.slope;
    var pace = Math.abs(slope) < 0.15 ?"has been roughly flat (" + (slope >= 0 ? "+" : "−") + Math.abs(slope).toFixed(2) + " points a day)"
      : "has been " + (slope > 0 ? "rising" : "falling") + " by about " + Math.abs(slope).toFixed(1) + " points a day";
    var parts = [
      "Over the last " + FIT_DAYS + " days, search interest in " + lowerName(trend.name) + " " + pace + ".",
      "The forecast starts from today's smoothed level of " + Math.round(fc.level) + " and carries that pace forward, " +
        "but lets it fade by 10% each day (a damped trend), so the line levels off instead of running away.",
      "That gives about " + Math.round(fc.end) + " by " + fmtShort(endDate) + " (" + pct(fc.change) + " on today).",
      "The shaded band (" + Math.round(fc.endLo) + "–" + Math.round(fc.endHi) + " on " + fmtShort(endDate) + ") shows where interest could land if it keeps " +
        "wobbling as much as it has recently (typically ±" + fc.sd.toFixed(1) + " points a day). It widens the further ahead you look."
    ];
    if (h >= 30) parts.push("Past two weeks, most of the recent push has faded out of the calculation, so treat the 30-day number as a rough guide.");
    return parts.join(" ");
  }

  /* ---------- what to do this week ---------- */
  function stanceFor(status, fc) {
    if (status === "Rising") return fc.change > 0.05 ? "act" : "peak";
    if (status === "At Peak") return "peak";
    if (status === "Cooling") return "cool";
    if (fc.change >= 0.1) return "act";
    if (fc.change <= -0.1) return "cool";
    return "steady";
  }

  function weekendFrom(today) {
    var dow = today.getDay(); // 0 Sun … 6 Sat
    if (dow === 6) return { start: today, end: addDays(today, 1) };
    if (dow === 0) return { start: today, end: today };
    var fri = addDays(today, 5 - dow);
    return { start: fri, end: addDays(fri, 2) };
  }

  // ctx: { trend, fc, status, biz, budget, today, alt } where alt is the best rising trend to point to.
  function recommend(ctx) {
    var trend = ctx.trend, fc = ctx.fc, biz = ctx.biz, b = ctx.budget, today = ctx.today;
    var idea = trend.ideas[biz.id], stance = stanceFor(ctx.status, fc);
    var altName = ctx.alt ? lowerName(ctx.alt.name) : "a rising trend from the list";
    var h = fc.horizon, endDate = addDays(today, h), soon = addDays(today, 2);
    var wk = weekendFrom(today);
    var firstSale = stance === "act" && b.id === "low" ? wk.start : soon;
    var postDay = addDays(firstSale, -1) < today ? today : addDays(firstSale, -1);
    var unit = cap(biz.unit);
    var recs = [];

    /* 1. The offer */
    if (idea.fit === "low" && stance === "cool") {
      recs.push({ tag: "Offer", title: "Skip " + trend.short + " for now",
        what: "Interest is falling and it isn't a natural fit for " + aOrAn(biz.noun) + ", so it's not worth stock, staff time or ad money right now.",
        when: "This week", measure: "Nothing to track: save the effort for a rising trend" });
    } else if (idea.fit === "low") {
      recs.push({ tag: "Offer", title: "Borrow the buzz: " + idea.offer,
        what: "It isn't a natural product for " + aOrAn(biz.noun) + ", so don't stock it. Use the trend to get attention, then point people to what you already sell." +
          (b.id === "high" ? " With a bigger budget, team up with a nearby business that does sell it and promote each other." : ""),
        when: "One post, on " + fmtDay(postDay), measure: "Reach and saves compared with your average post, plus profile visits" });
    } else if (stance === "act") {
      recs.push(b.id === "low"
        ? { tag: "Offer", title: "Test " + idea.offer + " for one weekend",
            what: "Stock or set up only what you can sell in one weekend, and feature it " + biz.feature + ". Keep it simple: one option, one price.",
            when: "This weekend: " + fmtRange(wk.start, wk.end), measure: unit }
        : b.id === "medium"
        ? { tag: "Offer", title: "Run " + idea.offer + " for two weeks",
            what: "Order about two weeks of expected sales and give it a prime spot " + biz.feature + ". Try two variations to learn which one sells.",
            when: fmtRange(soon, addDays(soon, 13)), measure: unit + ", split by variation" }
        : { tag: "Offer", title: "Launch " + idea.offer + " as a featured line",
            what: "Stock it for the whole forecast window, add 2–3 variations, and feature it " + biz.feature + " and in your ads.",
            when: "From " + fmtDay(soon) + " through " + fmtDay(endDate), measure: unit + ", plus repeat purchases" });
    } else if (stance === "peak") {
      recs.push(b.id === "low"
        ? { tag: "Offer", title: "Offer " + idea.offer + " as a limited run",
            what: "Use stock you already have or can get without a minimum order, and say clearly that it ends on " + fmtDay(addDays(today, 7)) + ". A deadline helps it sell while interest is high.",
            when: fmtRange(addDays(today, 1), addDays(today, 7)), measure: unit + ". Stop early if less than half sells." }
        : b.id === "medium"
        ? { tag: "Offer", title: "Do a one-week limited edition of " + idea.offer,
            what: "Interest is close to its high point, so cap your order at about one week of sales and put the rest of the money into promotion rather than stock.",
            when: fmtRange(soon, addDays(soon, 6)), measure: unit }
        : { tag: "Offer", title: "Capture the peak with " + idea.offer + ", but cap stock",
            what: "Spend on visibility now and order no more than two weeks of sales. Avoid long commitments: the forecast is " + (fc.change >= 0.03 ? "only edging up" : "flat to falling") + ".",
            when: fmtRange(soon, addDays(soon, 13)), measure: unit + ", and weeks of stock left" });
    } else if (stance === "steady") {
      recs.push(b.id === "low"
        ? { tag: "Offer", title: "Add " + idea.offer + " as an everyday option",
            what: "Steady interest suits a low-key permanent item more than a big launch. Add it at your normal price and let it run.",
            when: "Start " + fmtDay(soon) + ", review on " + fmtDay(endDate), measure: unit + ", week by week" }
        : b.id === "medium"
        ? { tag: "Offer", title: "Bundle " + idea.offer + " with a bestseller",
            what: "Pair it with something that already sells well, at a small bundle saving, to lift basket size.",
            when: fmtRange(soon, endDate), measure: "Bundle sales and average basket size" }
        : { tag: "Offer", title: "Make " + idea.offer + " part of your core range",
            what: "Interest is stable, so it can carry more than a one-off: add a premium version or a couple of variations, and keep it available all season.",
            when: "Set up by " + fmtDay(addDays(today, 7)), measure: unit + ", plus repeat customers" });
    } else {
      recs.push(b.id === "low"
        ? { tag: "Offer", title: "Test " + idea.offer + " using existing stock only",
            what: "Don't buy new stock. Run a small test with what you already have, so you learn whether your customers still want it without any risk.",
            when: fmtRange(addDays(today, 1), addDays(today, 7)), measure: unit + ". Reorder only if more than 70% sells." }
        : b.id === "medium"
        ? { tag: "Offer", title: "Bundle " + idea.offer + " with a bestseller to clear stock",
            what: "Pair existing stock with something that sells well, at a small discount, to turn it into cash before interest drops further. Don't reorder yet.",
            when: fmtRange(soon, addDays(soon, 9)), measure: "Units cleared and margin per bundle" }
        : { tag: "Offer", title: "Pause new orders for " + idea.offer,
            what: "Hold purchase orders and sell through what you have. Move that budget to " + altName + ", which is still rising.",
            when: "Decide by " + fmtDay(addDays(today, 3)), measure: "Weeks of stock left, and sales per dollar spent on each trend" });
    }

    /* 2. Getting the word out */
    var skip = idea.fit === "low" && stance === "cool";
    if (skip || stance === "cool") {
      recs.push(b.id === "high" && !skip
        ? { tag: "Promote", title: "Shift ad spend to " + altName,
            what: "Cut ads tied to " + trend.short + " and test the same budget on " + altName + ", which is rising.",
            when: "Switch on " + fmtDay(soon), measure: "Cost per order on each, side by side" }
        : b.id === "medium" && !skip
        ? { tag: "Promote", title: "Offer the bundle to existing customers first",
            what: "Tell your regulars first, by email, your loyalty list or your usual social posts. No paid ads: a cooling trend rarely pays back ad spend.",
            when: "Announce on " + fmtDay(soon), measure: "Redemptions from existing customers" }
        : { tag: "Promote", title: "Mention it, don't make a campaign",
            what: skip ? "If customers ask about " + trend.short + ", answer in a Story, but don't plan content around it." :
              "Feature " + idea.show + " in a post or Story you were already planning. A cooling trend isn't worth a dedicated shoot.",
            when: "Any day this week", measure: "Questions and clicks it gets" });
    } else if (b.id === "low") {
      recs.push({ tag: "Promote", title: "Promote it with a short " + biz.channel.split(" and ")[0].split(" with ")[0],
        what: "Film a 15–30 second clip of " + idea.show + ". Name the trend in the on-screen text and caption, then share it to Stories twice more that week. No ad spend needed.",
        when: "Post on " + fmtDay(postDay) + (postDay < firstSale && idea.fit !== "low" ? ", the day before it goes on sale" : ""),
        measure: "Views, saves and shares compared with your average post, and how many customers mention it" });
    } else if (b.id === "medium") {
      recs.push({ tag: "Promote", title: "Boost your best clip with " + b.promo,
        what: "Post 2–3 short clips of " + idea.show + ", then put " + b.promo + " behind the one with the most saves, aimed at people nearby or similar to your followers.",
        when: "Post " + fmtRange(postDay, addDays(postDay, 3)) + ", then boost the winner for 5 days", measure: "Cost per click and cost per order from the boosted post" });
    } else {
      recs.push({ tag: "Promote", title: "Work with 2–3 local creators",
        what: "Ask each creator to make one video featuring " + idea.show + ", with their own discount code. Put " + b.promo + " in ads behind the best-performing video.",
        when: "Brief creators by " + fmtDay(addDays(today, 3)) + "; videos live within a week", measure: "Code redemptions per creator and cost per new customer" });
    }

    /* 3. Decide using the forecast */
    var fcLine = "about " + Math.round(fc.end) + " by " + fmtShort(endDate) + " (" + pct(fc.change) + ", range " + Math.round(fc.endLo) + "–" + Math.round(fc.endHi) + ")";
    if (stance === "act") {
      recs.push({ tag: "Plan", title: "Check results against the forecast on " + fmtDay(endDate),
        what: "The " + h + "-day forecast puts interest at " + fcLine + ". If your sales are keeping pace, " + b.scale +
          ". If sales are flat while interest rises, change the offer or price before adding stock.",
        when: fmtDay(endDate), measure: "Your weekly sales of it next to the trend's interest line" });
    } else if (stance === "peak") {
      recs.push({ tag: "Plan", title: "Plan your exit before it cools",
        what: "Interest is near its 60-day high and the " + h + "-day forecast " + (fc.change > 0.03 ? "edges up to" : fc.change < -0.03 ? "eases down to" : "holds at") +
          " " + fcLine + ". Sell through what you have by then and only reorder if weekly sales are still growing.",
        when: "Decide by " + fmtDay(addDays(today, 7)), measure: "Weekly sales and stock left" });
    } else if (stance === "steady") {
      recs.push({ tag: "Plan", title: "Protect your margin with a small price test",
        what: "The " + h + "-day forecast has interest at " + fcLine + ", so there's no rush. Try a 5–10% higher price for two weeks and see whether sales hold.",
        when: fmtRange(soon, addDays(soon, 13)), measure: "Units sold and gross margin, before and after" });
    } else {
      recs.push({ tag: "Plan", title: "Point your next spend at " + altName,
        what: "The " + h + "-day forecast has interest at " + fcLine + ". Put your " + b.spend + " toward " + altName + ", which is rising, rather than more " + trend.short + ".",
        when: "Decide by " + fmtDay(addDays(today, 7)), measure: "Sales per dollar spent on each trend" });
    }
    return { stance: stance, fit: idea.fit, items: recs };
  }

  /* ---------- one call that builds everything the page needs ---------- */
  function build(data, today) {
    today = startOfDay(today || new Date());
    return data.trends.map(function (t) {
      var sim = simulate(t, today), sum = summarize(sim), cls = classify(sum);
      return { trend: t, sim: sim, summary: sum, status: cls.status, reason: cls.reason };
    });
  }

  function bestRising(items, exceptId, bizId, horizon) {
    var rank = { core: 0, side: 1, low: 2 };
    var cands = items.filter(function (it) { return it.status === "Rising" && it.trend.id !== exceptId; });
    cands.sort(function (a, b) {
      var fa = rank[a.trend.ideas[bizId].fit], fb = rank[b.trend.ideas[bizId].fit];
      if (fa !== fb) return fa - fb;
      return forecast(b.sim.search, horizon).change - forecast(a.sim.search, horizon).change;
    });
    return cands[0] ? cands[0].trend : null;
  }

  root.TS_MODEL = {
    HISTORY_DAYS: HISTORY_DAYS, FIT_DAYS: FIT_DAYS, DAMPING: DAMPING,
    build: build, simulate: simulate, summarize: summarize, classify: classify,
    forecast: forecast, explainForecast: explainForecast, recommend: recommend, bestRising: bestRising,
    util: { lowerName: lowerName, aOrAn: aOrAn, mean: mean, max: max, addDays: addDays, fmtShort: fmtShort, fmtDay: fmtDay, pct: pct, startOfDay: startOfDay }
  };
})(typeof window !== "undefined" ? window : globalThis);
