/* Predicta prototype, Cybersecurity page: business security alert, monitoring dashboard and the login log.
   Services and alerts come from js/biz-data.js (simulated). The login rows come from js/auth.js (this browser). */
(function () {
  "use strict";
  var S = window.TS_SHELL, A = window.TS_AUTH, SEC = window.TS_BIZ.security, esc = S.esc, baht = S.baht;
  var $ = function (id) { return document.getElementById(id); };
  var LABEL = { normal: "Normal", review: "Review", risk: "At risk" };
  function stateHTML(st) { return '<span class="state st-' + st + '"><i aria-hidden="true"></i>' + LABEL[st] + "</span>"; }

  /* ---------- function tiles, exposure and timeline ---------- */
  $("fn-tiles").innerHTML = SEC.functions.map(function (f, i) {
    return '<div class="fn-tile" style="--i:' + i + '"><span class="k">' + esc(f.name) + "</span>" + stateHTML(f.state) + "</div>";
  }).join("");
  S.countTo($("exposure"), baht(SEC.exposure), "฿0");
  $("timeline").innerHTML = SEC.timeline.map(function (t, i) {
    return '<li style="--i:' + i + '"><span class="tl-n">' + (i + 1) + '</span><div><b>' + esc(t.title) + '</b><span class="muted">' + esc(t.where) + " · " + esc(t.time) + "</span></div></li>";
  }).join("");

  /* ---------- review payout details ---------- */
  var P = SEC.payout, panel = $("payout-panel"), btn = $("review-btn");
  panel.innerHTML =
    "<dl>" +
      "<div><dt>Payout</dt><dd>" + baht(P.amount) + " · due " + esc(P.due) + "</dd></div>" +
      "<div><dt>Current destination</dt><dd>" + esc(P.from) + "</dd></div>" +
      '<div><dt>Requested change</dt><dd class="bad">' + esc(P.to) + "</dd></div>" +
      "<div><dt>Requested from</dt><dd>" + esc(P.device) + " · 09:46</dd></div>" +
      "<div><dt>Status</dt><dd>" + esc(P.status) + "</dd></div>" +
    "</dl>" +
    '<p class="steps-title">Suggested next steps</p>' +
    '<ol class="steps"><li>Don\'t approve the destination change until you have checked it with the marketplace.</li>' +
    "<li>Change the marketplace password and sign out other devices.</li>" +
    "<li>Turn on two-step verification for the seller account.</li>" +
    "<li>Check the cash plan without this payout before committing to new spending.</li></ol>";
  btn.addEventListener("click", function () {
    var open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Hide payout details" : "Review payout details";
  });

  /* ---------- the prototype's own sign-ins, as one more monitored function ---------- */
  function loginRow() {
    var log = A.getLog(), dayAgo = Date.now() - 864e5;
    var fails = log.filter(function (e) { var k = (A.events[e.event] || {}).kind; return (k === "fail" || k === "lock") && new Date(e.t) > dayAgo; }).length;
    var last = log[0];
    return { fn: "Predicta sign-in", provider: "This prototype", reported: fails ? fails + " failed tr" + (fails === 1 ? "y" : "ies") + " in 24 h" : "No failed tries",
             reportedKind: fails ? "warn" : "ok", state: fails >= 3 ? "review" : "normal", source: "Login log (this browser)",
             updated: last ? S.clock(new Date(last.t)) : "—", detail: last ? "Last event: " + (A.events[last.event] || { label: last.event }).label.toLowerCase() : "No events yet", link: "log.html" };
  }

  /* ---------- monitoring dashboard ---------- */
  function rows() { return SEC.services.concat([loginRow()]); }
  function renderTable(flash) {
    $("mon-body").innerHTML = rows().map(function (r, i) {
      return '<tr class="row-' + r.state + (flash ? " flash" : "") + '" style="--i:' + i + '">' +
        '<td data-label="Function"><b>' + esc(r.fn) + "</b></td>" +
        '<td data-label="Service">' + esc(r.provider) + "</td>" +
        '<td data-label="Provider says"><span class="rep rep-' + r.reportedKind + '">' + esc(r.reported) + "</span></td>" +
        '<td data-label="Assessment"><div>' + stateHTML(r.state) + '<span class="muted small row-detail">' + esc(r.detail) + "</span></div></td>" +
        '<td data-label="Source">' + (r.link ? '<a href="' + r.link + '">' + esc(r.source) + "</a>" : esc(r.source)) + "</td>" +
        '<td data-label="Updated" class="t-time">' + (r.updated === "—" ? "—" : "Today " + esc(r.updated)) + "</td></tr>";
    }).join("");
  }

  function renderAffected() {
    var list = rows().filter(function (r) { return r.state !== "normal"; });
    var order = { risk: 0, review: 1 };
    list.sort(function (a, b) { return order[a.state] - order[b.state]; });
    $("aff-list").innerHTML = list.map(function (r, i) {
      return '<li style="--i:' + i + '">' + stateHTML(r.state) + "<div><b>" + esc(r.fn) + '</b><span class="muted small">' + esc(r.detail) + "</span></div></li>";
    }).join("") + '<li class="aff-ok"><span class="state st-normal"><i aria-hidden="true"></i>Normal</span><div><b>' +
      (rows().length - list.length) + ' other functions</b><span class="muted small">No issues found</span></div></li>';
  }

  $("src-list").innerHTML = SEC.sources.map(function (s) {
    var cls = s.kind === "Not connected" ? "off" : s.kind === "This browser" ? "local" : "sim";
    return '<li><div><b>' + esc(s.name) + '</b><span class="muted small">' + esc(s.note) + '</span></div><span class="src-kind ' + cls + '">' + esc(s.kind) + "</span></li>";
  }).join("");

  var checked = $("checked");
  function stamp() { checked.textContent = "Last checked " + new Date().toLocaleTimeString("en-GB"); }
  $("refresh").addEventListener("click", function () {
    var b = this;
    b.disabled = true; b.classList.add("spinning"); checked.textContent = "Checking services…";
    setTimeout(function () { renderTable(true); renderAffected(); renderLog(); stamp(); b.disabled = false; b.classList.remove("spinning"); }, 900);
  });

  /* ---------- login log (newest 6) ---------- */
  function renderLog() {
    var log = A.getLog(), dayAgo = Date.now() - 864e5;
    var count = function (kinds) { return log.filter(function (e) { return kinds.indexOf((A.events[e.event] || {}).kind) >= 0 && new Date(e.t) > dayAgo; }).length; };
    var s = A.getSession();
    var stats = [
      ["Sign-ins, 24 h", String(count(["ok"])), "on this device"],
      ["Failed tries, 24 h", String(count(["fail", "lock"])), "wrong password, unknown account or paused"],
      ["Signed in now", s ? s.name : "—", s ? "as " + s.user : ""],
      ["Events kept", String(log.length), "newest 200 on this device"]
    ];
    $("ll-stats").innerHTML = stats.map(function (st, i) {
      return '<div class="stat" style="--i:' + i + '"><span class="k">' + esc(st[0]) + '</span><span class="v">' + esc(st[1]) + '</span><span class="s">' + esc(st[2]) + "</span></div>";
    }).join("");
    var recent = log.slice(0, 6);
    $("ll-empty").hidden = recent.length > 0;
    $("ll-body").innerHTML = recent.map(function (e, i) {
      var ev = A.events[e.event] || { label: e.event, kind: "out" }, d = new Date(e.t);
      return '<tr class="k-' + ev.kind + '" style="--i:' + i + '">' +
        '<td data-label="Time" class="t-time">' + esc(d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("en-GB")) + "</td>" +
        '<td data-label="Account">' + esc(e.user || "—") + "</td>" +
        '<td data-label="Event"><span class="ev ev-' + ev.kind + '">' + esc(ev.label) + "</span></td>" +
        '<td data-label="Device">' + esc(e.device) + "</td>" +
        '<td data-label="Details">' + esc(e.detail) + "</td></tr>";
    }).join("");
  }

  renderTable(false);
  renderAffected();
  renderLog();
  stamp();
})();
