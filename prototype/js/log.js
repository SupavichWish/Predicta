/* Predicta prototype: login log page. Uses TS_AUTH from js/auth.js. */
(function () {
  "use strict";
  var A = window.TS_AUTH;
  var $ = function (id) { return document.getElementById(id); };
  var esc = A.esc, filter = "all";

  A.addIcons();
  $("brand").innerHTML = A.logoHTML();

  function fmtTime(iso) {
    var d = new Date(iso);
    return {
      day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    };
  }
  function ago(iso) {
    var s = Math.round((Date.now() - new Date(iso)) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " d ago";
  }
  function kindOf(e) { return (A.events[e.event] || { kind: "out" }).kind; }
  function matches(e) {
    var k = kindOf(e);
    return filter === "all" || k === filter || (filter === "fail" && k === "lock");
  }

  function renderStats(log) {
    var signIns = log.filter(function (e) { return e.event === "success"; });
    var fails = log.filter(function (e) { return kindOf(e) === "fail"; }).length;
    var pauses = log.filter(function (e) { return e.event === "locked"; }).length;
    var last = signIns[0];
    var cards = [
      ["Sign-ins", String(signIns.length), "on this device"],
      ["Failed tries", String(fails), fails ? "wrong username or password" : "none so far"],
      ["Pauses", String(pauses), "after " + A.maxFails + " wrong tries"],
      ["Last sign-in", last ? ago(last.t) : "–", last ? esc(last.user) + " · " + esc(last.device) : "no sign-ins yet"]
    ];
    $("log-stats").innerHTML = cards.map(function (c, i) {
      return '<div class="stat" style="--i:' + i + '"><span class="k">' + c[0] + '</span><span class="v">' + c[1] + '</span><span class="s">' + c[2] + "</span></div>";
    }).join("");
  }

  function render() {
    var log = A.getLog(), rows = log.filter(matches);
    renderStats(log);
    $("log-count").textContent = rows.length + (rows.length === 1 ? " event" : " events") + (filter === "all" ? "" : " shown of " + log.length);
    $("log-body").innerHTML = rows.map(function (e, i) {
      var ev = A.events[e.event] || { label: e.event, kind: "out" }, t = fmtTime(e.t);
      return '<tr class="k-' + ev.kind + '" style="--i:' + Math.min(i, 12) + '">' +
        '<td data-label="Time"><span class="t-day">' + t.day + '</span> <span class="t-time">' + t.time + "</span></td>" +
        '<td data-label="Account">' + (e.user ? "<b>" + esc(e.user) + "</b>" : '<span class="muted">(blank)</span>') + "</td>" +
        '<td data-label="Event"><span class="ev ev-' + ev.kind + '">' + esc(ev.label) + "</span></td>" +
        '<td data-label="Device">' + esc(e.device || "") + "</td>" +
        '<td data-label="Details" class="muted">' + esc(e.detail || "") + "</td></tr>";
    }).join("");
    $("log-empty").hidden = rows.length > 0;
    $("log-empty").textContent = log.length ? "No events of this kind yet." : "No events yet. Sign-ins and failed tries will appear here.";
    $("export").disabled = $("clear").disabled = log.length === 0;
  }

  // Filter buttons
  Array.prototype.forEach.call($("log-filter").querySelectorAll("button"), function (b) {
    b.addEventListener("click", function () {
      filter = b.dataset.f;
      Array.prototype.forEach.call($("log-filter").querySelectorAll("button"), function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      render();
    });
  });

  $("export").addEventListener("click", function () {
    var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = [["Time (ISO)", "Account", "Event", "Device", "Details"].map(q).join(",")].concat(
      A.getLog().map(function (e) { return [e.t, e.user, (A.events[e.event] || {}).label || e.event, e.device, e.detail].map(q).join(","); }));
    var url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv" }));
    var a = document.createElement("a");
    a.href = url; a.download = "predicta-login-log.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  $("clear").addEventListener("click", function () {
    if (!confirm("Clear the whole login log on this device? This can't be undone.")) return;
    A.clearLog(); render();
  });

  // Other tabs signing in or out update this page
  window.addEventListener("storage", function (e) { if (e.key === "predicta-login-log") render(); });

  render();
})();
