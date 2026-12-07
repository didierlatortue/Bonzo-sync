// =========================
// LO PORTAL — admin login (built 2026-12-07)
// Admin logs in on the portal login page with email + password + authenticator-app code (TOTP, RFC 6238).
// Session = random token in an HttpOnly, Secure, SameSite=Strict cookie scoped to /lo-portal (12 hours).
// The admin pages then run at /lo-portal/admin/session on the portal host. The old secret-code link
// keeps working until the admin turns it off (LO_ADMIN_LINK_ON=1 on Render forces it back on).
// =========================
import crypto from "crypto";
import QRCode from "qrcode";

const COOKIE = "thl_admin";
const SESSION_HOURS = 12;
const TICKET_MINUTES = 10;
const ISSUER = "Turtur Home Loans LO Portal";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function b32enc(buf) {
  let bits = 0, val = 0, out = "";
  for (const b of buf) {
    val = ((val << 8) | b) & 0xffff; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32dec(s) {
  let bits = 0, val = 0; const out = [];
  for (const ch of String(s).replace(/=+$/, "").toUpperCase()) {
    const i = B32.indexOf(ch); if (i < 0) continue;
    val = ((val << 5) | i) & 0xffff; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function totpAt(secret, step) {
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(step));
  const hm = crypto.createHmac("sha1", b32dec(secret)).update(buf).digest();
  const o = hm[hm.length - 1] & 15;
  return String((hm.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, "0");
}
// Returns the matched time step (to block reuse) or null. Accepts one step of clock drift either way.
function checkTotp(secret, code, lastStep) {
  code = String(code || "").replace(/\D/g, "");
  if (code.length !== 6) return null;
  const now = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) {
    const s = now + d;
    if (lastStep != null && s <= Number(lastStep)) continue;
    const want = totpAt(secret, s);
    if (crypto.timingSafeEqual(Buffer.from(want), Buffer.from(code))) return s;
  }
  return null;
}

export function createAdminAuth(h) {
  const { db, sha256, randToken, hashPassword, verifyPassword, getConfig, setConfig, log } = h;
  let ready = null;
  async function tables() {
    const pool = await db();
    if (!ready) {
      ready = (async () => {
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_admins (
          id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, totp_secret TEXT, totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          totp_last_step BIGINT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_admin_sessions (
          token_hash TEXT PRIMARY KEY, admin_id BIGINT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, ip TEXT, ua TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_admin_tickets (
          token_hash TEXT PRIMARY KEY, admin_id BIGINT NOT NULL, purpose TEXT NOT NULL, secret TEXT, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ)`);
      })().catch((e) => { ready = null; throw e; });
    }
    await ready;
    return pool;
  }
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  function cookieVal(req) {
    const c = String(req.headers.cookie || "");
    for (const part of c.split(";")) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim()); }
    return null;
  }
  function setCookie(res, tok, maxAge) {
    res.setHeader("Set-Cookie", COOKIE + "=" + (tok ? encodeURIComponent(tok) : "") + "; Path=/lo-portal; HttpOnly; Secure; SameSite=Strict; Max-Age=" + (maxAge || 0));
  }
  async function adminFromCookie(req) {
    const tok = cookieVal(req);
    if (!tok) return null;
    const pool = await tables();
    const { rows } = await pool.query("SELECT a.* FROM lo_admin_sessions s JOIN lo_admins a ON a.id=s.admin_id WHERE s.token_hash=$1 AND s.expires_at > now() AND a.totp_enabled", [sha256(tok)]);
    return rows[0] || null;
  }
  async function linkDisabled() {
    if (process.env.LO_ADMIN_LINK_ON === "1") return false;
    return (await getConfig("admin_link_disabled").catch(() => null)) === "1";
  }
  async function admin() {
    const pool = await tables();
    return (await pool.query("SELECT * FROM lo_admins ORDER BY id LIMIT 1")).rows[0] || null;
  }
  async function newTicket(adminId, purpose, secret) {
    const pool = await tables();
    const tok = randToken(24);
    await pool.query("INSERT INTO lo_admin_tickets(token_hash,admin_id,purpose,secret,expires_at) VALUES($1,$2,$3,$4, now() + ($5 || ' minutes')::interval)", [sha256(tok), adminId, purpose, secret || null, String(TICKET_MINUTES)]);
    return tok;
  }
  async function startSession(req, res, adminId) {
    const pool = await tables();
    const tok = randToken(32);
    await pool.query("INSERT INTO lo_admin_sessions(token_hash,admin_id,expires_at,ip,ua) VALUES($1,$2, now() + ($3 || ' hours')::interval, $4, $5)", [sha256(tok), adminId, String(SESSION_HOURS), ipOf(req), String(req.headers["user-agent"] || "").slice(0, 300)]);
    await pool.query("DELETE FROM lo_admin_sessions WHERE expires_at < now()");
    setCookie(res, tok, SESSION_HOURS * 3600);
  }

  // Called by /lo-portal/login before the LO lookup. Returns a response body, or null when the email is not the admin's.
  async function tryLogin(req, email, password) {
    const a = await admin();
    if (!a || a.email !== email) return null;
    if (!(await verifyPassword(password, a.password_hash))) return { status: 401, body: { ok: false, error: "Email or password is incorrect." } };
    if (a.totp_enabled) return { status: 200, body: { ok: true, admin: true, step: "totp", ticket: await newTicket(a.id, "login") } };
    const secret = b32enc(crypto.randomBytes(20));
    const uri = "otpauth://totp/" + encodeURIComponent(ISSUER + ":" + a.email) + "?secret=" + secret + "&issuer=" + encodeURIComponent(ISSUER) + "&algorithm=SHA1&digits=6&period=30";
    return { status: 200, body: { ok: true, admin: true, step: "setup", ticket: await newTicket(a.id, "setup", secret), secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) } };
  }

  function mount(app, json, wrap, limited, adminWrap) {
    // Second step of admin login: authenticator code (and, first time, enrolling the authenticator).
    app.post("/lo-portal/admin-login/verify", json, wrap(async (req, res) => {
      if (limited(req, "adminverify", 10, 900000)) return res.status(429).json({ ok: false, error: "Too many attempts. Wait 15 minutes and try again." });
      const pool = await tables();
      const b = req.body || {};
      const t = (await pool.query("SELECT * FROM lo_admin_tickets WHERE token_hash=$1 AND used_at IS NULL AND expires_at > now()", [sha256(String(b.ticket || ""))])).rows[0];
      if (!t) return res.status(400).json({ ok: false, error: "This sign-in expired. Start again." });
      const a = (await pool.query("SELECT * FROM lo_admins WHERE id=$1", [t.admin_id])).rows[0];
      if (!a) return res.status(400).json({ ok: false, error: "This sign-in expired. Start again." });
      const secret = t.purpose === "setup" ? t.secret : a.totp_secret;
      if (t.purpose === "login" && !a.totp_enabled) return res.status(400).json({ ok: false, error: "This sign-in expired. Start again." });
      const step = checkTotp(secret, b.code, t.purpose === "login" ? a.totp_last_step : null);
      if (step == null) return res.status(401).json({ ok: false, error: "That code is not right. Enter the current 6-digit code from your authenticator app." });
      const claim = await pool.query("UPDATE lo_admin_tickets SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL RETURNING token_hash", [t.token_hash]);
      if (!claim.rowCount) return res.status(400).json({ ok: false, error: "This sign-in expired. Start again." });
      if (t.purpose === "setup") await pool.query("UPDATE lo_admins SET totp_secret=$2, totp_enabled=TRUE, totp_last_step=$3, updated_at=now() WHERE id=$1", [a.id, secret, step]);
      else await pool.query("UPDATE lo_admins SET totp_last_step=$2 WHERE id=$1", [a.id, step]);
      await pool.query("DELETE FROM lo_admin_tickets WHERE expires_at < now() OR used_at IS NOT NULL");
      await startSession(req, res, a.id);
      log("admin signed in", ipOf(req));
      res.json({ ok: true, redirect: "/lo-portal/admin/session" });
    }));
    app.post("/lo-portal/admin-logout", wrap(async (req, res) => {
      const tok = cookieVal(req);
      if (tok) { const pool = await tables(); await pool.query("DELETE FROM lo_admin_sessions WHERE token_hash=$1", [sha256(tok)]); }
      setCookie(res, null, 0);
      res.json({ ok: true });
    }));

    // Admin account settings (from the code link or a signed-in admin session).
    app.get("/lo-portal/admin/:code/account", adminWrap(async (req, res) => {
      const a = await admin();
      res.json({ ok: true, via: req.params.code === "session" ? "session" : "link", exists: !!a, email: a ? a.email : null, totp_enabled: !!(a && a.totp_enabled), link_disabled: await linkDisabled(), link_forced_on: process.env.LO_ADMIN_LINK_ON === "1" });
    }));
    app.post("/lo-portal/admin/:code/account", json, adminWrap(async (req, res) => {
      const pool = await tables();
      const b = req.body || {};
      const email = String(b.email || "").trim().toLowerCase();
      const pw = String(b.password || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ ok: false, error: "Enter a valid email address." });
      if (pw.length < 12 || pw.length > 200) return res.status(400).json({ ok: false, error: "Use a password of at least 12 characters." });
      const lo = await pool.query("SELECT 1 FROM lo_users WHERE email=$1", [email]);
      if (lo.rows[0]) return res.status(400).json({ ok: false, error: "That email belongs to a loan officer account. Use a different email for admin." });
      const a = await admin();
      if (a) {
        await pool.query("UPDATE lo_admins SET email=$2, password_hash=$3, updated_at=now() WHERE id=$1", [a.id, email, await hashPassword(pw)]);
        if (req.params.code !== "session") await pool.query("DELETE FROM lo_admin_sessions WHERE admin_id=$1", [a.id]);
      } else {
        await pool.query("INSERT INTO lo_admins(email,password_hash) VALUES($1,$2)", [email, await hashPassword(pw)]);
      }
      res.json({ ok: true });
    }));
    app.post("/lo-portal/admin/:code/account/reset-2fa", adminWrap(async (req, res) => {
      if (req.params.code === "session") return res.status(400).json({ ok: false, error: "Reset two-factor from the admin link." });
      const pool = await tables();
      await pool.query("UPDATE lo_admins SET totp_enabled=FALSE, totp_secret=NULL, totp_last_step=NULL, updated_at=now()");
      await pool.query("DELETE FROM lo_admin_sessions");
      res.json({ ok: true });
    }));
    app.post("/lo-portal/admin/:code/account/link", json, adminWrap(async (req, res) => {
      const off = (req.body || {}).disabled === true;
      if (off) {
        const a = await admin();
        if (!a || !a.totp_enabled) return res.status(400).json({ ok: false, error: "Finish setting up your admin login (including the authenticator app) before turning off the link." });
      }
      await setConfig("admin_link_disabled", off ? "1" : "0");
      res.json({ ok: true, link_disabled: off });
    }));
  }

  return { tables, adminFromCookie, linkDisabled, tryLogin, mount };
}
