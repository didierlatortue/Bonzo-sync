// =========================
// LO PORTAL — Payment Authorization Form (built 2026-12-07)
// Part 1: authorization to charge platform fees to the payment method on file with Stripe.
// Part 2: direct-deposit account for commissions (routing + account numbers encrypted with AES-256-GCM,
//         key in LO_DATA_KEY; the signed PDF shows only the last 4 digits of the account).
// Part 3: offset. A voided check or bank letter is required and stored encrypted.
// =========================
import crypto from "crypto";
import { buildSignedPdf } from "./lo-sign.js";

const FORM_VERSION = "2026-12-07";
const usd = (c) => "$" + (Number(c || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });

function key() {
  const k = Buffer.from(String(process.env.LO_DATA_KEY || ""), "base64");
  if (k.length !== 32) throw Object.assign(new Error("Secure storage is not configured yet. Contact Turtur Home Loans."), { status: 503 });
  return k;
}
export function seal(buf) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), "utf8")), c.final()]);
  return Buffer.concat([Buffer.from("v1"), iv, c.getAuthTag(), enc]);
}
export function open(blob) {
  const b = Buffer.from(blob);
  if (b.slice(0, 2).toString() !== "v1") throw new Error("unknown format");
  const d = crypto.createDecipheriv("aes-256-gcm", key(), b.slice(2, 14));
  d.setAuthTag(b.slice(14, 30));
  return Buffer.concat([d.update(b.slice(30)), d.final()]);
}
function abaValid(r) {
  if (!/^\d{9}$/.test(r)) return false;
  const d = r.split("").map(Number);
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
}

export function payauthDoc(u, c, f) {
  const name = (u.first_name + " " + u.last_name).trim();
  return {
    key: "11",
    title: "Payment Authorization Form",
    blocks: [
      { t: "p", text: "Platform fees by payment method on file, and direct deposit of commissions" },
      { t: "p", text: "Part 1 — Authorization to charge platform fees", b: true },
      { t: "p", text: "I authorize Turtur Home Loans LLC (THLB) to charge the payment method I keep on file with Stripe, THLB's payment processor, for the " + c.setupFee + " setup fee, the " + c.monthlyFee + " monthly platform fee, and the setup fee and monthly fee for any additional state in a signed Exhibit D addendum, on or after each due date. I can add, choose or replace my payment method at any time in the LO portal. This authorization stays in effect until I revoke it in writing and THLB has had a reasonable time to act on it, or until all fees owed under the Agreement are paid." },
      { t: "p", text: "Part 2 — Direct deposit of commissions", b: true },
      { t: "p", text: "I authorize THLB to pay commissions and bonuses owed to me by direct deposit to this account:" },
      { t: "p", text: "Account holder name: " + f.holder },
      { t: "p", text: "Bank name: " + f.bank },
      { t: "p", text: "Routing number: " + f.routing },
      { t: "p", text: "Account number: ending in " + f.last4 },
      { t: "p", text: "Account type: " + f.type },
      { t: "p", text: "Part 3 — Offset", b: true },
      { t: "p", text: "I authorize THLB to deduct from commissions owed to me any unpaid platform fee under Exhibit B and any amount owed under the Clawback and Offset Addendum (Exhibit C)." },
      { t: "p", text: "Attached: " + f.attachmentLabel },
      { t: "p", text: "LOAN ORIGINATOR", b: true },
      { t: "p", text: "Signature: " + (f.sigText || "______________________") + "    Date: " + (f.date || "____________") },
      { t: "p", text: "Printed name: " + name + "    NMLS #: " + (u.nmls_id || "") },
      { t: "p", text: "THLB stores this form and the account details encrypted and does not email them." },
    ],
  };
}

