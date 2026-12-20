/* Predicta prototype, Home page: one headline from each section, from js/biz-data.js (simulated). */
(function () {
  "use strict";
  var S = window.TS_SHELL, B = window.TS_BIZ, baht = S.baht, A = window.TS_AUTH;
  var $ = function (id) { return document.getElementById(id); };

  var h = new Date().getHours(), s = A && A.getSession();
  $("hello").textContent = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + (s ? ", " + s.name : "");

  // Marketing: the recommended campaign
  var F = B.marketing.featured;
  $("h-mkt").innerHTML = '<span data-count="' + baht(F.budget) + '">' + baht(F.budget) + "</span> campaign test";
  $("h-mkt-sub").textContent = F.title + ": " + F.days + "-day short-form video and pre-order list.";

  // Finance: closing cash for the recommended use of cash, payout on schedule
  var C = B.cash, base = C.onHand + C.expectedPayout - C.scheduledPayments, best = null;
  C.options.forEach(function (o) {
    if (o.spend && base - o.spend >= C.minReserve && (!best || o.futureRevenue - o.spend > best.futureRevenue - best.spend)) best = o;
  });
  $("h-fin").innerHTML = '<span data-count="' + baht(base - best.spend) + '">' + baht(base - best.spend) + "</span> closing cash";
  $("h-fin-sub").textContent = "Recommended: " + best.name.toLowerCase() + " (" + baht(best.spend) + "), keeping the " + baht(C.minReserve) + " reserve.";

  // Cybersecurity: the open alert
  var SEC = B.security;
  $("h-sec").innerHTML = '<span class="pill-alert sm">Action required</span> <span data-count="' + baht(SEC.exposure) + '">' + baht(SEC.exposure) + "</span> exposure";
  $("h-sec-sub").textContent = "Potential account takeover: payout destination change after a new-device sign-in.";

  S.initCounters(document.querySelector(".modules"));
})();
