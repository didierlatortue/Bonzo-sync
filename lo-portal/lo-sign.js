// =========================
// LO PORTAL — in-portal document signing (built 2026-12-04)
// Typed or drawn e-signature, ESIGN/UETA consent, per-document signed PDF with audit page,
// W-9 upload. Payment is allowed only after all documents are signed and the W-9 is on file.
// =========================
import crypto from "crypto";
import fs from "fs";
import { fileURLToPath } from "url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export const DOC_VERSION = "2026-12-04";
const DOCS = JSON.parse(fs.readFileSync(fileURLToPath(new URL("./docs/docs.json", import.meta.url)), "utf8"));
export const SIGN_KEYS = DOCS.map((d) => d.key); // 03,04,05,06,07,09,10 (11 Payment Authorization is not part of the portal flow)
const FULL_MIN_CENTS = 50000; // monthly fee at or above this = Full tier
const ATTEST_COUNT = 9;

const CONSENT_TEXT = [
  "Consent to electronic records and signatures.",
  "By checking the box you agree that: (1) you are consenting to sign these documents electronically and to receive them and related notices electronically; (2) your electronic signature has the same legal effect as a handwritten signature under the federal E-SIGN Act and Fla. Stat. 668.50; (3) you can view and print or save PDF files on your device — signed copies of every document are available in this portal at any time; (4) you may ask Turtur Home Loans for a paper copy of any document, and you may withdraw this consent before signing by closing this page; (5) to receive records you need an internet browser and a PDF viewer.",
].join("\n");

const money = (c) => "$" + (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));
const etDate = (d) => new Date(d || Date.now()).toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric", month: "long", day: "numeric" });
const etStamp = (d) => new Date(d || Date.now()).toLocaleString("en-US", { timeZone: "America/New_York", hour12: false }) + " ET";

function fillText(text, c) {
  let t = text;
  const map = {
    "{{LO_NAME}}": c.name, "{{LO_NMLS_ID}}": c.nmls, "{{LO_ADDRESS}}": c.address, "{{LO_ENTITY_EIN}}": c.entity || "None",
    "{{LO_REMOTE_ADDRESS}}": c.remote, "{{EFFECTIVE_DATE}}": c.date, "{{SETUP_FEE}}": c.setupFee, "{{MONTHLY_FEE}}": c.monthlyFee,
    "{{LO_SIGNATURE}}": c.sigText, "{{LO_SIGN_DATE}}": c.date,
    "{{THLB_SIGNATURE}}": "______________________", "{{THLB_SIGN_DATE}}": "____________",
    "{{FULL_ONLY}}": "",
  };
  for (const k of Object.keys(map)) t = t.split(k).join(map[k]);
  return t;
}

