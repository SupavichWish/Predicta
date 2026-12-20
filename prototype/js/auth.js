/* Predicta prototype: demo sign-in and login log.
   Everything here lives in this browser (sessionStorage / localStorage). There is no server, so this is a
   demonstration of the flow, not real security: anyone can read these demo passwords in the page source.

   Load it in <head>. With the data-require-login attribute it sends visitors who are not signed in to
   login.html before the page draws:  <script src="js/auth.js" data-require-login></script>  */
(function () {
  "use strict";

  /* ---------- Demo accounts: edit here ---------- */
  var ACCOUNTS = [
    { user: "demo",   pass: "predicta",   name: "Demo user" },
    { user: "nexora", pass: "nexora2026", name: "Nexora team" }
  ];
  var MAX_FAILS = 5;             // wrong tries in a row before a pause
  var PAUSE_MS = 30 * 1000;      // length of that pause
  var REMEMBER_MS = 7 * 864e5;   // "keep me signed in" lasts 7 days
  var LOG_LIMIT = 200;           // newest events kept in the log

  var K_SESSION = "predicta-session", K_LOG = "predicta-login-log", K_LOCK = "predicta-lock";
  // Only these, so ?next= can't send people elsewhere
  var NEXT_PAGES = { dashboard: "/prototype", marketing: "marketing.html", finance: "finance.html", security: "security.html", log: "log.html" };
  function pageKey() {
    var m = location.pathname.match(/(marketing|finance|security|log)\.html$/);
    return m ? m[1] : "dashboard";
  }

  /* ---------- storage that never throws (private mode, blocked storage) ---------- */
  function read(store, key) { try { return JSON.parse(store.getItem(key)); } catch (e) { return null; } }
  function write(store, key, val) { try { store.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ } }
  function drop(store, key) { try { store.removeItem(key); } catch (e) { /* ignore */ } }
  var LS = window.localStorage, SS = window.sessionStorage;

  function findAccount(user) {
    var u = String(user || "").trim().toLowerCase();
    return ACCOUNTS.filter(function (a) { return a.user === u; })[0] || null;
  }

  /* ---------- device label, e.g. "Chrome on Windows" ---------- */
  function device() {
    var ua = navigator.userAgent, b = "Browser", os = "";
    if (/Edg\//.test(ua)) b = "Edge";
    else if (/OPR\/|Opera/.test(ua)) b = "Opera";
    else if (/SamsungBrowser/.test(ua)) b = "Samsung Internet";
    else if (/Firefox\/|FxiOS/.test(ua)) b = "Firefox";
    else if (/Chrome\/|CriOS/.test(ua)) b = "Chrome";
    else if (/Safari\//.test(ua)) b = "Safari";
    if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
    else if (/Android/.test(ua)) os = "Android";
    else if (/Windows/.test(ua)) os = "Windows";
    else if (/CrOS/.test(ua)) os = "ChromeOS";
    else if (/Mac OS X|Macintosh/.test(ua)) os = navigator.maxTouchPoints > 1 ? "iPadOS" : "macOS";
    else if (/Linux/.test(ua)) os = "Linux";
    return os ? b + " on " + os : b;
  }

  /* ---------- login log ---------- */
  var EVENTS = {
    "success":        { label: "Signed in",        kind: "ok" },
    "wrong-password": { label: "Wrong password",   kind: "fail" },
    "unknown-user":   { label: "Unknown account",  kind: "fail" },
    "locked":         { label: "Paused",           kind: "lock" },
    "signout":        { label: "Signed out",       kind: "out" },
    "expired":        { label: "Session expired",  kind: "out" }
  };
  function getLog() { var l = read(LS, K_LOG); return Array.isArray(l) ? l : []; }
  function addLog(event, user, detail) {
    var log = getLog();
    // The password typed is never stored; only the account name entered.
    log.unshift({ t: new Date().toISOString(), event: event, user: String(user || "").trim().slice(0, 40), device: device(), detail: detail || "" });
    write(LS, K_LOG, log.slice(0, LOG_LIMIT));
  }
  function clearLog() { drop(LS, K_LOG); }

  /* ---------- session ---------- */
  function getSession() {
    var s = read(SS, K_SESSION) || read(LS, K_SESSION);
    if (!s || !findAccount(s.user)) return null;
    if (s.exp && Date.now() > s.exp) {
      drop(LS, K_SESSION); drop(SS, K_SESSION);
      addLog("expired", s.user, "Kept-signed-in period ended");
      return null;
    }
    return s;
  }

  function lockState() {
    var l = read(LS, K_LOCK) || { fails: 0, until: 0 };
    return { fails: l.fails || 0, until: l.until || 0 };
  }

  /* Returns { ok: true, session } or { ok: false, reason: "invalid" | "locked", left, wait } */
  function signIn(user, pass, remember) {
    var now = Date.now(), lock = lockState(), typed = String(user || "").trim();
    if (lock.until > now) {
      var wait = Math.ceil((lock.until - now) / 1000);
      addLog("locked", typed, "Tried during a pause (" + wait + " s left)");
      return { ok: false, reason: "locked", wait: wait };
    }
    var acc = findAccount(typed);
    if (!acc || acc.pass !== String(pass)) {
      lock.fails += 1;
      addLog(acc ? "wrong-password" : "unknown-user", typed, "Try " + lock.fails + " of " + MAX_FAILS);
      if (lock.fails >= MAX_FAILS) {
        write(LS, K_LOCK, { fails: 0, until: now + PAUSE_MS });
        addLog("locked", typed, MAX_FAILS + " wrong tries: paused for " + PAUSE_MS / 1000 + " s");
        return { ok: false, reason: "locked", wait: PAUSE_MS / 1000 };
      }
      write(LS, K_LOCK, lock);
      return { ok: false, reason: "invalid", left: MAX_FAILS - lock.fails };
    }
    drop(LS, K_LOCK);
    var session = { user: acc.user, name: acc.name, at: now };
    if (remember) { session.exp = now + REMEMBER_MS; write(LS, K_SESSION, session); drop(SS, K_SESSION); }
    else { write(SS, K_SESSION, session); drop(LS, K_SESSION); }
    addLog("success", acc.user, remember ? "Kept signed in for 7 days" : "This browser session only");
    return { ok: true, session: session };
  }

  function duration(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return "under a minute";
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60), r = m % 60;
    return h + " h" + (r ? " " + r + " min" : "");
  }

  function signOut() {
    var s = getSession();
    if (s) addLog("signout", s.user, "After " + duration(Date.now() - s.at));
    drop(LS, K_SESSION); drop(SS, K_SESSION);
    try { SS.removeItem("predicta-intro"); } catch (e) { /* ignore */ }
    location.replace("login.html");
  }

  function nextUrl(param) { return NEXT_PAGES[param] || NEXT_PAGES.dashboard; }

  /* ---------- branding helpers shared by the login and log pages ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function brand() { return window.TS_BRAND || { name: "Predicta" }; }
  function logoHTML() {
    var B = brand();
    return (B.mark ? '<img class="mark" src="' + esc(B.mark) + '" alt="">' : "") +
      (B.wordmark ? '<img class="wordmark" src="' + esc(B.wordmark) + '" alt="' + esc(B.name) + '">'
                  : '<span class="name">' + esc(B.name) + "</span>");
  }
  function addIcons() {
    var B = brand();
    [["icon", B.icon], ["apple-touch-icon", B.appleIcon || B.icon]].forEach(function (p) {
      if (!p[1]) return;
      var l = document.createElement("link"); l.rel = p[0]; l.href = p[1]; document.head.appendChild(l);
    });
  }

  /* ---------- account menu in the top bar (any page with <span id="account">) ---------- */
  function mountAccount() {
    var host = document.getElementById("account"), s = getSession();
    if (!host || !s) return;
    host.className = "account";
    host.innerHTML =
      '<button type="button" class="account-btn" aria-haspopup="true" aria-expanded="false" aria-controls="account-menu">' +
        '<span class="avatar" aria-hidden="true">' + esc(s.name.charAt(0)) + "</span>" +
        '<span class="account-name">' + esc(s.name) + "</span>" +
        '<svg class="caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>' +
      "</button>" +
      '<div class="account-menu" id="account-menu" hidden>' +
        '<div class="account-who"><b>' + esc(s.name) + "</b><span>Signed in as " + esc(s.user) + "</span></div>" +
        '<a href="/prototype">Home</a>' +
        '<a href="security.html">Cybersecurity</a>' +
        '<a href="log.html">Login log</a>' +
        '<button type="button" data-signout>Sign out</button>' +
      "</div>";
    var btn = host.querySelector(".account-btn"), menu = host.querySelector(".account-menu");
    function setOpen(open) {
      btn.setAttribute("aria-expanded", String(open));
      menu.hidden = !open;
      host.classList.toggle("open", open);
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); setOpen(menu.hidden); });
    document.addEventListener("click", function (e) { if (!host.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setOpen(false); btn.focus(); } });
    menu.querySelector("[data-signout]").addEventListener("click", signOut);
  }

  window.TS_AUTH = {
    accounts: ACCOUNTS.map(function (a) { return { user: a.user, pass: a.pass, name: a.name }; }),
    maxFails: MAX_FAILS,
    events: EVENTS,
    getSession: getSession, signIn: signIn, signOut: signOut, lockState: lockState,
    getLog: getLog, clearLog: clearLog, nextUrl: nextUrl,
    logoHTML: logoHTML, addIcons: addIcons, esc: esc
  };

  /* ---------- gate: runs before the page draws ---------- */
  var me = document.currentScript, gated = !!(me && me.hasAttribute("data-require-login"));
  function toLogin() {
    location.replace("login.html?next=" + pageKey());
    document.documentElement.style.visibility = "hidden"; // no flash of the page while leaving
  }
  if (gated && !getSession()) { toLogin(); return; }
  // Back button after signing out can restore the page from the browser's cache: check again.
  if (gated) window.addEventListener("pageshow", function (e) { if (e.persisted && !getSession()) toLogin(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountAccount);
  else mountAccount();
})();
