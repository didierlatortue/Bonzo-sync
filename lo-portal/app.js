/* Turtur Home Loans — LO Portal front-end (served by bonzo-sync at /lo-portal/app.js) */
(function () {
  "use strict";
  var SCRIPT = document.currentScript || (function () { var s = document.querySelectorAll("script[src*='/lo-portal/app.js']"); return s[s.length - 1]; })();
  var API = (SCRIPT && SCRIPT.src ? new URL(SCRIPT.src).origin : "https://bonzo-sync.onrender.com") + "/lo-portal";
  var ROOT = document.getElementById("lo-portal");
  if (!ROOT) { ROOT = document.createElement("div"); ROOT.id = "lo-portal"; document.body.appendChild(ROOT); }
  ROOT.removeAttribute("style"); // drop the WordPress loading-placeholder styling
  var TOKEN_KEY = "thl_lo_token";
  var cfg = null, stripeJs = null, activeCheckout = null, ME = null;

  // ---------- styles (matches turturhomeloans.com: Prata / Montserrat / Crimson Text, navy #0A375F, blue #3D8CC8) ----------
  (function () {
    if (document.querySelector("link[data-lo-fonts]")) return;
    var l = document.createElement("link"); l.rel = "stylesheet"; l.setAttribute("data-lo-fonts", "1");
    l.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Prata&family=Crimson+Text:wght@400;600&display=swap";
    document.head.appendChild(l);
  })();
  var LOGO = "https://turturhomeloans.com/wp-content/uploads/2026/01/TurturHomeLoans-Logo-Horz-Main-e1778185862773-768x195.png";
  var css = "" +
    "html,body{margin:0;padding:0;background:#fff}" +
    "#lo-portal{--navy:#0A375F;--head:#13263A;--blue:#3D8CC8;--blue-d:#2f78ae;--light:#D1DFE9;--soft:#EEF4F9;--ink:#434A56;--muted:#6b7480;--line:#D1DFE9;--ok:#1f7a4d;--warn:#9a5a00;--bad:#b42318;" +
    "font-family:Montserrat,sans-serif!important;color:var(--ink)!important;background:#fff!important;min-height:100vh;display:flex;flex-direction:column;text-align:left;box-sizing:border-box;font-size:16px;line-height:1.55;padding:0!important}" +
    "#lo-portal *{box-sizing:border-box}" +
    "#lo-portal .lp-top{background:#fff;padding:18px 16px;text-align:center;border-bottom:1px solid var(--light)}" +
    "#lo-portal .lp-top img{display:block;margin:0 auto;width:260px;max-width:70vw;height:auto}" +
    "#lo-portal .lp-main{flex:1 0 auto;background:linear-gradient(180deg,#fff 0,var(--soft) 100%);padding:28px 0 48px}" +
    "#lo-portal .lp-wrap{max-width:880px;margin:0 auto;padding:0 16px}" +
    "#lo-portal .lp-card{background:#fff;border:2px solid var(--navy);border-radius:14px;padding:22px;margin:0 0 18px;box-shadow:0 6px 18px rgba(10,55,95,.08)}" +
    "#lo-portal h1,#lo-portal h2{font-family:Prata,serif;color:var(--head);font-weight:600;letter-spacing:-.2px}" +
    "#lo-portal h1{font-size:28px;line-height:1.2;margin:0 0 10px}#lo-portal h2{font-size:21px;margin:0 0 12px}" +
    "#lo-portal p{margin:0 0 12px}#lo-portal .lp-muted{color:var(--muted);font-size:14px}" +
    "#lo-portal label{display:block;font-size:14px;font-weight:600;color:var(--navy);margin:12px 0 4px}" +
    "#lo-portal input[type=text],#lo-portal input[type=email],#lo-portal input[type=tel],#lo-portal input[type=password]{width:100%;padding:11px 13px;border:1px solid #9fb3c6;border-radius:4px;font-family:Montserrat,sans-serif;font-size:16px;background:#fff;color:var(--head)}" +
    "#lo-portal input:focus{outline:2px solid var(--blue);outline-offset:1px;border-color:var(--blue)}" +
    "#lo-portal .lp-row{display:flex;gap:12px;flex-wrap:wrap}#lo-portal .lp-row>div{flex:1 1 220px}" +
    "#lo-portal button.lp-btn{background:var(--blue);color:#fff;border:2px solid var(--blue);border-radius:20px;padding:10px 22px;font-family:Montserrat,sans-serif;font-size:15px;font-weight:700;cursor:pointer;margin:14px 8px 0 0}" +
    "#lo-portal button.lp-btn:hover{background:var(--blue-d);border-color:var(--blue-d)}" +
    "#lo-portal button.lp-btn:disabled{opacity:.55;cursor:default}" +
    "#lo-portal button.lp-sec{background:#fff;color:var(--blue)}#lo-portal button.lp-sec:hover{background:var(--soft);color:var(--navy)}" +
    "#lo-portal button.lp-danger{background:#fff;color:var(--bad);border-color:var(--bad)}#lo-portal button.lp-danger:hover{background:#fdecea}" +
    "#lo-portal button.lp-link{background:none;border:0;color:var(--blue);text-decoration:underline;cursor:pointer;padding:0;font-family:Montserrat,sans-serif;font-size:14px;margin-top:12px}" +
    "#lo-portal .lp-err{background:#fdecea;color:var(--bad);border-radius:6px;padding:10px 12px;margin:12px 0 0;font-size:14px}" +
    "#lo-portal .lp-okmsg{background:#e8f5ee;color:var(--ok);border:1px solid #bfe3cf;border-radius:8px;padding:10px 12px;margin:0 0 18px;font-size:14px}" +
    "#lo-portal .lp-terms{white-space:pre-wrap;font-size:13px;border:1px solid var(--line);border-radius:6px;padding:12px;max-height:220px;overflow:auto;background:var(--soft);color:var(--head)}" +
    "#lo-portal .lp-check{display:flex;gap:10px;align-items:flex-start;font-weight:500;color:var(--ink);margin-top:12px}#lo-portal .lp-check input{margin-top:4px;width:18px;height:18px;flex:none;accent-color:var(--blue);appearance:auto;-webkit-appearance:checkbox;opacity:1;position:static}" +
    "#lo-portal table{width:100%;border-collapse:collapse;font-size:14px}#lo-portal th,#lo-portal td{text-align:left;padding:9px 6px;border-bottom:1px solid var(--line)}#lo-portal th{color:var(--navy);font-weight:600}" +
    "#lo-portal td a{color:var(--blue)}" +
    "#lo-portal .lp-scroll{overflow-x:auto}" +
    "#lo-portal .lp-badge{display:inline-block;border-radius:999px;padding:3px 12px;font-size:13px;font-weight:600}" +
    "#lo-portal .b-ok{background:#e8f5ee;color:var(--ok)}#lo-portal .b-warn{background:#fff4e0;color:var(--warn)}#lo-portal .b-bad{background:#fdecea;color:var(--bad)}" +
    "#lo-portal .lp-items div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px dashed var(--line);color:var(--head)}" +
    "#lo-portal .lp-test{background:#fff4e0;color:var(--warn);text-align:center;font-size:13px;padding:8px;font-weight:600;border-radius:8px;margin:0 0 18px}" +
    "#lo-portal .lp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}#lo-portal .lp-grid .lp-card{margin:0}" +
    "#lo-portal .lp-grid{margin-bottom:18px}" +
    "#lo-portal .lp-big{font-family:Prata,serif;font-size:24px;color:var(--head)}" +
    "#lo-portal .lp-hello{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}#lo-portal .lp-hello button{margin-top:0}" +
    "#lo-portal .lp-checkout{min-height:120px;margin-top:12px}" +
    "#lo-portal .lp-foot{background:var(--navy);color:#fff;padding:26px 16px}" +
    "#lo-portal .lp-foot-in{max-width:1100px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px 28px;flex-wrap:wrap}" +
    "#lo-portal .lp-foot-name{font-family:'Crimson Text',serif;font-size:32px;line-height:1.1;margin-right:18px}" +
    "#lo-portal .lp-foot-nmls{font-size:19px}" +
    "#lo-portal .lp-foot-left{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 0}" +
    "#lo-portal .lp-foot-ehl{font-size:16px}" +
    /* hard resets against the WordPress theme's global element styles */
    "#lo-portal h1,#lo-portal h2{font-family:Prata,serif!important;color:var(--head)!important;text-transform:none!important}" +
    "#lo-portal h1{font-size:30px!important;line-height:1.2!important;margin:0 0 10px!important}" +
    "#lo-portal h2{font-size:21px!important;line-height:1.3!important;margin:0 0 12px!important}" +
    "#lo-portal p,#lo-portal label,#lo-portal span,#lo-portal div,#lo-portal td,#lo-portal th,#lo-portal a,#lo-portal input,#lo-portal button{font-family:Montserrat,sans-serif}" +
    "#lo-portal label{font-family:Montserrat,sans-serif!important;font-size:14px!important;line-height:1.4!important}" +
    "#lo-portal input[type=text],#lo-portal input[type=email],#lo-portal input[type=tel],#lo-portal input[type=password]{margin:0!important;height:auto!important;box-shadow:none!important;line-height:1.4!important}" +
    "#lo-portal table,#lo-portal th,#lo-portal td{border:0!important;background:transparent!important}" +
    "#lo-portal th,#lo-portal td{border-bottom:1px solid var(--line)!important;padding:9px 8px!important;font-size:14px!important}" +
    "#lo-portal table{margin:0!important}" +
    "#lo-portal .lp-big{font-family:Prata,serif!important}#lo-portal .lp-foot-name{font-family:'Crimson Text',serif!important}" +
    "#lo-portal .lp-doc{max-height:380px;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:14px;background:#fff}#lo-portal .lp-dp{font-size:13px;margin:0 0 9px;white-space:pre-wrap}#lo-portal .lp-dh{font-size:14px;font-weight:700;color:var(--navy);margin:14px 0 6px}#lo-portal .lp-pad{width:100%;max-width:600px;height:auto;border:1px dashed var(--navy);border-radius:6px;background:#fff;touch-action:none;display:block}#lo-portal .lp-devrow{margin:12px 0}#lo-portal input[type=file]{display:block;margin:6px 0}" +
    "#lo-portal .lp-wide{max-width:1180px}" +
    "#lo-portal .lp-head{align-items:center;margin:0 0 12px}#lo-portal .lp-head strong{color:var(--head);font-size:18px;margin-right:6px}" +
    "#lo-portal .lp-nav{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px;border-bottom:2px solid var(--light);padding-bottom:8px}" +
    "#lo-portal .lp-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:22px;text-decoration:none;color:var(--navy);font-weight:600;font-size:15px}" +
    "#lo-portal .lp-nav a:hover{background:var(--soft)}#lo-portal .lp-nav a.on{background:var(--navy);color:#fff}" +
    "#lo-portal .lp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin:0 0 18px}" +
    "#lo-portal .lp-kpi{background:#fff;border:2px solid var(--navy);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:4px}" +
    "#lo-portal .lp-kv{font-family:Prata,serif!important;font-size:26px;color:var(--head);line-height:1.2}" +
    "#lo-portal .lp-small{font-size:13px!important}#lo-portal td.r,#lo-portal th.r{text-align:right!important}" +
    "#lo-portal .lp-cols{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}#lo-portal .lp-col-main{flex:999 1 520px;min-width:0}#lo-portal .lp-col-side{flex:1 1 280px;min-width:0}" +
    "#lo-portal .lp-sticky{position:sticky;top:12px}@media (max-width:900px){#lo-portal .lp-sticky{position:static}}" +
    "#lo-portal .lp-toc .lp-link{display:block;text-align:left;margin:6px 0;text-decoration:none}" +
    "#lo-portal .lp-bar{height:12px;border-radius:999px;background:var(--light);overflow:hidden;margin:12px 0}#lo-portal .lp-bar>div{height:12px;background:var(--blue)}" +
    "#lo-portal .b-info{background:#e7f0f8;color:#1d4c7a}#lo-portal .b-mute{background:#eef1f4;color:#4b5563}" +
    "#lo-portal .lp-todo{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;text-decoration:none;color:var(--head);margin:0 0 8px}#lo-portal .lp-todo:hover{background:var(--soft)}" +
    "#lo-portal .lp-hero{background:var(--navy)!important;color:#fff;display:flex;flex-direction:column;gap:6px}#lo-portal .lp-hero .lp-kv{color:#fff;font-size:34px}#lo-portal .lp-hero span{color:#fff}" +
    "#lo-portal .lp-ul{margin:0 0 12px;padding-left:22px}#lo-portal .lp-ul li{margin:0 0 6px}" +
    "#lo-portal .lp-row-item{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-top:1px solid var(--line)}#lo-portal .lp-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px}#lo-portal .lp-acts .lp-btn{margin:0}#lo-portal .lp-acts .lp-link{margin:0}" +
    "#lo-portal .lp-select,#lo-portal input[type=date]{width:100%;padding:11px 13px;border:1px solid #9fb3c6;border-radius:4px;font-family:Montserrat,sans-serif;font-size:16px;background:#fff;color:var(--head);min-height:44px}" +
    "#lo-portal h2.lp-section{margin:26px 0 12px!important}" +
    "@media (max-width:640px){#lo-portal h1{font-size:25px!important}#lo-portal .lp-foot-in{flex-direction:column;align-items:flex-start}#lo-portal .lp-foot-name{font-size:28px}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // ---------- utils ----------
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") el.textContent = attrs[k];
      else if (k === "html") el.innerHTML = attrs[k];
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) el.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function money(cents, cur) { return (Number(cents || 0) / 100).toLocaleString("en-US", { style: "currency", currency: (cur || "usd").toUpperCase() }); }
  function dateStr(v) { if (!v) return "—"; var d = typeof v === "number" ? new Date(v * 1000) : new Date(v); return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }); }
  // Sessions are an HttpOnly cookie set by the server; nothing is kept in browser storage. Remove any token an older version stored.
  try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  function setTok() {}
  function params() { return new URLSearchParams(location.search); }
  function cleanUrl(keys) { var u = new URL(location.href); keys.forEach(function (k) { u.searchParams.delete(k); }); history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash); }
  function api(method, path, body) {
    var headers = { "Content-Type": "application/json" };
    return fetch(API + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== "/login") { ME = null; }
        if (!r.ok || j.ok === false) { var e = new Error(j.error || ("Request failed (" + r.status + ")")); e.status = r.status; throw e; }
        return j; }); });
  }
  function errBox(msg) { return h("div", { class: "lp-err", role: "alert", text: msg }); }
  function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = on ? "Please wait…" : label; }

  function shell(content, opts) {
    opts = opts || {};
    ROOT.innerHTML = "";
    ROOT.appendChild(h("div", { class: "lp-top" }, [h("img", { src: LOGO, alt: "Turtur Home Loans", width: "260", height: "66" })]));
    var wrap = h("div", { class: "lp-wrap" + (opts.wide ? " lp-wide" : "") });
    if (cfg && cfg.mode === "test") wrap.appendChild(h("div", { class: "lp-test", text: "TEST MODE — no real charges. Use card 4242 4242 4242 4242, any future date, any CVC." }));
    (Array.isArray(content) ? content : [content]).forEach(function (c) { if (c) wrap.appendChild(c); });
    ROOT.appendChild(h("div", { class: "lp-main" }, [wrap]));
    ROOT.appendChild(h("div", { class: "lp-foot" }, [h("div", { class: "lp-foot-in" }, [
      h("div", { class: "lp-foot-left" }, [h("span", { class: "lp-foot-name", text: "Turtur Home Loans" }), h("span", { class: "lp-foot-nmls", text: "NMLS #2836215" })]),
      h("div", { class: "lp-foot-ehl", text: "Equal Housing Lender" })
    ])]));
    window.scrollTo(0, 0);
  }
  function loading(msg) { shell(h("div", { class: "lp-card" }, [h("p", { text: msg || "Loading…" }), h("p", { class: "lp-muted", text: "The first load can take up to a minute while the server wakes up." })])); }

  function loadStripe() {
    if (stripeJs) return Promise.resolve(stripeJs);
    if (!cfg || !cfg.publishableKey) return Promise.reject(new Error("Payments are not configured yet."));
    return new Promise(function (res, rej) {
      function ready() { try { stripeJs = window.Stripe(cfg.publishableKey); res(stripeJs); } catch (e) { rej(e); } }
      if (window.Stripe) return ready();
      var s = document.createElement("script"); s.src = "https://js.stripe.com/v3/"; s.setAttribute("data-no-optimize", "1"); s.setAttribute("data-no-defer", "1");
      s.onload = ready; s.onerror = function () { rej(new Error("Could not load the secure payment form.")); };
      document.head.appendChild(s);
    });
  }
  function destroyCheckout() { if (activeCheckout) { try { activeCheckout.destroy(); } catch (e) {} activeCheckout = null; } }
  function mountCheckout(container, path) {
    destroyCheckout();
    container.innerHTML = ""; container.appendChild(h("p", { class: "lp-muted", text: "Loading secure payment form…" }));
    return loadStripe().then(function (stripe) {
      var fetchClientSecret = function () { return api("POST", path).then(function (j) { return j.clientSecret; }); };
      var p = stripe.initEmbeddedCheckout ? stripe.initEmbeddedCheckout({ fetchClientSecret: fetchClientSecret }) : stripe.createEmbeddedCheckoutPage({ fetchClientSecret: fetchClientSecret });
      return p.then(function (co) { activeCheckout = co; container.innerHTML = ""; co.mount(container); });
    }).catch(function (e) { container.innerHTML = ""; container.appendChild(errBox(e.message)); });
  }

  // ---------- views ----------
  function viewLogin(msg) {
    var err = h("div");
    var email = h("input", { type: "email", autocomplete: "username", id: "lp-email" });
    var pw = h("input", { type: "password", autocomplete: "current-password", id: "lp-pw" });
    var btn = h("button", { class: "lp-btn", type: "submit", text: "Log in" });
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault(); err.innerHTML = ""; busy(btn, true, "Log in");
      api("POST", "/login", { email: email.value, password: pw.value }).then(function (j) { if (j.admin) return viewAdminCode(j); setTok(j.token); viewAccount(); })
        .catch(function (e2) { err.appendChild(errBox(e2.message)); busy(btn, false, "Log in"); });
    } }, [h("label", { for: "lp-email", text: "Email" }), email, h("label", { for: "lp-pw", text: "Password" }), pw, btn, err]);
    shell([msg ? h("div", { class: "lp-okmsg", text: msg }) : null, h("div", { class: "lp-card" }, [h("h1", { text: "Employee Log in" }), form,
      h("button", { class: "lp-link", type: "button", onclick: viewForgot, text: "Forgot your password?" })])]);
  }

  // ---------- admin sign-in (second step) ----------
  function viewAdminCode(j) {
    var origin = API.replace(/\/lo-portal$/, "");
    if (origin !== location.origin) return shell(h("div", { class: "lp-card" }, [h("h1", { text: "Admin sign-in" }), errBox("Admin sign-in works at https://myemployeeportal.turturhomeloans.com")]));
    var err = h("div");
    var code = h("input", { type: "text", id: "lp-otp", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", pattern: "[0-9]*" });
    var btn = h("button", { class: "lp-btn", type: "submit", text: j.step === "setup" ? "Turn on two-factor and sign in" : "Sign in" });
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault(); err.innerHTML = ""; busy(btn, true, btn.textContent);
      fetch(API + "/admin-login/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket: j.ticket, code: code.value }), credentials: "same-origin" })
        .then(function (r) { return r.json().then(function (x) { if (!r.ok || !x.ok) throw new Error(x.error || "Sign-in failed."); location.href = x.redirect; }); })
        .catch(function (e2) { err.appendChild(errBox(e2.message)); btn.disabled = false; btn.textContent = j.step === "setup" ? "Turn on two-factor and sign in" : "Sign in"; });
    } }, [h("label", { for: "lp-otp", text: "6-digit code from your authenticator app" }), code, btn, err]);
    var parts = [h("h1", { text: "Admin sign-in" })];
    if (j.step === "setup") {
      parts.push(h("p", { text: "Set up two-factor sign-in. Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password or similar), add an account, and scan this code." }));
      parts.push(h("img", { src: j.qr, alt: "QR code for your authenticator app", width: "220", height: "220", style: "display:block;margin:8px 0 12px" }));
      parts.push(h("p", { class: "lp-muted", text: "Can't scan? Enter this key instead: " + j.secret.replace(/(.{4})/g, "$1 ").trim() }));
      parts.push(h("p", { text: "Then enter the 6-digit code the app shows." }));
    } else parts.push(h("p", { text: "Enter the 6-digit code from your authenticator app." }));
    parts.push(form);
    parts.push(h("button", { class: "lp-link", type: "button", onclick: function () { viewLogin(); }, text: "Start over" }));
    shell(h("div", { class: "lp-card" }, parts));
    code.focus();
  }

  function viewForgot() {
    var err = h("div"), done = h("div");
    var email = h("input", { type: "email", autocomplete: "username", id: "lp-femail" });
    var btn = h("button", { class: "lp-btn", type: "submit", text: "Send reset link" });
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault(); err.innerHTML = ""; busy(btn, true, "Send reset link");
      api("POST", "/password/forgot", { email: email.value }).then(function (j) { done.innerHTML = ""; done.appendChild(h("div", { class: "lp-okmsg", text: j.message })); busy(btn, false, "Send reset link"); })
        .catch(function (e2) { err.appendChild(errBox(e2.message)); busy(btn, false, "Send reset link"); });
    } }, [h("label", { for: "lp-femail", text: "Email" }), email, btn, err]);
    shell(h("div", { class: "lp-card" }, [h("h1", { text: "Reset your password" }), done, form, h("button", { class: "lp-link", type: "button", onclick: function () { viewLogin(); }, text: "Back to log in" })]));
  }

  function viewReset(token) {
    var err = h("div");
    var pw = h("input", { type: "password", autocomplete: "new-password", id: "lp-npw" });
    var pw2 = h("input", { type: "password", autocomplete: "new-password", id: "lp-npw2" });
    var btn = h("button", { class: "lp-btn", type: "submit", text: "Save new password" });
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault(); err.innerHTML = "";
      if (pw.value !== pw2.value) return err.appendChild(errBox("Passwords do not match."));
      busy(btn, true, "Save new password");
      api("POST", "/password/reset", { token: token, password: pw.value }).then(function (j) { setTok(j.token); cleanUrl(["reset"]); viewAccount("Your password was updated."); })
        .catch(function (e2) { err.appendChild(errBox(e2.message)); busy(btn, false, "Save new password"); });
    } }, [h("label", { for: "lp-npw", text: "New password (10+ characters)" }), pw, h("label", { for: "lp-npw2", text: "Confirm new password" }), pw2, btn, err]);
    shell(h("div", { class: "lp-card" }, [h("h1", { text: "Set a new password" }), form]));
  }

  function itemsList(items) {
    var total = 0, cur = "usd";
    var rows = items.map(function (it) {
      total += Number(it.amount || 0); cur = it.currency || cur;
      var label = it.name + (it.kind === "setup" ? " (one-time)" : "");
      var amt = money(it.amount, it.currency) + (it.interval ? " / " + (it.interval_count > 1 ? it.interval_count + " " + it.interval + "s" : it.interval) : "");
      return h("div", {}, [h("span", { text: label }), h("strong", { text: amt })]);
    });
    rows.push(h("div", { style: "border-bottom:0" }, [h("span", { text: "Due today" }), h("strong", { text: money(total, cur) })]));
    return h("div", { class: "lp-items" }, rows);
  }

  function viewRegister(inviteTok) {
    loading("Loading your registration…");
    api("GET", "/invite/" + encodeURIComponent(inviteTok)).then(function (inv) {
      var err = h("div");
      var f = {};
      function field(id, label, type, ac, val) { f[id] = h("input", { type: type, id: "lp-" + id, autocomplete: ac, value: val || null }); return h("div", {}, [h("label", { for: "lp-" + id, text: label }), f[id]]); }
      var chosenPlan = null, planWrap = h("div", {});
      function showPlan() { planWrap.innerHTML = ""; var items = inv.items; if (inv.plans) { var pl = inv.plans.filter(function (x) { return x.key === chosenPlan; })[0]; items = pl ? pl.items : null; } if (items) planWrap.appendChild(itemsList(items)); }
      var planPick = null;
      if (inv.plans) {
        planPick = h("div", { class: "lp-card" }, [h("h2", { text: "Choose your plan" })].concat(inv.plans.map(function (pl) {
          var sub = pl.items.filter(function (i) { return i.kind === "subscription"; })[0];
          var r = h("input", { type: "radio", name: "lp-plan", id: "lp-plan-" + pl.key });
          r.addEventListener("change", function () { chosenPlan = pl.key; showPlan(); });
          return h("label", { class: "lp-check", for: "lp-plan-" + pl.key }, [r, h("span", { text: pl.label + (sub ? " — " + money(sub.amount, sub.currency) + " / month" : "") })]);
        })));
      }
      showPlan();
      var agree = h("input", { type: "checkbox", id: "lp-agree" });
      var btn = h("button", { class: "lp-btn", type: "submit", text: "Create account & continue to documents" });
      var form = h("form", { onsubmit: function (e) {
        e.preventDefault(); err.innerHTML = "";
        if (f.password.value !== f.password2.value) return err.appendChild(errBox("Passwords do not match."));
        if (inv.plans && !chosenPlan) return err.appendChild(errBox("Choose the Basic or Premium plan."));
        if (!agree.checked) return err.appendChild(errBox("Check the box to accept the platform terms."));
        busy(btn, true, "Create account & continue to documents");
        api("POST", "/register", {
          invite: inviteTok, first_name: f.first.value, last_name: f.last.value, email: f.email.value, phone: f.phone.value,
          password: f.password.value, nmls_id: f.nmls.value, address: f.address.value, entity_ein: f.entity.value, remote_address: f.remote.value, states: f.states.value, plan: chosenPlan, agree: true, agreement_version: inv.agreement.version
        }).then(function (j) { setDemoPaid(false); setTok(j.token); cleanUrl(["invite"]); viewAccount(); })
          .catch(function (e2) { err.appendChild(errBox(e2.message)); busy(btn, false, "Create account & continue to documents"); });
      } }, [
        h("div", { class: "lp-row" }, [field("first", "First name", "text", "given-name"), field("last", "Last name", "text", "family-name")]),
        h("div", { class: "lp-row" }, [field("email", "Email", "email", "email", inv.email), field("phone", "Mobile phone", "tel", "tel")]),
        h("div", { class: "lp-row" }, [field("nmls", "Your NMLS ID", "text", "off"), field("entity", "Business entity and EIN (if any)", "text", "organization")]),
        h("div", { class: "lp-row" }, [field("address", "Mailing address", "text", "street-address"), field("remote", "Address you will work from (remote work location)", "text", "off")]),
        h("div", { class: "lp-row" }, [field("states", "States you hold licenses in", "text", "off")]),
        h("div", { class: "lp-row" }, [field("password", "Create a password (10+ characters)", "password", "new-password"), field("password2", "Confirm password", "password", "new-password")]),
        h("label", { text: "Platform terms" }), h("div", { class: "lp-terms", text: inv.agreement.text }),
        h("label", { class: "lp-check", for: "lp-agree" }, [agree, h("span", { text: "I have read and agree to the Turtur Home Loans Loan Officer Platform Terms above, including automatic monthly billing on the 1st of each month, 30 days' notice to cancel, and no refunds." })]),
        btn, err
      ]);
      if (inv.email) { f.email.readOnly = true; }
      shell([inv.demo ? h("div", { class: "lp-test", text: "DEMO — nothing is charged and no billing account is created. Your signed documents here are practice copies." }) : null, h("div", { class: "lp-card" }, [h("h1", { text: "Welcome to Turtur Home Loans" }), h("p", { text: "Create your loan officer account. Next you will read and sign your documents and upload your W-9. Payment comes last." }),
        h("h2", { text: "Your plan" }), planWrap]), planPick, h("div", { class: "lp-card" }, [h("h2", { text: "Your details" }), form])]);
    }).catch(function (e) {
      shell(h("div", { class: "lp-card" }, [h("h1", { text: "Registration link problem" }), errBox(e.message), h("button", { class: "lp-btn lp-sec", onclick: function () { cleanUrl(["invite"]); viewLogin(); }, text: "Go to log in" })]));
    });
  }

  function statusBadge(me) {
    if (me.demo) return h("span", { class: "lp-badge b-warn", text: "Demo account" });
    if (me.plan.needs_payment) return h("span", { class: "lp-badge b-warn", text: "Payment needed" });
    if (me.plan.payment_pending) return h("span", { class: "lp-badge b-warn", text: "Payment processing" });
    var s = me.subscription;
    if (!s) return h("span", { class: "lp-badge b-ok", text: "Paid" });
    if (s.cancel_at && (s.status === "active" || s.status === "trialing")) return h("span", { class: "lp-badge b-warn", text: "Active — ends " + dateStr(s.cancel_at) });
    var map = { active: ["b-ok", "Active"], trialing: ["b-ok", "Active"], past_due: ["b-bad", "Past due"], unpaid: ["b-bad", "Unpaid"], canceled: ["b-bad", "Cancelled"], incomplete: ["b-warn", "Payment processing"], incomplete_expired: ["b-bad", "Payment expired"], paused: ["b-warn", "Paused"] };
    var m = map[s.status] || ["b-warn", s.status];
    return h("span", { class: "lp-badge " + m[0], text: m[1] });
  }

  function viewAccount(msg) {
    destroyCheckout();
    loading("Loading your account…");
    api("GET", "/me").then(function (me) {
      ME = me;
      if (me.docs && me.docs.required && !me.docs.complete) return viewDocs(msg);
      if (me.demo && !demoPaid()) return viewDemoPay(me);
      if (!me.demo && me.plan.needs_payment) {
        var parts = [];
        if (msg) parts.push(h("div", { class: "lp-okmsg", text: msg }));
        parts.push(h("div", { class: "lp-card" }, [h("div", { class: "lp-hello" }, [h("div", {}, [h("h1", { text: "Hi " + me.profile.first_name }), h("p", {}, [statusBadge(me)])]), h("button", { class: "lp-btn lp-sec", text: "Log out", onclick: logout })])]));
        var box = h("div", { class: "lp-checkout" });
        parts.push(h("div", { class: "lp-card" }, [h("h2", { text: "Complete your payment" }), itemsList(me.plan.items.filter(function (i) { return !(i.kind === "setup" && me.plan.setup_paid_at); })),
          h("p", { class: "lp-muted", style: "margin-top:12px", text: "Your card or bank details go directly to Stripe, our payment processor. Turtur Home Loans never sees your full card number." }), box]));
        shell(parts, { loggedIn: true });
        mountCheckout(box, "/checkout");
        return;
      }
      route(msg);
    }).catch(function (e) {
      if (e.status === 401) return viewLogin("Please log in.");
      shell(h("div", { class: "lp-card" }, [errBox(e.message), h("button", { class: "lp-btn", onclick: function () { viewAccount(); }, text: "Try again" })]), { loggedIn: true });
    });
  }

  // ---------- portal (after signup is complete) ----------
  var TABS = [["home", "Home"], ["commission", "Commission"], ["payroll", "Payroll"], ["documents", "Documents"], ["handbook", "Handbook"]];
  function curTab() { var t = (location.hash || "").replace(/^#\/?/, "").split("/")[0]; return TABS.some(function (x) { return x[0] === t; }) ? t : "home"; }
  function go(tab, msg) { if (curTab() === tab && location.hash) route(msg); else { PENDING_MSG = msg || null; location.hash = "#/" + tab; } }
  var PENDING_MSG = null;
  window.addEventListener("hashchange", function () { if (ME) { var m = PENDING_MSG; PENDING_MSG = null; route(m); } });
  function route(msg) {
    destroyCheckout();
    var t = curTab();
    if (t === "commission") return tabCommission(msg);
    if (t === "payroll") return tabPayroll(msg);
    if (t === "documents") return tabDocuments(msg);
    if (t === "handbook") return tabHandbook(msg);
    return tabHome(msg);
  }
  function portal(active, content, msg) {
    var nav = h("nav", { class: "lp-nav", "aria-label": "Portal" }, TABS.map(function (x) {
      return h("a", { href: "#/" + x[0], class: x[0] === active ? "on" : null, "aria-current": x[0] === active ? "page" : null, text: x[1] });
    }));
    var head = h("div", { class: "lp-hello lp-head" }, [h("div", {}, [h("div", { class: "lp-muted", text: "Loan Officer Portal" }), h("strong", { text: ME.profile.first_name + " " + ME.profile.last_name }), " ", statusBadge(ME)]),
      h("button", { class: "lp-btn lp-sec", text: "Log out", onclick: logout })]);
    var parts = [ME.demo ? demoBanner() : null, head, nav];
    if (msg) parts.push(h("div", { class: "lp-okmsg", text: msg }));
    shell(parts.concat(content), { loggedIn: true, wide: true });
  }
  function tabLoading(active, text) { portal(active, [h("div", { class: "lp-card" }, [h("p", { text: text || "Loading…" })])]); }
  function tabError(active, e, retry) {
    if (e.status === 401) return viewLogin("Please log in.");
    portal(active, [h("div", { class: "lp-card" }, [errBox(e.message), h("button", { class: "lp-btn", onclick: retry, text: "Try again" })])]);
  }
  function kpi(label, value, note) { return h("div", { class: "lp-kpi" }, [h("span", { class: "lp-muted", text: label }), h("span", { class: "lp-kv", text: value }), note ? h("span", { class: "lp-muted lp-small", text: note }) : null]); }
  function shortMoney(c) { var d = Number(c || 0) / 100; if (d >= 1000000) return "$" + (d / 1000000).toFixed(2).replace(/\.?0+$/, "") + "M"; return money(c); }
  function dStr(s) { if (!s) return "—"; var p = String(s).slice(0, 10).split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }); }
  function pctStr(bp) { return (bp / 100).toFixed(2) + "%"; }
  function badge(cls, text) { return h("span", { class: "lp-badge " + cls, text: text }); }
  var LOAN_ST = { scheduled: ["b-info", "Scheduled"], paid: ["b-ok", "Paid"], clawed_back: ["b-bad", "Clawed back"] };
  function bonusBar(s) {
    var vol = s.quarter_volume, max = s.tier2, w = Math.min(100, Math.round(vol * 100 / max));
    var c = h("div", { class: "lp-card" }, [h("h2", { text: s.quarter.replace("-", " ") + " volume bonus" }),
      h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: "Funded volume this quarter" }), h("strong", { text: money(vol) })])]),
      h("div", { class: "lp-bar", role: "img", "aria-label": money(vol) + " of " + money(max) }, [h("div", { style: "width:" + w + "%" })]),
      h("div", { class: "lp-items" }, [
        h("div", {}, [h("span", { text: "Bonus 1 — " + money(s.tier1) + " · additional 0.25%" }), vol >= s.tier1 ? badge("b-ok", "Reached") : badge("b-mute", money(s.tier1 - vol) + " to go")]),
        h("div", {}, [h("span", { text: "Bonus 2 — " + money(s.tier2) + " · further 0.25%" }), vol >= s.tier2 ? badge("b-ok", "Reached") : badge("b-mute", money(s.tier2 - vol) + " to go")])]),
      h("p", { class: "lp-muted lp-small", style: "margin-top:10px", text: "The bonus is calculated on the quarter's entire funded volume. At today's volume it would be " + money(s.bonus_estimate) + ", paid " + dStr(s.bonus_pay_date) + ". Volume resets each quarter." })]);
    return c;
  }
  function loansTable(loans, full) {
    if (!loans.length) return h("p", { class: "lp-muted", text: "No funded loans yet." });
    var head = ["Loan", "Funded", "Loan amount"].concat(full ? ["Rate"] : []).concat(["Commission", "Pay date", "Status"]);
    var tb = h("tbody", {}, loans.map(function (l) {
      var st = LOAN_ST[l.status] || ["b-mute", l.status];
      var cells = [h("td", {}, [h("strong", { text: l.loan_ref }), l.borrower ? h("div", { class: "lp-muted lp-small", text: l.borrower }) : null]), h("td", { text: dStr(l.funded) }), h("td", { class: "r", text: money(l.amount) })];
      if (full) cells.push(h("td", { class: "r", text: pctStr(l.rate_bp) }));
      cells.push(h("td", { class: "r", style: l.status === "clawed_back" ? "text-decoration:line-through" : null, text: money(l.commission) }), h("td", { text: dStr(l.pay_date) }), h("td", {}, [badge(st[0], st[1])]));
      return h("tr", {}, cells);
    }));
    return h("div", { class: "lp-scroll" }, [h("table", {}, [h("thead", {}, [h("tr", {}, head.map(function (x) { return h("th", { class: /amount|Rate|Commission/.test(x) ? "r" : null, text: x }); }))]), tb])]);
  }

  // ----- Home -----
  function tabHome(msg) {
    tabLoading("home");
    api("GET", "/hub").then(function (d) {
      var s = d.summary, c = [];
      c.push(h("div", { class: "lp-kpis" }, [
        kpi("Loans funded this quarter", String(s.quarter_loans), money(s.quarter_volume) + " volume"),
        kpi("Commission this quarter", money(s.quarter_commission), "0.75% of each funded loan"),
        kpi("Next payout", s.next_payout ? money(s.next_payout.amount) : "—", s.next_payout ? dStr(s.next_payout.pay_date) : "Nothing scheduled"),
        kpi("Paid this year", money(s.paid_ytd), s.payouts_ytd + " payout" + (s.payouts_ytd === 1 ? "" : "s"))]));
      var todo = h("div", { class: "lp-card" }, [h("h2", { text: "To do" })]);
      if (!d.todos.length) todo.appendChild(h("p", { class: "lp-muted", text: "You're all caught up." }));
      d.todos.forEach(function (t) { todo.appendChild(h("a", { class: "lp-todo", href: "#/" + t.tab }, [h("span", { text: t.label }), badge("b-warn", t.tag)])); });
      var right = [todo];
      if (d.announcement && (d.announcement.title || d.announcement.text)) right.push(h("div", { class: "lp-card" }, [h("h2", { text: "From Turtur Home Loans" }), d.announcement.title ? h("p", {}, [h("strong", { text: d.announcement.title })]) : null, h("p", { style: "white-space:pre-wrap", text: d.announcement.text || "" }), h("p", { class: "lp-muted lp-small", text: "Posted " + dateStr(d.announcement.posted_at) })]));
      right.push(h("div", { class: "lp-card" }, [h("h2", { text: "Active states" })].concat(d.active_states.map(function (x) { return h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.name }), h("span", { class: "lp-muted", text: x.note })])]); }))));
      c.push(h("div", { class: "lp-cols" }, [
        h("div", { class: "lp-col-main" }, [h("div", { class: "lp-card" }, [h("div", { class: "lp-hello" }, [h("h2", { text: "Recent funded loans" }), h("a", { href: "#/commission", class: "lp-small", text: "All commission" })]), loansTable(d.loans, false)]), bonusBar(s)]),
        h("div", { class: "lp-col-side" }, right)]));
      portal("home", c, msg);
    }).catch(function (e) { tabError("home", e, function () { tabHome(); }); });
  }

  // ----- Commission -----
  function tabCommission(msg, quarter) {
    tabLoading("commission");
    api("GET", "/commission" + (quarter ? "?quarter=" + encodeURIComponent(quarter) : "")).then(function (d) {
      var c = [];
      var sel = h("select", { id: "lp-q", class: "lp-select" }, d.quarters.map(function (q) { return h("option", { value: q, selected: q === d.quarter ? "selected" : null, text: q.replace("-", " ") }); }));
      sel.addEventListener("change", function () { tabCommission(null, sel.value); });
      var comm = d.loans.filter(function (l) { return l.status !== "clawed_back"; }).reduce(function (t, l) { return t + l.commission; }, 0);
      c.push(h("div", { class: "lp-card" }, [h("div", { class: "lp-hello" }, [h("div", {}, [h("h1", { text: "Commission" }), h("p", { class: "lp-muted", text: "0.75% of the funded loan amount on every funded loan, plus quarterly volume bonuses." })]),
        h("div", {}, [h("label", { for: "lp-q", text: "Quarter" }), sel])])]));
      c.push(h("div", { class: "lp-kpis" }, [
        kpi("Funded volume", money(d.volume), d.loans.filter(function (l) { return l.status !== "clawed_back"; }).length + " loans"),
        kpi("Base commission", money(comm), "0.75%"),
        kpi("Volume bonus", d.bonus ? money(d.bonus.amount) : money(d.bonus_estimate), d.bonus ? (d.bonus.status === "paid" ? "Paid " : "Pays ") + dStr(d.bonus.pay_date) : (d.bonus_rate_bp ? "Estimate · pays " + dStr(d.bonus_pay_date) : "Below $1,000,000")),
        kpi("Pay rate this quarter", pctStr(75 + d.bonus_rate_bp), d.bonus_rate_bp === 50 ? "Bonus 2 reached" : d.bonus_rate_bp === 25 ? "Bonus 1 reached" : "Base rate")]));
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Funded loans — " + dStr(d.range.start) + " to " + dStr(d.range.end) }), loansTable(d.loans, true)]));
      if (d.quarter === d.summary.quarter) c.push(bonusBar(d.summary));
      if (d.adjustments.length) c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Adjustments" }), h("div", { class: "lp-scroll" }, [h("table", {}, [h("thead", {}, [h("tr", {}, [h("th", { text: "Reason" }), h("th", { text: "Pay date" }), h("th", { class: "r", text: "Amount" })])]),
        h("tbody", {}, d.adjustments.map(function (a) { return h("tr", {}, [h("td", { text: a.reason }), h("td", { text: dStr(a.pay_date) }), h("td", { class: "r", text: money(a.amount) })]); }))])])]));
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: "How commission is paid" }), h("ul", { class: "lp-ul" }, [
        h("li", { text: "Base commission is paid on the 15th and 30th for loans funded at least 7 business days before that pay date. In months without a 30th, the second pay date is the last day of the month." }),
        h("li", { text: "Quarterly bonus: an additional 0.25% at $1,000,000 funded in the quarter, and a further 0.25% at $3,000,000, on the quarter's entire funded volume. Paid with the first commission payment after the quarter ends." }),
        h("li", { text: "A lender clawback reverses that loan's commission and recalculates the quarter's bonus. Amounts already paid are deducted from your next payout." })]),
        h("p", { class: "lp-muted lp-small", text: "Questions about a loan: info@turturhomeloans.com · (754) 224-5704" })]));
      portal("commission", c, msg);
    }).catch(function (e) { tabError("commission", e, function () { tabCommission(); }); });
  }

  // ----- Payroll -----
  function tabPayroll(msg) {
    tabLoading("payroll");
    Promise.all([api("GET", "/payouts"), api("GET", "/me"), api("GET", "/states"), api("GET", "/payment-methods"), api("GET", "/payauth")]).then(function (r) {
      var d = r[0]; ME = r[1]; var states = r[2], methods = r[3].methods, pa = r[4];
      var s = d.summary, c = [];
      c.push(h("div", { class: "lp-card" }, [h("h1", { text: "Payroll" }), h("p", { class: "lp-muted", text: "Your commission payouts, tax forms and platform subscription." })]));
      var next = h("div", { class: "lp-card lp-hero" }, [h("span", { text: "Next payout" }), h("span", { class: "lp-kv", text: s.next_payout ? money(s.next_payout.amount) : "—" }),
        h("span", { text: s.next_payout ? dStr(s.next_payout.pay_date) + " · " + s.next_payout.count + " item" + (s.next_payout.count === 1 ? "" : "s") : "Nothing scheduled yet" })]);
      var method = h("div", { class: "lp-card" }, [h("h2", { text: "How you're paid" }), h("p", { text: "Commission is paid by direct deposit on the 15th and 30th." })]);
      if (pa.on_file) {
        method.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: pa.on_file.bank + " · " + pa.on_file.type + " ending " + pa.on_file.last4 }), badge("b-ok", "On file")])]));
        method.appendChild(h("p", { class: "lp-muted lp-small", text: "Payment Authorization signed " + dateStr(pa.on_file.signed_at) + "." }));
        method.appendChild(h("button", { class: "lp-link", type: "button", text: "View signed form", onclick: function () { openPdf("/payauth/pdf"); } }));
        method.appendChild(h("div", {}, [h("button", { class: "lp-btn lp-sec", type: "button", text: "Change deposit account", onclick: function () { viewPayAuth(); } })]));
      } else {
        method.appendChild(errBox("Complete your Payment Authorization so commissions can be deposited."));
        method.appendChild(h("button", { class: "lp-btn", type: "button", text: "Complete Payment Authorization", onclick: function () { viewPayAuth(); } }));
      }
      c.push(h("div", { class: "lp-grid" }, [next, method]));
      var hist = h("div", { class: "lp-card" }, [h("h2", { text: "Payouts" })]);
      if (!d.runs.length) hist.appendChild(h("p", { class: "lp-muted", text: "No payouts yet." }));
      else hist.appendChild(h("div", { class: "lp-scroll" }, [h("table", {}, [h("thead", {}, [h("tr", {}, [h("th", { text: "Pay date" }), h("th", { text: "Included" }), h("th", { class: "r", text: "Amount" }), h("th", { text: "Status" })])]),
        h("tbody", {}, d.runs.map(function (x) {
          return h("tr", {}, [h("td", { text: dStr(x.pay_date) }), h("td", {}, x.items.map(function (i) { return h("div", { class: "lp-small", text: i.label + " — " + money(i.amount) }); })),
            h("td", { class: "r", text: money(x.status === "paid" ? x.paid_amount : x.total) }), h("td", {}, [x.status === "paid" ? badge("b-ok", "Paid") : badge("b-info", "Scheduled")])]);
        }))])]));
      c.push(hist);
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Tax forms" }),
        h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: "Form W-9" }), d.w9_on_file ? badge("b-ok", "On file") : badge("b-warn", "Not on file")]),
          h("div", {}, [h("span", { text: "Paid to you in " + new Date().getFullYear() }), h("strong", { text: money(s.paid_ytd) })]),
          h("div", {}, [h("span", { text: "Form 1099-NEC" }), h("span", { class: "lp-muted", text: "Sent each January for the prior year" })])])]));
      billingParts(ME, states, methods).forEach(function (x) { c.push(x); });
      portal("payroll", c, msg);
    }).catch(function (e) { tabError("payroll", e, function () { tabPayroll(); }); });
  }

  function billingParts(me, states, methods) {
    var out = [h("h2", { class: "lp-section", text: "Platform subscription" })];
    var paidStates = ((states && states.states) || []).filter(function (x) { return x.status === "paid"; });
    if (me.demo) {
      var sub0 = me.plan.items.filter(function (i) { return i.kind === "subscription"; })[0];
      out.push(h("div", { class: "lp-grid" }, [
        h("div", { class: "lp-card" }, [h("h2", { text: "Subscription" }), sub0 ? h("p", {}, [h("span", { class: "lp-big", text: money(sub0.amount, sub0.currency) }), h("span", { class: "lp-muted", text: " / month — " + sub0.name })]) : null, h("p", { class: "lp-muted", text: "Demo account — nothing is billed." })]),
        h("div", { class: "lp-card" }, [h("h2", { text: "Payment method" }), h("p", { text: "Visa ending in 4242 (demo)" })])]));
      return out;
    }
    var s = me.subscription;
    var subCard = h("div", { class: "lp-card" }, [h("h2", { text: "Subscription" })]);
    var subItem = me.plan.items.filter(function (i) { return i.kind === "subscription"; })[0];
    if (subItem) subCard.appendChild(h("p", {}, [h("span", { class: "lp-big", text: money(subItem.amount, subItem.currency) }), h("span", { class: "lp-muted", text: " / " + subItem.interval + " — " + subItem.name })]));
    paidStates.forEach(function (x) { subCard.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: "Additional state: " + x.name }), h("strong", { text: money(x.monthly_fee_cents) + " / month" })])])); });
    if (s && s.cancel_at) {
      subCard.appendChild(h("p", { text: "Cancellation notice received. Your subscription ends on " + dateStr(s.cancel_at) + "." }));
      var undo = h("button", { class: "lp-btn lp-sec", text: "Keep my subscription", onclick: function () {
        busy(undo, true, "Keep my subscription");
        api("POST", "/cancel/undo").then(function () { go("payroll", "Your cancellation was withdrawn. Your subscription continues."); }).catch(function (e) { subCard.appendChild(errBox(e.message)); busy(undo, false, "Keep my subscription"); });
      } });
      subCard.appendChild(undo);
    } else if (me.upcoming) {
      subCard.appendChild(h("p", { style: "margin-top:10px", text: "Next charge: " + money(me.upcoming.amount, me.upcoming.currency) + " on " + dateStr(me.upcoming.date) + "." }));
    }
    if (me.plan.setup_paid_at) subCard.appendChild(h("p", { class: "lp-muted", text: "Setup fee paid " + dateStr(me.plan.setup_paid_at) + "." }));

    var pmCard = h("div", { class: "lp-card" }, [h("h2", { text: "Payment methods" }), h("p", { class: "lp-muted lp-small", text: "Saved securely by Stripe. The one marked below is charged for your monthly fees; you can pick any saved one when you pay for an added state." })]);
    var pmErr = h("div");
    (methods || []).forEach(function (m) {
      var label = m.type === "card" ? (m.brand.charAt(0).toUpperCase() + m.brand.slice(1)) + " ending in " + m.last4 + " (expires " + m.exp + ")" : (m.bank || "Bank account") + " ending in " + m.last4;
      var acts = [];
      if (m.default) acts.push(badge("b-ok", "Used for monthly fees"));
      else {
        acts.push(h("button", { class: "lp-link", type: "button", text: "Use for monthly fees", onclick: function () { pmErr.innerHTML = ""; api("POST", "/payment-methods/default", { id: m.id }).then(function () { go("payroll", "Your monthly fees will be charged to " + label + "."); }).catch(function (e) { pmErr.appendChild(errBox(e.message)); }); } }));
        acts.push(h("button", { class: "lp-link", type: "button", text: "Remove", onclick: function () { if (!confirm("Remove " + label + "?")) return; pmErr.innerHTML = ""; api("POST", "/payment-methods/remove", { id: m.id }).then(function () { go("payroll", "Removed."); }).catch(function (e) { pmErr.appendChild(errBox(e.message)); }); } }));
      }
      pmCard.appendChild(h("div", { class: "lp-row-item" }, [h("span", { text: label }), h("div", { class: "lp-acts" }, acts)]));
    });
    if (!(methods || []).length) pmCard.appendChild(h("p", { text: "No payment method on file." }));
    if (s && (s.status === "past_due" || s.status === "unpaid")) pmCard.appendChild(errBox("Your last payment did not go through. Add or choose a payment method and we'll retry it right away."));
    var pmBox = h("div", { class: "lp-checkout", style: "display:none" });
    var pmBtn = h("button", { class: "lp-btn", text: "Add a new card or bank account", onclick: function () { pmBtn.style.display = "none"; pmCancel.style.display = ""; pmBox.style.display = ""; mountCheckout(pmBox, "/payment-method/session"); } });
    var pmCancel = h("button", { class: "lp-btn lp-sec", style: "display:none", text: "Close", onclick: function () { destroyCheckout(); pmBox.innerHTML = ""; pmBox.style.display = "none"; pmCancel.style.display = "none"; pmBtn.style.display = ""; } });
    pmCard.appendChild(pmErr); pmCard.appendChild(pmBtn); pmCard.appendChild(pmCancel); pmCard.appendChild(pmBox);
    out.push(h("div", { class: "lp-grid" }, [subCard, pmCard]));

    var invCard = h("div", { class: "lp-card" }, [h("h2", { text: "Billing history" })]);
    if (!me.invoices.length) invCard.appendChild(h("p", { class: "lp-muted", text: "No invoices yet." }));
    else {
      var tb = h("tbody");
      me.invoices.forEach(function (i) {
        var link = i.url ? h("a", { href: i.url, target: "_blank", rel: "noopener", text: "View" }) : "";
        var pdf = i.pdf ? h("a", { href: i.pdf, target: "_blank", rel: "noopener", text: "PDF", style: "margin-left:10px" }) : "";
        tb.appendChild(h("tr", {}, [h("td", { text: dateStr(i.date) }), h("td", { text: i.number || "—" }), h("td", { text: money(i.status === "paid" ? i.amount_paid : i.amount_due, i.currency) }),
          h("td", { text: i.status === "paid" ? "Paid" : i.status === "open" ? "Due" : i.status === "void" ? "Void" : i.status === "uncollectible" ? "Unpaid" : i.status }), h("td", {}, [link, pdf])]));
      });
      invCard.appendChild(h("div", { class: "lp-scroll" }, [h("table", {}, [h("thead", {}, [h("tr", {}, [h("th", { text: "Date" }), h("th", { text: "Invoice" }), h("th", { text: "Amount" }), h("th", { text: "Status" }), h("th", { text: "" })])]), tb])]));
    }
    out.push(invCard);

    var acct = h("div", { class: "lp-card" }, [h("h2", { text: "Account" }),
      h("p", { text: me.profile.first_name + " " + me.profile.last_name + " · " + me.profile.email + " · " + me.profile.phone }),
      h("p", { class: "lp-muted", text: "Terms accepted " + dateStr(me.agreement.accepted_at) + " (version " + me.agreement.version + ")." })]);
    var termsBox = h("div", { class: "lp-terms", style: "display:none", text: me.agreement.text });
    acct.appendChild(h("button", { class: "lp-link", type: "button", text: "View platform terms", onclick: function () { termsBox.style.display = termsBox.style.display === "none" ? "" : "none"; } }));
    acct.appendChild(termsBox);
    if (s && !s.cancel_at && ["active", "trialing", "past_due", "unpaid"].indexOf(s.status) !== -1) {
      var confirmBox = h("div", { style: "display:none;margin-top:12px" });
      var cBtn = h("button", { class: "lp-btn lp-danger", text: "Cancel subscription", onclick: function () { cBtn.style.display = "none"; confirmBox.style.display = ""; } });
      var yes = h("button", { class: "lp-btn lp-danger", text: "Yes, give 30-day cancellation notice", onclick: function () {
        busy(yes, true, "Yes, give 30-day cancellation notice");
        api("POST", "/cancel").then(function (j) { go("payroll", "Cancellation notice received. Your subscription ends on " + dateStr(j.cancel_at) + "."); })
          .catch(function (e) { confirmBox.appendChild(errBox(e.message)); busy(yes, false, "Yes, give 30-day cancellation notice"); });
      } });
      var no = h("button", { class: "lp-btn lp-sec", text: "Never mind", onclick: function () { confirmBox.style.display = "none"; cBtn.style.display = ""; } });
      confirmBox.appendChild(h("p", { text: "Cancellation requires 30 days' notice. Your subscription will end at the close of the first billing period that ends at least 30 days from today, and that period is billed as normal. Fees are not refunded or prorated." }));
      confirmBox.appendChild(yes); confirmBox.appendChild(no);
      acct.appendChild(h("div", {}, [cBtn])); acct.appendChild(confirmBox);
    }
    out.push(acct);
    return out;
  }

  // ----- Payment Authorization (deposit account) -----
  function viewPayAuth() {
    tabLoading("payroll", "Loading the form…");
    api("GET", "/payauth").then(function (d) {
      var c = [h("div", { class: "lp-card" }, [h("a", { href: "#/payroll", class: "lp-small", text: "Back to Payroll" }), h("h1", { text: "Payment Authorization Form" }),
        h("p", { class: "lp-muted", text: "Your deposit account for commissions, and your authorization for platform fees. Account numbers are stored encrypted and are never emailed." })])];
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: d.preview.title }), h("div", { class: "lp-doc" }, d.preview.blocks.map(blockEl))]));
      var f = {};
      function field(id, label, type, extra) { f[id] = h("input", Object.assign({ type: type, id: "lp-pa-" + id, autocomplete: "off" }, extra || {})); return h("div", {}, [h("label", { for: "lp-pa-" + id, text: label }), f[id]]); }
      var typeSel = h("select", { id: "lp-pa-type", class: "lp-select" }, [h("option", { value: "", text: "Choose" }), h("option", { value: "checking", text: "Checking" }), h("option", { value: "savings", text: "Savings" })]);
      var file = h("input", { type: "file", id: "lp-pa-file", accept: "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" });
      var consent = h("input", { type: "checkbox", id: "lp-pa-c" }), readCb = h("input", { type: "checkbox", id: "lp-pa-r" });
      var nameIn = h("input", { type: "text", id: "lp-pa-name", autocomplete: "off" });
      var pad = sigPad();
      var padWrap = h("div", { style: "display:none" }, [h("label", { text: "Draw your signature" }), pad.el, h("button", { class: "lp-link", type: "button", text: "Clear", onclick: pad.clear })]);
      var mT = h("input", { type: "radio", name: "lp-pa-m", id: "lp-pa-m1", checked: "checked" }), mD = h("input", { type: "radio", name: "lp-pa-m", id: "lp-pa-m2" });
      function sync() { padWrap.style.display = mD.checked ? "" : "none"; }
      mT.addEventListener("change", sync); mD.addEventListener("change", sync);
      var err = h("div"), sb = h("button", { class: "lp-btn", type: "button", text: "Sign and save" });
      sb.addEventListener("click", function () {
        err.innerHTML = "";
        if (!consent.checked) return err.appendChild(errBox("Check the electronic signature consent box."));
        if (!readCb.checked) return err.appendChild(errBox("Confirm that you have read the form."));
        var fl = file.files && file.files[0];
        if (!fl) return err.appendChild(errBox("Attach a voided check or bank letter."));
        if (fl.size > 4 * 1024 * 1024) return err.appendChild(errBox("The attachment is larger than 4 MB."));
        var sig = { method: mD.checked ? "drawn" : "typed", name: nameIn.value };
        if (mD.checked) { if (!pad.has()) return err.appendChild(errBox("Draw your signature in the box.")); sig.image = pad.png(); }
        busy(sb, true, "Sign and save");
        var rd = new FileReader();
        rd.onload = function () {
          api("POST", "/payauth", { holder: f.holder.value, bank_name: f.bank.value, routing: f.routing.value, account: f.account.value, account_confirm: f.account2.value, account_type: typeSel.value,
            consent: true, read: true, sig: sig, attachment: { filename: fl.name, data: String(rd.result).split(",")[1] || "" } })
            .then(function () { go("payroll", "Payment Authorization signed. Your deposit account is on file."); })
            .catch(function (e) { err.appendChild(errBox(e.message)); busy(sb, false, "Sign and save"); });
        };
        rd.readAsDataURL(fl);
      });
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Deposit account" }),
        h("div", { class: "lp-row" }, [field("holder", "Account holder name", "text"), field("bank", "Bank name", "text")]),
        h("div", { class: "lp-row" }, [field("routing", "Routing number (9 digits)", "text", { inputmode: "numeric", maxlength: "9" }), h("div", {}, [h("label", { for: "lp-pa-type", text: "Account type" }), typeSel])]),
        h("div", { class: "lp-row" }, [field("account", "Account number", "password", { inputmode: "numeric", maxlength: "17" }), field("account2", "Confirm account number", "text", { inputmode: "numeric", maxlength: "17" })]),
        h("label", { for: "lp-pa-file", text: "Voided check or bank letter (PDF, JPG or PNG, 4 MB or less)" }), file]));
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Sign" }), h("div", { class: "lp-terms", text: d.consent_text }),
        h("label", { class: "lp-check", for: "lp-pa-c" }, [consent, h("span", { text: "I consent to sign electronically and to receive this document electronically." })]),
        h("label", { class: "lp-check", for: "lp-pa-r" }, [readCb, h("span", { text: "I have read this form in full." })]),
        h("label", { for: "lp-pa-name", text: "Type your full legal name (" + d.profile_name + ")" }), nameIn,
        h("div", { style: "margin-top:12px" }, [mT, h("label", { for: "lp-pa-m1", style: "display:inline;margin:0 16px 0 6px", text: "Use my typed name as my signature" }), mD, h("label", { for: "lp-pa-m2", style: "display:inline;margin:0 0 0 6px", text: "Draw my signature" })]),
        padWrap, sb, err]));
      portal("payroll", c);
    }).catch(function (e) { tabError("payroll", e, function () { viewPayAuth(); }); });
  }

  // ----- Documents -----
  var ST_LABEL = { requested: ["b-info", "Requested — THLB reviewing"], offered: ["b-warn", "Awaiting your signature"], signed: ["b-warn", "Signed — payment due"], paid: ["b-ok", "Paid"], declined: ["b-mute", "Declined"] };
  function tabDocuments(msg) {
    tabLoading("documents");
    Promise.all([api("GET", "/states"), api("GET", "/uploads")]).then(function (r) {
      var st = r[0], ups = r[1].uploads, c = [];
      c.push(h("div", { class: "lp-card" }, [h("h1", { text: "Documents" }), h("p", { class: "lp-muted", text: "Everything you signed or uploaded, kept in one place." })]));
      var files = (ME.docs && ME.docs.files) || [];
      var signed = h("div", { class: "lp-card" }, [h("h2", { text: "Signed agreements" })]);
      if (!files.length) signed.appendChild(h("p", { class: "lp-muted", text: "Your signed agreements are on file with Turtur Home Loans. Contact us for a copy." }));
      files.forEach(function (x) { signed.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.title }), h("button", { class: "lp-link", type: "button", text: "View signed PDF", onclick: function () { openPdf("/docs/" + x.key + "/pdf"); } })])])); });
      c.push(signed);

      var stc = h("div", { class: "lp-card" }, [h("h2", { text: "State addendums" })]);
      if (!st.states.length) stc.appendChild(h("p", { class: "lp-muted", text: "None yet. To originate in a state beyond Florida, send a request below." }));
      st.states.forEach(function (x) {
        var lab = ST_LABEL[x.status] || ["b-mute", x.status];
        var acts = [];
        if (x.status === "offered") acts.push(h("button", { class: "lp-btn", type: "button", text: "Review and sign", onclick: function () { viewStateSign(x.id); } }));
        if (x.status === "signed") acts.push(h("button", { class: "lp-btn", type: "button", text: "Pay " + money(x.setup_fee_cents + x.monthly_fee_cents), onclick: function () { viewStateSign(x.id); } }));
        if (x.status === "signed" || x.status === "paid") acts.push(h("button", { class: "lp-link", type: "button", text: "View signed PDF", onclick: function () { openPdf("/states/" + x.id + "/pdf"); } }));
        var detail = x.status === "requested" ? "Needed by " + dStr(x.needed_by) : x.status === "declined" ? (x.decline_note || "") : "Setup " + money(x.setup_fee_cents) + " · " + money(x.monthly_fee_cents) + " / month · starts " + dStr(x.start_date);
        stc.appendChild(h("div", { class: "lp-row-item" }, [h("div", {}, [h("strong", { text: "Exhibit D — " + x.name }), h("div", { class: "lp-muted lp-small", text: detail })]), h("div", { class: "lp-acts" }, [badge(lab[0], lab[1])].concat(acts))]));
      });
      c.push(stc);

      var act = h("div", { class: "lp-card" }, [h("h2", { text: "Active states" })].concat(st.active.map(function (x) { return h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.name }), h("span", { class: "lp-muted", text: x.note })])]); })));
      var err = h("div"), ok = h("div");
      var sSel = h("select", { id: "lp-st", class: "lp-select" }, [h("option", { value: "", text: "Choose a state" })].concat(st.choices.map(function (x) { return h("option", { value: x.code, text: x.name }); })));
      var need = h("input", { type: "date", id: "lp-need" });
      var lic = h("select", { id: "lp-lic", class: "lp-select" }, [h("option", { value: "", text: "Choose" }), h("option", { value: "licensed", text: "Licensed" }), h("option", { value: "applying", text: "Applying" }), h("option", { value: "not_started", text: "Not started" })]);
      var note = h("input", { type: "text", id: "lp-stnote", maxlength: "500" });
      var rb = h("button", { class: "lp-btn", type: "button", text: "Send request" });
      rb.addEventListener("click", function () {
        err.innerHTML = ""; busy(rb, true, "Send request");
        api("POST", "/states/request", { state: sSel.value, needed_by: need.value, license_status: lic.value, note: note.value })
          .then(function () { go("documents", "Request sent. Turtur Home Loans will review it and send your addendum with the fees and start date."); })
          .catch(function (e) { err.appendChild(errBox(e.message)); busy(rb, false, "Send request"); });
      });
      var req = h("div", { class: "lp-card" }, [h("h2", { text: "Request another state" }), h("p", { class: "lp-muted lp-small", text: "Each request is reviewed case by case. If approved, you receive an addendum with the state setup fee, the additional monthly fee and the start date to sign." }),
        h("div", { class: "lp-row" }, [h("div", {}, [h("label", { for: "lp-st", text: "State" }), sSel]), h("div", {}, [h("label", { for: "lp-need", text: "Date you need it" }), need]), h("div", {}, [h("label", { for: "lp-lic", text: "License status in that state" }), lic])]),
        h("label", { for: "lp-stnote", text: "Note (optional)" }), note, rb, err, ok]);
      c.push(h("div", { class: "lp-grid" }, [act, req]));

      var comp = h("div", { class: "lp-card" }, [h("h2", { text: "Compliance documents" }),
        h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: "Form W-9" }), (ME.docs && ME.docs.w9) ? badge("b-ok", "On file") : badge("b-mute", "On file with THLB")])])]);
      c.push(comp);

      var upc = h("div", { class: "lp-card" }, [h("h2", { text: "Your uploads" })]);
      ups.forEach(function (x) { upc.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.filename + (x.note ? " — " + x.note : "") }), h("button", { class: "lp-link", type: "button", text: "View", onclick: function () { openPdf("/uploads/" + x.id); } })])])); });
      var uf = h("input", { type: "file", accept: "application/pdf,.pdf", id: "lp-up" }), un = h("input", { type: "text", id: "lp-upnote", maxlength: "200" }), uerr = h("div");
      var ub = h("button", { class: "lp-btn", type: "button", text: "Upload" });
      ub.addEventListener("click", function () {
        uerr.innerHTML = "";
        var f = uf.files && uf.files[0];
        if (!f) return uerr.appendChild(errBox("Choose a PDF."));
        if (f.size > 4 * 1024 * 1024) return uerr.appendChild(errBox("The file is larger than 4 MB."));
        busy(ub, true, "Upload");
        var rd = new FileReader();
        rd.onload = function () { api("POST", "/uploads", { filename: f.name, note: un.value, data: String(rd.result).split(",")[1] || "" }).then(function () { go("documents", "Uploaded."); }).catch(function (e) { uerr.appendChild(errBox(e.message)); busy(ub, false, "Upload"); }); };
        rd.readAsDataURL(f);
      });
      upc.appendChild(h("div", { class: "lp-row" }, [h("div", {}, [h("label", { for: "lp-up", text: "PDF, 4 MB or less" }), uf]), h("div", {}, [h("label", { for: "lp-upnote", text: "What is it? (optional)" }), un])]));
      upc.appendChild(ub); upc.appendChild(uerr);
      c.push(upc);
      portal("documents", c, msg);
    }).catch(function (e) { tabError("documents", e, function () { tabDocuments(); }); });
  }

  function viewStateSign(id) {
    tabLoading("documents", "Loading your addendum…");
    api("GET", "/states/" + id).then(function (d) {
      var c = [h("div", { class: "lp-card" }, [h("a", { href: "#/documents", class: "lp-small", text: "Back to Documents" }), h("h1", { text: "Additional State Addendum: " + d.name }),
        h("p", { class: "lp-muted", text: "Exhibit D to your Independent Contractor Loan Originator Agreement" })])];
      c.push(h("div", { class: "lp-card" }, [h("h2", { text: d.doc.title }), h("div", { class: "lp-doc" }, d.doc.blocks.map(blockEl))]));
      var due = h("div", { class: "lp-card" }, [h("h2", { text: "Due before your start date" }),
        h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: "State setup fee (one time)" }), h("strong", { text: money(d.setup_fee_cents) })]),
          h("div", {}, [h("span", { text: "First additional monthly fee" }), h("strong", { text: money(d.monthly_fee_cents) })]),
          h("div", { style: "border-bottom:0" }, [h("span", { text: "Total" }), h("strong", { text: money(d.due_today) })])]),
        h("p", { class: "lp-muted lp-small", style: "margin-top:10px", text: "Then " + money(d.monthly_fee_cents) + " per month for " + d.name + ", added to your dues on the 1st. Start date: " + dStr(d.start_date) + "." })]);
      c.push(due);
      if (d.status === "offered") {
        var consent = h("input", { type: "checkbox", id: "lp-sc" }), readCb = h("input", { type: "checkbox", id: "lp-sr" });
        var nameIn = h("input", { type: "text", id: "lp-sname", autocomplete: "off" });
        var pad = sigPad();
        var padWrap = h("div", { style: "display:none" }, [h("label", { text: "Draw your signature" }), pad.el, h("button", { class: "lp-link", type: "button", text: "Clear", onclick: pad.clear })]);
        var mT = h("input", { type: "radio", name: "lp-sm", id: "lp-sm1", checked: "checked" }), mD = h("input", { type: "radio", name: "lp-sm", id: "lp-sm2" });
        function sync() { padWrap.style.display = mD.checked ? "" : "none"; }
        mT.addEventListener("change", sync); mD.addEventListener("change", sync);
        var err = h("div"), sb = h("button", { class: "lp-btn", type: "button", text: "Sign addendum" });
        sb.addEventListener("click", function () {
          err.innerHTML = "";
          if (!consent.checked) return err.appendChild(errBox("Check the electronic signature consent box."));
          if (!readCb.checked) return err.appendChild(errBox("Confirm that you have read the addendum."));
          var sig = { method: mD.checked ? "drawn" : "typed", name: nameIn.value };
          if (mD.checked) { if (!pad.has()) return err.appendChild(errBox("Draw your signature in the box.")); sig.image = pad.png(); }
          busy(sb, true, "Sign addendum");
          api("POST", "/states/" + id + "/sign", { consent: true, read: true, sig: sig }).then(function () { viewStateSign(id); }).catch(function (e) { err.appendChild(errBox(e.message)); busy(sb, false, "Sign addendum"); });
        });
        c.push(h("div", { class: "lp-card" }, [h("h2", { text: "Sign" }), h("div", { class: "lp-terms", text: d.consent_text }),
          h("label", { class: "lp-check", for: "lp-sc" }, [consent, h("span", { text: "I consent to sign electronically and to receive this document electronically." })]),
          h("label", { class: "lp-check", for: "lp-sr" }, [readCb, h("span", { text: "I have read this addendum in full." })]),
          h("label", { for: "lp-sname", text: "Type your full legal name (" + d.profile_name + ")" }), nameIn,
          h("div", { style: "margin-top:12px" }, [mT, h("label", { for: "lp-sm1", style: "display:inline;margin:0 16px 0 6px", text: "Use my typed name as my signature" }), mD, h("label", { for: "lp-sm2", style: "display:inline;margin:0 0 0 6px", text: "Draw my signature" })]),
          padWrap, sb, err]));
        portal("documents", c);
        return;
      }
      if (d.status === "signed") {
        if (d.demo) { c.push(h("div", { class: "lp-card" }, [h("p", { text: "Signed. On a real account, Stripe's secure payment form appears here for " + money(d.due_today) + "." })])); portal("documents", c); return; }
        api("GET", "/payment-methods").then(function (pmr) {
          var cards = (pmr.methods || []).filter(function (m) { return m.type === "card"; });
          var box = h("div", { class: "lp-checkout", style: cards.length ? "display:none" : "" });
          var payCard = h("div", { class: "lp-card" }, [h("h2", { text: "Pay " + money(d.due_today) + " to activate " + d.name }), h("p", { class: "lp-muted", text: "Your addendum is signed. Pay the state setup fee and the first additional monthly fee." })]);
          var perr = h("div"), chosen = null;
          if (cards.length) {
            cards.forEach(function (m, i) {
              var r = h("input", { type: "radio", name: "lp-paycard", id: "lp-paycard-" + i, checked: (m.default || (i === 0 && !cards.some(function (x) { return x.default; }))) ? "checked" : null });
              if (r.checked) chosen = m.id;
              r.addEventListener("change", function () { chosen = m.id; });
              payCard.appendChild(h("label", { class: "lp-check", for: "lp-paycard-" + i }, [r, h("span", { text: (m.brand.charAt(0).toUpperCase() + m.brand.slice(1)) + " ending in " + m.last4 + " (expires " + m.exp + ")" + (m.default ? " — used for your monthly fees" : "") })]));
            });
            var payBtn = h("button", { class: "lp-btn", type: "button", text: "Pay " + money(d.due_today) + " with this card" });
            payBtn.addEventListener("click", function () {
              perr.innerHTML = ""; if (!chosen) return perr.appendChild(errBox("Choose a card."));
              busy(payBtn, true, "Pay " + money(d.due_today) + " with this card");
              api("POST", "/states/" + id + "/pay-saved", { payment_method: chosen }).then(function () { go("documents", "Payment received. " + d.name + " is added to your account."); })
                .catch(function (e) { perr.appendChild(errBox(e.message)); busy(payBtn, false, "Pay " + money(d.due_today) + " with this card"); });
            });
            var other = h("button", { class: "lp-btn lp-sec", type: "button", text: "Pay with a different card" });
            other.addEventListener("click", function () { other.style.display = "none"; box.style.display = ""; mountCheckout(box, "/states/" + id + "/checkout"); });
            payCard.appendChild(payBtn); payCard.appendChild(other); payCard.appendChild(perr);
          }
          payCard.appendChild(box);
          c.push(payCard);
          portal("documents", c, "Addendum signed.");
          if (!cards.length) mountCheckout(box, "/states/" + id + "/checkout");
        }).catch(function (e) { tabError("documents", e, function () { viewStateSign(id); }); });
        return;
      }
      c.push(h("div", { class: "lp-card" }, [h("p", { text: "This addendum is signed and paid." }), h("button", { class: "lp-link", type: "button", text: "View signed PDF", onclick: function () { openPdf("/states/" + id + "/pdf"); } })]));
      portal("documents", c);
    }).catch(function (e) { tabError("documents", e, function () { viewStateSign(id); }); });
  }

  // ----- Handbook -----
  function inline(text) { // **bold** only
    var out = [], re = /\*\*([^*]+)\*\*/g, last = 0, m;
    while ((m = re.exec(text))) { if (m.index > last) out.push(text.slice(last, m.index)); out.push(h("strong", { text: m[1] })); last = re.lastIndex; }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  function md(body) {
    var els = [], lines = body.split("\n"), i = 0;
    while (i < lines.length) {
      var ln = lines[i];
      if (!ln.trim()) { i++; continue; }
      if (/^\|/.test(ln)) {
        var rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|\s*-/.test(lines[i])) rows.push(lines[i].replace(/^\||\|$/g, "").split("|").map(function (x) { return x.trim(); })); i++; }
        els.push(h("div", { class: "lp-scroll" }, [h("table", {}, [h("thead", {}, [h("tr", {}, rows[0].map(function (x) { return h("th", { text: x }); }))]), h("tbody", {}, rows.slice(1).map(function (r) { return h("tr", {}, r.map(function (x) { return h("td", {}, inline(x)); })); }))])]));
        continue;
      }
      if (/^- /.test(ln)) {
        var ul = h("ul", { class: "lp-ul" }), lastLi = null;
        while (i < lines.length && /^(- |    - )/.test(lines[i])) {
          if (/^    - /.test(lines[i])) { var sub = lastLi.querySelector("ul") || lastLi.appendChild(h("ul", { class: "lp-ul" })); sub.appendChild(h("li", {}, inline(lines[i].slice(6)))); }
          else { lastLi = h("li", {}, inline(lines[i].slice(2))); ul.appendChild(lastLi); }
          i++;
        }
        els.push(ul); continue;
      }
      els.push(h("p", {}, inline(ln))); i++;
    }
    return els;
  }
  function tabHandbook(msg) {
    tabLoading("handbook");
    api("GET", "/handbook").then(function (d) {
      var hb = d.handbook, c = [];
      c.push(h("div", { class: "lp-card" }, [h("h1", { text: "Loan Officer Handbook" }), h("p", { class: "lp-muted", text: "Version " + hb.version + " · effective " + dStr(hb.effective) }),
        d.ack ? badge("b-ok", "Acknowledged " + dateStr(d.ack.acked_at)) : badge("b-warn", "Acknowledgement due")]));
      var toc = h("nav", { class: "lp-card lp-toc", "aria-label": "Handbook sections" }, [h("h2", { text: "Sections" })].concat(hb.sections.map(function (s) {
        return h("button", { class: "lp-link", type: "button", text: s.n + ". " + s.title, onclick: function () { var el = document.getElementById("hb-" + s.n); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } });
      })));
      var body = h("div", { class: "lp-col-main" }, hb.sections.map(function (s) { return h("section", { class: "lp-card", id: "hb-" + s.n }, [h("h2", { text: s.n + ". " + s.title })].concat(md(s.body))); }));
      var ackCard = h("div", { class: "lp-card", id: "hb-ack" }, [h("h2", { text: "Acknowledgement" }), h("p", { text: hb.ack_text })]);
      if (d.ack) ackCard.appendChild(h("p", {}, [badge("b-ok", "You acknowledged version " + d.ack.version + " on " + dateStr(d.ack.acked_at))]));
      else {
        var cb = h("input", { type: "checkbox", id: "lp-hb" }), err = h("div"), b = h("button", { class: "lp-btn", type: "button", text: "Acknowledge version " + hb.version });
        b.addEventListener("click", function () {
          err.innerHTML = "";
          if (!cb.checked) return err.appendChild(errBox("Check the box to confirm you have read the handbook."));
          busy(b, true, "Acknowledge version " + hb.version);
          api("POST", "/handbook/ack", { version: hb.version, read: true }).then(function () { go("handbook", "Thank you. Your acknowledgement was recorded."); }).catch(function (e) { err.appendChild(errBox(e.message)); busy(b, false, "Acknowledge version " + hb.version); });
        });
        ackCard.appendChild(h("label", { class: "lp-check", for: "lp-hb" }, [cb, h("span", { text: "I have read version " + hb.version + "." })]));
        ackCard.appendChild(b); ackCard.appendChild(err);
      }
      body.appendChild(ackCard);
      c.push(h("div", { class: "lp-cols" }, [h("div", { class: "lp-col-side lp-sticky" }, [toc]), body]));
      portal("handbook", c, msg);
    }).catch(function (e) { tabError("handbook", e, function () { tabHandbook(); }); });
  }

  function logout() {
    destroyCheckout();
    setDemoPaid(false);
    api("POST", "/logout").catch(function () {}).then(function () { ME = null; viewLogin("You are logged out."); });
  }


  // ---------- signed documents card + demo payment pages ----------
  function docsCard(me) {
    var files = (me.docs && me.docs.files) || [];
    if (!files.length) return null;
    var c = h("div", { class: "lp-card" }, [h("h2", { text: "Signed documents" }), h("p", { class: "lp-muted", text: "Your signed copies, with the signature record." })]);
    files.forEach(function (x) { c.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.title }), h("button", { class: "lp-link", type: "button", text: "View signed PDF", onclick: function () { openPdf("/docs/" + x.key + "/pdf"); } })])])); });
    if (me.docs.w9) c.appendChild(h("p", { class: "lp-muted", style: "margin-top:10px", text: "W-9 on file." }));
    return c;
  }
  var DEMO_KEY = "thl_demo_paid";
  function demoPaid() { try { return localStorage.getItem(DEMO_KEY) === "1"; } catch (e) { return !!window.__demoPaid; } }
  function setDemoPaid(v) { window.__demoPaid = v; try { v ? localStorage.setItem(DEMO_KEY, "1") : localStorage.removeItem(DEMO_KEY); } catch (e) {} }
  function demoBanner() { return h("div", { class: "lp-test", text: "DEMO — sample screens only. Nothing here is charged or sent to a payment processor." }); }
  function demoTotal(me) { var t = 0; me.plan.items.forEach(function (i) { t += Number(i.amount || 0); }); return t; }

  function viewDemoPay(me) {
    var err = h("div");
    function inp(id, label, ph, extra) { return h("div", {}, [h("label", { for: "lp-" + id, text: label }), h("input", Object.assign({ type: "text", id: "lp-" + id, placeholder: ph, autocomplete: "off" }, extra || {}))]); }
    var btn = h("button", { class: "lp-btn", type: "button", text: "Pay " + money(demoTotal(me)) + " (demo)" });
    btn.addEventListener("click", function () { setDemoPaid(true); viewAccount("Demo payment received. Welcome aboard!"); });
    shell([demoBanner(), h("div", { class: "lp-card" }, [h("div", { class: "lp-hello" }, [h("div", {}, [h("h1", { text: "Complete your payment" }), h("p", { class: "lp-muted", text: "Step 3 of 3 (demo)" })]), h("button", { class: "lp-btn lp-sec", text: "Log out", onclick: logout })]),
      itemsList(me.plan.items),
      h("p", { class: "lp-muted", style: "margin-top:12px", text: "On a real account this form is Stripe's secure payment form. These fields are a stand-in and are not sent anywhere." }),
      inp("demo-name", "Name on card", "Jane Smith"), inp("demo-card", "Card number", "4242 4242 4242 4242"),
      h("div", { class: "lp-row" }, [inp("demo-exp", "Expiration", "MM / YY"), inp("demo-cvc", "CVC", "123")]), btn, err])], { loggedIn: true });
  }

  // ---------- documents: read + sign ----------
  function openPdf(path) {
    var w = window.open("", "_blank");
    fetch(API + path, { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error("Could not open the file."); return r.blob(); })
      .then(function (b) { var u = URL.createObjectURL(b); if (w) w.location = u; else location.href = u; })
      .catch(function (e) { if (w) w.close(); alert(e.message); });
  }
  function blockEl(b) {
    if (b.t === "table") {
      var rows = b.rows.map(function (r, i) { return h("tr", {}, r.map(function (c) { return h(i === 0 ? "th" : "td", { text: c }); })); });
      return h("div", { class: "lp-scroll" }, [h("table", {}, [h("tbody", {}, rows)])]);
    }
    return h("p", { class: b.b ? "lp-dh" : "lp-dp", text: b.text });
  }
  function sigPad() {
    var cv = h("canvas", { width: "600", height: "170", class: "lp-pad" });
    var ctx2 = cv.getContext("2d"), drawing = false, has = false;
    ctx2.lineWidth = 2.4; ctx2.lineCap = "round"; ctx2.strokeStyle = "#0A375F";
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener("pointerdown", function (e) { drawing = true; var p = pos(e); ctx2.beginPath(); ctx2.moveTo(p.x, p.y); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
    cv.addEventListener("pointermove", function (e) { if (!drawing) return; var p = pos(e); ctx2.lineTo(p.x, p.y); ctx2.stroke(); has = true; e.preventDefault(); });
    function end() { drawing = false; }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    return { el: cv, clear: function () { ctx2.clearRect(0, 0, cv.width, cv.height); has = false; }, has: function () { return has; }, png: function () { return cv.toDataURL("image/png"); } };
  }

  function viewDocs(msg) {
    destroyCheckout();
    loading("Loading your documents…");
    api("GET", "/docs").then(function (d) {
      var parts = [];
      if (d.demo) parts.push(h("div", { class: "lp-test", text: "DEMO — nothing is charged and no billing account is created. Your signed documents here are practice copies." }));
      if (msg) parts.push(h("div", { class: "lp-okmsg", text: msg }));
      var allSigned = d.docs.every(function (x) { return d.status.signed.indexOf(x.key) !== -1; });
      var hdr = h("div", { class: "lp-card" }, [h("div", { class: "lp-hello" }, [h("div", {}, [h("h1", { text: "Your documents" }),
        h("p", { text: "Step 1: read and sign your documents.  Step 2: upload your W-9.  Step 3: payment (" + d.tier + " plan)." })]),
        h("button", { class: "lp-btn lp-sec", text: "Log out", onclick: logout })])]);
      parts.push(hdr);

      if (allSigned) {
        var done = h("div", { class: "lp-card" }, [h("h2", { text: "Signed documents" }), h("p", { class: "lp-muted", text: "Your signed copies are saved here." })]);
        d.docs.forEach(function (x) { done.appendChild(h("div", { class: "lp-items" }, [h("div", {}, [h("span", { text: x.title }), h("button", { class: "lp-link", type: "button", text: "View signed PDF", onclick: function () { openPdf("/docs/" + x.key + "/pdf"); } })])])); });
        parts.push(done);
        var err2 = h("div"), file = h("input", { type: "file", accept: "application/pdf,.pdf", id: "lp-w9" });
        var up = h("button", { class: "lp-btn", type: "button", text: "Upload W-9 and continue" });
        up.addEventListener("click", function () {
          err2.innerHTML = "";
          var f = file.files && file.files[0];
          if (!f) return err2.appendChild(errBox("Choose your completed W-9 PDF."));
          if (f.size > 4 * 1024 * 1024) return err2.appendChild(errBox("The file is larger than 4 MB."));
          busy(up, true, "Upload W-9 and continue");
          var rd = new FileReader();
          rd.onload = function () {
            var b64 = String(rd.result).split(",")[1] || "";
            api("POST", "/docs/w9", { filename: f.name, data: b64 }).then(function () { viewAccount(d.demo ? "Documents and W-9 received. Next: the demo payment page." : "Documents and W-9 received. One step left: payment."); })
              .catch(function (e) { err2.appendChild(errBox(e.message)); busy(up, false, "Upload W-9 and continue"); });
          };
          rd.readAsDataURL(f);
        });
        parts.push(h("div", { class: "lp-card" }, [h("h2", { text: "W-9 (Request for Taxpayer Identification Number)" }),
          h("p", { text: "Download the IRS Form W-9, complete and sign it, and upload it as a PDF." }),
          h("p", {}, [h("a", { href: "https://www.irs.gov/pub/irs-pdf/fw9.pdf", target: "_blank", rel: "noopener", text: "IRS Form W-9 (PDF)" })]),
          h("label", { for: "lp-w9", text: "Completed W-9 (PDF, 4 MB or less)" }), file, up, err2]));
        shell(parts, { loggedIn: true });
        return;
      }

      var consent = h("input", { type: "checkbox", id: "lp-consent" });
      parts.push(h("div", { class: "lp-card" }, [h("h2", { text: "Electronic signature consent" }), h("div", { class: "lp-terms", text: d.consent_text }),
        h("label", { class: "lp-check", for: "lp-consent" }, [consent, h("span", { text: "I consent to sign electronically and to receive these documents electronically." })])]));

      var reads = {};
      d.docs.forEach(function (x, i) {
        var cb = h("input", { type: "checkbox", id: "lp-read-" + x.key }); reads[x.key] = cb;
        var box = h("div", { class: "lp-doc" }, x.blocks.map(blockEl));
        parts.push(h("div", { class: "lp-card" }, [h("h2", { text: (i + 1) + " of " + d.docs.length + " — " + x.title }), box,
          h("label", { class: "lp-check", for: "lp-read-" + x.key }, [cb, h("span", { text: "I have read this document in full." })])]));
      });

      // signature
      var nameIn = h("input", { type: "text", id: "lp-signame", autocomplete: "off" });
      var pad = sigPad();
      var padWrap = h("div", { style: "display:none" }, [h("label", { text: "Draw your signature" }), pad.el, h("button", { class: "lp-link", type: "button", text: "Clear", onclick: pad.clear })]);
      var mTyped = h("input", { type: "radio", name: "lp-m", id: "lp-m1", checked: "checked" }), mDrawn = h("input", { type: "radio", name: "lp-m", id: "lp-m2" });
      function sync() { padWrap.style.display = mDrawn.checked ? "" : "none"; }
      mTyped.addEventListener("change", sync); mDrawn.addEventListener("change", sync);
      var err = h("div"), signBtn = h("button", { class: "lp-btn", type: "button", text: "Sign all " + d.docs.length + " documents" });
      signBtn.addEventListener("click", function () {
        err.innerHTML = "";
        if (!consent.checked) return err.appendChild(errBox("Check the electronic signature consent box."));
        var read = Object.keys(reads).filter(function (k) { return reads[k].checked; });
        if (read.length !== d.docs.length) return err.appendChild(errBox("Check \"I have read this document\" for every document."));
        if (!nameIn.value.trim()) return err.appendChild(errBox("Type your full legal name."));
        var sig = { method: mDrawn.checked ? "drawn" : "typed", name: nameIn.value };
        if (mDrawn.checked) { if (!pad.has()) return err.appendChild(errBox("Draw your signature in the box.")); sig.image = pad.png(); }
        busy(signBtn, true, "Sign all " + d.docs.length + " documents");
        api("POST", "/docs/sign", { consent: true, read: read, sig: sig })
          .then(function () { viewDocs("All documents signed. Upload your W-9 to continue."); })
          .catch(function (e) { err.appendChild(errBox(e.message)); busy(signBtn, false, "Sign all " + d.docs.length + " documents"); });
      });
      parts.push(h("div", { class: "lp-card" }, [h("h2", { text: "Sign" }),
        h("p", { text: "Your signature below applies to every document above and is recorded with the date, time and your connection details." }),
        h("label", { for: "lp-signame", text: "Type your full legal name (" + d.profile.name + ")" }), nameIn,
        h("div", { style: "margin-top:12px" }, [mTyped, h("label", { for: "lp-m1", style: "display:inline;margin:0 16px 0 6px", text: "Use my typed name as my signature" }), mDrawn, h("label", { for: "lp-m2", style: "display:inline;margin:0 0 0 6px", text: "Draw my signature" })]),
        padWrap, signBtn, err]));
      shell(parts, { loggedIn: true });
    }).catch(function (e) {
      if (e.status === 401) return viewLogin("Please log in.");
      shell(h("div", { class: "lp-card" }, [errBox(e.message), h("button", { class: "lp-btn", onclick: function () { viewDocs(); }, text: "Try again" })]), { loggedIn: true });
    });
  }

  // ---------- boot ----------
  function boot() {
    loading();
    fetch(API + "/config", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      cfg = j;
      var p = params();
      if (p.get("invite")) return viewRegister(p.get("invite"));
      if (p.get("reset")) return viewReset(p.get("reset"));
      if (p.get("checkout")) {
        var sid = p.get("checkout"); cleanUrl(["checkout"]);
        loading("Confirming your payment…");
        return api("POST", "/checkout/complete", { session_id: sid }).then(function (r) {
          viewAccount(r.needs_payment ? "Your payment is processing. Bank payments can take a few business days to clear." : "Payment received. Welcome aboard!");
        }).catch(function (e) { viewAccount(); });
      }
      if (p.get("statepay")) {
        var spid = p.get("statepay"); cleanUrl(["statepay"]);
        loading("Confirming your payment…");
        return api("POST", "/states/complete", { session_id: spid }).then(function (r) {
          location.hash = "#/documents";
          viewAccount(r.paid ? "Payment received. Your state is added to your account." : "Your payment is processing.");
        }).catch(function () { location.hash = "#/documents"; viewAccount(); });
      }
      if (p.get("pm")) {
        var pid = p.get("pm"); cleanUrl(["pm"]);
        loading("Saving your payment method…");
        return api("POST", "/payment-method/complete", { session_id: pid }).then(function () { viewAccount("Your payment method was updated."); })
          .catch(function (e) { viewAccount(); });
      }
      return viewAccount();
    }).catch(function () {
      shell(h("div", { class: "lp-card" }, [errBox("The portal could not reach the server. Refresh the page in a minute."), h("button", { class: "lp-btn", onclick: boot, text: "Try again" })]));
    });
  }
  boot();
})();