// Build the merged document (list of blocks) for one LO.
export function mergeDoc(key, c) {
  const doc = DOCS.find((d) => d.key === key);
  const out = [];
  let attestIdx = 0;
  for (const b of doc.blocks) {
    if (b.t === "table") {
      let rows = b.rows.map((r) => r.slice());
      if (rows.some((r) => r.some((x) => x.includes("{{FULL_ONLY}}")))) {
        rows = c.full ? rows : rows.filter((r) => !r.some((x) => x.includes("{{FULL_ONLY}}")));
      }
      if (key === "10" && rows[0] && rows[0][0] === "#" && /Type/.test(rows[0][1] || "")) {
        for (let i = 1; i < rows.length; i++) {
          const d = (c.devices || [])[i - 1];
          if (d) rows[i] = [rows[i][0], d.type, d.model, d.serial, d.os, d.owner];
        }
      }
      out.push({ t: "table", rows: rows.map((r) => r.map((x) => fillText(x, c))) });
      continue;
    }
    let text = b.text;
    if (text.includes("{{FULL_ONLY}}") && !c.full) continue;
    if (key === "07") {
      if (/^I, _+ \(NMLS # _+\)/.test(text)) text = text.replace(/^I, _+ \(NMLS # _+\)/, "I, " + c.name + " (NMLS # " + c.nmls + ")");
      else if (/^Remote work location address: _+/.test(text)) text = "Remote work location address: " + c.remote;
      else if (/^Devices registered: _+/.test(text)) text = "Devices registered: as listed on my signed Device Registration Form";
    }
    if (key === "10") {
      if (/^LO name: _+/.test(text)) text = "LO name: " + c.name;
      else if (/^LO NMLS ID: _+/.test(text)) text = "LO NMLS ID: " + c.nmls;
      else if (/^Remote work location address: _+/.test(text)) text = "Remote work location address: " + c.remote;
      else if (text.startsWith("☐")) {
        const on = c.attest && c.attest[attestIdx];
        attestIdx++;
        text = (on ? "☒" : "☐") + text.slice(1);
      }
    }
    out.push({ t: "p", text: fillText(text, c), b: b.b });
  }
  return { key: doc.key, title: doc.title, blocks: out };
}

export function listDocs() { return DOCS.map((d) => ({ key: d.key, title: d.title })); }
export function tierFromPrice(sub) { return !!(sub && sub.unit_amount >= FULL_MIN_CENTS); }

// ---------- PDF ----------
function safeText(s, font) {
  const rep = { "☐": "[ ]", "☒": "[X]", "→": "->", "≥": ">=", "≤": "<=", " ": " ", "‑": "-" };
  let o = "";
  for (const ch of String(s)) {
    const r = rep[ch] !== undefined ? rep[ch] : ch;
    for (const c2 of r) { try { font.encodeText(c2); o += c2; } catch (e) { o += "?"; } }
  }
  return o;
}
function wrapLines(text, font, size, maxW) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let cur = "";
    for (const w of para.split(/\s+/)) {
      const test = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(test, size) <= maxW) cur = test;
      else { if (cur) lines.push(cur); cur = w; }
    }
    lines.push(cur);
  }
  return lines;
}

export async function buildSignedPdf(merged, meta) {
  const pdf = await PDFDocument.create();
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const oblique = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const W = 612, H = 792, M = 54, size = 10, lead = 13.5, maxW = W - 2 * M;
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
  const ensure = (h) => { if (y - h < M + 20) newPage(); };
  const draw = (text, f, sz, opts) => {
    opts = opts || {};
    const lines = wrapLines(safeText(text, f), f, sz, maxW - (opts.indent || 0));
    for (const ln of lines) { ensure(sz + 4); page.drawText(ln, { x: M + (opts.indent || 0), y: y - sz, size: sz, font: f, color: rgb(0.1, 0.1, 0.1) }); y -= (opts.lead || lead); }
    y -= opts.after === undefined ? 4 : opts.after;
  };
  draw(merged.title, bold, 14, { lead: 18, after: 8 });
  let sigImg = null;
  if (meta.sigImage) { try { sigImg = await pdf.embedPng(meta.sigImage); } catch (e) { sigImg = null; } }
  for (const b of merged.blocks) {
    if (b.t === "table") {
      b.rows.forEach((r, i) => draw(r.join("  |  "), i === 0 ? bold : reg, 9, { lead: 12, after: 2 }));
      y -= 6;
      continue;
    }
    const isSig = /^Signature:/.test(b.text);
    draw(b.text, b.b ? bold : reg, size);
    if (isSig && sigImg && b.text.includes(meta.sigText)) {
      const dims = sigImg.scale(Math.min(180 / sigImg.width, 54 / sigImg.height));
      ensure(dims.height + 6);
      page.drawImage(sigImg, { x: M, y: y - dims.height, width: dims.width, height: dims.height });
      y -= dims.height + 6;
    }
  }
  // audit page
  newPage();
  draw("Electronic signature record", bold, 13, { lead: 18, after: 8 });
  const rows = [
    ["Document", merged.title + " (document " + merged.key + ", version " + DOC_VERSION + ")"],
    ["Signer", meta.name + "  <" + meta.email + ">"],
    ["Signing method", meta.sigMethod === "drawn" ? "Drawn signature" : "Typed name adopted as signature"],
    ["Signed", etStamp(meta.signedAt) + "  (" + new Date(meta.signedAt).toISOString() + ")"],
    ["Consent to electronic records", etStamp(meta.consentAt)],
    ["IP address", meta.ip || "unknown"],
    ["Browser", meta.ua || "unknown"],
    ["Document text SHA-256", meta.textHash],
    ["Signed through", "Turtur Home Loans LO portal (myemployeeportal.turturhomeloans.com), E-SIGN Act / Fla. Stat. 668.50"],
  ];
  for (const [k, v] of rows) { draw(k, bold, 9, { lead: 11, after: 0 }); draw(v, reg, 9.5, { lead: 12, after: 6, indent: 10 }); }
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText("Turtur Home Loans - " + merged.title + " - signed electronically - page " + (i + 1) + " of " + pages.length, { x: M, y: 28, size: 7.5, font: oblique, color: rgb(0.4, 0.4, 0.4) }));
  return Buffer.from(await pdf.save());
}