export function mountPayAuth(ctx) {
  const { app, db, requireUser, adminWrap, bigJson, notifyOwner, log, stripeMode, getPrice } = ctx;
  const bad = (m) => Object.assign(new Error(m), { status: 400 });
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  let ready = null;
  async function tables() {
    const pool = await db();
    if (!ready) {
      ready = (async () => {
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_payauth (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, holder TEXT NOT NULL, bank_name TEXT NOT NULL,
          account_type TEXT NOT NULL, last4 TEXT NOT NULL, routing_enc BYTEA NOT NULL, account_enc BYTEA NOT NULL,
          attachment_name TEXT, attachment_type TEXT, attachment_enc BYTEA, form_version TEXT, signer_name TEXT, sig_method TEXT,
          signed_at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT, ua TEXT, text_sha256 TEXT, pdf BYTEA, superseded_at TIMESTAMPTZ)`);
      })().catch((e) => { ready = null; throw e; });
    }
    await ready;
    return pool;
  }
  async function current(pool, uid) {
    return (await pool.query("SELECT id, holder, bank_name, account_type, last4, attachment_name, signed_at FROM lo_payauth WHERE lo_user_id=$1 AND superseded_at IS NULL ORDER BY id DESC LIMIT 1", [uid])).rows[0] || null;
  }
  ctx.payauthStatus = async (uid) => !!(await current(await tables(), uid));
  ctx.payauthTables = tables;
  async function fees(u) {
    const sub = await getPrice(u.sub_price_id).catch(() => null), setup = await getPrice(u.setup_price_id).catch(() => null);
    return { setupFee: setup ? usd(setup.unit_amount) : "$499", monthlyFee: sub ? usd(sub.unit_amount) : "$599" };
  }

  app.get("/lo-portal/payauth", requireUser(async (req, res, u) => {
    const pool = await tables();
    const cur = await current(pool, u.id);
    const c = await fees(u);
    res.json({ ok: true, on_file: cur ? { holder: cur.holder, bank: cur.bank_name, type: cur.account_type, last4: cur.last4, signed_at: cur.signed_at, attachment: cur.attachment_name } : null,
      preview: payauthDoc(u, c, { holder: "[account holder]", bank: "[bank]", routing: "[routing number]", last4: "[last 4]", type: "[checking / savings]", attachmentLabel: "voided check or bank letter" }),
      consent_text: ctx.consentText, profile_name: (u.first_name + " " + u.last_name).trim(), demo: !!u.demo });
  }));

  app.post("/lo-portal/payauth", bigJson, requireUser(async (req, res, u) => {
    const pool = await tables();
    const b = req.body || {};
    const holder = String(b.holder || "").trim().slice(0, 120), bank = String(b.bank_name || "").trim().slice(0, 120);
    const routing = String(b.routing || "").replace(/\D/g, ""), account = String(b.account || "").replace(/\D/g, ""), account2 = String(b.account_confirm || "").replace(/\D/g, "");
    const type = b.account_type === "savings" ? "Savings" : b.account_type === "checking" ? "Checking" : null;
    if (holder.length < 2) throw bad("Enter the account holder's name.");
    if (bank.length < 2) throw bad("Enter the bank name.");
    if (!abaValid(routing)) throw bad("Enter a valid 9-digit routing number.");
    if (account.length < 4 || account.length > 17) throw bad("Enter the account number (4 to 17 digits).");
    if (account !== account2) throw bad("The account numbers do not match.");
    if (!type) throw bad("Choose checking or savings.");
    if (b.consent !== true) throw bad("Check the box to consent to sign electronically.");
    if (b.read !== true) throw bad("Confirm that you have read the form.");
    const att = b.attachment || {};
    const data = Buffer.from(String(att.data || ""), "base64");
    const head = data.slice(0, 8);
    const kind = head.slice(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : (head[0] === 0xff && head[1] === 0xd8) ? "image/jpeg" : (head.slice(1, 4).toString("latin1") === "PNG") ? "image/png" : null;
    if (!kind || data.length < 500 || data.length > 4 * 1024 * 1024) throw bad("Attach a voided check or bank letter as a PDF, JPG or PNG (4 MB or less).");
    const sig = b.sig || {};
    const name = String(sig.name || "").trim().slice(0, 120);
    const want = (u.first_name + " " + u.last_name).trim().toLowerCase().replace(/\s+/g, " ");
    if (!name || name.toLowerCase().replace(/\s+/g, " ") !== want) throw bad("Type your full legal name exactly as it appears on your account: " + u.first_name + " " + u.last_name + ".");
    let sigImage = null;
    const method = sig.method === "drawn" ? "drawn" : "typed";
    if (method === "drawn") {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(sig.image || ""));
      if (!m || m[1].length > 400000) throw bad("Draw your signature in the box.");
      sigImage = Buffer.from(m[1], "base64");
      if (sigImage.length < 400) throw bad("Draw your signature in the box.");
    }
    key(); // fail early if storage is not configured
    const now = new Date();
    const sigText = method === "drawn" ? "(signature drawn below)" : "/s/ " + name;
    const date = now.toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric", month: "long", day: "numeric" });
    const doc = payauthDoc(u, await fees(u), { holder, bank, routing, last4: account.slice(-4), type, attachmentLabel: "voided check or bank letter (" + String(att.filename || "file").slice(0, 80) + ")", sigText, date });
    const textHash = crypto.createHash("sha256").update(JSON.stringify(doc.blocks)).digest("hex");
    const ip = ipOf(req), ua = String(req.headers["user-agent"] || "").slice(0, 300);
    const pdf = await buildSignedPdf(doc, { name, email: u.email, sigMethod: method, sigImage, sigText, signedAt: now, consentAt: now, ip, ua, textHash, version: FORM_VERSION });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE lo_payauth SET superseded_at=now() WHERE lo_user_id=$1 AND superseded_at IS NULL", [u.id]);
      await client.query(`INSERT INTO lo_payauth(mode,lo_user_id,holder,bank_name,account_type,last4,routing_enc,account_enc,attachment_name,attachment_type,attachment_enc,form_version,signer_name,sig_method,signed_at,ip,ua,text_sha256,pdf)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [stripeMode(), u.id, holder, bank, type, account.slice(-4), seal(routing), seal(account), String(att.filename || "attachment").slice(0, 120), kind, seal(data), FORM_VERSION, name, method, now, ip, ua, textHash, pdf]);
      await client.query("COMMIT");
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; } finally { client.release(); }
    if (!u.demo) notifyOwner("LO signed a Payment Authorization (deposit account): " + u.first_name + " " + u.last_name, ["Email: " + u.email, "Bank: " + bank + " · " + type + " ending " + account.slice(-4), "If you did not expect a change to this LO's deposit account, confirm it with the LO by phone before the next payout."]);
    res.json({ ok: true });
  }));

  app.get("/lo-portal/payauth/pdf", requireUser(async (req, res, u) => {
    const pool = await tables();
    const r = (await pool.query("SELECT pdf FROM lo_payauth WHERE lo_user_id=$1 AND superseded_at IS NULL ORDER BY id DESC LIMIT 1", [u.id])).rows[0];
    if (!r) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="Payment Authorization Form (signed).pdf"');
    res.send(r.pdf);
  }));

  // admin: full deposit details for paying the LO
  app.get("/lo-portal/admin/:code/users/:id/payauth", adminWrap(async (req, res) => {
    const pool = await tables();
    const r = (await pool.query("SELECT * FROM lo_payauth WHERE lo_user_id=$1 ORDER BY id DESC", [req.params.id])).rows;
    res.json({ ok: true, forms: r.map((x) => ({ id: Number(x.id), current: !x.superseded_at, holder: x.holder, bank: x.bank_name, type: x.account_type,
      routing: open(x.routing_enc).toString("utf8"), account: open(x.account_enc).toString("utf8"), signed_at: x.signed_at, superseded_at: x.superseded_at, attachment: x.attachment_name, ip: x.ip })) });
  }));
  app.get("/lo-portal/admin/:code/payauth/:id/attachment", adminWrap(async (req, res) => {
    const pool = await tables();
    const r = (await pool.query("SELECT attachment_type, attachment_enc FROM lo_payauth WHERE id=$1", [req.params.id])).rows[0];
    if (!r || !r.attachment_enc) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", r.attachment_type || "application/octet-stream");
    res.send(open(r.attachment_enc));
  }));
  app.get("/lo-portal/admin/:code/payauth/:id/pdf", adminWrap(async (req, res) => {
    const pool = await tables();
    const r = (await pool.query("SELECT pdf FROM lo_payauth WHERE id=$1", [req.params.id])).rows[0];
    if (!r) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.send(r.pdf);
  }));
  log("LO payment authorization mounted; storage key " + (String(process.env.LO_DATA_KEY || "").length ? "set" : "MISSING"));
}
