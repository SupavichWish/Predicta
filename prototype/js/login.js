/* Predicta prototype: login page. Uses TS_AUTH from js/auth.js. */
(function () {
  "use strict";
  var A = window.TS_AUTH, B = window.TS_BRAND || {};
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var next = A.nextUrl(new URLSearchParams(location.search).get("next"));

  // Already signed in: go straight on.
  if (A.getSession()) { location.replace(next); return; }

  A.addIcons();
  $("auth-logo").innerHTML = A.logoHTML();
  var maker = $("auth-maker");
  if (B.company && B.company.logo) { maker.src = B.company.logo; maker.alt = B.company.name; } else maker.remove();

  // Demo accounts: click to fill the form
  $("demo-accounts").innerHTML = A.accounts.map(function (a) {
    return '<button type="button" class="demo-acc" data-user="' + A.esc(a.user) + '" data-pass="' + A.esc(a.pass) + '">' +
      '<span class="avatar" aria-hidden="true">' + A.esc(a.name.charAt(0)) + "</span>" +
      "<span><b>" + A.esc(a.name) + "</b><code>" + A.esc(a.user) + " / " + A.esc(a.pass) + "</code></span></button>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".demo-acc"), function (b) {
    b.addEventListener("click", function () {
      $("user").value = b.dataset.user; $("pass").value = b.dataset.pass;
      hideError(); $("submit").focus();
    });
  });

  // Show / hide password
  $("pass-toggle").addEventListener("click", function () {
    var shown = $("pass").type === "text";
    $("pass").type = shown ? "password" : "text";
    this.textContent = shown ? "Show" : "Hide";
    this.setAttribute("aria-pressed", String(!shown));
  });

  var form = $("login-form"), err = $("auth-error"), submit = $("submit"), timer = null;
  function hideError() { err.hidden = true; form.classList.remove("has-error"); }
  function showError(msg) {
    err.textContent = msg; err.hidden = false;
    form.classList.add("has-error");
    if (!reduceMotion.matches) { form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake"); }
  }
  function countdown(sec) {
    clearInterval(timer);
    submit.disabled = true;
    var left = sec;
    var tick = function () {
      if (left <= 0) { clearInterval(timer); submit.disabled = false; submit.querySelector(".btn-label").textContent = "Sign in"; hideError(); return; }
      submit.querySelector(".btn-label").textContent = "Try again in " + left + " s";
      left--;
    };
    tick(); timer = setInterval(tick, 1000);
  }

  // A pause still running from earlier tries
  var lock = A.lockState();
  if (lock.until > Date.now()) {
    showError("Too many wrong tries. Sign-in is paused for a moment.");
    countdown(Math.ceil((lock.until - Date.now()) / 1000));
  }

  ["user", "pass"].forEach(function (id) { $(id).addEventListener("input", function () { if (!submit.disabled) hideError(); }); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submit.disabled) return;
    var user = $("user").value.trim(), pass = $("pass").value;
    if (!user || !pass) { showError(!user ? "Enter your username." : "Enter your password."); $(!user ? "user" : "pass").focus(); return; }

    form.classList.add("busy"); submit.disabled = true;
    // A short pause so the check feels like a real sign-in
    setTimeout(function () {
      var res = A.signIn(user, pass, $("remember").checked);
      form.classList.remove("busy");
      if (res.ok) {
        form.classList.add("done");
        submit.querySelector(".btn-label").textContent = "Welcome, " + res.session.name;
        setTimeout(function () { location.replace(next); }, reduceMotion.matches ? 0 : 650);
        return;
      }
      submit.disabled = false;
      if (res.reason === "locked") {
        showError("Too many wrong tries. Sign-in is paused for " + res.wait + " seconds.");
        countdown(res.wait);
      } else {
        showError("That username and password don't match." + (res.left <= 2 ? " " + res.left + (res.left === 1 ? " try" : " tries") + " left before a short pause." : ""));
        $("pass").select();
      }
    }, reduceMotion.matches ? 0 : 550);
  });

  $("user").focus();
})();