// ---------- routes ----------
export function mountLoSign(ctx) {
  const { app, db, requireUser, wrap, adminWrap, bigJson, notifyOwner, getPrice, log } = ctx;
  let ready = null;
  async function tables() {
    const pool = await db();
    if (!ready) {
      ready = (async () => {
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_signatures (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, doc_key TEXT NOT NULL, doc_title TEXT, doc_version TEXT, tier TEXT,
          signer_name TEXT, sig_method TEXT, sig_image BYTEA, signed_at TIMESTAMPTZ NOT NULL DEFAULT now(), consent_at TIMESTAMPTZ,
          ip TEXT, ua TEXT, text_sha256 TEXT, pdf BYTEA, form_data JSONB, UNIQUE (lo_user_id, doc_key))`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_w9 (
          lo_user_id BIGINT PRIMARY KEY, mode TEXT NOT NULL, filename TEXT, pdf BYTEA, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT)`);
      })().catch((e) => { ready = null; throw e; });
    }
    await ready;
    return pool;
  }
  async function status(userId) {
    const pool = await tables();
    const s = await pool.query("SELECT doc_key FROM lo_signatures WHERE lo_user_id=$1", [userId]);
    const w = await pool.query("SELECT 1 FROM lo_w9 WHERE lo_user_id=$1", [userId]);
    const signed = s.rows.map((r) => r.doc_key);
    return { signed, w9: !!w.rows[0], complete: SIGN_KEYS.every((k) => signed.includes(k)) && !!w.rows[0] };
  }
  ctx.docsStatus = status;
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();

  async function userContext(u, extra) {
    const sub = await getPrice(u.sub_price_id).catch(() => null);
    const setup = await getPrice(u.setup_price_id).catch(() => null);
    return Object.assign({
      name: (u.first_name + " " + u.last_name).trim(), nmls: u.nmls_id || "", address: u.address || "", entity: u.entity_ein || "",
      remote: u.remote_address || "", full: tierFromPrice(sub), date: etDate(),
      setupFee: setup ? money(setup.unit_amount) : "$499", monthlyFee: sub ? money(sub.unit_amount) : "$599",
      sigText: "[your signature]", devices: [], attest: [],
    }, extra || {});
  }

  app.get("/lo-portal/docs", requireUser(async (req, res, u) => {
    const c = await userContext(u);
    const st = await status(u.id);
    res.json({
      ok: true, demo: !!u.demo, version: DOC_VERSION, tier: c.full ? "Full" : "Basic", consent_text: CONSENT_TEXT, status: st,
      profile: { name: c.name, nmls: c.nmls, address: c.address, remote: c.remote },
      docs: SIGN_KEYS.map((k) => mergeDoc(k, c)),
      attest_items: mergeDoc("10", c).blocks.filter((b) => b.t === "p" && b.text.startsWith("☐")).map((b) => b.text.slice(1).trim()),
    });
  }));

  app.post("/lo-portal/docs/sign", bigJson, requireUser(async (req, res, u) => {
    const b = req.body || {};
    const pool = await tables();
    const st0 = await status(u.id);
    if (SIGN_KEYS.every((k) => st0.signed.includes(k))) return res.json({ ok: true, already: true });
    if (b.consent !== true) throw Object.assign(new Error("Check the box to consent to electronic records and signatures."), { status: 400 });
    const read = Array.isArray(b.read) ? b.read.map(String) : [];
    if (!SIGN_KEYS.every((k) => read.includes(k))) throw Object.assign(new Error("Confirm that you have read each document."), { status: 400 });
    const sig = b.sig || {};
    const name = String(sig.name || "").trim().slice(0, 120);
    const want = (u.first_name + " " + u.last_name).trim().toLowerCase().replace(/\s+/g, " ");
    if (!name || name.toLowerCase().replace(/\s+/g, " ") !== want) throw Object.assign(new Error("Type your full legal name exactly as it appears on your account: " + u.first_name + " " + u.last_name + "."), { status: 400 });
    let sigImage = null;
    const method = sig.method === "drawn" ? "drawn" : "typed";
    if (method === "drawn") {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(sig.image || ""));
      if (!m || m[1].length > 400000) throw Object.assign(new Error("Draw your signature in the box."), { status: 400 });
      sigImage = Buffer.from(m[1], "base64");
      if (sigImage.length < 400) throw Object.assign(new Error("Draw your signature in the box."), { status: 400 });
    }
    const devices = (Array.isArray(b.devices) ? b.devices : []).slice(0, 4).map((d) => ({
      type: String(d.type || "").slice(0, 60), model: String(d.model || "").slice(0, 80), serial: String(d.serial || "").slice(0, 80), os: String(d.os || "").slice(0, 60), owner: String(d.owner || "").slice(0, 40),
    })).filter((d) => d.type && d.model);
    if (!devices.length) throw Object.assign(new Error("Register at least one device (type and make & model)."), { status: 400 });
    const attest = Array.isArray(b.attest) ? b.attest.map((x) => x === true) : [];
    if (attest.length !== ATTEST_COUNT || !attest.every(Boolean)) throw Object.assign(new Error("Check every control in the Device Registration Form attestation."), { status: 400 });
    if (!u.nmls_id || !u.address || !u.remote_address) throw Object.assign(new Error("Your profile is missing your NMLS ID or addresses. Contact Turtur Home Loans."), { status: 400 });

    const now = new Date();
    const base = await userContext(u, { date: etDate(now), devices, attest, sigText: method === "drawn" ? "(signature drawn below)" : "/s/ " + name });
    const ip = ipOf(req), ua = String(req.headers["user-agent"] || "").slice(0, 300);
    const built = [];
    for (const k of SIGN_KEYS) {
      const merged = mergeDoc(k, base);
      const textHash = crypto.createHash("sha256").update(JSON.stringify(merged.blocks)).digest("hex");
      const pdf = await buildSignedPdf(merged, { name, email: u.email, sigMethod: method, sigImage, sigText: base.sigText, signedAt: now, consentAt: now, ip, ua, textHash });
      built.push({ merged, textHash, pdf });
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const x of built) {
        await client.query(
          `INSERT INTO lo_signatures(mode,lo_user_id,doc_key,doc_title,doc_version,tier,signer_name,sig_method,sig_image,signed_at,consent_at,ip,ua,text_sha256,pdf,form_data)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13,$14,$15) ON CONFLICT (lo_user_id, doc_key) DO NOTHING`,
          [ctx.stripeMode(), u.id, x.merged.key, x.merged.title, DOC_VERSION, base.full ? "Full" : "Basic", name, method, sigImage, now, ip, ua, x.textHash, x.pdf, x.merged.key === "10" ? JSON.stringify({ devices, attest }) : null]
        );
      }
      await client.query("COMMIT");
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; } finally { client.release(); }
    if (!u.demo) notifyOwner("LO signed documents: " + base.name, ["Email: " + u.email, "NMLS: " + base.nmls, "Tier: " + (base.full ? "Full" : "Basic"), "Documents signed: " + SIGN_KEYS.join(", "), "IP: " + ip, "Next: W-9 upload, then payment."]);
    res.json({ ok: true });
  }));

  app.post("/lo-portal/docs/w9", bigJson, requireUser(async (req, res, u) => {
    const pool = await tables();
    const st = await status(u.id);
    if (!SIGN_KEYS.every((k) => st.signed.includes(k))) throw Object.assign(new Error("Sign the documents first."), { status: 400 });
    const b = req.body || {};
    const data = Buffer.from(String(b.data || ""), "base64");
    if (data.length < 1000 || data.length > 4 * 1024 * 1024 || data.slice(0, 5).toString("latin1") !== "%PDF-") throw Object.assign(new Error("Upload your completed, signed W-9 as a PDF (4 MB or less)."), { status: 400 });
    await pool.query("INSERT INTO lo_w9(lo_user_id,mode,filename,pdf,ip) VALUES($1,$2,$3,$4,$5) ON CONFLICT (lo_user_id) DO UPDATE SET pdf=EXCLUDED.pdf, filename=EXCLUDED.filename, uploaded_at=now(), ip=EXCLUDED.ip",
      [u.id, ctx.stripeMode(), String(b.filename || "w9.pdf").slice(0, 120), data, ipOf(req)]);
    if (!u.demo) notifyOwner("LO uploaded W-9: " + u.first_name + " " + u.last_name, ["Email: " + u.email, "Next: payment."]);
    res.json({ ok: true });
  }));

  app.get("/lo-portal/docs/:key/pdf", requireUser(async (req, res, u) => {
    const pool = await tables();
    const r = await pool.query("SELECT pdf, doc_title FROM lo_signatures WHERE lo_user_id=$1 AND doc_key=$2", [u.id, String(req.params.key)]);
    if (!r.rows[0]) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="' + r.rows[0].doc_title.replace(/[^A-Za-z0-9 .-]/g, "") + ' (signed).pdf"');
    res.send(r.rows[0].pdf);
  }));

  // admin
  app.get("/lo-portal/admin/:code/users/:id/docs", adminWrap(async (req, res) => {
    const pool = await tables();
    const s = await pool.query("SELECT doc_key,doc_title,doc_version,tier,signer_name,sig_method,signed_at,ip,text_sha256 FROM lo_signatures WHERE lo_user_id=$1 ORDER BY doc_key", [req.params.id]);
    const w = await pool.query("SELECT filename,uploaded_at,ip FROM lo_w9 WHERE lo_user_id=$1", [req.params.id]);
    res.json({ ok: true, signatures: s.rows, w9: w.rows[0] || null });
  }));
  app.get("/lo-portal/admin/:code/users/:id/docs/:key.pdf", adminWrap(async (req, res) => {
    const pool = await tables();
    const key = String(req.params.key);
    const r = key === "w9"
      ? await pool.query("SELECT pdf, 'W-9' AS doc_title FROM lo_w9 WHERE lo_user_id=$1", [req.params.id])
      : await pool.query("SELECT pdf, doc_title FROM lo_signatures WHERE lo_user_id=$1 AND doc_key=$2", [req.params.id, key]);
    if (!r.rows[0]) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="' + r.rows[0].doc_title.replace(/[^A-Za-z0-9 .-]/g, "") + '.pdf"');
    res.send(r.rows[0].pdf);
  }));
  log("LO signing mounted; docs=" + SIGN_KEYS.join(","));
}
